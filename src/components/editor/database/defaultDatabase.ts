import type {
  DatabaseColumn,
  DatabaseData,
  DatabaseSelectOption,
} from '../../../types/note';

export const MIN_COLUMN_WIDTH = 90;
export const MAX_COLUMN_WIDTH = 600;

export const SELECT_COLORS = [
  '#0ea5e9',
  '#f59e0b',
  '#10b981',
  '#8b5cf6',
  '#f43f5e',
  '#64748b',
];

export const DEFAULT_STATUS_OPTIONS: DatabaseSelectOption[] = [
  { id: 'opt-todo', label: 'Todo', color: '#64748b' },
  { id: 'opt-progress', label: 'Proses', color: '#f59e0b' },
  { id: 'opt-done', label: 'Selesai', color: '#10b981' },
];

export function getDefaultColumnWidth(
  col: Pick<DatabaseColumn, 'type'>,
  colIdx: number,
): number {
  if (colIdx === 0 || col.type === 'text') return 240;
  return 160;
}

export function getColumnWidth(col: DatabaseColumn, colIdx: number): number {
  if (typeof col.width === 'number' && Number.isFinite(col.width)) {
    return Math.min(2400, Math.max(MIN_COLUMN_WIDTH, Math.round(col.width)));
  }
  return getDefaultColumnWidth(col, colIdx);
}

export function createDefaultDatabase(): DatabaseData {
  const idSuffix = Math.random().toString(36).slice(2, 8);
  const colNameId = 'col-name';
  const colTagsId = 'col-tags';

  return {
    id: `db-${Date.now()}-${idSuffix}`,
    title: '',
    activeView: 'table',
    wrapCells: false,
    kanbanColumnId: colTagsId,
    dateColumnId: undefined,
    chart: {
      enabled: false,
      type: 'bar',
      labelColumnId: colNameId,
      valueColumnId: '',
    },
    columns: [
      { id: colNameId, name: 'Name', type: 'text', width: 240 },
      { id: colTagsId, name: 'Tags', type: 'select', width: 180, options: [] },
    ],
    rows: [
      {
        id: `row-1-${idSuffix}`,
        cells: { [colNameId]: '', [colTagsId]: '' },
      },
      {
        id: `row-2-${idSuffix}`,
        cells: { [colNameId]: '', [colTagsId]: '' },
      },
      {
        id: `row-3-${idSuffix}`,
        cells: { [colNameId]: '', [colTagsId]: '' },
      },
    ],
  };
}
