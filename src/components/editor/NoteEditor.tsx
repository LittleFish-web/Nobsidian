import { useCallback, useEffect, useRef, useState } from 'react';
import { EditorContent, type Editor, useEditor } from '@tiptap/react';
import Placeholder from '@tiptap/extension-placeholder';
import StarterKit from '@tiptap/starter-kit';
import TaskItem from '@tiptap/extension-task-item';
import TaskList from '@tiptap/extension-task-list';
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  FileCode2,
  FileText,
  Loader2,
} from 'lucide-react';
import { exportNoteFile } from '../../lib/exportClient';
import {
  extractDatabasesFromContent,
  extractWikilinksFromContent,
  parseNoteJson,
} from '../../lib/noteUtils';
import { extractTagsFromContent } from '../../lib/tagUtils';
import { stripKnownExtension } from '../../lib/vaultUrl';
import { tGlobal, useTranslation } from '../../store/useLanguageStore';
import { useMediaBridgeStore } from '../../store/useMediaBridgeStore';
import { type OutlineHeading, useOutlineStore } from '../../store/useOutlineStore';
import { useSearchStore } from '../../store/useSearchStore';
import { useUiStore } from '../../store/useUiStore';
import { useVaultStore } from '../../store/useVaultStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import type { NoteDocument } from '../../types/note';
import type { PaneId } from '../../types/workspace';
import { BlockDragHandle } from './BlockDragHandle';
import { CodeBlockNode } from './CodeBlockNode';
import { DatabaseBlockNode } from './database/DatabaseBlockNode';
import { ErrorBoundary } from '../layout/ErrorBoundary';
import { GoogleDriveEmbedNode } from './GoogleDriveEmbedNode';
import { InNoteFindBar } from './InNoteFindBar';
import { LocalImageEmbedNode } from './LocalImageEmbedNode';
import { LocalPdfEmbedNode } from './LocalPdfEmbedNode';
import { MathBlockNode } from './MathBlockNode';
import { MathInlineNode } from './MathInlineNode';
import { PdfQuoteNode } from './PdfQuoteNode';
import {
  scrollToSearchMatch,
  SearchHighlightExtension,
  setSearchHighlight,
} from './SearchHighlightExtension';
import { SlashCommand } from './SlashCommand';
import { TagExtension } from './TagExtension';
import { TrailingNode } from './TrailingNode';
import { WikilinkNode } from './WikilinkNode';
import { YouTubeEmbedNode } from './YouTubeEmbedNode';
import { YouTubeTimestampNode } from './YouTubeTimestampNode';

interface NoteEditorProps {
  filePath: string;
  paneId: PaneId;
}

function extractOutlineHeadings(ed: Editor | null): OutlineHeading[] {
  if (!ed || ed.isDestroyed) return [];
  const headings: OutlineHeading[] = [];
  ed.state.doc.descendants((node, pos) => {
    if (node.type.name === 'heading') {
      const level = Number(node.attrs?.level || 1);
      if (level >= 1 && level <= 3) {
        const text = node.textContent.trim();
        headings.push({
          id: `h-${pos}`,
          level: level as 1 | 2 | 3,
          text: text || tGlobal('common.untitled'),
          pos,
        });
      }
      return false;
    }
    return true;
  });
  return headings;
}

