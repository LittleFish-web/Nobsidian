import { mergeAttributes, Node } from '@tiptap/react';
import { formatTimestamp } from '../../lib/youtubeApi';
import { useMediaBridgeStore } from '../../store/useMediaBridgeStore';

export const YouTubeTimestampNode = Node.create({
  name: 'youtubeTimestamp',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      videoId: { default: '' },
      seconds: { default: 0 },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-youtube-timestamp]',
        getAttrs: (dom) => {
          const el = dom as HTMLElement;
          return {
            videoId: el.getAttribute('data-video-id') || '',
            seconds: Number(el.getAttribute('data-seconds') || 0),
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const seconds = Number(HTMLAttributes.seconds || 0);
    return [
      'span',
      mergeAttributes(
        {
          'data-youtube-timestamp': 'true',
          'data-video-id': HTMLAttributes.videoId || '',
          'data-seconds': String(seconds),
          class:
            'inline-flex items-center gap-1 rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-xs font-medium text-rose-500 cursor-pointer',
        },
        HTMLAttributes,
      ),
      `[${formatTimestamp(seconds)}]`,
    ];
  },

  addNodeView() {
    return ({ node }) => {
      const videoId = String(node.attrs.videoId || '');
      const seconds = Number(node.attrs.seconds || 0);

      const dom = document.createElement('span');
      dom.setAttribute('data-youtube-timestamp', 'true');
      dom.setAttribute('data-video-id', videoId);
      dom.setAttribute('data-seconds', String(seconds));
      dom.setAttribute(
        'title',
        `Putar video YouTube di ${formatTimestamp(seconds)}`,
      );
      dom.className =
        'inline-flex items-center gap-1 rounded bg-rose-500/15 px-1.5 py-0.5 mx-0.5 font-mono text-xs font-medium text-rose-500 hover:bg-rose-500/25 cursor-pointer transition-colors align-baseline';
      dom.textContent = `▶ ${formatTimestamp(seconds)}`;

      dom.addEventListener('mousedown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        useMediaBridgeStore.getState().seekYouTubeVideo(videoId, seconds);
      });

      return { dom };
    };
  },
});
