import { Extension, ReactRenderer } from '@tiptap/react';
import Suggestion, { type SuggestionOptions } from '@tiptap/suggestion';
import { tGlobal } from '../../store/useLanguageStore';
import { createDefaultDatabase } from './database/defaultDatabase';
import {
  SlashCommandList,
  type SlashCommandItem,
  type SlashCommandListHandle,
} from './SlashCommandList';

export function getSlashCommandItems(): SlashCommandItem[] {
  return [
    {
      id: 'paragraph',
      title: tGlobal('slash.paragraph.title'),
      description: tGlobal('slash.paragraph.desc'),
      keywords: ['text', 'teks', 'biasa', 'normal', 'paragraf', 'paragraph', 'plain', 'p'],
      command: ({ editor, range }) => {
        editor
          .chain()
          .focus()
          .deleteRange(range)
          .clearNodes()
          .setParagraph()
          .run();
      },
    },
    {
      id: 'h1',
      title: tGlobal('slash.h1.title'),
      description: tGlobal('slash.h1.desc'),
      keywords: ['heading', 'h1', 'judul', 'title'],
      command: ({ editor, range }) => {
        editor.chain().focus().deleteRange(range).setNode('heading', { level: 1 }).run();
      },
    },
    {
      id: 'h2',
      title: tGlobal('slash.h2.title'),
      description: tGlobal('slash.h2.desc'),
      keywords: ['heading', 'h2', 'subjudul', 'subheading'],
      command: ({ editor, range }) => {
        editor.chain().focus().deleteRange(range).setNode('heading', { level: 2 }).run();
      },
    },
    {
      id: 'h3',
      title: tGlobal('slash.h3.title'),
      description: tGlobal('slash.h3.desc'),
      keywords: ['heading', 'h3', 'subheading'],
      command: ({ editor, range }) => {
        editor.chain().focus().deleteRange(range).setNode('heading', { level: 3 }).run();
      },
    },
    {
      id: 'bulletList',
      title: tGlobal('slash.bulletList.title'),
      description: tGlobal('slash.bulletList.desc'),
      keywords: ['bullet', 'list', 'ul', 'daftar', 'poin'],
      command: ({ editor, range }) => {
        editor.chain().focus().deleteRange(range).toggleBulletList().run();
      },
    },
    {
      id: 'orderedList',
      title: tGlobal('slash.orderedList.title'),
      description: tGlobal('slash.orderedList.desc'),
      keywords: ['ordered', 'number', 'numbered', 'ol', 'nomor'],
      command: ({ editor, range }) => {
        editor.chain().focus().deleteRange(range).toggleOrderedList().run();
      },
    },
    {
      id: 'taskList',
      title: tGlobal('slash.taskList.title'),
      description: tGlobal('slash.taskList.desc'),
      keywords: ['todo', 'task', 'checkbox', 'checklist', 'tugas'],
      command: ({ editor, range }) => {
        editor.chain().focus().deleteRange(range).toggleTaskList().run();
      },
    },
    {
      id: 'blockquote',
      title: tGlobal('slash.blockquote.title'),
      description: tGlobal('slash.blockquote.desc'),
      keywords: ['quote', 'kutipan', 'callout'],
      command: ({ editor, range }) => {
        editor.chain().focus().deleteRange(range).toggleBlockquote().run();
      },
    },
    {
      id: 'codeBlock',
      title: tGlobal('slash.codeBlock.title'),
      description: tGlobal('slash.codeBlock.desc'),
      keywords: ['code', 'kode', 'syntax'],
      command: ({ editor, range }) => {
        editor.chain().focus().deleteRange(range).toggleCodeBlock().run();
      },
    },
    {
      id: 'database',
      title: tGlobal('slash.database.title'),
      description: tGlobal('slash.database.desc'),
      keywords: ['database', 'spreadsheet', 'tabel', 'table', 'kanban', 'calendar', 'chart', 'grafik'],
      command: ({ editor, range }) => {
        editor
          .chain()
          .focus()
          .deleteRange(range)
          .insertContent([
            {
              type: 'databaseBlock',
              attrs: { data: createDefaultDatabase() },
            },
            { type: 'paragraph' },
          ])
          .run();
      },
    },
    {
      id: 'math',
      title: tGlobal('slash.math.title'),
      description: tGlobal('slash.math.desc'),
      keywords: ['math', 'latex', 'katex', 'rumus', 'persamaan', 'equation'],
      command: ({ editor, range }) => {
        editor
          .chain()
          .focus()
          .deleteRange(range)
          .insertContent([
            {
              type: 'mathBlock',
              attrs: { latex: '\\sum_{i=1}^{n} x_i = x_1 + x_2 + \\dots + x_n' },
            },
            { type: 'paragraph' },
          ])
          .run();
      },
    },
    {
      id: 'divider',
      title: tGlobal('slash.divider.title'),
      description: tGlobal('slash.divider.desc'),
      keywords: ['divider', 'hr', 'garis', 'separator'],
      command: ({ editor, range }) => {
        editor.chain().focus().deleteRange(range).setHorizontalRule().run();
      },
    },
    {
      id: 'youtube',
      title: tGlobal('slash.youtube.title'),
      description: tGlobal('slash.youtube.desc'),
      keywords: ['youtube', 'video', 'embed'],
      command: ({ editor, range }) => {
        editor
          .chain()
          .focus()
          .deleteRange(range)
          .insertContent([
            { type: 'youtubeEmbed', attrs: { url: '', videoId: '' } },
            { type: 'paragraph' },
          ])
          .run();
      },
    },
    {
      id: 'gdrive',
      title: tGlobal('slash.gdrive.title'),
      description: tGlobal('slash.gdrive.desc'),
      keywords: ['drive', 'gdrive', 'google', 'embed'],
      command: ({ editor, range }) => {
        editor
          .chain()
          .focus()
          .deleteRange(range)
          .insertContent([
            { type: 'googleDriveEmbed', attrs: { url: '', fileId: '' } },
            { type: 'paragraph' },
          ])
          .run();
      },
    },
    {
      id: 'localImage',
      title: tGlobal('slash.localImage.title'),
      description: tGlobal('slash.localImage.desc'),
      keywords: ['image', 'gambar', 'foto', 'picture', 'png', 'jpg'],
      command: ({ editor, range }) => {
        editor
          .chain()
          .focus()
          .deleteRange(range)
          .insertContent([
            { type: 'localImageEmbed', attrs: { src: '', caption: '' } },
            { type: 'paragraph' },
          ])
          .run();
      },
    },
    {
      id: 'localPdf',
      title: tGlobal('slash.localPdf.title'),
      description: tGlobal('slash.localPdf.desc'),
      keywords: ['pdf', 'dokumen', 'document', 'embed'],
      command: ({ editor, range }) => {
        editor
          .chain()
          .focus()
          .deleteRange(range)
          .insertContent([
            { type: 'localPdfEmbed', attrs: { src: '' } },
            { type: 'paragraph' },
          ])
          .run();
      },
    },
  ];
}

