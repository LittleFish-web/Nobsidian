import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { Extension } from '@tiptap/react';
import { findTagsInText } from '../../lib/tagUtils';
import { useTagStore } from '../../store/useTagStore';
import { useUiStore } from '../../store/useUiStore';

const TAG_DECO_KEY = new PluginKey<DecorationSet>('nobsidianTagDecorations');

const EXCLUDED_NODES = new Set([
  'codeBlock',
  'mathInline',
  'mathBlock',
  'databaseBlock',
  'youtubeEmbed',
  'googleDriveEmbed',
  'localImageEmbed',
  'localPdfEmbed',
  'wikilink',
  'youtubeTimestamp',
]);

function buildTagDecorations(doc: ProseMirrorNode): DecorationSet {
  const decorations: Decoration[] = [];

  doc.descendants((node, pos) => {
    if (EXCLUDED_NODES.has(node.type.name)) {
      return false;
    }

    if (node.isText && node.text) {
      const hasExcludedMark = node.marks.some(
        (m) => m.type.name === 'code' || m.type.name === 'link',
      );
      if (!hasExcludedMark) {
        for (const match of findTagsInText(node.text)) {
          decorations.push(
            Decoration.inline(pos + match.start, pos + match.end, {
              class: 'nobsidian-tag-chip',
              'data-tag': match.tag,
              title: `Filter catatan dengan tag #${match.tag}`,
            }),
          );
        }
      }
      return false;
    }

    return true;
  });

  return DecorationSet.create(doc, decorations);
}

export const TagExtension = Extension.create({
  name: 'inlineTagHighlighter',

  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key: TAG_DECO_KEY,
        state: {
          init: (_config, state) => buildTagDecorations(state.doc),
          apply: (tr, prev) =>
            tr.docChanged ? buildTagDecorations(tr.doc) : prev,
        },
        props: {
          decorations: (state) =>
            TAG_DECO_KEY.getState(state) ?? DecorationSet.empty,
          handleClick: (_view, _pos, event) => {
            const target = event.target as HTMLElement | null;
            const chip = target?.closest('.nobsidian-tag-chip') as
              | HTMLElement
              | null;
            if (!chip) return false;

            const tag = chip.getAttribute('data-tag');
            if (!tag) return false;

            useTagStore.getState().openTagFilter(tag);
            if (useUiStore.getState().focusMode) {
              useUiStore
                .getState()
                .showToast(`Filter tag #${tag} aktif di Sidebar.`, 'info');
            }
            return false;
          },
        },
      }),
    ];
  },
});
