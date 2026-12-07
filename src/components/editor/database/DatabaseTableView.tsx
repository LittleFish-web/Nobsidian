import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignLeft,
  Calendar,
  Check,
  CheckSquare,
  ChevronDown,
  Hash,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Tag,
  Trash2,
  WrapText,
  X,
} from 'lucide-react';
import type { TranslationKey } from '../../../i18n/translations';
import { useTranslation } from '../../../store/useLanguageStore';
import { colIndexToLetter, evaluateDatabaseCell } from '../../../lib/formulaEngine';
import type {
  DatabaseCellValue,
  DatabaseColumn,
  DatabaseColumnType,
  DatabaseData,
  DatabaseRow,
  DatabaseSelectOption,
} from '../../../types/note';
import {
  getColumnWidth,
  getDefaultColumnWidth,
  MAX_COLUMN_WIDTH,
  MIN_COLUMN_WIDTH,
  SELECT_COLORS,
} from './defaultDatabase';

interface DatabaseTableViewProps {
  data: DatabaseData;
  onChange: (next: DatabaseData) => void;
}

const ROW_INDEX_WIDTH = 40;
const ACTION_COL_WIDTH = 44;

function computeIdleRenderedWidths(
  columns: DatabaseColumn[],
  availableWidth: number,
): number[] {
  const baseWidths = columns.map((col, idx) => getColumnWidth(col, idx));
  const count = baseWidths.length;
  if (count === 0 || availableWidth <= 0) return baseWidths;
  if (count === 1) {
    return [Math.max(baseWidths[0], availableWidth)];
  }

  const totalBase = baseWidths.reduce((sum, w) => sum + w, 0);
  if (totalBase >= availableWidth) {
    return baseWidths;
  }

  const deficit = availableWidth - totalBase;
  let allocated = 0;
  return baseWidths.map((w, idx) => {
    if (idx === count - 1) {
      return w + (deficit - allocated);
    }
    const share = Math.round(deficit * (w / totalBase));
    allocated += share;
    return w + share;
  });
}

const COLUMN_TYPE_KEY_MAP: Record<DatabaseColumnType, TranslationKey> = {
  text: 'db.colType.text',
  number: 'db.colType.number',
  date: 'db.colType.date',
  select: 'db.colType.select',
  checkbox: 'db.colType.checkbox',
};

const COLUMN_TYPE_OPTIONS: Array<{ value: DatabaseColumnType; label: string }> = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'select', label: 'Select / Status' },
  { value: 'checkbox', label: 'Checkbox' },
];

interface PopoverCoords {
  top: number;
  left: number;
  minWidth: number;
}

function clampPopoverCoords(
  rect: DOMRect,
  estimatedWidth: number,
  estimatedHeight: number,
): PopoverCoords {
  const margin = 8;
  const width = Math.max(rect.width, estimatedWidth);
  const maxLeft = Math.max(margin, window.innerWidth - width - margin);
  const left = Math.min(Math.max(margin, rect.left), maxLeft);

  const spaceBelow = window.innerHeight - rect.bottom - margin;
  const top =
    spaceBelow >= estimatedHeight || rect.top < estimatedHeight
      ? Math.min(
          rect.bottom + 4,
          Math.max(margin, window.innerHeight - estimatedHeight - margin),
        )
      : Math.max(margin, rect.top - estimatedHeight - 4);

  return { top, left, minWidth: width };
}

function getDefaultCellValue(type: DatabaseColumnType): DatabaseCellValue {
  if (type === 'checkbox') return false;
  if (type === 'number') return null;
  return '';
}

function ColumnTypeIcon({ type }: { type: DatabaseColumnType }) {
  const cls = 'h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]';
  switch (type) {
    case 'number':
      return <Hash className={cls} />;
    case 'date':
      return <Calendar className={cls} />;
    case 'select':
      return <Tag className={cls} />;
    case 'checkbox':
      return <CheckSquare className={cls} />;
    case 'text':
    default:
      return <AlignLeft className={cls} />;
  }
}

interface ColumnNameInputProps {
  name: string;
  onCommit: (nextName: string) => void;
}

function ColumnNameInput({ name, onCommit }: ColumnNameInputProps) {
  const [draft, setDraft] = useState(name);
  const focusedRef = useRef(false);

  useEffect(() => {
    if (!focusedRef.current) {
      setDraft(name);
    }
  }, [name]);

  const commit = () => {
    const clean = draft.trim() || name;
    setDraft(clean);
    if (clean !== name) {
      onCommit(clean);
    }
  };

  return (
    <input
      type="text"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={() => {
        focusedRef.current = true;
      }}
      onBlur={() => {
        focusedRef.current = false;
        commit();
      }}
      onMouseDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          commit();
          e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          setDraft(name);
          focusedRef.current = false;
          e.currentTarget.blur();
        }
      }}
      className="min-w-0 flex-1 select-text bg-transparent font-semibold text-[var(--text-primary)] caret-[var(--accent)] outline-none focus:underline"
    />
  );
}