function positionPopup(el: HTMLElement, clientRect: (() => DOMRect | null) | null | undefined) {
  const rect = clientRect?.();
  if (!rect) return;
  const maxLeft = Math.max(8, window.innerWidth - 300);
  const left = Math.min(rect.left, maxLeft);
  const spaceBelow = window.innerHeight - rect.bottom;
  const top =
    spaceBelow >= 280 ? rect.bottom + 6 : Math.max(8, rect.top - 290);
  el.style.position = 'fixed';
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
  el.style.zIndex = '60';
}

export const SlashCommand = Extension.create({
  name: 'slashCommand',

  addOptions() {
    return {
      suggestion: {
        char: '/',
        startOfLine: false,
        items: ({ query }: { query: string }) => {
          const all = getSlashCommandItems();
          const q = query.trim().toLowerCase();
          if (!q) return all;
          return all.filter(
            (item) =>
              item.title.toLowerCase().includes(q) ||
              item.keywords.some((kw) => kw.includes(q)),
          );
        },
        command: ({ editor, range, props }) => {
          (props as SlashCommandItem).command({ editor, range });
        },
        render: () => {
          let component: ReactRenderer<SlashCommandListHandle> | null = null;
          let wrapper: HTMLDivElement | null = null;

          return {
            onStart: (props) => {
              component = new ReactRenderer(SlashCommandList, {
                props,
                editor: props.editor,
              });
              wrapper = document.createElement('div');
              wrapper.appendChild(component.element);
              document.body.appendChild(wrapper);
              positionPopup(wrapper, props.clientRect);
            },
            onUpdate: (props) => {
              component?.updateProps(props);
              if (wrapper) {
                positionPopup(wrapper, props.clientRect);
              }
            },
            onKeyDown: (props) => {
              if (props.event.key === 'Escape') {
                wrapper?.remove();
                wrapper = null;
                component?.destroy();
                component = null;
                return true;
              }
              return component?.ref?.onKeyDown(props.event) ?? false;
            },
            onExit: () => {
              wrapper?.remove();
              wrapper = null;
              component?.destroy();
              component = null;
            },
          };
        },
      } satisfies Partial<SuggestionOptions<SlashCommandItem>>,
    };
  },

  addProseMirrorPlugins() {
    return [
      Suggestion({
        editor: this.editor,
        ...this.options.suggestion,
      }),
    ];
  },
});
