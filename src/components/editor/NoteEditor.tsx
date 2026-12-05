import { useCallback, useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import Placeholder from '@tiptap/extension-placeholder';
import StarterKit from '@tiptap/starter-kit';
import TaskItem from '@tiptap/extension-task-item';
import TaskList from '@tiptap/extension-task-list';
import { CheckCircle2, Clock, Loader2 } from 'lucide-react';
import { extractWikilinksFromContent, parseNoteJson } from '../../lib/noteUtils';
import { stripKnownExtension } from '../../lib/vaultUrl';
import { useUiStore } from '../../store/useUiStore';
import { useVaultStore } from '../../store/useVaultStore';
import type { NoteDocument } from '../../types/note';
import { BlockDragHandle } from './BlockDragHandle';
import { GoogleDriveEmbedNode } from './GoogleDriveEmbedNode';
import { LocalImageEmbedNode } from './LocalImageEmbedNode';
import { LocalPdfEmbedNode } from './LocalPdfEmbedNode';
import { SlashCommand } from './SlashCommand';
import { WikilinkNode } from './WikilinkNode';
import { YouTubeEmbedNode } from './YouTubeEmbedNode';

interface NoteEditorProps {
  filePath: string;
}

export function NoteEditor({ filePath }: NoteEditorProps) {
  const refreshTree = useVaultStore((s) => s.refreshTree);
  const showToast = useUiStore((s) => s.showToast);

  const [docState, setDocState] = useState<NoteDocument | null>(null);
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'dirty'>('saved');

  const docRef = useRef<NoteDocument | null>(null);
  const titleRef = useRef('');
  const dirtyRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const isHydratingRef = useRef(false);
  const editorContainerRef = useRef<HTMLDivElement>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Placeholder.configure({
        placeholder: ({ node }) => {
          if (node.type.name === 'heading') {
            return 'Judul bagian...';
          }
          return 'Ketik "/" untuk blok & embed, atau "[[" untuk tautan wikilink...';
        },
      }),
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
      SlashCommand,
      WikilinkNode,
      YouTubeEmbedNode,
      GoogleDriveEmbedNode,
      LocalImageEmbedNode,
      LocalPdfEmbedNode,
    ],
    content: { type: 'doc', content: [{ type: 'paragraph' }] },
    editorProps: {
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false;
        const files = Array.from(event.dataTransfer?.files || []);
        const imageFile = files.find((f) => f.type.startsWith('image/'));
        if (!imageFile) return false;

        event.preventDefault();
        const coords = view.posAtCoords({
          left: event.clientX,
          top: event.clientY,
        });
        void insertDroppedOrPastedImage(imageFile, coords?.pos);
        return true;
      },
      handlePaste: (_view, event) => {
        const items = Array.from(event.clipboardData?.items || []);
        const imageItem = items.find((item) => item.type.startsWith('image/'));
        if (!imageItem) return false;
        const file = imageItem.getAsFile();
        if (!file) return false;

        event.preventDefault();
        const ext = file.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
        const namedFile =
          file.name && file.name !== 'image.png'
            ? file
            : new File([file], `pasted-${Date.now()}.${ext}`, { type: file.type });
        void insertDroppedOrPastedImage(namedFile);
        return true;
      },
    },
    onUpdate: () => {
      if (isHydratingRef.current) return;
      scheduleAutoSave();
    },
  });

  const editorRef = useRef(editor);
  editorRef.current = editor;

  const insertDroppedOrPastedImage = async (file: File, pos?: number) => {
    const activeEditor = editorRef.current;
    if (!activeEditor) return;
    try {
      const buffer = await file.arrayBuffer();
      const saved = await window.nobsidian.saveAsset(
        file.name || `image-${Date.now()}.png`,
        new Uint8Array(buffer),
      );
      await refreshTree();

      const nodeContent = {
        type: 'localImageEmbed',
        attrs: { src: saved.relativePath, caption: '' },
      };

      if (typeof pos === 'number') {
        activeEditor.chain().focus().insertContentAt(pos, nodeContent).run();
      } else {
        activeEditor.chain().focus().insertContent(nodeContent).run();
      }
      showToast(`Gambar disimpan ke ${saved.relativePath}`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyimpan gambar ke _assets/.',
        'error',
      );
    }
  };

  const persistNow = useCallback(async () => {
    const activeEditor = editorRef.current;
    const baseDoc = docRef.current;
    if (!activeEditor || !baseDoc) return;

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    setSaveStatus('saving');
    const jsonContent = activeEditor.getJSON();
    const updatedDoc: NoteDocument = {
      ...baseDoc,
      meta: {
        ...baseDoc.meta,
        title: titleRef.current.trim() || stripKnownExtension(filePath),
        updatedAt: new Date().toISOString(),
      },
      links: extractWikilinksFromContent(jsonContent),
      content: jsonContent,
    };

    try {
      await window.nobsidian.writeFile(
        filePath,
        JSON.stringify(updatedDoc, null, 2),
      );
      docRef.current = updatedDoc;
      dirtyRef.current = false;
      setDocState(updatedDoc);
      setSaveStatus('saved');
    } catch (err) {
      setSaveStatus('dirty');
      showToast(
        err instanceof Error ? err.message : 'Gagal menyimpan catatan.',
        'error',
      );
    }
  }, [filePath, showToast]);

  const scheduleAutoSave = useCallback(() => {
    dirtyRef.current = true;
    setSaveStatus('dirty');
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      void persistNow();
    }, 500);
  }, [persistNow]);

  useEffect(() => {
    if (!editor) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      dirtyRef.current = false;
      try {
        const raw = await window.nobsidian.readFile(filePath);
        if (cancelled) return;
        const fallbackTitle = stripKnownExtension(
          filePath.split('/').pop() || 'Tanpa Judul',
        );
        const parsed = parseNoteJson(raw, fallbackTitle);
        docRef.current = parsed;
        titleRef.current = parsed.meta.title;
        setDocState(parsed);
        setTitle(parsed.meta.title);

        isHydratingRef.current = true;
        editor?.commands.setContent(parsed.content, false);
        isHydratingRef.current = false;
        setSaveStatus('saved');
      } catch (err) {
        if (!cancelled) {
          showToast(
            err instanceof Error ? err.message : 'Gagal membuka catatan.',
            'error',
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (dirtyRef.current) {
        void persistNow();
      }
    };
  }, [filePath, editor, persistNow, showToast]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void persistNow();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [persistNow]);

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle);
    titleRef.current = nextTitle;
    scheduleAutoSave();
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-[var(--text-muted)]">
        Membuka catatan...
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-[var(--bg-primary)]">
      {/* Subtle status bar */}
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/90 px-8 py-2 backdrop-blur-sm">
        <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
          <span>Ketik</span>
          <kbd className="rounded bg-[var(--bg-secondary)] px-1.5 py-0.5 font-mono">/</kbd>
          <span>untuk blok & embed •</span>
          <kbd className="rounded bg-[var(--bg-secondary)] px-1.5 py-0.5 font-mono">[[</kbd>
          <span>untuk wikilink • Drop/Paste gambar ke _assets/</span>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
          {docState?.meta.updatedAt && (
            <span className="hidden sm:inline">
              Diperbarui{' '}
              {new Date(docState.meta.updatedAt).toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-secondary)] px-2 py-0.5">
            {saveStatus === 'saving' ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin text-sky-500" />
                <span>Menyimpan...</span>
              </>
            ) : saveStatus === 'dirty' ? (
              <>
                <Clock className="h-3 w-3 text-amber-500" />
                <span>Belum disimpan</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                <span>Tersimpan</span>
              </>
            )}
          </span>
        </div>
      </div>

      {/* Notion-style centered page container */}
      <div className="mx-auto w-full max-w-3xl flex-1 pl-10 pr-8 py-10">
        <input
          type="text"
          value={title}
          onChange={(e) => handleTitleChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              editor?.commands.focus('start');
            }
          }}
          placeholder="Judul Catatan"
          className="mb-4 w-full bg-transparent text-3xl font-bold tracking-tight text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
        />

        {docState && docState.links.length > 0 && (
          <div className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <span>Tautan:</span>
            {docState.links.map((link) => (
              <span
                key={link}
                className="rounded bg-[var(--bg-secondary)] px-1.5 py-0.5 text-[11px] text-[var(--text-secondary)]"
              >
                [[{link}]]
              </span>
            ))}
          </div>
        )}

        <div ref={editorContainerRef} className="relative pl-9 -ml-9">
          <BlockDragHandle editor={editor} containerRef={editorContainerRef} />
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  );
}
