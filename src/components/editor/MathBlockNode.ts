import {
  InputRule,
  mergeAttributes,
  Node,
  ReactNodeViewRenderer,
} from '@tiptap/react';
import { isMathfieldEvent } from '../../lib/mathliveSetup';
import { MathBlockView } from './MathBlockView';

const BLOCK_MATH_TRIGGER_REGEX = /^\$\$\s$/;
const BLOCK_MATH_INLINE_REGEX = /^\$\$([^$\n]+)\$\$$/;

export const MathBlockNode = Node.create({
  name: 'mathBlock',
  group: 'block',
  atom: true,
  draggable: false,

  addAttributes() {
    return {
      latex: { default: '\\sum_{i=1}^{n} x_i = x_1 + x_2 + \\dots + x_n' },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-math-block]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes({ 'data-math-block': 'true' }, HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(MathBlockView, {
      stopEvent: ({ event }) => isMathfieldEvent(event),
      ignoreMutation: () => true,
    });
  },

  addInputRules() {
    return [
      new InputRule({
        find: BLOCK_MATH_INLINE_REGEX,
        handler: ({ state, range, match }) => {
          const latex = (match[1] || '').trim();
          state.tr.replaceWith(range.from, range.to, this.type.create({ latex }));
          state.tr.scrollIntoView();
        },
      }),
      new InputRule({
        find: BLOCK_MATH_TRIGGER_REGEX,
        handler: ({ state, range }) => {
          state.tr.replaceWith(range.from, range.to, this.type.create({ latex: '' }));
          state.tr.scrollIntoView();
        },
      }),
    ];
  },
});
