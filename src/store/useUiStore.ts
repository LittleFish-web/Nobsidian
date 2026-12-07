import { create } from 'zustand';
import type { FileNode } from '../types/vault';

export type RightPanelTab = 'outline' | 'backlinks';
export type SettingsTab = 'general' | 'gcal' | 'snippets';

const SIDEBAR_COLLAPSED_STORAGE_KEY = 'nobsidian-sidebar-collapsed';

function loadInitialSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function saveSidebarCollapsed(collapsed: boolean): void {
  try {
    localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(collapsed));
  } catch {
    // Ignore storage errors
  }
}

export interface PromptModalConfig {
  mode: 'input' | 'confirm';
  title: string;
  description?: string;
  placeholder?: string;
  initialValue?: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: (value: string) => void | Promise<void>;
}

export interface ContextMenuState {
  x: number;
  y: number;
  node: FileNode | null;
}

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastMessage {
  id: number;
  text: string;
  variant: 'info' | 'error' | 'success';
  action?: ToastAction;
}

interface UiState {
  commandPaletteOpen: boolean;
  templateModalOpen: boolean;
  templateTargetDir: string;
  settingsModalOpen: boolean;
  settingsTab: SettingsTab;
  promptModal: PromptModalConfig | null;
  contextMenu: ContextMenuState | null;
  toast: ToastMessage | null;
  rightPanelOpen: boolean;
  rightPanelTab: RightPanelTab;
  isSidebarCollapsed: boolean;
  preFocusSidebarCollapsed: boolean;
  focusMode: boolean;
  preFocusRightPanelOpen: boolean;

  openCommandPalette: () => void;
  closeCommandPalette: () => void;
  toggleCommandPalette: () => void;

  openTemplateModal: (targetDir?: string) => void;
  closeTemplateModal: () => void;

  openSettingsModal: (tab?: SettingsTab) => void;
  closeSettingsModal: () => void;
  setSettingsTab: (tab: SettingsTab) => void;

  openPrompt: (config: PromptModalConfig) => void;
  closePrompt: () => void;

  openContextMenu: (state: ContextMenuState) => void;
  closeContextMenu: () => void;

  toggleRightPanel: () => void;
  openRightPanel: (tab?: RightPanelTab) => void;
  closeRightPanel: () => void;
  setRightPanelTab: (tab: RightPanelTab) => void;

  toggleSidebarCollapsed: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;

  toggleFocusMode: () => void;
  exitFocusMode: () => void;

  showToast: (
    text: string,
    variant?: ToastMessage['variant'],
    action?: ToastAction,
  ) => void;
  clearToast: () => void;
}

let toastTimer: number | null = null;

export const useUiStore = create<UiState>((set) => ({
  commandPaletteOpen: false,
  templateModalOpen: false,
  templateTargetDir: '',
  settingsModalOpen: false,
  settingsTab: 'general',
  promptModal: null,
  contextMenu: null,
  toast: null,
  rightPanelOpen: false,
  rightPanelTab: 'outline',
  isSidebarCollapsed: loadInitialSidebarCollapsed(),
  preFocusSidebarCollapsed: loadInitialSidebarCollapsed(),
  focusMode: false,
  preFocusRightPanelOpen: false,

  openCommandPalette: () => set({ commandPaletteOpen: true, contextMenu: null }),
  closeCommandPalette: () => set({ commandPaletteOpen: false }),
  toggleCommandPalette: () =>
    set((s) => ({ commandPaletteOpen: !s.commandPaletteOpen, contextMenu: null })),

  openTemplateModal: (targetDir = '') =>
    set({ templateModalOpen: true, templateTargetDir: targetDir, contextMenu: null }),
  closeTemplateModal: () => set({ templateModalOpen: false }),

  openSettingsModal: (tab = 'general') =>
    set({ settingsModalOpen: true, settingsTab: tab, contextMenu: null }),
  closeSettingsModal: () => set({ settingsModalOpen: false }),
  setSettingsTab: (tab) => set({ settingsTab: tab }),

  openPrompt: (config) => set({ promptModal: config, contextMenu: null }),
  closePrompt: () => set({ promptModal: null }),

  openContextMenu: (state) => set({ contextMenu: state }),
  closeContextMenu: () => set({ contextMenu: null }),

  toggleRightPanel: () =>
    set((s) => ({
      rightPanelOpen: !s.rightPanelOpen,
      ...(s.focusMode ? { preFocusRightPanelOpen: !s.rightPanelOpen } : {}),
    })),
  openRightPanel: (tab = 'outline') =>
    set({ rightPanelOpen: true, rightPanelTab: tab }),
  closeRightPanel: () => set({ rightPanelOpen: false }),
  setRightPanelTab: (tab) => set({ rightPanelTab: tab }),

  toggleSidebarCollapsed: () =>
    set((s) => {
      if (s.focusMode) {
        const nextPre = !s.preFocusSidebarCollapsed;
        saveSidebarCollapsed(nextPre);
        return {
          focusMode: false,
          isSidebarCollapsed: false,
          preFocusSidebarCollapsed: false,
          rightPanelOpen: s.preFocusRightPanelOpen,
        };
      }
      const next = !s.isSidebarCollapsed;
      saveSidebarCollapsed(next);
      return { isSidebarCollapsed: next };
    }),

  setSidebarCollapsed: (collapsed) =>
    set((s) => {
      if (!s.focusMode) {
        saveSidebarCollapsed(collapsed);
      }
      return { isSidebarCollapsed: collapsed };
    }),

  toggleFocusMode: () =>
    set((s) => {
      if (!s.focusMode) {
        return {
          focusMode: true,
          preFocusRightPanelOpen: s.rightPanelOpen,
          preFocusSidebarCollapsed: s.isSidebarCollapsed,
          rightPanelOpen: false,
          isSidebarCollapsed: true,
          contextMenu: null,
        };
      }
      return {
        focusMode: false,
        rightPanelOpen: s.preFocusRightPanelOpen,
        isSidebarCollapsed: s.preFocusSidebarCollapsed,
      };
    }),

  exitFocusMode: () =>
    set((s) =>
      s.focusMode
        ? {
            focusMode: false,
            rightPanelOpen: s.preFocusRightPanelOpen,
            isSidebarCollapsed: s.preFocusSidebarCollapsed,
          }
        : s,
    ),

  showToast: (text, variant = 'info', action) => {
    if (toastTimer !== null) {
      window.clearTimeout(toastTimer);
    }
    const id = Date.now();
    set({ toast: { id, text, variant, action } });
    toastTimer = window.setTimeout(
      () => {
        set((s) => (s.toast?.id === id ? { toast: null } : s));
      },
      action ? 6000 : 3200,
    );
  },

  clearToast: () => set({ toast: null }),
}));
