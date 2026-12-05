import { create } from 'zustand';
import type { FileKind } from '../types/vault';
import type { PaneId, PaneView } from '../types/workspace';

interface WorkspaceState {
  splitEnabled: boolean;
  activePane: PaneId;
  panes: Record<PaneId, PaneView>;
  splitRatio: number;

  setActivePane: (paneId: PaneId) => void;
  setSplitRatio: (ratio: number) => void;
  openFile: (path: string, kind: FileKind, targetPane?: PaneId) => void;
  openInOppositePane: (path: string, kind: FileKind) => void;
  openGraphView: (targetPane?: PaneId) => void;
  openViewInPane: (view: PaneView, paneId: PaneId) => void;
  openSplitLeft: (view: PaneView) => void;
  openSplitRight: (view: PaneView) => void;
  swapPanes: () => void;
  toggleSplit: () => void;
  closeSplitPane: (paneId: PaneId) => void;
  resetWorkspace: () => void;
  handlePathRenamed: (oldPath: string, newPath: string) => void;
  handlePathDeleted: (deletedPath: string) => void;
}

function remapViewPath(view: PaneView, oldPath: string, newPath: string): PaneView {
  if (view.type !== 'file') return view;
  if (view.path === oldPath) {
    return { ...view, path: newPath };
  }
  if (view.path.startsWith(`${oldPath}/`)) {
    return { ...view, path: `${newPath}${view.path.slice(oldPath.length)}` };
  }
  return view;
}

function clearIfDeleted(view: PaneView, deletedPath: string): PaneView {
  if (view.type !== 'file') return view;
  if (view.path === deletedPath || view.path.startsWith(`${deletedPath}/`)) {
    return { type: 'empty' };
  }
  return view;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  splitEnabled: false,
  activePane: 'left',
  panes: {
    left: { type: 'empty' },
    right: { type: 'empty' },
  },
  splitRatio: 0.5,

  setActivePane: (paneId) => set({ activePane: paneId }),

  setSplitRatio: (ratio) =>
    set({ splitRatio: Math.min(0.78, Math.max(0.22, ratio)) }),

  openFile: (path, kind, targetPane) => {
    const { splitEnabled, activePane, panes } = get();
    const resolvedPane: PaneId = targetPane
      ? targetPane
      : splitEnabled
        ? activePane
        : 'left';

    set({
      splitEnabled: targetPane === 'right' ? true : splitEnabled,
      activePane: resolvedPane,
      panes: {
        ...panes,
        [resolvedPane]: { type: 'file', path, kind },
      },
    });
  },

  openInOppositePane: (path, kind) => {
    const { activePane, panes } = get();
    const opposite: PaneId = activePane === 'left' ? 'right' : 'left';
    set({
      splitEnabled: true,
      activePane: opposite,
      panes: {
        ...panes,
        [opposite]: { type: 'file', path, kind },
      },
    });
  },

  openGraphView: (targetPane) => {
    const { splitEnabled, activePane, panes } = get();
    const resolvedPane: PaneId = targetPane
      ? targetPane
      : splitEnabled
        ? activePane
        : 'left';
    set({
      splitEnabled: targetPane === 'right' ? true : splitEnabled,
      activePane: resolvedPane,
      panes: {
        ...panes,
        [resolvedPane]: { type: 'graph' },
      },
    });
  },

  openViewInPane: (view, paneId) => {
    const { splitEnabled, panes } = get();
    set({
      splitEnabled: paneId === 'right' ? true : splitEnabled,
      activePane: paneId,
      panes: {
        ...panes,
        [paneId]: view,
      },
    });
  },

  openSplitLeft: (view) => {
    const { panes } = get();
    set({
      splitEnabled: true,
      activePane: 'left',
      panes: {
        left: view,
        right: panes.left,
      },
    });
  },

  openSplitRight: (view) => {
    const { panes } = get();
    set({
      splitEnabled: true,
      activePane: 'right',
      panes: {
        left: panes.left,
        right: view,
      },
    });
  },

  swapPanes: () => {
    const { splitEnabled, activePane, panes, splitRatio } = get();
    if (!splitEnabled) return;
    set({
      activePane: activePane === 'left' ? 'right' : 'left',
      splitRatio: Number((1 - splitRatio).toFixed(3)),
      panes: {
        left: panes.right,
        right: panes.left,
      },
    });
  },

  toggleSplit: () => {
    const { splitEnabled, panes } = get();
    if (splitEnabled) {
      set({
        splitEnabled: false,
        activePane: 'left',
      });
      return;
    }
    set({
      splitEnabled: true,
      activePane: 'right',
      panes: {
        ...panes,
        right: panes.right.type === 'empty' ? { type: 'empty' } : panes.right,
      },
    });
  },

  closeSplitPane: (paneId) => {
    const { panes } = get();
    if (paneId === 'left') {
      set({
        splitEnabled: false,
        activePane: 'left',
        panes: {
          left: panes.right,
          right: { type: 'empty' },
        },
      });
    } else {
      set({
        splitEnabled: false,
        activePane: 'left',
        panes: {
          ...panes,
          right: { type: 'empty' },
        },
      });
    }
  },

  resetWorkspace: () => {
    set({
      splitEnabled: false,
      activePane: 'left',
      panes: {
        left: { type: 'empty' },
        right: { type: 'empty' },
      },
    });
  },

  handlePathRenamed: (oldPath, newPath) => {
    const { panes } = get();
    set({
      panes: {
        left: remapViewPath(panes.left, oldPath, newPath),
        right: remapViewPath(panes.right, oldPath, newPath),
      },
    });
  },

  handlePathDeleted: (deletedPath) => {
    const { panes } = get();
    set({
      panes: {
        left: clearIfDeleted(panes.left, deletedPath),
        right: clearIfDeleted(panes.right, deletedPath),
      },
    });
  },
}));
