import type { JSONContent } from '@tiptap/react';

export const NOTE_SCHEMA_VERSION = 1 as const;

export type DatabaseColumnType =
  | 'text'
  | 'number'
  | 'date'
  | 'select'
  | 'checkbox';

export interface DatabaseSelectOption {
  id: string;
  label: string;
  color: string;
}

export interface DatabaseColumn {
  id: string;
  name: string;
  type: DatabaseColumnType;
  width?: number;
  wrap?: boolean;
  options?: DatabaseSelectOption[];
}

export type DatabaseCellValue = string | number | boolean | null;

export interface DatabaseRow {
  id: string;
  cells: Record<string, DatabaseCellValue>;
  /** Linked Google Calendar event ID when synced from Calendar View */
  gcalEventId?: string;
}

export type DatabaseViewMode = 'table' | 'kanban' | 'calendar';

export type DatabaseChartType = 'bar' | 'line' | 'pie';

export interface DatabaseChartConfig {
  enabled: boolean;
  type: DatabaseChartType;
  labelColumnId: string;
  valueColumnId: string;
}

export interface DatabaseData {
  id: string;
  title: string;
  activeView: DatabaseViewMode;
  wrapCells?: boolean;
  kanbanColumnId?: string;
  dateColumnId?: string;
  chart?: DatabaseChartConfig;
  columns: DatabaseColumn[];
  rows: DatabaseRow[];
}

export interface PdfQuoteMeta {
  filePath: string;
  pageNumber: number;
  quote: string;
}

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
  /** Top-level synced list of inline #tags extracted from editor content */
  tags?: string[];
  /** Cached wikilink targets extracted from editor content for fast Graph View & Backlinks */
  links: string[];
  /** Cached structured databases extracted from databaseBlock nodes for querying & Phase 4 RAG */
  databases?: Record<string, DatabaseData>;
  content: JSONContent;
}
