import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Columns2,
  FileCode2,
  FilePlus2,
  FileText,
  FolderGit2,
  Globe,
  Hash,
  Languages,
  LayoutTemplate,
  ListTree,
  Maximize2,
  Moon,
  Network,
  Palette,
  PanelLeft,
  Search,
  Settings,
  Shapes,
  Sun,
  Zap,
} from 'lucide-react';
import { exportNoteFile } from '../../lib/exportClient';
import { stripKnownExtension } from '../../lib/vaultUrl';
import { useTranslation } from '../../store/useLanguageStore';
import { useSearchStore } from '../../store/useSearchStore';
import { useTagStore } from '../../store/useTagStore';
import { useThemeStore } from '../../store/useThemeStore';
import { useUiStore } from '../../store/useUiStore';
import { useVaultStore } from '../../store/useVaultStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import type { FileNode } from '../../types/vault';
import { FileKindIcon } from '../sidebar/FileKindIcon';

interface CommandItem {
  id: string;
  title: string;
  subtitle?: string;
  searchTerms?: string;
  category: 'command' | 'file';
  fileNode?: FileNode;
  icon: React.ReactNode;
  run: (split?: boolean) => void | Promise<void>;
}

export function CommandPalette() {
  const { t, lang, toggleLanguage } = useTranslation();
  const open = useUiStore((s) => s.commandPaletteOpen);
  const closeCommandPalette = useUiStore((s) => s.closeCommandPalette);
  const openTemplateModal = useUiStore((s) => s.openTemplateModal);
  const openSettingsModal = useUiStore((s) => s.openSettingsModal);
  const openPrompt = useUiStore((s) => s.openPrompt);
  const toggleRightPanel = useUiStore((s) => s.toggleRightPanel);
  const toggleSidebarCollapsed = useUiStore((s) => s.toggleSidebarCollapsed);
  const toggleFocusMode = useUiStore((s) => s.toggleFocusMode);
  const showToast = useUiStore((s) => s.showToast);
  const openSearch = useSearchStore((s) => s.openSearch);
  const vaultTags = useTagStore((s) => s.tags);
  const openTagFilter = useTagStore((s) => s.openTagFilter);

  const flatFiles = useVaultStore((s) => s.flatFiles);
  const flatItems = useVaultStore((s) => s.flatItems);
  const createNote = useVaultStore((s) => s.createNote);
  const createCanvas = useVaultStore((s) => s.createCanvas);
  const openOrCreateDailyNote = useVaultStore((s) => s.openOrCreateDailyNote);
  const selectVault = useVaultStore((s) => s.selectVault);
  const expandFolder = useVaultStore((s) => s.expandFolder);

  const openFile = useWorkspaceStore((s) => s.openFile);
  const openInOppositePane = useWorkspaceStore((s) => s.openInOppositePane);
  const openGraphView = useWorkspaceStore((s) => s.openGraphView);
  const toggleSplit = useWorkspaceStore((s) => s.toggleSplit);

  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const items = useMemo<CommandItem[]>(() => {
    const commands: CommandItem[] = [
      {
        id: 'cmd-new-note',
        title: t('cmd.newNoteTitle'),
        subtitle: t('cmd.newNoteSub'),
        searchTerms: 'buat catatan baru create new note',
        category: 'command',
        icon: <FilePlus2 className="h-4 w-4 text-sky-500" />,
        run: () => {
          closeCommandPalette();
          openPrompt({
            mode: 'input',
            title: t('context.newNoteTitle'),
            placeholder: t('context.noteTitlePlaceholder'),
            confirmLabel: t('common.create'),
            onConfirm: async (val) => {
              const p = await createNote(val);
              openFile(p, 'note');
            },
          });
        },
      },
      {
        id: 'cmd-new-canvas',
        title: t('cmd.newCanvasTitle'),
        subtitle: t('cmd.newCanvasSub'),
        searchTerms: 'buat canvas baru excalidraw whiteboard create new',
        category: 'command',
        icon: <Shapes className="h-4 w-4 text-violet-500" />,
        run: () => {
          closeCommandPalette();
          openPrompt({
            mode: 'input',
            title: t('context.newCanvasTitle'),
            placeholder: t('context.canvasPlaceholder'),
            confirmLabel: t('context.createCanvasBtn'),
            onConfirm: async (val) => {
              const p = await createCanvas(val);
              openFile(p, 'canvas');
            },
          });
        },
      },
      {
        id: 'cmd-daily-note',
        title: t('cmd.dailyNoteTitle'),
        subtitle: t('cmd.dailyNoteSub'),
        searchTerms: 'buka daily note hari ini today',
        category: 'command',
        icon: <CalendarDays className="h-4 w-4 text-emerald-500" />,
        run: async () => {
          closeCommandPalette();
          await openOrCreateDailyNote();
        },
      },
      {
        id: 'cmd-template',
        title: t('cmd.templateTitle'),
        subtitle: t('cmd.templateSub'),
        searchTerms: 'buat halaman template create page from',
        category: 'command',
        icon: <LayoutTemplate className="h-4 w-4 text-violet-500" />,
        run: () => {
          closeCommandPalette();
          openTemplateModal('');
        },
      },
      {
        id: 'cmd-graph',
        title: t('cmd.graphTitle'),
        subtitle: t('cmd.graphSub'),
        searchTerms: 'buka graph view open graf wikilink',
        category: 'command',
        icon: <Network className="h-4 w-4 text-sky-500" />,
        run: () => {
          closeCommandPalette();
          openGraphView();
        },
      },
      {
        id: 'cmd-split',
        title: t('cmd.splitTitle'),
        subtitle: t('cmd.splitSub'),
        searchTerms: 'toggle split view panel ganda',
        category: 'command',
        icon: <Columns2 className="h-4 w-4 text-[var(--text-secondary)]" />,
        run: () => {
          closeCommandPalette();
          toggleSplit();
        },
      },
      {
        id: 'cmd-toggle-sidebar',
        title: t('cmd.sidebarTitle'),
        subtitle: t('cmd.sidebarSub'),
        searchTerms: 'toggle sidebar kiri left collapse minimize',
        category: 'command',
        icon: <PanelLeft className="h-4 w-4 text-[var(--accent)]" />,
        run: () => {
          closeCommandPalette();
          toggleSidebarCollapsed();
        },
      },
      {
        id: 'cmd-search-vault',
        title: t('cmd.searchVaultTitle'),
        subtitle: t('cmd.searchVaultSub'),
        searchTerms: 'cari semua vault search all full-text',
        category: 'command',
        icon: <Search className="h-4 w-4 text-[var(--accent)]" />,
        run: () => {
          closeCommandPalette();
          openSearch('vault');
        },
      },
      {
        id: 'cmd-toggle-outline',
        title: t('cmd.outlineTitle'),
        subtitle: t('cmd.outlineSub'),
        searchTerms: 'toggle panel outline backlinks kanan right',
        category: 'command',
        icon: <ListTree className="h-4 w-4 text-[var(--accent)]" />,
        run: () => {
          closeCommandPalette();
          toggleRightPanel();
        },
      },
      {
        id: 'cmd-focus-mode',
        title: t('cmd.focusTitle'),
        subtitle: t('cmd.focusSub'),
        searchTerms: 'toggle focus mode zen menulis',
        category: 'command',
        icon: <Maximize2 className="h-4 w-4 text-[var(--accent)]" />,
        run: () => {
          closeCommandPalette();
          toggleFocusMode();
        },
      },
      {
        id: 'cmd-quick-capture',
        title: t('cmd.quickCaptureTitle'),
        subtitle: t('cmd.quickCaptureSub'),
        searchTerms: 'buka quick capture inbox daily note',
        category: 'command',
        icon: <Zap className="h-4 w-4 text-amber-500" />,
        run: async () => {
          closeCommandPalette();
          await window.nobsidian.quickCapture.open();
        },
      },
      {
        id: 'cmd-toggle-language',
        title: t('cmd.toggleLangTitle'),
        subtitle: t('cmd.toggleLangSub'),
        searchTerms: 'ganti bahasa switch language indonesia english id en',
        category: 'command',
        icon: <Languages className="h-4 w-4 text-sky-500" />,
        run: () => {
          const next = toggleLanguage();
          closeCommandPalette();
          showToast(
            next === 'en'
              ? 'Language switched to English.'
              : 'Bahasa diubah ke Bahasa Indonesia.',
            'info',
          );
        },
      },
      {
        id: 'cmd-settings-general',
        title: t('cmd.settingsTitle'),
        subtitle: t('cmd.settingsSub'),
        searchTerms: 'pengaturan umum general settings bahasa language versi version',
        category: 'command',
        icon: <Globe className="h-4 w-4 text-sky-500" />,
        run: () => {
          closeCommandPalette();
          openSettingsModal('general');
        },
      },
      {
        id: 'cmd-css-snippets',
        title: t('cmd.snippetsTitle'),
        subtitle: t('cmd.snippetsSub'),
        searchTerms: 'pengaturan settings css snippets _snippets',
        category: 'command',
        icon: <Palette className="h-4 w-4 text-violet-500" />,
        run: () => {
          closeCommandPalette();
          openSettingsModal('snippets');
        },
      },
      {
        id: 'cmd-export-pdf',
        title: t('cmd.exportPdfTitle'),
        subtitle: t('cmd.exportPdfSub'),
        searchTerms: 'export catatan note pdf cetak print',
        category: 'command',
        icon: <FileText className="h-4 w-4 text-rose-500" />,
        run: () => {
          closeCommandPalette();
          const ws = useWorkspaceStore.getState();
          const activeView = ws.panes[ws.activePane];
          if (activeView.type === 'file' && activeView.kind === 'note') {
            void exportNoteFile('pdf', activeView.path);
          } else {
            showToast(t('cmd.exportNeedNote'), 'info');
          }
        },
      },
      {
        id: 'cmd-export-md',
        title: t('cmd.exportMdTitle'),
        subtitle: t('cmd.exportMdSub'),
        searchTerms: 'export catatan note markdown md',
        category: 'command',
        icon: <FileCode2 className="h-4 w-4 text-sky-500" />,
        run: () => {
          closeCommandPalette();
          const ws = useWorkspaceStore.getState();
          const activeView = ws.panes[ws.activePane];
          if (activeView.type === 'file' && activeView.kind === 'note') {
            void exportNoteFile('md', activeView.path);
          } else {
            showToast(t('cmd.exportNeedNote'), 'info');
          }
        },
      },
      {
        id: 'cmd-theme',
        title:
          theme === 'dark' ? t('cmd.switchToLight') : t('cmd.switchToDark'),
        subtitle: t('cmd.themeSub'),
        searchTerms: 'ganti tema theme light dark mode',
        category: 'command',
        icon:
          theme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-indigo-500" />
          ),
        run: () => {
          toggleTheme();
          closeCommandPalette();
        },
      },
      {
        id: 'cmd-settings',
        title: t('cmd.gcalTitle'),
        subtitle: t('cmd.gcalSub'),
        searchTerms: 'pengaturan settings google calendar oauth sync',
        category: 'command',
        icon: <Settings className="h-4 w-4 text-emerald-500" />,
        run: () => {
          closeCommandPalette();
          openSettingsModal('gcal');
        },
      },
      {
        id: 'cmd-vault',
        title: t('cmd.changeVaultTitle'),
        subtitle: t('cmd.changeVaultSub'),
        searchTerms: 'ganti folder vault switch directory',
        category: 'command',
        icon: <FolderGit2 className="h-4 w-4 text-amber-500" />,
        run: async () => {
          closeCommandPalette();
          await selectVault();
        },
      },
    ];

    const fileItems: CommandItem[] = [
      ...flatFiles.map((node) => ({
        id: `file-${node.path}`,
        title:
          node.kind === 'note' || node.kind === 'canvas'
            ? stripKnownExtension(node.name)
            : node.name,
        subtitle: node.path,
        category: 'file' as const,
        fileNode: node,
        icon: <FileKindIcon kind={node.kind} className="h-4 w-4" />,
        run: (split = false) => {
          closeCommandPalette();
          if (split) {
            openInOppositePane(node.path, node.kind);
          } else {
            openFile(node.path, node.kind);
          }
        },
      })),
      ...flatItems
        .filter((i) => i.kind === 'folder')
        .map((folder) => ({
          id: `folder-${folder.path}`,
          title: folder.name,
          subtitle: `Folder — ${folder.path}`,
          category: 'file' as const,
          fileNode: folder,
          icon: <FileKindIcon kind="folder" className="h-4 w-4" />,
          run: () => {
            expandFolder(folder.path);
            closeCommandPalette();
          },
        })),
    ];

    const q = query.trim().toLowerCase();

    if (q.startsWith('#')) {
      const tagNeedle = q.slice(1);
      const matchedTagItems: CommandItem[] = [];
      for (const entry of vaultTags) {
        if (!tagNeedle || entry.tag.includes(tagNeedle)) {
          matchedTagItems.push({
            id: `tag-${entry.tag}`,
            title: `#${entry.tag}`,
            subtitle: t('cmd.filterTagSub', { count: entry.count }),
            category: 'command',
            icon: <Hash className="h-4 w-4 text-[var(--accent)]" />,
            run: () => {
              closeCommandPalette();
              openTagFilter(entry.tag);
            },
          });
          for (const n of entry.notes) {
            matchedTagItems.push({
              id: `tag-note-${entry.tag}-${n.path}`,
              title: n.title,
              subtitle: `#${entry.tag} • ${n.path}`,
              category: 'file',
              fileNode: {
                name: n.path.split('/').pop() || n.path,
                path: n.path,
                kind: 'note',
              },
              icon: <FileText className="h-4 w-4 text-sky-500" />,
              run: (split = false) => {
                closeCommandPalette();
                if (split) {
                  openInOppositePane(n.path, 'note');
                } else {
                  openFile(n.path, 'note');
                }
              },
            });
          }
        }
      }
      return matchedTagItems;
    }

    if (!q) {
      return [...commands, ...fileItems.slice(0, 12)];
    }

    const filteredCommands = commands.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        (c.subtitle && c.subtitle.toLowerCase().includes(q)) ||
        (c.searchTerms && c.searchTerms.includes(q)),
    );
    const filteredFiles = fileItems.filter(
      (f) =>
        f.title.toLowerCase().includes(q) ||
        (f.subtitle && f.subtitle.toLowerCase().includes(q)),
    );

    return [...filteredFiles, ...filteredCommands];
  }, [
    query,
    lang,
    flatFiles,
    flatItems,
    theme,
    closeCommandPalette,
    openPrompt,
    createNote,
    createCanvas,
    openFile,
    openInOppositePane,
    openOrCreateDailyNote,
    openTemplateModal,
    openSettingsModal,
    openGraphView,
    toggleSplit,
    toggleSidebarCollapsed,
    toggleRightPanel,
    toggleFocusMode,
    openSearch,
    vaultTags,
    openTagFilter,
    showToast,
    toggleTheme,
    toggleLanguage,
    selectVault,
    expandFolder,
  ]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeCommandPalette();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        items.length ? (prev - 1 + items.length) % items.length : 0,
      );
      return;
    }
    if (e.key === 'Enter' && items[selectedIndex]) {
      e.preventDefault();
      void items[selectedIndex].run(e.shiftKey);
    }
  };

  return (
    <div
      className="nobsidian-animate-backdrop fixed inset-0 z-50 flex items-start justify-center bg-black/50 pt-[14vh] px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeCommandPalette();
      }}
    >
      <div
        onKeyDown={handleKeyDown}
        className="nobsidian-animate-pop w-full max-w-xl overflow-hidden rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-2xl"
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--text-muted)]" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('cmd.searchPlaceholder')}
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
          />
          <kbd className="rounded bg-[var(--bg-secondary)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              {t('cmd.noResults')}
            </div>
          ) : (
            items.map((item, idx) => {
              const active = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => void item.run(false)}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                    active
                      ? 'bg-[var(--bg-active)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <span className="shrink-0">{item.icon}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-[var(--text-primary)]">
                      {item.title}
                    </div>
                    {item.subtitle && (
                      <div className="truncate text-[11px] text-[var(--text-muted)]">
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                  {item.fileNode && item.fileNode.kind !== 'folder' && (
                    <button
                      type="button"
                      title={t('search.splitTooltip')}
                      onClick={(e) => {
                        e.stopPropagation();
                        void item.run(true);
                      }}
                      className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                    >
                      <Columns2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-1.5 text-[11px] text-[var(--text-muted)]">
          <span>{t('cmd.footerLeft')}</span>
          <span>{t('cmd.footerRight')}</span>
        </div>
      </div>
    </div>
  );
}
