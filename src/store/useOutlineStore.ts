import { create } from 'zustand';
import type { NoteDocument } from '../types/note';
import type { PaneId } from '../types/workspace';

export interface OutlineHeading {
  id: string;
  level: 1 | 2 | 3;
  text: string;
  pos: number;
}

interface OutlineState {
  headingsByPane: Record<PaneId, OutlineHeading[]>;
  activeHeadingIdByPane: Record<PaneId, string | null>;
  jumpHandlers: Partial<Record<PaneId, (pos: number) => void>>;
  docGetters: Partial<Record<PaneId, { filePath: string; getDoc: () => NoteDocument | null }>>;

  setPaneHeadings: (paneId: PaneId, headings: OutlineHeading[]) => void;
  setPaneActiveHeading: (paneId: PaneId, id: string | null) => void;
  registerJumpHandler: (paneId: PaneId, fn: ((pos: number) => void) | null) => void;
  registerDocGetter: (
    paneId: PaneId,
    entry: { filePath: string; getDoc: () => NoteDocument | null } | null,
  ) => void;
  getLiveDocForPath: (filePath: string) => NoteDocument | null;
  clearPaneData: (paneId: PaneId) => void;
}

export const useOutlineStore = create<OutlineState>((set, get) => ({
  headingsByPane: {
    left: [],
    right: [],
  },
  activeHeadingIdByPane: {
    left: null,
    right: null,
  },
  jumpHandlers: {},
  docGetters: {},

  setPaneHeadings: (paneId, headings) =>
    set((s) => ({
      headingsByPane: {
        ...s.headingsByPane,
        [paneId]: headings,
      },
    })),

  setPaneActiveHeading: (paneId, id) =>
    set((s) => {
      if (s.activeHeadingIdByPane[paneId] === id) return s;
      return {
        activeHeadingIdByPane: {
          ...s.activeHeadingIdByPane,
          [paneId]: id,
        },
      };
    }),

  registerJumpHandler: (paneId, fn) =>
    set((s) => {
      const next = { ...s.jumpHandlers };
      if (fn) {
        next[paneId] = fn;
      } else {
        delete next[paneId];
      }
      return { jumpHandlers: next };
    }),

  registerDocGetter: (paneId, entry) =>
    set((s) => {
      const next = { ...s.docGetters };
      if (entry) {
        next[paneId] = entry;
      } else {
        delete next[paneId];
      }
      return { docGetters: next };
    }),

  getLiveDocForPath: (filePath) => {
    const getters = get().docGetters;
    for (const key of ['left', 'right'] as PaneId[]) {
      const item = getters[key];
      if (item && item.filePath === filePath) {
        return item.getDoc();
      }
    }
    return null;
  },

  clearPaneData: (paneId) =>
    set((s) => {
      const nextJump = { ...s.jumpHandlers };
      delete nextJump[paneId];
      const nextGetters = { ...s.docGetters };
      delete nextGetters[paneId];
      return {
        headingsByPane: {
          ...s.headingsByPane,
          [paneId]: [],
        },
        activeHeadingIdByPane: {
          ...s.activeHeadingIdByPane,
          [paneId]: null,
        },
        jumpHandlers: nextJump,
        docGetters: nextGetters,
      };
    }),
}));
