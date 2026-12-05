import type { JSONContent } from '@tiptap/react';

export const NOTE_SCHEMA_VERSION = 1 as const;

export interface NoteMetadata {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  tags: string[];
  aliases?: string[];
  /** Extensible frontmatter properties for future phases (databases, AI RAG, calendar) */
  properties?: Record<string, string | number | boolean | string[]>;
}

export interface NoteDocument {
  schemaVersion: typeof NOTE_SCHEMA_VERSION;
  type: 'nobsidian-note';
  meta: NoteMetadata;
  /** Cached wikilink targets extracted from editor content for fast Graph View & Backlinks */
  links: string[];
  content: JSONContent;
}
