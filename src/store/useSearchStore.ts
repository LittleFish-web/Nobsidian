import { create } from 'zustand';

export type SearchMode = 'vault' | 'note';

export interface PendingNoteHighlight {
  path: string;
  query: string;
  caseSensitive: boolean;
  nonce: number;
}

interface SearchState {
  isOpen: boolean;
  mode: SearchMode;
  query: string;
  caseSensitive: boolean;
  focusNonce: number;
  pendingNoteHighlight: PendingNoteHighlight | null;

  openSearch: (mode?: SearchMode) => void;
  setMode: (mode: SearchMode) => void;
  setQuery: (query: string) => void;
  toggleCaseSensitive: () => void;
  closeSearch: () => void;
  requestNoteHighlight: (
    path: string,
    query: string,
    caseSensitive?: boolean,
  ) => void;
  clearPendingNoteHighlight: () => void;
}

export const useSearchStore = create<SearchState>((set) => ({
  isOpen: false,
  mode: 'vault',
  query: '',
  caseSensitive: false,
  focusNonce: 0,
  pendingNoteHighlight: null,

  openSearch: (mode = 'vault') =>
    set((s) => ({
      isOpen: true,
      mode,
      focusNonce: s.focusNonce + 1,
    })),

  setMode: (mode) =>
    set((s) => ({
      mode,
      focusNonce: s.focusNonce + 1,
    })),

  setQuery: (query) => set({ query }),

  toggleCaseSensitive: () =>
    set((s) => ({ caseSensitive: !s.caseSensitive })),

  closeSearch: () => set({ isOpen: false }),

  requestNoteHighlight: (path, query, caseSensitive = false) =>
    set({
      pendingNoteHighlight: {
        path,
        query,
        caseSensitive,
        nonce: Date.now(),
      },
    }),

  clearPendingNoteHighlight: () => set({ pendingNoteHighlight: null }),
}));
