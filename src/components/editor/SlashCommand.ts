import { Extension, ReactRenderer } from '@tiptap/react';
import Suggestion, { type SuggestionOptions } from '@tiptap/suggestion';
import { createDefaultDatabase } from './database/defaultDatabase';
import {
  SlashCommandList,
  type SlashCommandItem,
  type SlashCommandListHandle,
} from './SlashCommandList';

export const SLASH_COMMAND_ITEMS: SlashCommandItem[] = [
  {
    id: 'paragraph',
    title: 'Teks Biasa',
    description: 'Ubah ke paragraf teks biasa',
    keywords: ['text', 'teks', 'biasa', 'normal', 'paragraf', 'paragraph', 'p'],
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
    title: 'Heading 1',
    description: 'Judul bagian besar',
    keywords: ['heading', 'h1', 'judul'],
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setNode('heading', { level: 1 }).run();
    },
  },
  {
    id: 'h2',
    title: 'Heading 2',
    description: 'Sub-judul sedang',
    keywords: ['heading', 'h2', 'subjudul'],
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setNode('heading', { level: 2 }).run();
    },
  },
  {
    id: 'h3',
    title: 'Heading 3',
    description: 'Sub-judul kecil',
    keywords: ['heading', 'h3'],
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setNode('heading', { level: 3 }).run();
    },
  },
  {
    id: 'bulletList',
    title: 'Bullet List',
    description: 'Daftar poin sederhana',
    keywords: ['bullet', 'list', 'ul', 'daftar'],
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleBulletList().run();
    },
  },
  {
    id: 'orderedList',
    title: 'Numbered List',
    description: 'Daftar bernomor',
    keywords: ['ordered', 'number', 'ol'],
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleOrderedList().run();
    },
  },
  {
    id: 'taskList',
    title: 'To-Do / Task List',
    description: 'Daftar checklist tugas',
    keywords: ['todo', 'task', 'checkbox', 'tugas'],
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleTaskList().run();
    },
  },
  {
    id: 'blockquote',
    title: 'Quote',
    description: 'Blok kutipan',
    keywords: ['quote', 'kutipan'],
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleBlockquote().run();
    },
  },
  {
    id: 'codeBlock',
    title: 'Code Block',
    description: 'Blok kode syntax highlighting multi-bahasa',
    keywords: ['code', 'kode', 'syntax'],
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleCodeBlock().run();
    },
  },
  {
    id: 'database',
    title: 'Database / Spreadsheet',
    description: 'Tabel rumus, Kanban, Kalender, & Grafik',
    keywords: ['database', 'spreadsheet', 'tabel', 'kanban', 'calendar', 'chart'],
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
    title: 'Rumus Matematika (LaTeX)',
    description: 'Blok persamaan visual WYSIWYG (Alt+= untuk inline)',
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
    title: 'Divider',
    description: 'Garis pemisah horizontal',
    keywords: ['divider', 'hr', 'garis'],
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setHorizontalRule().run();
    },
  },
  {
    id: 'youtube',
    title: 'YouTube Embed',
    description: 'Sematkan video YouTube dari URL',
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
    title: 'Google Drive Preview',
    description: 'Preview file dari URL Google Drive',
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
    title: 'Gambar Lokal',
    description: 'Pilih dari Vault atau unggah ke _assets/',
    keywords: ['image', 'gambar', 'foto', 'png', 'jpg'],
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
    title: 'PDF Lokal',
    description: 'Sematkan preview PDF dari Vault',
    keywords: ['pdf', 'dokumen', 'embed'],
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
          const q = query.trim().toLowerCase();
          if (!q) return SLASH_COMMAND_ITEMS;
          return SLASH_COMMAND_ITEMS.filter(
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
