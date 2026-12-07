import { mergeAttributes, Node, ReactNodeViewRenderer } from '@tiptap/react';
import { PdfQuoteView } from './PdfQuoteView';

export const PdfQuoteNode = Node.create({
  name: 'pdfQuote',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      filePath: { default: '' },
      pageNumber: { default: 1 },
      quote: { default: '' },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-pdf-quote]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes({ 'data-pdf-quote': 'true' }, HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(PdfQuoteView);
  },
});
