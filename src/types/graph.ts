import type { FileKind } from './vault';

export type GraphNodeKind = 'vault' | 'folder' | 'note' | 'media' | 'canvas';

export interface GraphNode {
  id: string;
  label: string;
  kind: GraphNodeKind;
  filePath?: string;
  fileKind?: FileKind;
  degree: number;
  x?: number;
  y?: number;
}

export interface GraphLink {
  source: string | GraphNode;
  target: string | GraphNode;
  kind: 'hierarchy' | 'wikilink';
}

export interface GraphData {
  nodes: GraphNode[];
  links: GraphLink[];
}
