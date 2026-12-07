import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Columns2,
  Minimize2,
  PanelRightClose,
} from 'lucide-react';
import {
  clearActiveDrag,
  type DraggedFilePayload,
  getActiveDrag,
  hasFileDragType,
  parseDraggedFile,
} from '../../lib/dragTypes';
import { usePomodoroStore } from '../../store/usePomodoroStore';
import { useTranslation } from '../../store/useLanguageStore';
import { useSearchStore } from '../../store/useSearchStore';
import { useSnippetStore } from '../../store/useSnippetStore';
import { useTagStore } from '../../store/useTagStore';
import { useUiStore } from '../../store/useUiStore';
import { useVaultStore } from '../../store/useVaultStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import type { PaneView } from '../../types/workspace';
import { CommandPalette } from '../modals/CommandPalette';
import { PromptModal } from '../modals/PromptModal';
import { SettingsModal } from '../modals/SettingsModal';
import { TemplatePickerModal } from '../modals/TemplatePickerModal';
import { SearchOverlay } from '../search/SearchOverlay';
import { ContextMenu } from '../sidebar/ContextMenu';
import { Sidebar } from '../sidebar/Sidebar';
import { PaneContainer } from './PaneContainer';
import { PomodoroWidget } from './PomodoroWidget';
import { RightPanel } from './RightPanel';

type SplitDropZone =
  | 'split-left'
  | 'split-right'
  | 'replace-left'
  | 'replace-right'
  | 'swap';

function payloadToView(payload: DraggedFilePayload): PaneView {
  if (payload.viewType === 'graph') {
    return { type: 'graph' };
  }
  return {
    type: 'file',
    path: payload.path,
    kind: payload.kind,
  };
}

