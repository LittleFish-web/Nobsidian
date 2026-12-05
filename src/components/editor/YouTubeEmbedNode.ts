import { mergeAttributes, Node, ReactNodeViewRenderer } from '@tiptap/react';
import { YouTubeEmbedView } from './YouTubeEmbedView';

export const YouTubeEmbedNode = Node.create({
  name: 'youtubeEmbed',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      url: { default: '' },
      videoId: { default: '' },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-youtube-embed]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes({ 'data-youtube-embed': 'true' }, HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(YouTubeEmbedView);
  },
});
