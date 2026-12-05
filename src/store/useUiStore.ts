import { create } from 'zustand';
import type { FileNode } from '../types/vault';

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

export interface ToastMessage {
  id: number;
  text: string;
  variant: 'info' | 'error' | 'success';
}

interface UiState {
  commandPaletteOpen: boolean;
  templateModalOpen: boolean;
  templateTargetDir: string;
  promptModal: PromptModalConfig | null;
  contextMenu: ContextMenuState | null;
  toast: ToastMessage | null;

  openCommandPalette: () => void;
  closeCommandPalette: () => void;
  toggleCommandPalette: () => void;

  openTemplateModal: (targetDir?: string) => void;
  closeTemplateModal: () => void;

  openPrompt: (config: PromptModalConfig) => void;
  closePrompt: () => void;

  openContextMenu: (state: ContextMenuState) => void;
  closeContextMenu: () => void;

  showToast: (text: string, variant?: ToastMessage['variant']) => void;
  clearToast: () => void;
}

let toastTimer: number | null = null;

export const useUiStore = create<UiState>((set) => ({
  commandPaletteOpen: false,
  templateModalOpen: false,
  templateTargetDir: '',
  promptModal: null,
  contextMenu: null,
  toast: null,

  openCommandPalette: () => set({ commandPaletteOpen: true, contextMenu: null }),
  closeCommandPalette: () => set({ commandPaletteOpen: false }),
  toggleCommandPalette: () =>
    set((s) => ({ commandPaletteOpen: !s.commandPaletteOpen, contextMenu: null })),

  openTemplateModal: (targetDir = '') =>
    set({ templateModalOpen: true, templateTargetDir: targetDir, contextMenu: null }),
  closeTemplateModal: () => set({ templateModalOpen: false }),

  openPrompt: (config) => set({ promptModal: config, contextMenu: null }),
  closePrompt: () => set({ promptModal: null }),

  openContextMenu: (state) => set({ contextMenu: state }),
  closeContextMenu: () => set({ contextMenu: null }),

  showToast: (text, variant = 'info') => {
    if (toastTimer !== null) {
      window.clearTimeout(toastTimer);
    }
    const id = Date.now();
    set({ toast: { id, text, variant } });
    toastTimer = window.setTimeout(() => {
      set((s) => (s.toast?.id === id ? { toast: null } : s));
    }, 3200);
  },

  clearToast: () => set({ toast: null }),
}));