export function NoteEditor({ filePath, paneId }: NoteEditorProps) {
  const { t, lang } = useTranslation();
  const refreshTree = useVaultStore((s) => s.refreshTree);
  const externalUpdate = useVaultStore((s) => s.externalUpdate);
  const showToast = useUiStore((s) => s.showToast);
  const focusMode = useUiStore((s) => s.focusMode);
  const activePane = useWorkspaceStore((s) => s.activePane);
  const isActivePane = activePane === paneId;

  const pendingNoteHighlight = useSearchStore((s) => s.pendingNoteHighlight);
  const clearPendingNoteHighlight = useSearchStore(
    (s) => s.clearPendingNoteHighlight,
  );
  const openSearch = useSearchStore((s) => s.openSearch);
  const setSearchQuery = useSearchStore((s) => s.setQuery);

  const noteInsertRequest = useMediaBridgeStore((s) => s.noteInsertRequest);
  const clearNoteInsertRequest = useMediaBridgeStore(
    (s) => s.clearNoteInsertRequest,
  );

  const [docState, setDocState] = useState<NoteDocument | null>(null);
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'dirty'>('saved');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<'pdf' | 'md' | null>(null);

  const docRef = useRef<NoteDocument | null>(null);
  const titleRef = useRef('');
  const dirtyRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const isHydratingRef = useRef(false);
  const editorContainerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        heading: { levels: [1, 2, 3] },
      }),
      Placeholder.configure({
        placeholder: ({ node }) => {
          if (node.type.name === 'heading') {
            return tGlobal('editor.headingPlaceholder');
          }
          return tGlobal('editor.paragraphPlaceholder');
        },
      }),
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
      CodeBlockNode,
      MathInlineNode,
      MathBlockNode,
      DatabaseBlockNode,
      PdfQuoteNode,
      SlashCommand,
      WikilinkNode,
      YouTubeEmbedNode,
      YouTubeTimestampNode,
      GoogleDriveEmbedNode,
      LocalImageEmbedNode,
      LocalPdfEmbedNode,
      TrailingNode,
      SearchHighlightExtension,
      TagExtension,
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
      handleKeyDown: (view, event) => {
        if (event.key === 'ArrowDown' || ((event.ctrlKey || event.metaKey) && event.key === 'Enter')) {
          const { selection, doc, schema, tr } = view.state;
          const selectedBlock =
            'node' in selection ? (selection as { node: { isBlock: boolean } }).node : null;
          if (selectedBlock?.isBlock) {
            event.preventDefault();
            const afterPos = selection.to;
            const nodeAfter = doc.nodeAt(afterPos);
            if (nodeAfter && nodeAfter.isTextblock) {
              editorRef.current?.chain().focus().setTextSelection(afterPos + 1).run();
            } else if (schema.nodes.paragraph) {
              view.dispatch(tr.insert(afterPos, schema.nodes.paragraph.create()));
              editorRef.current?.chain().focus().setTextSelection(afterPos + 1).run();
            }
            return true;
          }
        }
        return false;
      },
    },
    onUpdate: ({ editor: updatedEditor }) => {
      useOutlineStore
        .getState()
        .setPaneHeadings(paneId, extractOutlineHeadings(updatedEditor));
      if (isHydratingRef.current) return;
      scheduleAutoSave();
    },
  });

  const editorRef = useRef(editor);
  editorRef.current = editor;

  useEffect(() => {
    if (editor && !editor.isDestroyed) {
      editor.view.dispatch(editor.state.tr);
    }
  }, [lang, editor]);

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
      showToast(t('editor.imageSaved', { path: saved.relativePath }), 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t('editor.imageSaveError'),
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
    const databases = extractDatabasesFromContent(jsonContent);
    const extractedTags = extractTagsFromContent(jsonContent);
    const updatedDoc: NoteDocument = {
      ...baseDoc,
      meta: {
        ...baseDoc.meta,
        title: titleRef.current.trim() || stripKnownExtension(filePath),
        tags: extractedTags,
        updatedAt: new Date().toISOString(),
      },
      tags: extractedTags,
      links: extractWikilinksFromContent(jsonContent),
      ...(databases ? { databases } : { databases: undefined }),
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
      useVaultStore.getState().notifyNoteSaved();
    } catch (err) {
      setSaveStatus('dirty');
      showToast(
        err instanceof Error ? err.message : t('editor.saveError'),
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
          filePath.split('/').pop() || t('common.untitled'),
        );
        const parsed = parseNoteJson(raw, fallbackTitle);
        docRef.current = parsed;
        titleRef.current = parsed.meta.title;
        setDocState(parsed);
        setTitle(parsed.meta.title);

        isHydratingRef.current = true;
        editor?.commands.setContent(parsed.content, false);
        isHydratingRef.current = false;
        useOutlineStore
          .getState()
          .setPaneHeadings(paneId, extractOutlineHeadings(editor));
        setSaveStatus('saved');
      } catch (err) {
        if (!cancelled) {
          showToast(
            err instanceof Error ? err.message : t('editor.openError'),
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
    if (!editor || loading) return;
    if (!noteInsertRequest || noteInsertRequest.targetNotePath !== filePath) {
      return;
    }
    const { nodes } = noteInsertRequest;
    clearNoteInsertRequest();
    editor.chain().focus('end').insertContent(nodes).run();
  }, [noteInsertRequest, filePath, editor, loading, clearNoteInsertRequest]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void persistNow();
        return;
      }
      if (
        e.altKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        (e.key === '=' || e.code === 'Equal') &&
        editor &&
        !editor.isDestroyed &&
        editor.isFocused
      ) {
        e.preventDefault();
        e.stopPropagation();
        editor
          .chain()
          .focus()
          .insertContent({ type: 'mathInline', attrs: { latex: '' } })
          .run();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [persistNow, editor]);

  const buildLiveNoteDocument = useCallback((): NoteDocument | null => {
    const activeEditor = editorRef.current;
    const baseDoc = docRef.current;
    if (!activeEditor || activeEditor.isDestroyed || !baseDoc) return baseDoc;

    const jsonContent = activeEditor.getJSON();
    const databases = extractDatabasesFromContent(jsonContent);
    const extractedTags = extractTagsFromContent(jsonContent);
    return {
      ...baseDoc,
      meta: {
        ...baseDoc.meta,
        title: titleRef.current.trim() || stripKnownExtension(filePath),
        tags: extractedTags,
      },
      tags: extractedTags,
      links: extractWikilinksFromContent(jsonContent),
      ...(databases ? { databases } : { databases: undefined }),
      content: jsonContent,
    };
  }, [filePath]);

  useEffect(() => {
    const outlineStore = useOutlineStore.getState();

    outlineStore.registerDocGetter(paneId, {
      filePath,
      getDoc: () => buildLiveNoteDocument(),
    });

    outlineStore.registerJumpHandler(paneId, (pos: number) => {
      const ed = editorRef.current;
      const scroller = scrollContainerRef.current;
      if (!ed || ed.isDestroyed || !scroller) return;
      try {
        const dom = ed.view.nodeDOM(pos);
        if (dom instanceof HTMLElement) {
          const scrollerRect = scroller.getBoundingClientRect();
          const targetRect = dom.getBoundingClientRect();
          const nextTop =
            scroller.scrollTop + (targetRect.top - scrollerRect.top) - 20;
          scroller.scrollTo({ top: Math.max(0, nextTop), behavior: 'smooth' });
        }
      } catch {
        // Ignore invalid pos
      }
    });

    return () => {
      useOutlineStore.getState().clearPaneData(paneId);
    };
  }, [paneId, filePath, buildLiveNoteDocument]);

  useEffect(() => {
    const scroller = scrollContainerRef.current;
    if (!scroller || loading) return;

    let rafId = 0;
    const computeActiveHeading = () => {
      rafId = 0;
      const ed = editorRef.current;
      if (!ed || ed.isDestroyed) return;
      const headings = useOutlineStore.getState().headingsByPane[paneId] || [];
      if (headings.length === 0) {
        useOutlineStore.getState().setPaneActiveHeading(paneId, null);
        return;
      }

      const scrollerTop = scroller.getBoundingClientRect().top;
      let activeId: string | null = headings[0].id;
      for (const h of headings) {
        try {
          const dom = ed.view.nodeDOM(h.pos);
          if (dom instanceof HTMLElement) {
            const offset = dom.getBoundingClientRect().top - scrollerTop;
            if (offset <= 64) {
              activeId = h.id;
            } else {
              break;
            }
          }
        } catch {
          // Ignore invalid DOM
        }
      }
      useOutlineStore.getState().setPaneActiveHeading(paneId, activeId);
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(computeActiveHeading);
    };

    computeActiveHeading();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      scroller.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [paneId, loading, filePath]);

  useEffect(() => {
    if (!editor || editor.isDestroyed || loading) return;
    if (!pendingNoteHighlight || pendingNoteHighlight.path !== filePath) return;

    const { query, caseSensitive } = pendingNoteHighlight;
    clearPendingNoteHighlight();

    setSearchQuery(query);
    openSearch('note');

    const state = setSearchHighlight(editor, {
      query,
      caseSensitive,
      activeIndex: 0,
    });
    if (state && state.matches.length > 0) {
      setTimeout(() => {
        scrollToSearchMatch(editor, state.matches[0]);
      }, 60);
    }
  }, [
    editor,
    loading,
    filePath,
    pendingNoteHighlight,
    clearPendingNoteHighlight,
    openSearch,
    setSearchQuery,
  ]);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [exportMenuOpen]);

  const handleExport = async (format: 'pdf' | 'md') => {
    setExportMenuOpen(false);
    setExportingFormat(format);
    try {
      await exportNoteFile(format, filePath, buildLiveNoteDocument());
    } finally {
      setExportingFormat(null);
    }
  };

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle);
    titleRef.current = nextTitle;
    scheduleAutoSave();
  };

  useEffect(() => {
    if (!externalUpdate || externalUpdate.relPath !== filePath) return;
    const ed = editorRef.current;
    if (!ed || ed.isDestroyed) return;
    let cancelled = false;

    void (async () => {
      try {
        const raw = await window.nobsidian.readFile(filePath);
        if (cancelled || !editorRef.current || editorRef.current.isDestroyed) return;
        const fallbackTitle = stripKnownExtension(
          filePath.split('/').pop() || 'Tanpa Judul',
        );
        const parsed = parseNoteJson(raw, fallbackTitle);
        docRef.current = parsed;
        titleRef.current = parsed.meta.title;
        setDocState(parsed);
        setTitle(parsed.meta.title);

        isHydratingRef.current = true;
        editorRef.current.commands.setContent(parsed.content, false);
        isHydratingRef.current = false;
        dirtyRef.current = false;
        setSaveStatus('saved');
        useOutlineStore
          .getState()
          .setPaneHeadings(paneId, extractOutlineHeadings(editorRef.current));
      } catch {
        // Ignore transient external reload errors
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [externalUpdate, filePath, paneId]);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-[var(--text-muted)]">
        {t('editor.loading')}
      </div>
    );
  }

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-[var(--bg-primary)]">
      {/* Subtle status & export bar (smoothly collapses in Focus Mode) */}
      <div
        aria-hidden={focusMode}
        className={`relative z-20 flex shrink-0 items-center justify-between bg-[var(--bg-primary)] px-6 transition-[max-height,opacity,padding,border-color] duration-200 ease-[var(--ease-zen)] ${
          focusMode
            ? 'pointer-events-none max-h-0 overflow-hidden border-b-0 py-0 opacity-0'
            : 'max-h-14 border-b border-[var(--border-subtle)] py-2 opacity-100'
        }`}
      >
        <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
          <span>{t('editor.hintType')}</span>
          <kbd className="rounded bg-[var(--bg-secondary)] px-1.5 py-0.5 font-mono">/</kbd>
          <span>{t('editor.hintSlash')}</span>
          <kbd className="rounded bg-[var(--bg-secondary)] px-1.5 py-0.5 font-mono">[[</kbd>
          <span className="hidden md:inline">{t('editor.hintWikilink')}</span>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
          {docState?.meta.updatedAt && (
            <span className="hidden lg:inline">
              {t('editor.updatedAt', {
                time: new Date(docState.meta.updatedAt).toLocaleTimeString(
                  lang === 'en' ? 'en-US' : 'id-ID',
                  {
                    hour: '2-digit',
                    minute: '2-digit',
                  },
                ),
              })}
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-secondary)] px-2 py-0.5">
            {saveStatus === 'saving' ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin text-sky-500" />
                <span>{t('common.saving')}</span>
              </>
            ) : saveStatus === 'dirty' ? (
              <>
                <Clock className="h-3 w-3 text-amber-500" />
                <span>{t('common.unsaved')}</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                <span>{t('common.saved')}</span>
              </>
            )}
          </span>

          {/* Export Dropdown */}
          <div ref={exportMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setExportMenuOpen((v) => !v)}
              disabled={exportingFormat !== null}
              title={t('editor.exportTooltip')}
              className="inline-flex items-center gap-1 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-60"
            >
              {exportingFormat ? (
                <Loader2 className="h-3 w-3 animate-spin text-[var(--accent)]" />
              ) : (
                <Download className="h-3 w-3" />
              )}
              <span>{t('editor.exportBtn')}</span>
              <ChevronDown className="h-3 w-3 opacity-70" />
            </button>

            {exportMenuOpen && (
              <div className="nobsidian-animate-pop absolute right-0 top-full z-40 mt-1 w-48 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-1 shadow-xl">
                <button
                  type="button"
                  onClick={() => void handleExport('pdf')}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  <FileText className="h-3.5 w-3.5 text-rose-500" />
                  <span>{t('editor.exportPdf')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleExport('md')}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  <FileCode2 className="h-3.5 w-3.5 text-sky-500" />
                  <span>{t('editor.exportMd')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* In-note Find Bar (Catatan Ini mode) */}
      {isActivePane && <InNoteFindBar editor={editor} />}

      {/* Notion-style centered scrollable page container */}
      <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl pl-10 pr-8 py-10">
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
          placeholder={t('editor.titlePlaceholder')}
          className="mb-4 w-full bg-transparent text-3xl font-bold tracking-tight text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
        />

        {docState && docState.links.length > 0 && (
          <div className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <span>{t('editor.linksLabel')}</span>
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
          <ErrorBoundary key={filePath} title={t('editor.errorBoundaryTitle')}>
            <BlockDragHandle editor={editor} containerRef={editorContainerRef} />
            <EditorContent editor={editor} />
          </ErrorBoundary>
        </div>

        {/* Clickable empty writing area below the last block */}
        <div
          onMouseDown={(e) => {
            if (!editor || editor.isDestroyed) return;
            e.preventDefault();
            const lastChild = editor.state.doc.lastChild;
            if (!lastChild || !lastChild.isTextblock) {
              const endPos = editor.state.doc.content.size;
              editor
                .chain()
                .focus()
                .insertContentAt(endPos, { type: 'paragraph' })
                .focus('end')
                .run();
            } else {
              editor.chain().focus('end').run();
            }
          }}
          className="min-h-[200px] w-full cursor-text"
        />
        </div>
      </div>
    </div>
  );
}
