import type { JSONContent } from '@tiptap/react';
import { NOTE_SCHEMA_VERSION, type NoteDocument } from '../types/note';

function createNoteId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `note-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createEmptyNote(title: string): NoteDocument {
  const now = new Date().toISOString();
  return {
    schemaVersion: NOTE_SCHEMA_VERSION,
    type: 'nobsidian-note',
    meta: {
      id: createNoteId(),
      title: title.trim() || 'Tanpa Judul',
      createdAt: now,
      updatedAt: now,
      tags: [],
    },
    links: [],
    content: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
        },
      ],
    },
  };
}

export function createDailyNoteDocument(dateStr: string): NoteDocument {
  const now = new Date().toISOString();
  return {
    schemaVersion: NOTE_SCHEMA_VERSION,
    type: 'nobsidian-note',
    meta: {
      id: createNoteId(),
      title: `Daily Note — ${dateStr}`,
      createdAt: now,
      updatedAt: now,
      tags: ['daily'],
    },
    links: [],
    content: {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Fokus Hari Ini' }],
        },
        {
          type: 'taskList',
          content: [
            {
              type: 'taskItem',
              attrs: { checked: false },
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Tulis prioritas utama hari ini...' }],
                },
              ],
            },
          ],
        },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Catatan & Refleksi' }],
        },
        {
          type: 'paragraph',
        },
      ],
    },
  };
}

export function extractWikilinksFromContent(content: JSONContent | undefined): string[] {
  const found = new Set<string>();

  function walk(node: JSONContent | undefined): void {
    if (!node) return;
    if (node.type === 'wikilink' && node.attrs && typeof node.attrs.target === 'string') {
      const target = node.attrs.target.trim();
      if (target) {
        found.add(target);
      }
    }
    if (Array.isArray(node.content)) {
      for (const child of node.content) {
        walk(child);
      }
    }
  }

  walk(content);
  return Array.from(found);
}

export function parseNoteJson(raw: string, fallbackTitle: string): NoteDocument {
  const now = new Date().toISOString();
  try {
    const parsed = JSON.parse(raw) as Partial<NoteDocument>;
    const content: JSONContent =
      parsed.content && parsed.content.type === 'doc'
        ? parsed.content
        : { type: 'doc', content: [{ type: 'paragraph' }] };

    return {
      schemaVersion: NOTE_SCHEMA_VERSION,
      type: 'nobsidian-note',
      meta: {
        id: parsed.meta?.id || createNoteId(),
        title: parsed.meta?.title || fallbackTitle,
        createdAt: parsed.meta?.createdAt || now,
        updatedAt: parsed.meta?.updatedAt || now,
        tags: Array.isArray(parsed.meta?.tags) ? parsed.meta.tags : [],
        aliases: Array.isArray(parsed.meta?.aliases) ? parsed.meta.aliases : undefined,
        properties: parsed.meta?.properties,
      },
      links: extractWikilinksFromContent(content),
      content,
    };
  } catch {
    return createEmptyNote(fallbackTitle);
  }
}

function replacePlaceholdersInJson(
  node: JSONContent,
  vars: { title: string; date: string },
): JSONContent {
  const cloned: JSONContent = { ...node };
  if (typeof cloned.text === 'string') {
    cloned.text = cloned.text
      .replace(/\{\{\s*title\s*\}\}/gi, vars.title)
      .replace(/\{\{\s*date\s*\}\}/gi, vars.date);
  }
  if (Array.isArray(cloned.content)) {
    cloned.content = cloned.content.map((child) => replacePlaceholdersInJson(child, vars));
  }
  return cloned;
}

export function applyTemplatePlaceholders(
  templateDoc: NoteDocument,
  vars: { title: string; date: string },
): NoteDocument {
  const now = new Date().toISOString();
  const content = replacePlaceholdersInJson(templateDoc.content, vars);
  return {
    schemaVersion: NOTE_SCHEMA_VERSION,
    type: 'nobsidian-note',
    meta: {
      id: createNoteId(),
      title: vars.title,
      createdAt: now,
      updatedAt: now,
      tags: [...(templateDoc.meta.tags || [])],
    },
    links: extractWikilinksFromContent(content),
    content,
  };
}
