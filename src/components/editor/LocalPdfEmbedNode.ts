import { mergeAttributes, Node, ReactNodeViewRenderer } from '@tiptap/react';
import { LocalPdfEmbedView } from './LocalPdfEmbedView';

export const LocalPdfEmbedNode = Node.create({
  name: 'localPdfEmbed',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: { default: '' },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-local-pdf-embed]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes({ 'data-local-pdf-embed': 'true' }, HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(LocalPdfEmbedView);
  },
});
