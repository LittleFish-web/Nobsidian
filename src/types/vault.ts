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
}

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
  saveAsset: (fileName: string, data: Uint8Array | string) => Promise<SaveAssetResult>;
  readGraphIndex: () => Promise<GraphNoteMeta[]>;
  openExternal: (url: string) => Promise<void>;
}

declare global {
  interface Window {
    nobsidian: NobsidianApi;
  }
}
