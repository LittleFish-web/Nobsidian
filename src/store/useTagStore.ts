import { create } from 'zustand';
import type { TagIndexEntry } from '../types/vault';

interface TagState {
  tags: TagIndexEntry[];
  selectedTag: string | null;
  sectionOpen: boolean;
  loading: boolean;

  loadTags: () => Promise<void>;
  selectTag: (tag: string | null) => void;
  toggleSection: () => void;
  openTagFilter: (tag: string) => void;
}

export const useTagStore = create<TagState>((set) => ({
  tags: [],
  selectedTag: null,
  sectionOpen: true,
  loading: false,

  loadTags: async () => {
    set({ loading: true });
    try {
      const tags = await window.nobsidian.getTagIndex();
      set((s) => ({
        tags,
        selectedTag:
          s.selectedTag && tags.some((t) => t.tag === s.selectedTag)
            ? s.selectedTag
            : null,
      }));
    } catch {
      set({ tags: [] });
    } finally {
      set({ loading: false });
    }
  },

  selectTag: (tag) =>
    set((s) => ({
      selectedTag: s.selectedTag === tag ? null : tag,
    })),

  toggleSection: () => set((s) => ({ sectionOpen: !s.sectionOpen })),

  openTagFilter: (tag) =>
    set({
      selectedTag: tag,
      sectionOpen: true,
    }),
}));