export function DatabaseTableView({ data, onChange }: DatabaseTableViewProps) {
  const { t } = useTranslation();
  const [editingCell, setEditingCell] = useState<{
    rowId: string;
    colId: string;
  } | null>(null);
  const [cellDraft, setCellDraft] = useState('');
  const cellInputRef = useRef<HTMLInputElement | null>(null);
  const cellTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [newColOpen, setNewColOpen] = useState(false);
  const [newColCoords, setNewColCoords] = useState<PopoverCoords | null>(null);
  const [newColName, setNewColName] = useState('');
  const [newColType, setNewColType] = useState<DatabaseColumnType>('text');
  const addColBtnRef = useRef<HTMLButtonElement | null>(null);
  const addColInputRef = useRef<HTMLInputElement | null>(null);

  const [colMenuPopover, setColMenuPopover] = useState<{
    colId: string;
    colIdx: number;
    coords: PopoverCoords;
  } | null>(null);

  const [statusPopover, setStatusPopover] = useState<{
    rowId: string;
    colId: string;
    coords: PopoverCoords;
  } | null>(null);
  const [newOptionLabel, setNewOptionLabel] = useState('');
  const newOptionInputRef = useRef<HTMLInputElement | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(0);

  const [resizing, setResizing] = useState<{
    colId: string;
    widths: number[];
  } | null>(null);
  const [hoveredResizeColId, setHoveredResizeColId] = useState<string | null>(null);
  const resizingRef = useRef<{ colId: string; widths: number[] } | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const availableWidthRef = useRef(0);
  const dragCleanupRef = useRef<(() => void) | null>(null);

  const availableWidth =
    containerWidth > 0
      ? Math.max(0, containerWidth - ROW_INDEX_WIDTH - ACTION_COL_WIDTH)
      : 0;
  availableWidthRef.current = availableWidth;

  const isColumnWrapped = (col: DatabaseColumn): boolean =>
    col.wrap ?? Boolean(data.wrapCells);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = Math.floor(el.clientWidth);
      setContainerWidth((prev) => (prev === next ? prev : next));
    };

    updateWidth();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateWidth);
      return () => window.removeEventListener('resize', updateWidth);
    }

    const observer = new ResizeObserver(() => {
      updateWidth();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      dragCleanupRef.current?.();
    };
  }, []);

  useEffect(() => {
    if (!editingCell) return;
    const col = data.columns.find((c) => c.id === editingCell.colId);
    const wrapped = col ? isColumnWrapped(col) : false;
    const el = wrapped ? cellTextareaRef.current : cellInputRef.current;
    if (el) {
      el.focus();
      const len = el.value.length;
      try {
        el.setSelectionRange(len, len);
      } catch {
        // Ignore selection range errors on unsupported types
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingCell]);

  useLayoutEffect(() => {
    if (!editingCell) return;
    const el = cellTextareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [editingCell, cellDraft, data.wrapCells, data.columns, resizing, containerWidth]);

  useEffect(() => {
    if (newColOpen) {
      setTimeout(() => addColInputRef.current?.focus(), 0);
    }
  }, [newColOpen]);

  useEffect(() => {
    if (!newColOpen && !statusPopover && !colMenuPopover) return;

    const handleOutsideMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-database-popover="true"]')) return;
      if (newColOpen && addColBtnRef.current?.contains(target)) return;
      setNewColOpen(false);
      setStatusPopover(null);
      setColMenuPopover(null);
      setNewOptionLabel('');
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNewColOpen(false);
        setStatusPopover(null);
        setColMenuPopover(null);
        setNewOptionLabel('');
      }
    };

    const handleScroll = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        typeof target.closest === 'function' &&
        target.closest('[data-database-popover="true"]')
      ) {
        return;
      }
      setNewColOpen(false);
      setStatusPopover(null);
      setColMenuPopover(null);
    };

    document.addEventListener('mousedown', handleOutsideMouseDown);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handleOutsideMouseDown);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [newColOpen, statusPopover, colMenuPopover]);

  const startColumnResize = (
    e: React.MouseEvent<HTMLDivElement>,
    col: DatabaseColumn,
    colIdx: number,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    dragCleanupRef.current?.();

    const startX = e.clientX;
    const startAvailableWidth = availableWidthRef.current;
    const startWidths = computeIdleRenderedWidths(
      dataRef.current.columns,
      startAvailableWidth,
    );
    const startWidth = startWidths[colIdx] ?? getColumnWidth(col, colIdx);
    const initial = { colId: col.id, widths: startWidths };
    resizingRef.current = initial;
    setResizing(initial);
    setHoveredResizeColId(col.id);

    const prevCursor = document.body.style.cursor;
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const delta = moveEvent.clientX - startX;
      let nextWidths: number[];

      if (startWidths.length <= 1) {
        const minW = Math.max(MIN_COLUMN_WIDTH, startAvailableWidth);
        const maxW = Math.min(2400, Math.max(MAX_COLUMN_WIDTH, startAvailableWidth + 600));
        const nextW = Math.min(
          maxW,
          Math.max(minW, Math.round(startWidth + delta)),
        );
        nextWidths = [nextW];
      } else {
        const maxW = Math.max(MAX_COLUMN_WIDTH, startWidth);
        const nextW = Math.min(
          maxW,
          Math.max(MIN_COLUMN_WIDTH, Math.round(startWidth + delta)),
        );
        nextWidths = [...startWidths];
        nextWidths[colIdx] = nextW;

        const sum = nextWidths.reduce((s, w) => s + w, 0);
        if (startAvailableWidth > 0 && sum < startAvailableWidth) {
          const deficit = startAvailableWidth - sum;
          const absorbIdx =
            colIdx < nextWidths.length - 1 ? colIdx + 1 : nextWidths.length - 2;
          if (absorbIdx >= 0) {
            nextWidths[absorbIdx] += deficit;
          }
        }
      }

      const nextState = { colId: col.id, widths: nextWidths };
      resizingRef.current = nextState;
      setResizing(nextState);
    };

    const cleanup = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevUserSelect;
      dragCleanupRef.current = null;
    };

    const handleMouseUp = () => {
      const finalResize = resizingRef.current;
      cleanup();
      resizingRef.current = null;
      setResizing(null);
      setHoveredResizeColId(null);

      if (finalResize) {
        const latest = dataRef.current;
        const nextCols = latest.columns.map((c, idx) => ({
          ...c,
          width: finalResize.widths[idx] ?? c.width,
        }));
        onChangeRef.current({ ...latest, columns: nextCols });
      }
    };

    dragCleanupRef.current = cleanup;
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const resetColumnWidth = (col: DatabaseColumn, colIdx: number) => {
    const defaultWidth = getDefaultColumnWidth(col, colIdx);
    onChange({
      ...data,
      columns: data.columns.map((c) =>
        c.id === col.id ? { ...c, width: defaultWidth } : c,
      ),
    });
  };

  const toggleColumnWrap = (col: DatabaseColumn) => {
    const nextWrap = !isColumnWrapped(col);
    onChange({
      ...data,
      columns: data.columns.map((c) =>
        c.id === col.id ? { ...c, wrap: nextWrap } : c,
      ),
    });
  };

  const updateCell = (rowId: string, colId: string, value: DatabaseCellValue) => {
    const nextRows = data.rows.map((row) =>
      row.id === rowId
        ? { ...row, cells: { ...row.cells, [colId]: value } }
        : row,
    );
    onChange({ ...data, rows: nextRows });
  };

  const startCellEdit = (rowId: string, colId: string, rawVal: DatabaseCellValue) => {
    setStatusPopover(null);
    setNewColOpen(false);
    setColMenuPopover(null);
    setEditingCell({ rowId, colId });
    setCellDraft(rawVal === null || rawVal === undefined ? '' : String(rawVal));
  };

  const commitCellEdit = (row: DatabaseRow, col: DatabaseColumn) => {
    const prevRaw = row.cells[col.id] ?? null;
    let nextVal: DatabaseCellValue;

    if (col.type === 'number') {
      const trimmed = cellDraft.trim();
      if (trimmed === '') {
        nextVal = null;
      } else if (trimmed.startsWith('=')) {
        nextVal = cellDraft;
      } else {
        const parsed = Number(trimmed);
        nextVal = Number.isFinite(parsed) ? parsed : cellDraft;
      }
    } else {
      nextVal = cellDraft;
    }

    if (nextVal !== prevRaw) {
      updateCell(row.id, col.id, nextVal);
    }
    setEditingCell(null);
  };

  const addRow = () => {
    const initialCells: Record<string, DatabaseCellValue> = {};
    for (const col of data.columns) {
      initialCells[col.id] = getDefaultCellValue(col.type);
    }
    const newRow: DatabaseRow = {
      id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      cells: initialCells,
    };
    onChange({ ...data, rows: [...data.rows, newRow] });
  };

  const deleteRow = (rowId: string) => {
    if (editingCell?.rowId === rowId) {
      setEditingCell(null);
    }
    if (statusPopover?.rowId === rowId) {
      setStatusPopover(null);
    }
    onChange({
      ...data,
      rows: data.rows.filter((r) => r.id !== rowId),
    });
  };

  const renameColumn = (colId: string, name: string) => {
    onChange({
      ...data,
      columns: data.columns.map((c) => (c.id === colId ? { ...c, name } : c)),
    });
  };

  const deleteColumn = (colId: string) => {
    if (data.columns.length <= 1) return;
    if (editingCell?.colId === colId) {
      setEditingCell(null);
    }
    if (statusPopover?.colId === colId) {
      setStatusPopover(null);
    }
    if (colMenuPopover?.colId === colId) {
      setColMenuPopover(null);
    }
    if (hoveredResizeColId === colId) {
      setHoveredResizeColId(null);
    }

    const remainingCols = data.columns.filter((c) => c.id !== colId);
    const cleanedRows = data.rows.map((r) => {
      const nextCells = { ...r.cells };
      delete nextCells[colId];
      return { ...r, cells: nextCells };
    });

    const firstSelectId = remainingCols.find((c) => c.type === 'select')?.id;
    const firstDateId = remainingCols.find((c) => c.type === 'date')?.id;
    const firstNumberId = remainingCols.find((c) => c.type === 'number')?.id;
    const fallbackLabelId =
      remainingCols.find((c) => c.type === 'text')?.id || remainingCols[0]?.id || '';

    const nextKanbanColId =
      data.kanbanColumnId && remainingCols.some((c) => c.id === data.kanbanColumnId)
        ? data.kanbanColumnId
        : firstSelectId;

    const nextDateColId =
      data.dateColumnId && remainingCols.some((c) => c.id === data.dateColumnId)
        ? data.dateColumnId
        : firstDateId;

    const nextChart = data.chart
      ? {
          ...data.chart,
          labelColumnId: remainingCols.some((c) => c.id === data.chart?.labelColumnId)
            ? data.chart.labelColumnId
            : fallbackLabelId,
          valueColumnId: remainingCols.some((c) => c.id === data.chart?.valueColumnId)
            ? data.chart.valueColumnId
            : firstNumberId || remainingCols[0]?.id || '',
        }
      : undefined;

    onChange({
      ...data,
      columns: remainingCols,
      rows: cleanedRows,
      kanbanColumnId: nextKanbanColId,
      dateColumnId: nextDateColId,
      ...(nextChart ? { chart: nextChart } : {}),
    });
  };

  const toggleAddColumnPopover = () => {
    setStatusPopover(null);
    setColMenuPopover(null);
    if (newColOpen) {
      setNewColOpen(false);
      return;
    }
    const rect = addColBtnRef.current?.getBoundingClientRect();
    if (rect) {
      setNewColCoords(clampPopoverCoords(rect, 250, 220));
    }
    setNewColName('');
    setNewColType('text');
    setNewColOpen(true);
  };

  const openColumnMenuPopover = (
    e: React.MouseEvent<HTMLButtonElement>,
    colId: string,
    colIdx: number,
  ) => {
    e.stopPropagation();
    setNewColOpen(false);
    setStatusPopover(null);
    if (colMenuPopover?.colId === colId) {
      setColMenuPopover(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setColMenuPopover({
      colId,
      colIdx,
      coords: clampPopoverCoords(rect, 190, 140),
    });
  };

  const addColumn = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newColName.trim();
    if (!trimmed) return;

    const now = Date.now();
    const col: DatabaseColumn = {
      id: `col-${now}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      type: newColType,
      width: getDefaultColumnWidth({ type: newColType }, data.columns.length),
      ...(newColType === 'select' ? { options: [] } : {}),
    };

    const defaultVal = getDefaultCellValue(col.type);
    const nextRows = data.rows.map((row) => ({
      ...row,
      cells: { ...row.cells, [col.id]: defaultVal },
    }));

    onChange({
      ...data,
      columns: [...data.columns, col],
      rows: nextRows,
      ...(col.type === 'select' && !data.kanbanColumnId
        ? { kanbanColumnId: col.id }
        : {}),
      ...(col.type === 'date' && !data.dateColumnId
        ? { dateColumnId: col.id }
        : {}),
    });

    setNewColName('');
    setNewColType('text');
    setNewColOpen(false);
  };

  const openStatusPopover = (
    e: React.MouseEvent<HTMLButtonElement>,
    rowId: string,
    colId: string,
  ) => {
    e.stopPropagation();
    setNewColOpen(false);
    setColMenuPopover(null);
    setEditingCell(null);
    setNewOptionLabel('');

    if (statusPopover?.rowId === rowId && statusPopover.colId === colId) {
      setStatusPopover(null);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    setStatusPopover({
      rowId,
      colId,
      coords: clampPopoverCoords(rect, 220, 260),
    });
  };

  const getColumnOptions = (col: DatabaseColumn): DatabaseSelectOption[] =>
    col.options ?? [];

  const handleAddAndSelectOption = (
    rowId: string,
    col: DatabaseColumn,
    rawLabel: string,
  ) => {
    const clean = rawLabel.trim();
    if (!clean) return;

    const existingOptions = getColumnOptions(col);
    const existing = existingOptions.find(
      (opt) => opt.label.toLowerCase() === clean.toLowerCase(),
    );

    if (existing) {
      updateCell(rowId, col.id, existing.label);
      setNewOptionLabel('');
      setStatusPopover(null);
      return;
    }

    const color =
      SELECT_COLORS[existingOptions.length % SELECT_COLORS.length];
    const newOption: DatabaseSelectOption = {
      id: `opt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: clean,
      color,
    };

    const nextCols = data.columns.map((c) =>
      c.id === col.id ? { ...c, options: [...existingOptions, newOption] } : c,
    );
    const nextRows = data.rows.map((r) =>
      r.id === rowId
        ? { ...r, cells: { ...r.cells, [col.id]: clean } }
        : r,
    );

    onChange({
      ...data,
      columns: nextCols,
      rows: nextRows,
    });
    setNewOptionLabel('');
    setStatusPopover(null);
  };

  const handleDeleteOption = (col: DatabaseColumn, opt: DatabaseSelectOption) => {
    const existingOptions = getColumnOptions(col);
    const nextOptions = existingOptions.filter((o) => o.id !== opt.id);

    const nextCols = data.columns.map((c) =>
      c.id === col.id ? { ...c, options: nextOptions } : c,
    );
    const nextRows = data.rows.map((r) => {
      if (r.cells[col.id] === opt.label) {
        return { ...r, cells: { ...r.cells, [col.id]: '' } };
      }
      return r;
    });

    onChange({
      ...data,
      columns: nextCols,
      rows: nextRows,
    });
  };

  const activeStatusCol = statusPopover
    ? data.columns.find((c) => c.id === statusPopover.colId)
    : undefined;
  const activeStatusRow = statusPopover
    ? data.rows.find((r) => r.id === statusPopover.rowId)
    : undefined;
  const activeMenuCol = colMenuPopover
    ? data.columns.find((c) => c.id === colMenuPopover.colId)
    : undefined;

  const renderedWidths =
    resizing && resizing.widths.length === data.columns.length
      ? resizing.widths
      : computeIdleRenderedWidths(data.columns, availableWidth);

  const totalTableWidth =
    ROW_INDEX_WIDTH +
    renderedWidths.reduce((sum, w) => sum + w, 0) +
    ACTION_COL_WIDTH;

  const renderResizeHandle = (col: DatabaseColumn, colIdx: number) => {
    const isResizingThis = resizing?.colId === col.id;
    const isHighlighted =
      isResizingThis || (!resizing && hoveredResizeColId === col.id);

    return (
      <div
        role="separator"
        aria-orientation="vertical"
        title={t('db.resizeTooltip')}
        style={{ right: -3, width: 6 }}
        onMouseEnter={() => setHoveredResizeColId(col.id)}
        onMouseLeave={() =>
          setHoveredResizeColId((prev) => (prev === col.id ? null : prev))
        }
        onMouseDown={(e) => startColumnResize(e, col, colIdx)}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          resetColumnWidth(col, colIdx);
        }}
        className="absolute bottom-0 top-0 z-20 flex cursor-col-resize select-none justify-center"
      >
        <span
          className={`pointer-events-none absolute -bottom-px -top-px w-[2px] transition-colors ${
            isResizingThis
              ? 'bg-[var(--accent)]'
              : isHighlighted
                ? 'bg-[var(--accent)]/80'
                : 'bg-transparent'
          }`}
        />
      </div>
    );
  };

  return (
    <div ref={containerRef} className="overflow-x-auto bg-[var(--bg-primary)]">
      <table
        style={{
          tableLayout: 'fixed',
          width: `${totalTableWidth}px`,
          minWidth: '100%',
        }}
        className="border-collapse text-xs"
      >
        <colgroup>
          <col style={{ width: `${ROW_INDEX_WIDTH}px` }} />
          {data.columns.map((col, idx) => (
            <col key={col.id} style={{ width: `${renderedWidths[idx]}px` }} />
          ))}
          <col style={{ width: `${ACTION_COL_WIDTH}px` }} />
        </colgroup>

        <thead>
          <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70">
            <th className="border-r border-[var(--border-subtle)] px-1.5 py-1.5 text-center font-mono text-[10px] font-medium text-[var(--text-muted)]">
              #
            </th>
            {data.columns.map((col, colIdx) => (
              <th
                key={col.id}
                className="group relative border-r border-[var(--border-subtle)] py-1.5 pl-2.5 pr-3 text-left font-medium"
              >
                <div className="flex items-center gap-1.5">
                  <span
                    title={t('db.colHeaderTooltip', { letter: colIndexToLetter(colIdx), type: t(COLUMN_TYPE_KEY_MAP[col.type]) })}
                    className="inline-flex shrink-0 items-center"
                  >
                    <ColumnTypeIcon type={col.type} />
                  </span>
                  <ColumnNameInput
                    name={col.name}
                    onCommit={(nextName) => renameColumn(col.id, nextName)}
                  />
                  <button
                    type="button"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => openColumnMenuPopover(e, col.id, colIdx)}
                    title={t('db.colOptionsTooltip')}
                    className="shrink-0 rounded p-0.5 text-[var(--text-muted)] opacity-0 transition-opacity hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] group-hover:opacity-100"
                  >
                    <MoreHorizontal className="h-3 w-3" />
                  </button>
                  {data.columns.length > 1 && (
                    <button
                      type="button"
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteColumn(col.id);
                      }}
                      title={t('db.deleteColTooltip')}
                      className="shrink-0 rounded p-0.5 text-[var(--text-muted)] opacity-0 transition-opacity hover:bg-rose-500/15 hover:text-rose-500 group-hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
                {renderResizeHandle(col, colIdx)}
              </th>
            ))}
            <th className="px-1 py-1.5 text-center font-normal">
              <button
                ref={addColBtnRef}
                type="button"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={toggleAddColumnPopover}
                title={t('db.addColTooltip')}
                aria-label={t('db.addColTooltip')}
                className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </th>
          </tr>
        </thead>

        <tbody>
          {data.rows.map((row, rowIdx) => (
            <tr
              key={row.id}
              className="group/row border-b border-[var(--border-subtle)] last:border-b-0 hover:bg-[var(--bg-hover)]/40"
            >
              <td className="border-r border-[var(--border-subtle)] px-1.5 py-1.5 text-center align-top font-mono text-[10px] text-[var(--text-muted)]">
                {rowIdx + 1}
              </td>

              {data.columns.map((col, colIdx) => {
                const rawVal = row.cells[col.id] ?? null;
                const wrapped = isColumnWrapped(col);
                const isEditing =
                  editingCell?.rowId === row.id && editingCell.colId === col.id;

                if (col.type === 'checkbox') {
                  return (
                    <td
                      key={col.id}
                      className="relative border-r border-[var(--border-subtle)] py-1.5 pl-2.5 pr-3 text-center align-middle"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(rawVal)}
                        onMouseDown={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          updateCell(row.id, col.id, e.target.checked)
                        }
                        className="h-3.5 w-3.5 cursor-pointer accent-[var(--accent)]"
                      />
                      {renderResizeHandle(col, colIdx)}
                    </td>
                  );
                }

                if (col.type === 'date') {
                  return (
                    <td
                      key={col.id}
                      className="relative border-r border-[var(--border-subtle)] py-1 pl-2.5 pr-3 align-middle"
                    >
                      <input
                        type="date"
                        value={typeof rawVal === 'string' ? rawVal : ''}
                        onMouseDown={(e) => e.stopPropagation()}
                        onChange={(e) => updateCell(row.id, col.id, e.target.value)}
                        onKeyDown={(e) => e.stopPropagation()}
                        className="w-full select-text bg-transparent text-xs text-[var(--text-primary)] caret-[var(--accent)] outline-none"
                      />
                      {renderResizeHandle(col, colIdx)}
                    </td>
                  );
                }

                if (col.type === 'select') {
                  const options = getColumnOptions(col);
                  const currentLabel = typeof rawVal === 'string' ? rawVal : '';
                  const matchedOpt = options.find((o) => o.label === currentLabel);
                  const isOpen =
                    statusPopover?.rowId === row.id && statusPopover.colId === col.id;

                  return (
                    <td
                      key={col.id}
                      className={`relative border-r border-[var(--border-subtle)] py-1 pl-2.5 pr-3 ${
                        wrapped ? 'align-top' : 'align-middle'
                      }`}
                    >
                      <button
                        type="button"
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => openStatusPopover(e, row.id, col.id)}
                        style={
                          matchedOpt
                            ? {
                                backgroundColor: `${matchedOpt.color}22`,
                                color: matchedOpt.color,
                              }
                            : undefined
                        }
                        className={`flex w-full items-center justify-between gap-1.5 rounded px-2 py-0.5 text-left text-[11px] font-medium transition-colors ${
                          wrapped
                            ? 'flex-wrap whitespace-normal break-words'
                            : 'whitespace-nowrap'
                        } ${
                          matchedOpt
                            ? 'hover:brightness-110'
                            : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                        } ${isOpen ? 'ring-1 ring-[var(--accent)]' : ''}`}
                      >
                        <span
                          className={`flex min-w-0 items-center gap-1.5 ${
                            wrapped ? 'flex-wrap' : ''
                          }`}
                        >
                          {matchedOpt && (
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: matchedOpt.color }}
                            />
                          )}
                          <span
                            className={
                              wrapped
                                ? 'whitespace-normal break-words [overflow-wrap:anywhere]'
                                : 'truncate'
                            }
                          >
                            {currentLabel || '—'}
                          </span>
                        </span>
                        <ChevronDown className="h-3 w-3 shrink-0 opacity-65" />
                      </button>
                      {renderResizeHandle(col, colIdx)}
                    </td>
                  );
                }

                // Text or Number/Formula cell
                const evaluated = evaluateDatabaseCell(
                  data.rows,
                  data.columns,
                  rowIdx,
                  colIdx,
                );
                const rawInputValue =
                  rawVal === null || rawVal === undefined ? '' : String(rawVal);

                return (
                  <td
                    key={col.id}
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={() => {
                      if (!isEditing) {
                        startCellEdit(row.id, col.id, rawVal);
                      }
                    }}
                    className={`relative border-r border-[var(--border-subtle)] py-1 pl-2.5 pr-3 ${
                      wrapped ? 'align-top' : 'align-middle'
                    }`}
                  >
                    {isEditing ? (
                      wrapped ? (
                        <textarea
                          ref={cellTextareaRef}
                          rows={1}
                          value={cellDraft}
                          onChange={(e) => setCellDraft(e.target.value)}
                          onMouseDown={(e) => e.stopPropagation()}
                          onBlur={() => commitCellEdit(row, col)}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              commitCellEdit(row, col);
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              setEditingCell(null);
                            }
                          }}
                          placeholder={
                            col.type === 'number' ? t('db.numberFormulaPlaceholder') : ''
                          }
                          className="block w-full resize-none overflow-hidden whitespace-pre-wrap break-words select-text rounded bg-[var(--bg-secondary)] px-1.5 py-0.5 text-xs leading-relaxed text-[var(--text-primary)] caret-[var(--accent)] outline-none ring-1 ring-[var(--accent)]"
                        />
                      ) : (
                        <input
                          ref={cellInputRef}
                          type="text"
                          value={cellDraft}
                          onChange={(e) => setCellDraft(e.target.value)}
                          onMouseDown={(e) => e.stopPropagation()}
                          onBlur={() => commitCellEdit(row, col)}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitCellEdit(row, col);
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              setEditingCell(null);
                            }
                          }}
                          placeholder={
                            col.type === 'number' ? t('db.numberFormulaPlaceholder') : ''
                          }
                          className="w-full select-text rounded bg-[var(--bg-secondary)] px-1.5 py-0.5 text-xs text-[var(--text-primary)] caret-[var(--accent)] outline-none ring-1 ring-[var(--accent)]"
                        />
                      )
                    ) : (
                      <div
                        className={`flex min-h-[22px] cursor-text justify-between gap-1 px-1 ${
                          wrapped ? 'items-start py-0.5' : 'items-center'
                        }`}
                      >
                        <span
                          className={`min-w-0 flex-1 ${
                            wrapped
                              ? 'whitespace-pre-wrap break-words [overflow-wrap:anywhere] leading-relaxed'
                              : 'block overflow-hidden text-ellipsis whitespace-nowrap'
                          } ${
                            evaluated.error
                              ? 'font-mono text-rose-500'
                              : col.type === 'number'
                                ? 'font-mono text-[var(--text-primary)]'
                                : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {evaluated.display || (
                            <span className="text-[var(--text-muted)] opacity-35">&nbsp;</span>
                          )}
                        </span>
                        {evaluated.isFormula && (
                          <span
                            title={t('db.formulaTooltip', { formula: rawInputValue })}
                            className="shrink-0 rounded bg-[var(--accent-soft)] px-1 font-mono text-[9px] font-semibold text-[var(--accent)]"
                          >
                            fx
                          </span>
                        )}
                      </div>
                    )}
                    {renderResizeHandle(col, colIdx)}
                  </td>
                );
              })}

              <td className="px-1.5 py-1 text-center align-middle">
                <button
                  type="button"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteRow(row.id);
                  }}
                  title={t('db.deleteRowTooltip')}
                  className="rounded p-1 text-[var(--text-muted)] opacity-55 transition-opacity hover:bg-rose-500/15 hover:text-rose-500 group-hover/row:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Notion-style minimalist "+ New" row */}
      <button
        type="button"
        style={{ minWidth: `${totalTableWidth}px` }}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={addRow}
        className="flex w-full items-center gap-1.5 border-t border-[var(--border-subtle)] px-3 py-1.5 text-left text-xs text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)]/60 hover:text-[var(--text-primary)]"
      >
        <Plus className="h-3.5 w-3.5" />
        <span>{t('db.newRow')}</span>
      </button>

      {/* Portal Popover: Menu Kolom (Wrap kolom, Reset lebar, Hapus) */}
      {colMenuPopover &&
        activeMenuCol &&
        createPortal(
          <div
            data-database-popover="true"
            style={{
              position: 'fixed',
              top: colMenuPopover.coords.top,
              left: colMenuPopover.coords.left,
              width: colMenuPopover.coords.minWidth,
              zIndex: 9999,
            }}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            className="nobsidian-animate-pop rounded-none border border-[var(--border-strong)] bg-[var(--bg-secondary)] p-1.5 text-xs shadow-xl"
          >
            <button
              type="button"
              onClick={() => {
                toggleColumnWrap(activeMenuCol);
                setColMenuPopover(null);
              }}
              className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              <span className="flex items-center gap-2">
                <WrapText className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                <span>{t('db.wrapColumn')}</span>
              </span>
              {isColumnWrapped(activeMenuCol) && (
                <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                resetColumnWidth(activeMenuCol, colMenuPopover.colIdx);
                setColMenuPopover(null);
              }}
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <span>{t('db.resetWidth')}</span>
            </button>

            {data.columns.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  deleteColumn(activeMenuCol.id);
                  setColMenuPopover(null);
                }}
                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-rose-500 hover:bg-rose-500/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t('db.deleteColMenu')}</span>
              </button>
            )}
          </div>,
          document.body,
        )}

      {/* Portal Popover: Tambah Kolom */}
      {newColOpen &&
        newColCoords &&
        createPortal(
          <div
            data-database-popover="true"
            style={{
              position: 'fixed',
              top: newColCoords.top,
              left: newColCoords.left,
              width: newColCoords.minWidth,
              zIndex: 9999,
            }}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            className="nobsidian-animate-pop rounded-none border border-[var(--border-strong)] bg-[var(--bg-secondary)] p-3 text-xs shadow-xl"
          >
            <div className="mb-2 text-[11px] font-semibold text-[var(--text-primary)]">
              {t('db.addColTitle')}
            </div>
            <form onSubmit={addColumn} className="space-y-2.5">
              <input
                ref={addColInputRef}
                type="text"
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                onMouseDown={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder={t('db.colNamePlaceholder')}
                className="w-full select-text rounded border border-[var(--border-strong)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] caret-[var(--accent)] outline-none focus:border-[var(--accent)]"
              />

              <div>
                <div className="mb-1 text-[10px] font-medium text-[var(--text-muted)]">
                  {t('db.colTypeLabel')}
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {COLUMN_TYPE_OPTIONS.map((opt) => {
                    const selected = newColType === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setNewColType(opt.value)}
                        className={`rounded border px-2 py-1 text-left text-[11px] transition-colors ${
                          selected
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--accent)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setNewColOpen(false)}
                  className="rounded px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={!newColName.trim()}
                  className="rounded bg-[var(--accent)] px-3 py-1 text-[11px] font-medium text-white hover:opacity-90 disabled:opacity-40"
                >
                  {t('db.addColSubmit')}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}

      {/* Portal Popover: Select / Status Options */}
      {statusPopover &&
        activeStatusCol &&
        activeStatusRow &&
        createPortal(
          <div
            data-database-popover="true"
            style={{
              position: 'fixed',
              top: statusPopover.coords.top,
              left: statusPopover.coords.left,
              width: statusPopover.coords.minWidth,
              zIndex: 9999,
            }}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            className="nobsidian-animate-pop rounded-none border border-[var(--border-strong)] bg-[var(--bg-secondary)] p-2 text-xs shadow-xl"
          >
            <div className="mb-1.5 flex items-center justify-between px-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              <span>{t('db.chooseOption')}</span>
              {Boolean(activeStatusRow.cells[activeStatusCol.id]) && (
                <button
                  type="button"
                  onClick={() => {
                    updateCell(activeStatusRow.id, activeStatusCol.id, '');
                    setStatusPopover(null);
                  }}
                  className="rounded px-1.5 py-0.5 text-[10px] font-medium normal-case text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                >
                  {t('db.clearOption')}
                </button>
              )}
            </div>

            <div className="max-h-44 space-y-1 overflow-y-auto">
              {getColumnOptions(activeStatusCol).map((opt) => {
                const isSelected =
                  activeStatusRow.cells[activeStatusCol.id] === opt.label;
                return (
                  <div
                    key={opt.id}
                    className="group/opt flex items-center gap-1 rounded hover:bg-[var(--bg-hover)]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        updateCell(activeStatusRow.id, activeStatusCol.id, opt.label);
                        setStatusPopover(null);
                      }}
                      className="flex min-w-0 flex-1 items-center justify-between gap-2 px-2 py-1 text-left"
                    >
                      <span
                        className="inline-flex max-w-full items-center gap-1.5 truncate rounded px-1.5 py-0.5 text-[11px] font-medium"
                        style={{
                          backgroundColor: `${opt.color}22`,
                          color: opt.color,
                        }}
                      >
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: opt.color }}
                        />
                        <span className="truncate">{opt.label}</span>
                      </span>
                      {isSelected && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteOption(activeStatusCol, opt)}
                      title={t('db.deleteOptionTooltip', { label: opt.label })}
                      className="mr-1 rounded p-1 text-[var(--text-muted)] opacity-60 transition-opacity hover:bg-rose-500/15 hover:text-rose-500 group-hover/opt:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}

              {getColumnOptions(activeStatusCol).length === 0 && (
                <div className="px-2 py-1.5 text-[11px] text-[var(--text-muted)]">
                  {t('db.noOptionsHint')}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAddAndSelectOption(
                  activeStatusRow.id,
                  activeStatusCol,
                  newOptionLabel,
                );
              }}
              className="mt-2 flex items-center gap-1 border-t border-[var(--border-subtle)] pt-2"
            >
              <input
                ref={newOptionInputRef}
                type="text"
                value={newOptionLabel}
                onChange={(e) => setNewOptionLabel(e.target.value)}
                onMouseDown={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder={t('db.newOptionPlaceholder')}
                className="min-w-0 flex-1 select-text rounded border border-[var(--border-strong)] bg-[var(--bg-primary)] px-2 py-1 text-[11px] text-[var(--text-primary)] caret-[var(--accent)] outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                disabled={!newOptionLabel.trim()}
                className="shrink-0 rounded bg-[var(--accent)] px-2 py-1 text-[11px] font-medium text-white hover:opacity-90 disabled:opacity-40"
              >
                {t('common.add')}
              </button>
            </form>
          </div>,
          document.body,
        )}
    </div>
  );
}
