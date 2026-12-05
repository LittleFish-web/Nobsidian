import type { FileKind } from './vault';

export type PaneId = 'left' | 'right';

export type PaneView =
  | { type: 'empty' }
  | { type: 'file'; path: string; kind: FileKind }
  | { type: 'graph' };