export function AppShell() {
  const { t } = useTranslation();
  const splitEnabled = useWorkspaceStore((s) => s.splitEnabled);
  const splitRatio = useWorkspaceStore((s) => s.splitRatio);
  const setSplitRatio = useWorkspaceStore((s) => s.setSplitRatio);
  const toggleSplit = useWorkspaceStore((s) => s.toggleSplit);
  const swapPanes = useWorkspaceStore((s) => s.swapPanes);
  const closeSplitPane = useWorkspaceStore((s) => s.closeSplitPane);
  const openViewInPane = useWorkspaceStore((s) => s.openViewInPane);
  const openSplitLeft = useWorkspaceStore((s) => s.openSplitLeft);
  const openSplitRight = useWorkspaceStore((s) => s.openSplitRight);

  const toggleCommandPalette = useUiStore((s) => s.toggleCommandPalette);
  const rightPanelOpen = useUiStore((s) => s.rightPanelOpen);
  const isSidebarCollapsed = useUiStore((s) => s.isSidebarCollapsed);
  const toggleSidebarCollapsed = useUiStore((s) => s.toggleSidebarCollapsed);
  const focusMode = useUiStore((s) => s.focusMode);
  const toggleFocusMode = useUiStore((s) => s.toggleFocusMode);
  const exitFocusMode = useUiStore((s) => s.exitFocusMode);
  const toast = useUiStore((s) => s.toast);
  const openSearch = useSearchStore((s) => s.openSearch);

  const vault = useVaultStore((s) => s.vault);
  const refreshTree = useVaultStore((s) => s.refreshTree);
  const notifyExternalNoteUpdate = useVaultStore(
    (s) => s.notifyExternalNoteUpdate,
  );
  const loadTags = useTagStore((s) => s.loadTags);
  const loadSnippets = useSnippetStore((s) => s.loadSnippets);
  const pomodoroRunning = usePomodoroStore((s) => s.running);

  const [sidebarWidth, setSidebarWidth] = useState(268);
  const [rightPanelWidth, setRightPanelWidth] = useState(248);
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);
  const [isResizingRightPanel, setIsResizingRightPanel] = useState(false);
  const [isResizingSplit, setIsResizingSplit] = useState(false);
  const [keepRightMounted, setKeepRightMounted] = useState(splitEnabled);
  const [dropZone, setDropZone] = useState<SplitDropZone | null>(null);
  const [dragLabel, setDragLabel] = useState<string>('');
  const mainRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (splitEnabled) {
      setKeepRightMounted(true);
      return;
    }
    const timer = window.setTimeout(() => setKeepRightMounted(false), 220);
    return () => window.clearTimeout(timer);
  }, [splitEnabled]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        e.stopPropagation();
        openSearch('vault');
      } else if (
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === 'z'
      ) {
        e.preventDefault();
        e.stopPropagation();
        toggleFocusMode();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        toggleCommandPalette();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        (e.key === '\\' || e.key === '|' || e.code === 'Backslash')
      ) {
        e.preventDefault();
        e.stopPropagation();
        toggleSplit();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        !e.shiftKey &&
        (e.key === '\\' || e.code === 'Backslash')
      ) {
        e.preventDefault();
        e.stopPropagation();
        toggleSidebarCollapsed();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [
    openSearch,
    toggleFocusMode,
    toggleCommandPalette,
    toggleSidebarCollapsed,
    toggleSplit,
  ]);

  useEffect(() => {
    if (!pomodoroRunning) return;
    const id = window.setInterval(() => {
      usePomodoroStore.getState().tick();
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomodoroRunning]);

  useEffect(() => {
    if (!vault) return;
    void loadSnippets();
    const unsubSnippets = window.nobsidian.snippets.onChanged(() => {
      void loadSnippets();
    });
    const unsubExternal = window.nobsidian.onNoteExternallyUpdated(
      ({ relPath }) => {
        notifyExternalNoteUpdate(relPath);
        void refreshTree();
        void loadTags();
      },
    );
    return () => {
      unsubSnippets();
      unsubExternal();
    };
  }, [vault, loadSnippets, notifyExternalNoteUpdate, refreshTree, loadTags]);

  useEffect(() => {
    const clearOverlay = () => {
      setDropZone(null);
      setDragLabel('');
      clearActiveDrag();
    };
    window.addEventListener('dragend', clearOverlay);
    window.addEventListener('drop', clearOverlay);
    return () => {
      window.removeEventListener('dragend', clearOverlay);
      window.removeEventListener('drop', clearOverlay);
    };
  }, []);

  const startSidebarResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = sidebarWidth;
    setIsResizingSidebar(true);

    const onMove = (ev: MouseEvent) => {
      const next = Math.min(440, Math.max(200, startWidth + (ev.clientX - startX)));
      setSidebarWidth(next);
    };
    const onUp = () => {
      setIsResizingSidebar(false);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startRightPanelResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = rightPanelWidth;
    setIsResizingRightPanel(true);

    const onMove = (ev: MouseEvent) => {
      const next = Math.min(380, Math.max(200, startWidth - (ev.clientX - startX)));
      setRightPanelWidth(next);
    };
    const onUp = () => {
      setIsResizingRightPanel(false);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startSplitResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const container = mainRef.current;
    if (!container) return;
    setIsResizingSplit(true);

    const onMove = (ev: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      setSplitRatio((ev.clientX - rect.left) / rect.width);
    };
    const onUp = () => {
      setIsResizingSplit(false);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const computeDropZone = (
    clientX: number,
    activeFileDrag: DraggedFilePayload | null,
  ): SplitDropZone | null => {
    const container = mainRef.current;
    if (!container) return null;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0) return null;

    const relX = (clientX - rect.left) / rect.width;

    if (!splitEnabled) {
      if (activeFileDrag?.sourcePaneId) {
        return null;
      }
      if (relX <= 0.28) return 'split-left';
      if (relX >= 0.72) return 'split-right';
      return 'replace-left';
    }

    const isLeftSide = relX < splitRatio;
    if (activeFileDrag?.sourcePaneId) {
      if (
        (activeFileDrag.sourcePaneId === 'left' && !isLeftSide) ||
        (activeFileDrag.sourcePaneId === 'right' && isLeftSide)
      ) {
        return 'swap';
      }
      return null;
    }

    return isLeftSide ? 'replace-left' : 'replace-right';
  };

  const handleWorkspaceDragOver = (e: React.DragEvent) => {
    if (!hasFileDragType(e)) return;
    const activeFile = getActiveDrag().file;
    const zone = computeDropZone(e.clientX, activeFile);
    if (!zone) {
      setDropZone(null);
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    setDropZone(zone);
    setDragLabel(activeFile?.name || '');
  };

  const handleWorkspaceDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDropZone(null);
      setDragLabel('');
    }
  };

  const handleWorkspaceDrop = (e: React.DragEvent) => {
    if (!hasFileDragType(e)) return;
    const payload = parseDraggedFile(e);
    const zone = computeDropZone(e.clientX, payload);
    setDropZone(null);
    setDragLabel('');
    clearActiveDrag();

    if (!payload || !zone) return;
    e.preventDefault();
    e.stopPropagation();

    const view = payloadToView(payload);
    switch (zone) {
      case 'split-left':
        openSplitLeft(view);
        break;
      case 'split-right':
        openSplitRight(view);
        break;
      case 'replace-left':
        openViewInPane(view, 'left');
        break;
      case 'replace-right':
        openViewInPane(view, 'right');
        break;
      case 'swap':
        swapPanes();
        break;
    }
  };

  const getOverlayStyle = (): React.CSSProperties => {
    if (dropZone === 'split-left') {
      return {
        top: 0,
        bottom: 0,
        left: 0,
        right: '50%',
      };
    }
    if (dropZone === 'split-right') {
      return {
        top: 0,
        bottom: 0,
        left: '50%',
        right: 0,
      };
    }
    if (dropZone === 'replace-left') {
      return {
        top: 0,
        bottom: 0,
        left: 0,
        right: splitEnabled ? `${(1 - splitRatio) * 100}%` : 0,
      };
    }
    if (dropZone === 'replace-right') {
      return {
        top: 0,
        bottom: 0,
        left: `${splitRatio * 100}%`,
        right: 0,
      };
    }
    if (dropZone === 'swap') {
      const source = getActiveDrag().file?.sourcePaneId;
      if (source === 'left') {
        return {
          top: 0,
          bottom: 0,
          left: `${splitRatio * 100}%`,
          right: 0,
        };
      }
      return {
        top: 0,
        bottom: 0,
        left: 0,
        right: `${(1 - splitRatio) * 100}%`,
      };
    }
    return {};
  };

  const getOverlayCaption = (): string => {
    switch (dropZone) {
      case 'split-left':
        return `${t('appShell.dropSplitLeft')}${dragLabel ? ` — ${dragLabel}` : ''}`;
      case 'split-right':
        return `${t('appShell.dropSplitRight')}${dragLabel ? ` — ${dragLabel}` : ''}`;
      case 'swap':
        return t('appShell.dropSwap');
      case 'replace-left':
      case 'replace-right':
        return `${t('appShell.dropReplace')}${dragLabel ? ` — ${dragLabel}` : ''}`;
      default:
        return '';
    }
  };

  const sidebarVisible = !focusMode && !isSidebarCollapsed;
  const rightVisible = !focusMode && rightPanelOpen;

  return (
    <div className="relative flex h-full w-full overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)]">
      {/* Animated Left Sidebar container (inner fixed width prevents text wrap/jump) */}
      <div
        style={{ width: sidebarVisible ? sidebarWidth : 0 }}
        aria-hidden={!sidebarVisible}
        className={`relative h-full shrink-0 overflow-hidden ${
          isResizingSidebar ? 'transition-none' : 'nobsidian-panel-transition'
        } ${sidebarVisible ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      >
        <div style={{ width: sidebarWidth, minWidth: sidebarWidth }} className="h-full">
          <Sidebar width={sidebarWidth} />
        </div>
      </div>

      {/* Flush sidebar resizer */}
      {sidebarVisible && (
        <div
          onMouseDown={startSidebarResize}
          className="z-10 -ml-[2px] w-1 shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-[var(--accent)]/60"
        />
      )}

      {/* Top-edge hover reveal controls in Focus Mode */}
      {focusMode && (
        <div className="group fixed left-1/2 top-0 z-40 flex h-8 -translate-x-1/2 items-start justify-center px-12">
          <div className="flex -translate-y-1 items-center gap-2 rounded-none border border-t-0 border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs opacity-0 shadow-md transition-[opacity,transform] duration-200 ease-[var(--ease-zen)] group-hover:translate-y-0 group-hover:opacity-100">
            <PomodoroWidget />
            <button
              type="button"
              onClick={exitFocusMode}
              className="inline-flex items-center gap-1.5 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              <Minimize2 className="h-3 w-3 text-[var(--accent)]" />
              <span>{t('appShell.exitFocusMode')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Edge-to-edge main single or split area */}
      <main
        ref={mainRef}
        onDragOver={handleWorkspaceDragOver}
        onDragLeave={handleWorkspaceDragLeave}
        onDrop={handleWorkspaceDrop}
        className="relative flex min-w-0 flex-1 overflow-hidden bg-[var(--bg-primary)]"
      >
        <div className="flex h-full w-full min-w-0 items-stretch overflow-hidden">
          <div
            style={{ width: splitEnabled ? `${splitRatio * 100}%` : '100%' }}
            className={`flex h-full min-w-0 shrink-0 overflow-hidden ${
              isResizingSplit
                ? 'transition-none'
                : 'transition-[width] duration-200 ease-[var(--ease-zen)]'
            }`}
          >
            <PaneContainer paneId="left" />
          </div>

          {keepRightMounted && (
            <>
              {/* Straight 1px split divider with hover Swap / Unsplit actions */}
              <div
                onMouseDown={startSplitResize}
                className={`group relative z-20 shrink-0 cursor-col-resize select-none bg-[var(--border-subtle)] hover:bg-[var(--accent)] ${
                  isResizingSplit
                    ? 'transition-none'
                    : 'transition-[width,opacity,background-color] duration-200 ease-[var(--ease-zen)]'
                } ${splitEnabled ? 'w-px opacity-100' : 'pointer-events-none w-0 opacity-0'}`}
              >
                <div className="absolute inset-y-0 -left-1.5 -right-1.5 cursor-col-resize" />

                <div
                  onMouseDown={(e) => e.stopPropagation()}
                  className="pointer-events-none absolute left-1/2 top-1/2 z-30 flex -translate-x-1/2 -translate-y-1/2 scale-95 flex-col gap-1 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 opacity-0 shadow-md transition-[opacity,transform] duration-150 ease-[var(--ease-zen)] group-hover:pointer-events-auto group-hover:scale-100 group-hover:opacity-100"
                >
                  <button
                    type="button"
                    onClick={() => swapPanes()}
                    title={t('appShell.swapPanesTooltip')}
                    className="rounded-none p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => closeSplitPane('right')}
                    title={t('appShell.unsplitTooltip')}
                    className="rounded-none p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-rose-500/10 hover:text-rose-500"
                  >
                    <PanelRightClose className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div
                aria-hidden={!splitEnabled}
                className={`flex h-full min-w-0 flex-1 overflow-hidden ${
                  isResizingSplit
                    ? 'transition-none'
                    : 'transition-opacity duration-200 ease-[var(--ease-zen)]'
                } ${splitEnabled ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
              >
                <PaneContainer paneId="right" />
              </div>
            </>
          )}
        </div>

        {/* Edge-to-edge Drag-to-Split drop preview (rounded-none, zero blur) */}
        {dropZone && (
          <div
            style={getOverlayStyle()}
            className="nobsidian-animate-backdrop pointer-events-none absolute z-40 flex items-center justify-center rounded-none border-2 border-[var(--accent)]/85 bg-[var(--accent)]/12 transition-[top,bottom,left,right,opacity] duration-150 ease-[var(--ease-zen)]"
          >
            <div className="nobsidian-animate-pop flex items-center gap-2 rounded-none border border-[var(--accent)]/50 bg-[var(--bg-elevated)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] shadow-lg">
              {dropZone === 'swap' ? (
                <ArrowLeftRight className="h-3.5 w-3.5 text-[var(--accent)]" />
              ) : (
                <Columns2 className="h-3.5 w-3.5 text-[var(--accent)]" />
              )}
              <span>{getOverlayCaption()}</span>
            </div>
          </div>
        )}
      </main>

      {rightVisible && (
        <div
          onMouseDown={startRightPanelResize}
          className="z-10 -mr-[2px] w-1 shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-[var(--accent)]/60"
        />
      )}

      {/* Animated Right Panel container (Outline | Backlinks) */}
      <div
        style={{ width: rightVisible ? rightPanelWidth : 0 }}
        aria-hidden={!rightVisible}
        className={`relative h-full shrink-0 overflow-hidden ${
          isResizingRightPanel ? 'transition-none' : 'nobsidian-panel-transition'
        } ${rightVisible ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      >
        <div
          style={{ width: rightPanelWidth, minWidth: rightPanelWidth }}
          className="h-full"
        >
          <RightPanel width={rightPanelWidth} />
        </div>
      </div>

      {/* Global overlays */}
      <SearchOverlay />
      <ContextMenu />
      <CommandPalette />
      <TemplatePickerModal />
      <SettingsModal />
      <PromptModal />

      {toast && (
        <div
          key={toast.id}
          className={`nobsidian-animate-toast fixed bottom-4 right-4 z-[70] flex items-center gap-3 rounded-none border px-3.5 py-2 text-xs font-medium shadow-lg ${
            toast.variant === 'error'
              ? 'border-rose-500/40 bg-rose-600 text-white'
              : toast.variant === 'success'
                ? 'border-emerald-500/40 bg-emerald-600 text-white'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
          }`}
        >
          <span>{toast.text}</span>
          {toast.action && (
            <button
              type="button"
              onClick={toast.action.onClick}
              className="rounded-none border border-current/30 bg-black/15 px-2 py-0.5 text-[11px] font-semibold hover:bg-black/25"
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
