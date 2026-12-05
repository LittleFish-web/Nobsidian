import { mergeAttributes, Node, ReactNodeViewRenderer } from '@tiptap/react';
import { LocalImageEmbedView } from './LocalImageEmbedView';

export const LocalImageEmbedNode = Node.create({
  name: 'localImageEmbed',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: { default: '' },
      caption: { default: '' },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-local-image-embed]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes({ 'data-local-image-embed': 'true' }, HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(LocalImageEmbedView);
  },
});
