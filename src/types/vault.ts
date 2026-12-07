import type {
  GCalCalendarItem,
  GCalEvent,
  GCalEventInput,
  GCalStatus,
} from './gcal';

export type FileKind = 'folder' | 'note' | 'canvas' | 'pdf' | 'image';

export interface FileNode {
  name: string;
  path: string;
  kind: FileKind;
  extension?: string;
  children?: FileNode[];
}

export interface VaultInfo {
  path: string;
  name: string;
}

export interface SaveAssetResult {
  relativePath: string;
  fileName: string;
}

export interface GraphNoteMeta {
  path: string;
  title: string;
  links: string[];
  tags: string[];
}

export interface BacklinkSnippet {
  text: string;
  matchStart: number;
  matchEnd: number;
}

export interface BacklinkEntry {
  sourcePath: string;
  sourceTitle: string;
  sourceFolder: string;
  linkCount: number;
  snippets: BacklinkSnippet[];
}

export interface TagNoteRef {
  path: string;
  title: string;
  folder: string;
}

export interface TagIndexEntry {
  tag: string;
  count: number;
  notes: TagNoteRef[];
}

export interface CssSnippetItem {
  name: string;
  enabled: boolean;
  css: string;
}

export interface QuickCapturePayload {
  text: string;
  target: 'daily' | 'inbox';
}

export interface QuickCaptureResult {
  relPath: string;
}

export interface VaultSearchSnippet {
  text: string;
  matchStart: number;
  matchEnd: number;
}

export interface VaultSearchResult {
  path: string;
  folder: string;
  title: string;
  matchCount: number;
  snippets: VaultSearchSnippet[];
}

export type ExportResult =
  | { canceled: true }
  | { canceled: false; filePath: string };

export interface NobsidianApi {
  getCurrentVault: () => Promise<VaultInfo | null>;
  selectVaultFolder: () => Promise<VaultInfo | null>;
  readDirTree: () => Promise<FileNode[]>;
  readVaultOrder: () => Promise<Record<string, string[]>>;
  readFile: (relPath: string) => Promise<string>;
  writeFile: (relPath: string, content: string) => Promise<void>;
  createFolder: (relPath: string) => Promise<void>;
  renamePath: (oldRelPath: string, newRelPath: string) => Promise<void>;
  deletePath: (relPath: string) => Promise<void>;
  trashFile: (relPath: string) => Promise<void>;
  saveAsset: (fileName: string, data: Uint8Array | string) => Promise<SaveAssetResult>;
  readGraphIndex: () => Promise<GraphNoteMeta[]>;
  searchVault: (
    query: string,
    options?: { caseSensitive?: boolean },
  ) => Promise<VaultSearchResult[]>;
  exportNotePdf: (relPath: string, rawNoteJson?: string) => Promise<ExportResult>;
  exportNoteMarkdown: (
    relPath: string,
    rawNoteJson?: string,
  ) => Promise<ExportResult>;
  showItemInFolder: (filePath: string) => Promise<void>;
  getBacklinks: (relPath: string) => Promise<BacklinkEntry[]>;
  getTagIndex: () => Promise<TagIndexEntry[]>;
  notify: (title: string, body: string) => Promise<void>;
  getLanguage: () => Promise<'id' | 'en'>;
  setLanguage: (lang: 'id' | 'en') => Promise<'id' | 'en'>;
  onLanguageChanged: (cb: (lang: 'id' | 'en') => void) => () => void;
  quickCapture: {
    save: (payload: QuickCapturePayload) => Promise<QuickCaptureResult>;
    close: () => Promise<void>;
    open: () => Promise<void>;
  };
  onNoteExternallyUpdated: (
    cb: (payload: { relPath: string }) => void,
  ) => () => void;
  snippets: {
    list: () => Promise<CssSnippetItem[]>;
    toggle: (name: string, enabled: boolean) => Promise<CssSnippetItem[]>;
    openFolder: () => Promise<void>;
    onChanged: (cb: () => void) => () => void;
  };
  openExternal: (url: string) => Promise<void>;
  gcal: {
    getStatus: () => Promise<GCalStatus>;
    saveCredentials: (input: {
      clientId: string;
      clientSecret?: string;
      selectedCalendarId?: string;
    }) => Promise<GCalStatus>;
    connect: () => Promise<GCalStatus>;
    disconnect: () => Promise<GCalStatus>;
    listCalendars: () => Promise<GCalCalendarItem[]>;
    listEvents: (params: {
      timeMin: string;
      timeMax: string;
      calendarId?: string;
    }) => Promise<GCalEvent[]>;
    createEvent: (input: GCalEventInput) => Promise<GCalEvent>;
    updateEvent: (
      input: GCalEventInput & { eventId: string },
    ) => Promise<GCalEvent>;
    deleteEvent: (params: { eventId: string; calendarId?: string }) => Promise<void>;
  };
}

declare global {
  interface Window {
    nobsidian: NobsidianApi;
  }
}
