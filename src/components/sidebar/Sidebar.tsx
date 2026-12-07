import {
  CalendarDays,
  FilePlus2,
  FolderGit2,
  FolderPlus,
  LayoutTemplate,
  Moon,
  Network,
  PanelLeftClose,
  RefreshCw,
  Search,
  Settings,
  Shapes,
  Sun,
} from 'lucide-react';
import { useTranslation } from '../../store/useLanguageStore';
import { useThemeStore } from '../../store/useThemeStore';
import { useUiStore } from '../../store/useUiStore';
import { useVaultStore } from '../../store/useVaultStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { FileTree } from './FileTree';
import { SidebarShortcuts } from './SidebarShortcuts';
import { SidebarTags } from './SidebarTags';

interface SidebarProps {
  width: number;
}

export function Sidebar({ width }: SidebarProps) {
  const { t } = useTranslation();
  const vault = useVaultStore((s) => s.vault);
  const selectVault = useVaultStore((s) => s.selectVault);
  const refreshTree = useVaultStore((s) => s.refreshTree);
  const createNote = useVaultStore((s) => s.createNote);
  const createCanvas = useVaultStore((s) => s.createCanvas);
  const createFolder = useVaultStore((s) => s.createFolder);
  const openOrCreateDailyNote = useVaultStore((s) => s.openOrCreateDailyNote);

  const openFile = useWorkspaceStore((s) => s.openFile);
  const openGraphView = useWorkspaceStore((s) => s.openGraphView);

  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);

  const openCommandPalette = useUiStore((s) => s.openCommandPalette);
  const openTemplateModal = useUiStore((s) => s.openTemplateModal);
  const openSettingsModal = useUiStore((s) => s.openSettingsModal);
  const openPrompt = useUiStore((s) => s.openPrompt);
  const toggleSidebarCollapsed = useUiStore((s) => s.toggleSidebarCollapsed);

  const handleNewNote = () => {
    openPrompt({
      mode: 'input',
      title: t('context.newNoteTitle'),
      placeholder: t('context.noteTitlePlaceholder'),
      confirmLabel: t('context.createNoteBtn'),
      onConfirm: async (val) => {
        const relPath = await createNote(val);
        openFile(relPath, 'note');
      },
    });
  };

  const handleNewCanvas = () => {
    openPrompt({
      mode: 'input',
      title: t('context.newCanvasTitle'),
      placeholder: t('context.canvasPlaceholder'),
      confirmLabel: t('context.createCanvasBtn'),
      onConfirm: async (val) => {
        const relPath = await createCanvas(val);
        openFile(relPath, 'canvas');
      },
    });
  };

  const handleNewFolder = () => {
    openPrompt({
      mode: 'input',
      title: t('context.newFolderTitle'),
      placeholder: t('context.folderPlaceholder'),
      confirmLabel: t('context.createFolderBtn'),
      onConfirm: async (val) => {
        await createFolder(val);
      },
    });
  };

  return (
    <aside
      style={{ width }}
      className="flex h-full shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)] select-none"
    >
      {/* Vault header with top-left collapse button */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-2.5 py-2.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            title={t('sidebar.collapseTooltip')}
            aria-label={t('sidebar.collapseAria')}
            className="nobsidian-no-drag shrink-0 rounded-none p-1 text-[var(--text-secondary)] transition-[background-color,color,transform] duration-150 hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] active:scale-90"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-[var(--text-primary)]">
              {vault?.name || 'Nobsidian'}
            </div>
            <div
              title={vault?.path}
              className="truncate text-[11px] text-[var(--text-muted)]"
            >
              {vault?.path}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void refreshTree()}
            title={t('sidebar.refreshVault')}
            className="rounded-none p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void selectVault()}
            title={t('sidebar.switchVault')}
            className="flex items-center gap-1 rounded-none px-2 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <FolderGit2 className="h-3.5 w-3.5" />
            <span>{t('sidebar.switchShort')}</span>
          </button>
        </div>
      </div>

      {/* Search / Command Palette trigger */}
      <div className="px-2.5 pt-2.5">
        <button
          type="button"
          onClick={openCommandPalette}
          className="flex w-full items-center justify-between rounded-none border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)]"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5" />
            <span>{t('sidebar.searchPlaceholder')}</span>
          </span>
          <kbd className="rounded-none bg-[var(--bg-secondary)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
            Ctrl+K
          </kbd>
        </button>
      </div>

      {/* Primary quick actions */}
      <div className="space-y-0.5 border-b border-[var(--border-subtle)] px-2 py-2">
        <button
          type="button"
          onClick={() => void openOrCreateDailyNote()}
          className="flex w-full items-center gap-2 rounded-none px-2 py-1.5 text-left text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        >
          <CalendarDays className="h-4 w-4 text-emerald-500" />
          <span>{t('sidebar.dailyNote')}</span>
        </button>
        <button
          type="button"
          onClick={() => openTemplateModal('')}
          className="flex w-full items-center gap-2 rounded-none px-2 py-1.5 text-left text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        >
          <LayoutTemplate className="h-4 w-4 text-violet-500" />
          <span>{t('sidebar.fromTemplate')}</span>
        </button>
        <button
          type="button"
          onClick={() => openGraphView()}
          className="flex w-full items-center gap-2 rounded-none px-2 py-1.5 text-left text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        >
          <Network className="h-4 w-4 text-sky-500" />
          <span>{t('sidebar.graphView')}</span>
        </button>
      </div>

      {/* Collapsible Shortcuts Cheat Sheet */}
      <SidebarShortcuts />

      {/* Explorer section header */}
      <div className="flex items-center justify-between px-3 pt-2.5 pb-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {t('sidebar.explorer')}
        </span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={handleNewNote}
            title={t('sidebar.newNote')}
            className="rounded-none p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleNewCanvas}
            title={t('sidebar.newCanvas')}
            className="rounded-none p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <Shapes className="h-3.5 w-3.5 text-violet-500" />
          </button>
          <button
            type="button"
            onClick={handleNewFolder}
            title={t('sidebar.newFolder')}
            className="rounded-none p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <FolderPlus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Recursive physical folder tree */}
      <FileTree />

      {/* Collapsible #tags browser */}
      <SidebarTags />

      {/* Footer theme toggle & settings */}
      <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-3 py-2">
        <button
          type="button"
          onClick={toggleTheme}
          className="flex items-center gap-2 rounded-none px-2 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-400" />
              <span>{t('sidebar.lightMode')}</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-indigo-500" />
              <span>{t('sidebar.darkMode')}</span>
            </>
          )}
        </button>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openSettingsModal('general')}
            title={t('sidebar.settingsTooltip')}
            className="rounded-none p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
          <span className="font-mono text-[10px] text-[var(--text-muted)]">v1.1.0</span>
        </div>
      </div>
    </aside>
  );
}
