import {
  CalendarDays,
  Columns2,
  FilePlus2,
  GripVertical,
  ListTree,
  Maximize2,
  Network,
  PanelLeftOpen,
  Search,
  X,
} from 'lucide-react';
import {
  clearActiveDrag,
  DRAG_MIME_FILE,
  type DraggedFilePayload,
  setActiveDrag,
} from '../../lib/dragTypes';
import { stripKnownExtension } from '../../lib/vaultUrl';
import { useTranslation } from '../../store/useLanguageStore';
import { useUiStore } from '../../store/useUiStore';
import { useVaultStore } from '../../store/useVaultStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import type { PaneId } from '../../types/workspace';
import { NoteEditor } from '../editor/NoteEditor';
import { GraphView } from '../graph/GraphView';
import { FileKindIcon } from '../sidebar/FileKindIcon';
import { CanvasViewer } from '../viewers/CanvasViewer';
import { ImageViewer } from '../viewers/ImageViewer';
import { PdfViewer } from '../viewers/PdfViewer';
import { ErrorBoundary } from './ErrorBoundary';
import { PomodoroWidget } from './PomodoroWidget';

interface PaneContainerProps {
  paneId: PaneId;
}

export function PaneContainer({ paneId }: PaneContainerProps) {
  const { t } = useTranslation();
  const view = useWorkspaceStore((s) => s.panes[paneId]);
  const activePane = useWorkspaceStore((s) => s.activePane);
  const splitEnabled = useWorkspaceStore((s) => s.splitEnabled);
  const setActivePane = useWorkspaceStore((s) => s.setActivePane);
  const toggleSplit = useWorkspaceStore((s) => s.toggleSplit);
  const closeSplitPane = useWorkspaceStore((s) => s.closeSplitPane);
  const openFile = useWorkspaceStore((s) => s.openFile);
  const openGraphView = useWorkspaceStore((s) => s.openGraphView);

  const createNote = useVaultStore((s) => s.createNote);
  const openOrCreateDailyNote = useVaultStore((s) => s.openOrCreateDailyNote);
  const openCommandPalette = useUiStore((s) => s.openCommandPalette);
  const openPrompt = useUiStore((s) => s.openPrompt);
  const rightPanelOpen = useUiStore((s) => s.rightPanelOpen);
  const toggleRightPanel = useUiStore((s) => s.toggleRightPanel);
  const isSidebarCollapsed = useUiStore((s) => s.isSidebarCollapsed);
  const toggleSidebarCollapsed = useUiStore((s) => s.toggleSidebarCollapsed);
  const focusMode = useUiStore((s) => s.focusMode);
  const toggleFocusMode = useUiStore((s) => s.toggleFocusMode);

  const isActive = activePane === paneId;
  const isHeaderDraggable = view.type === 'file' || view.type === 'graph';

  const handleHeaderDragStart = (e: React.DragEvent) => {
    if (!isHeaderDraggable) return;
    let payload: DraggedFilePayload;
    if (view.type === 'graph') {
      payload = {
        viewType: 'graph',
        name: 'Graph View',
        sourcePaneId: paneId,
      };
    } else if (view.type === 'file') {
      const fileName = view.path.split('/').pop() || view.path;
      const displayName =
        view.kind === 'note' || view.kind === 'canvas'
          ? stripKnownExtension(fileName)
          : fileName;
      payload = {
        viewType: 'file',
        path: view.path,
        kind: view.kind,
        name: displayName,
        sourcePaneId: paneId,
      };
    } else {
      return;
    }

    e.stopPropagation();
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData(DRAG_MIME_FILE, JSON.stringify(payload));
    setActiveDrag({ file: payload, treeNode: null });
  };

  const titleColorClass =
    splitEnabled && !isActive
      ? 'text-[var(--text-secondary)]'
      : 'text-[var(--text-primary)]';

  const renderHeaderTitle = () => {
    if (view.type === 'graph') {
      return (
        <div
          draggable
          onDragStart={handleHeaderDragStart}
          onDragEnd={() => clearActiveDrag()}
          title={t('pane.dragHeaderTooltip')}
          className={`group/tab flex cursor-grab items-center gap-1.5 px-1.5 py-0.5 text-xs font-medium transition-colors hover:bg-[var(--bg-hover)] active:cursor-grabbing ${titleColorClass}`}
        >
          <GripVertical className="h-3 w-3 text-[var(--text-muted)] opacity-0 transition-opacity group-hover/tab:opacity-100" />
          <Network className="h-3.5 w-3.5 text-sky-500" />
          <span>Graph View</span>
        </div>
      );
    }
    if (view.type === 'file') {
      const segments = view.path.split('/');
      const fileName = segments[segments.length - 1] || view.path;
      const displayName =
        view.kind === 'note' || view.kind === 'canvas'
          ? stripKnownExtension(fileName)
          : fileName;
      return (
        <div
          draggable
          onDragStart={handleHeaderDragStart}
          onDragEnd={() => clearActiveDrag()}
          title={t('pane.dragTabTooltip')}
          className="group/tab flex min-w-0 cursor-grab items-center gap-1.5 px-1.5 py-0.5 text-xs transition-colors hover:bg-[var(--bg-hover)] active:cursor-grabbing"
        >
          <GripVertical className="h-3 w-3 shrink-0 text-[var(--text-muted)] opacity-0 transition-opacity group-hover/tab:opacity-100" />
          <FileKindIcon kind={view.kind} className="h-3.5 w-3.5 shrink-0" />
          <span className={`truncate font-medium ${titleColorClass}`}>
            {displayName}
          </span>
          {segments.length > 1 && (
            <span className="hidden truncate text-[11px] text-[var(--text-muted)] md:inline">
              ({segments.slice(0, -1).join('/')})
            </span>
          )}
        </div>
      );
    }
    return (
      <span
        className={`text-xs ${
          splitEnabled && isActive
            ? 'font-medium text-[var(--text-primary)]'
            : 'text-[var(--text-muted)]'
        }`}
      >
        {paneId === 'left' ? t('pane.primaryPanel') : t('pane.secondaryPanel')}
      </span>
    );
  };

  const renderBody = () => {
    if (view.type === 'graph') {
      return <GraphView />;
    }

    if (view.type === 'file') {
      switch (view.kind) {
        case 'note':
          return <NoteEditor key={view.path} filePath={view.path} paneId={paneId} />;
        case 'pdf':
          return <PdfViewer key={view.path} filePath={view.path} />;
        case 'image':
          return <ImageViewer key={view.path} filePath={view.path} />;
        case 'canvas':
          return <CanvasViewer key={view.path} filePath={view.path} />;
        default:
          return null;
      }
    }

    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center">
        <div className="max-w-sm">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            {splitEnabled ? t('pane.readyTitle') : t('pane.emptyTitle')}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            {t('pane.emptyHint')}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                openPrompt({
                  mode: 'input',
                  title: t('context.newNoteTitle'),
                  placeholder: t('context.noteTitlePlaceholder'),
                  confirmLabel: t('common.create'),
                  onConfirm: async (val) => {
                    const p = await createNote(val);
                    openFile(p, 'note', paneId);
                  },
                })
              }
              className="flex items-center justify-center gap-2 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              <FilePlus2 className="h-3.5 w-3.5 text-sky-500" />
              <span>{t('pane.newNoteBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => void openOrCreateDailyNote(paneId)}
              className="flex items-center justify-center gap-2 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              <CalendarDays className="h-3.5 w-3.5 text-emerald-500" />
              <span>{t('pane.dailyNoteBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => openGraphView(paneId)}
              className="flex items-center justify-center gap-2 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              <Network className="h-3.5 w-3.5 text-sky-500" />
              <span>{t('pane.graphViewBtn')}</span>
            </button>
            <button
              type="button"
              onClick={openCommandPalette}
              className="flex items-center justify-center gap-2 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              <Search className="h-3.5 w-3.5 text-violet-500" />
              <span>{t('pane.searchBtn')}</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <section
      onMouseDown={() => setActivePane(paneId)}
      className="flex h-full min-w-0 flex-1 flex-col overflow-hidden rounded-none bg-[var(--bg-primary)]"
    >
      {/* Pane Top Bar (animates closed smoothly in single-pane Focus Mode) */}
      <header
        aria-hidden={focusMode && !splitEnabled}
        className={`flex shrink-0 items-center justify-between gap-2 overflow-hidden bg-[var(--bg-secondary)]/70 px-2.5 transition-[height,opacity,border-color] duration-200 ease-[var(--ease-zen)] ${
          focusMode && !splitEnabled
            ? 'pointer-events-none h-0 border-t-0 border-b-0 opacity-0'
            : 'h-10 border-t-2 border-b border-b-[var(--border-subtle)] opacity-100'
        } ${
          splitEnabled && isActive
            ? 'border-t-[var(--accent)]'
            : 'border-t-transparent'
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          {paneId === 'left' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleSidebarCollapsed();
              }}
              title={t('sidebar.expandTooltip')}
              aria-label={t('sidebar.expandAria')}
              tabIndex={!focusMode && isSidebarCollapsed ? 0 : -1}
              className={`nobsidian-no-drag shrink-0 overflow-hidden rounded-none text-[var(--text-secondary)] transition-[width,opacity,transform,background-color,color] duration-200 ease-[var(--ease-zen)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] active:scale-90 ${
                !focusMode && isSidebarCollapsed
                  ? 'w-6 p-1 opacity-100 scale-100'
                  : 'pointer-events-none w-0 p-0 opacity-0 scale-90'
              }`}
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}
          {renderHeaderTitle()}
        </div>

        <div className="flex items-center gap-1">
          {(!splitEnabled || paneId === 'right') && <PomodoroWidget />}
          {(!splitEnabled || paneId === 'left') && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleSplit();
              }}
              title={
                splitEnabled
                  ? t('pane.splitCloseTooltip')
                  : t('pane.splitOpenTooltip')
              }
              className={`flex items-center gap-1 rounded-none px-2 py-1 text-xs transition-colors ${
                splitEnabled
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('common.splitShort')}</span>
            </button>
          )}
          {(!splitEnabled || paneId === 'right') && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFocusMode();
                }}
                title={t('pane.focusTooltip')}
                className={`flex items-center gap-1 rounded-none px-1.5 py-1 text-xs transition-colors ${
                  focusMode
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleRightPanel();
                }}
                title={
                  rightPanelOpen
                    ? t('pane.panelCloseTooltip')
                    : t('pane.panelOpenTooltip')
                }
                className={`flex items-center gap-1 rounded-none px-2 py-1 text-xs transition-colors ${
                  rightPanelOpen
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                <ListTree className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{t('pane.panelShort')}</span>
              </button>
            </>
          )}
          {splitEnabled && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                closeSplitPane(paneId);
              }}
              title={t('pane.closeThisPaneTooltip')}
              className="rounded-none p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* Pane Content */}
      <div className="min-h-0 flex-1 overflow-hidden">
        <ErrorBoundary
          key={view.type === 'file' ? `${paneId}-${view.path}` : `${paneId}-${view.type}`}
          title="Gagal Menampilkan Panel"
        >
          {renderBody()}
        </ErrorBoundary>
      </div>
    </section>
  );
}
