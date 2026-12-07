import { Extension } from '@tiptap/react';
import { Plugin, PluginKey } from '@tiptap/pm/state';

const TRAILING_NODE_PLUGIN_KEY = new PluginKey('trailingNode');

const NON_TEXT_BLOCK_TYPES = new Set([
  'databaseBlock',
  'mathBlock',
  'codeBlock',
  'youtubeEmbed',
  'googleDriveEmbed',
  'localPdfEmbed',
  'localImageEmbed',
  'pdfQuote',
  'horizontalRule',
]);

export const TrailingNode = Extension.create({
  name: 'trailingNode',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: TRAILING_NODE_PLUGIN_KEY,
        appendTransaction: (transactions, _oldState, newState) => {
          const docChanged = transactions.some((tr) => tr.docChanged);
          if (!docChanged && newState.doc.childCount > 0) {
            const lastChild = newState.doc.lastChild;
            if (
              lastChild &&
              !NON_TEXT_BLOCK_TYPES.has(lastChild.type.name) &&
              lastChild.isTextblock
            ) {
              return null;
            }
          }

          const lastChild = newState.doc.lastChild;
          const paragraphType = newState.schema.nodes.paragraph;
          if (!paragraphType) return null;

          if (
            !lastChild ||
            NON_TEXT_BLOCK_TYPES.has(lastChild.type.name) ||
            !lastChild.isTextblock
          ) {
            const endPos = newState.doc.content.size;
            return newState.tr.insert(endPos, paragraphType.create());
          }

          return null;
        },
      }),
    ];
  },
});
