import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { type Editor, Extension } from '@tiptap/react';
import { evaluateDatabaseCell } from '../../lib/formulaEngine';
import type { DatabaseData } from '../../types/note';

export interface SearchMatchRange {
  from: number;
  to: number;
  isNode: boolean;
}

export interface SearchHighlightState {
  query: string;
  caseSensitive: boolean;
  activeIndex: number;
  matches: SearchMatchRange[];
  decorations: DecorationSet;
}

export interface SearchHighlightMeta {
  query: string;
  caseSensitive: boolean;
  activeIndex: number;
}

export const SEARCH_HIGHLIGHT_KEY = new PluginKey<SearchHighlightState>(
  'nobsidianSearchHighlight',
);

function getAtomNodeSearchText(node: ProseMirrorNode): string {
  switch (node.type.name) {
    case 'mathInline':
    case 'mathBlock':
      return typeof node.attrs?.latex === 'string' ? node.attrs.latex : '';
    case 'pdfQuote':
      return [node.attrs?.quote, node.attrs?.filePath]
        .filter((v): v is string => typeof v === 'string')
        .join(' ');
    case 'wikilink':
      return [node.attrs?.label, node.attrs?.target]
        .filter((v): v is string => typeof v === 'string')
        .join(' ');
    case 'localImageEmbed':
      return [node.attrs?.caption, node.attrs?.src]
        .filter((v): v is string => typeof v === 'string')
        .join(' ');
    case 'databaseBlock': {
      const db = node.attrs?.data as DatabaseData | undefined;
      if (!db || !Array.isArray(db.columns) || !Array.isArray(db.rows)) {
        return '';
      }
      const parts: string[] = [];
      if (db.title) parts.push(db.title);
      for (const col of db.columns) {
        if (col.name) parts.push(col.name);
      }
      db.rows.forEach((row, rIdx) => {
        db.columns.forEach((col, cIdx) => {
          const raw = row.cells[col.id];
          if (raw !== null && raw !== undefined) {
            parts.push(String(raw));
          }
          const ev = evaluateDatabaseCell(db.rows, db.columns, rIdx, cIdx);
          if (ev.display) {
            parts.push(ev.display);
          }
        });
      });
      return parts.join(' ');
    }
    default:
      return '';
  }
}

function computeMatchesAndDecorations(
  doc: ProseMirrorNode,
  query: string,
  caseSensitive: boolean,
  requestedIndex: number,
): SearchHighlightState {
  const cleanQuery = query.trim();
  if (!cleanQuery) {
    return {
      query,
      caseSensitive,
      activeIndex: 0,
      matches: [],
      decorations: DecorationSet.empty,
    };
  }

  const needle = caseSensitive ? cleanQuery : cleanQuery.toLowerCase();
  const matches: SearchMatchRange[] = [];

  doc.descendants((node, pos) => {
    if (node.isText && node.text) {
      const haystack = caseSensitive ? node.text : node.text.toLowerCase();
      let fromIndex = 0;
      while (fromIndex < haystack.length) {
        const idx = haystack.indexOf(needle, fromIndex);
        if (idx === -1) break;
        matches.push({
          from: pos + idx,
          to: pos + idx + needle.length,
          isNode: false,
        });
        fromIndex = idx + Math.max(1, needle.length);
      }
      return false;
    }

    if (
      node.type.name === 'mathInline' ||
      node.type.name === 'mathBlock' ||
      node.type.name === 'pdfQuote' ||
      node.type.name === 'wikilink' ||
      node.type.name === 'localImageEmbed' ||
      node.type.name === 'databaseBlock'
    ) {
      const text = getAtomNodeSearchText(node);
      const haystack = caseSensitive ? text : text.toLowerCase();
      if (haystack.includes(needle)) {
        matches.push({
          from: pos,
          to: pos + node.nodeSize,
          isNode: true,
        });
      }
      return false;
    }

    return true;
  });

  const activeIndex =
    matches.length === 0
      ? 0
      : ((requestedIndex % matches.length) + matches.length) % matches.length;

  const decos: Decoration[] = matches.map((m, idx) => {
    const isActive = idx === activeIndex;
    if (m.isNode) {
      return Decoration.node(m.from, m.to, {
        class: isActive
          ? 'nobsidian-search-node-match nobsi-search-active nobidian-node-active nobsidian-search-node-active'
          : 'nobsidian-search-node-match',
      });
    }
    return Decoration.inline(m.from, m.to, {
      class: isActive
        ? 'nobsidian-search-match nobsidian-search-match-active'
        : 'nobsidian-search-match',
    });
  });

  return {
    query,
    caseSensitive,
    activeIndex,
    matches,
    decorations: DecorationSet.create(doc, decos),
  };
}

export const SearchHighlightExtension = Extension.create({
  name: 'searchHighlight',

  addProseMirrorPlugins() {
    return [
      new Plugin<SearchHighlightState>({
        key: SEARCH_HIGHLIGHT_KEY,
        state: {
          init: () => ({
            query: '',
            caseSensitive: false,
            activeIndex: 0,
            matches: [],
            decorations: DecorationSet.empty,
          }),
          apply: (tr, prev, _oldState, newState) => {
            const meta = tr.getMeta(SEARCH_HIGHLIGHT_KEY) as
              | SearchHighlightMeta
              | undefined;
            if (meta) {
              return computeMatchesAndDecorations(
                newState.doc,
                meta.query,
                meta.caseSensitive,
                meta.activeIndex,
              );
            }
            if (tr.docChanged && prev.query.trim()) {
              return computeMatchesAndDecorations(
                newState.doc,
                prev.query,
                prev.caseSensitive,
                prev.activeIndex,
              );
            }
            return prev;
          },
        },
        props: {
          decorations: (state) => {
            return (
              SEARCH_HIGHLIGHT_KEY.getState(state)?.decorations ??
              DecorationSet.empty
            );
          },
        },
      }),
    ];
  },
});

export function setSearchHighlight(
  editor: Editor | null,
  meta: SearchHighlightMeta,
): SearchHighlightState | null {
  if (!editor || editor.isDestroyed) return null;
  const tr = editor.state.tr
    .setMeta(SEARCH_HIGHLIGHT_KEY, meta)
    .setMeta('addToHistory', false);
  editor.view.dispatch(tr);
  return SEARCH_HIGHLIGHT_KEY.getState(editor.state) ?? null;
}

export function getSearchHighlightState(
  editor: Editor | null,
): SearchHighlightState | null {
  if (!editor || editor.isDestroyed) return null;
  return SEARCH_HIGHLIGHT_KEY.getState(editor.state) ?? null;
}

export function scrollToSearchMatch(
  editor: Editor | null,
  match: SearchMatchRange | undefined,
): void {
  if (!editor || editor.isDestroyed || !match) return;
  try {
    if (match.isNode) {
      const dom = editor.view.nodeDOM(match.from);
      if (dom instanceof Element) {
        dom.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }
    const domPos = editor.view.domAtPos(match.from);
    const node = domPos.node;
    const targetEl =
      node instanceof Element ? node : node.parentElement;
    if (targetEl) {
      const markEl =
        targetEl.closest('.nobsidian-search-match') ||
        targetEl.querySelector?.('.nobsidian-search-match-active') ||
        targetEl;
      markEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  } catch {
    // Ignore invalid positions during transient edits
  }
}
