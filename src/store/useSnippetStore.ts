import { create } from 'zustand';
import type { CssSnippetItem } from '../types/vault';

function syncSnippetsToDom(snippets: CssSnippetItem[]): void {
  if (typeof document === 'undefined') return;
  const head = document.head;
  if (!head) return;

  const existingNodes = Array.from(
    head.querySelectorAll('style[data-nobsidian-snippet]'),
  );
  const activeNames = new Set(
    snippets.filter((s) => s.enabled).map((s) => s.name),
  );

  for (const node of existingNodes) {
    const name = node.getAttribute('data-nobsidian-snippet');
    if (!name || !activeNames.has(name)) {
      node.remove();
    }
  }

  for (const item of snippets) {
    if (!item.enabled) continue;
    let styleEl = head.querySelector(
      `style[data-nobsidian-snippet="${CSS.escape(item.name)}"]`,
    ) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.setAttribute('data-nobsidian-snippet', item.name);
      head.appendChild(styleEl);
    }
    if (styleEl.textContent !== item.css) {
      styleEl.textContent = item.css;
    }
  }
}

interface SnippetState {
  snippets: CssSnippetItem[];
  loading: boolean;

  loadSnippets: () => Promise<void>;
  toggleSnippet: (name: string, enabled: boolean) => Promise<void>;
  openSnippetsFolder: () => Promise<void>;
}

export const useSnippetStore = create<SnippetState>((set) => ({
  snippets: [],
  loading: false,

  loadSnippets: async () => {
    set({ loading: true });
    try {
      const snippets = await window.nobsidian.snippets.list();
      syncSnippetsToDom(snippets);
      set({ snippets });
    } catch {
      syncSnippetsToDom([]);
      set({ snippets: [] });
    } finally {
      set({ loading: false });
    }
  },

  toggleSnippet: async (name, enabled) => {
    const snippets = await window.nobsidian.snippets.toggle(name, enabled);
    syncSnippetsToDom(snippets);
    set({ snippets });
  },

  openSnippetsFolder: async () => {
    await window.nobsidian.snippets.openFolder();
  },
}));
