import { mergeAttributes, Node, ReactNodeViewRenderer } from '@tiptap/react';
import { GoogleDriveEmbedView } from './GoogleDriveEmbedView';

export const GoogleDriveEmbedNode = Node.create({
  name: 'googleDriveEmbed',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      url: { default: '' },
      fileId: { default: '' },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-gdrive-embed]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes({ 'data-gdrive-embed': 'true' }, HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(GoogleDriveEmbedView);
  },
});
