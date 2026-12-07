import {
  InputRule,
  mergeAttributes,
  Node,
  PasteRule,
  ReactNodeViewRenderer,
} from '@tiptap/react';
import { isMathfieldEvent } from '../../lib/mathliveSetup';
import { MathInlineView } from './MathInlineView';

// Matches $E = mc^2$, $\frac{1}{2}mv^2$, $x$, etc. without matching $$ or $50.
const INLINE_MATH_INPUT_REGEX = /(?<![\\$])\$([^\s$](?:[^$\n]*[^\s$])?)\$$/;
const INLINE_MATH_PASTE_REGEX = /(?<![\\$])\$([^\s$](?:[^$\n]*[^\s$])?)\$(?!\d)/g;

export const MathInlineNode = Node.create({
  name: 'mathInline',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      latex: { default: '' },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-math-inline]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes({ 'data-math-inline': 'true' }, HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(MathInlineView, {
      stopEvent: ({ event }) => isMathfieldEvent(event),
      ignoreMutation: () => true,
    });
  },

  addInputRules() {
    return [
      new InputRule({
        find: INLINE_MATH_INPUT_REGEX,
        handler: ({ state, range, match }) => {
          const latex = (match[1] || '').trim();
          if (!latex) return null;
          state.tr.replaceWith(range.from, range.to, this.type.create({ latex }));
          state.tr.scrollIntoView();
        },
      }),
    ];
  },

  addPasteRules() {
    return [
      new PasteRule({
        find: INLINE_MATH_PASTE_REGEX,
        handler: ({ state, range, match }) => {
          const latex = (match[1] || '').trim();
          if (!latex) return null;
          state.tr.replaceWith(range.from, range.to, this.type.create({ latex }));
        },
      }),
    ];
  },
});
