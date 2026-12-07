import { mergeAttributes, Node, ReactNodeViewRenderer } from '@tiptap/react';
import { DatabaseBlockView } from './DatabaseBlockView';
import { createDefaultDatabase } from './defaultDatabase';

const DATABASE_STOP_EVENTS = new Set([
  'mousedown',
  'mouseup',
  'click',
  'dblclick',
  'pointerdown',
  'pointerup',
  'keydown',
  'keyup',
  'keypress',
  'input',
  'beforeinput',
  'focus',
  'focusin',
  'focusout',
  'blur',
  'selectstart',
  'copy',
  'cut',
  'paste',
  'compositionstart',
  'compositionupdate',
  'compositionend',
  'dragstart',
  'dragover',
  'drop',
  'dragend',
  'dragleave',
]);

export const DatabaseBlockNode = Node.create({
  name: 'databaseBlock',
  group: 'block',
  atom: true,
  draggable: false,

  addAttributes() {
    return {
      data: {
        default: () => createDefaultDatabase(),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-database-block]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes({ 'data-database-block': 'true' }, HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(DatabaseBlockView, {
      stopEvent: ({ event }) => DATABASE_STOP_EVENTS.has(event.type),
      ignoreMutation: () => true,
    });
  },
});
