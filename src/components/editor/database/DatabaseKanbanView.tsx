import { useState } from 'react';
import { GripVertical, Plus } from 'lucide-react';
import { useTranslation } from '../../../store/useLanguageStore';
import { evaluateDatabaseCell } from '../../../lib/formulaEngine';
import type { DatabaseData, DatabaseRow } from '../../../types/note';
import { SELECT_COLORS } from './defaultDatabase';

const KANBAN_CARD_MIME = 'application/x-nobsidian-kanban-card';

interface DatabaseKanbanViewProps {
  data: DatabaseData;
  onChange: (next: DatabaseData) => void;
}

export function DatabaseKanbanView({ data, onChange }: DatabaseKanbanViewProps) {
  const { t } = useTranslation();
  const selectColumns = data.columns.filter((c) => c.type === 'select');
  const activeSelectCol =
    selectColumns.find((c) => c.id === data.kanbanColumnId) || selectColumns[0];

  const [draggingRowId, setDraggingRowId] = useState<string | null>(null);
  const [hoverLane, setHoverLane] = useState<string | null>(null);
  const [newLaneName, setNewLaneName] = useState('');

  if (!activeSelectCol) {
    const addSelectColumn = () => {
      const newCol = {
        id: `col-status-${Date.now()}`,
        name: 'Status',
        type: 'select' as const,
        width: 180,
        options: [],
      };
      const nextRows = data.rows.map((r) => ({
        ...r,
        cells: { ...r.cells, [newCol.id]: '' },
      }));
      onChange({
        ...data,
        columns: [...data.columns, newCol],
        rows: nextRows,
        kanbanColumnId: newCol.id,
      });
    };

    return (
      <div className="flex flex-col items-center justify-center gap-2.5 bg-[var(--bg-primary)] p-6 text-center text-xs text-[var(--text-muted)]">
        <p>
          {t('db.kanbanNoSelect')}
        </p>
        <button
          type="button"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={addSelectColumn}
          className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
        >
          <Plus className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span>{t('db.kanbanAddSelect')}</span>
        </button>
      </div>
    );
  }

  const titleCol =
    data.columns.find((c) => c.type === 'text') || data.columns[0];
  const options = activeSelectCol.options ?? [];
  const lanes = [
    ...options.map((o) => ({ label: o.label, color: o.color })),
    { label: '', color: '#9b9a97' },
  ];

  const addLaneOption = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newLaneName.trim();
    if (!clean) return;
    if (options.some((o) => o.label.toLowerCase() === clean.toLowerCase())) {
      setNewLaneName('');
      return;
    }
    const color = SELECT_COLORS[options.length % SELECT_COLORS.length];
    const nextOption = {
      id: `opt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: clean,
      color,
    };
    onChange({
      ...data,
      columns: data.columns.map((c) =>
        c.id === activeSelectCol.id
          ? { ...c, options: [...options, nextOption] }
          : c,
      ),
    });
    setNewLaneName('');
  };

  const moveCardToLane = (rowId: string, laneLabel: string) => {
    const nextRows = data.rows.map((r) =>
      r.id === rowId
        ? { ...r, cells: { ...r.cells, [activeSelectCol.id]: laneLabel } }
        : r,
    );
    onChange({ ...data, rows: nextRows });
  };

  const addCardToLane = (laneLabel: string) => {
    const newRow: DatabaseRow = {
      id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      cells: {
        ...(titleCol ? { [titleCol.id]: t('db.kanbanNewCard') } : {}),
        [activeSelectCol.id]: laneLabel,
      },
    };
    onChange({ ...data, rows: [...data.rows, newRow] });
  };

  return (
    <div className="bg-[var(--bg-primary)] p-3">
      {selectColumns.length > 1 && (
        <div className="mb-3 flex items-center gap-2 text-xs">
          <span className="text-[var(--text-muted)]">{t('db.kanbanGroupBy')}</span>
          <select
            value={activeSelectCol.id}
            onChange={(e) =>
              onChange({ ...data, kanbanColumnId: e.target.value })
            }
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2 py-0.5 text-xs text-[var(--text-primary)] outline-none"
          >
            {selectColumns.map((col) => (
              <option key={col.id} value={col.id}>
                {col.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="flex gap-3 overflow-x-auto pb-2">
        {lanes.map((lane) => {
          const cards = data.rows.filter((row) => {
            const val = String(row.cells[activeSelectCol.id] ?? '');
            if (lane.label === '') {
              return !options.some((o) => o.label === val);
            }
            return val === lane.label;
          });

          if (lane.label === '' && cards.length === 0 && options.length > 0) {
            return null;
          }

          const isOver = hoverLane === lane.label;

          return (
            <div
              key={lane.label || '__uncategorized__'}
              onDragOver={(e) => {
                if (!Array.from(e.dataTransfer.types).includes(KANBAN_CARD_MIME)) {
                  return;
                }
                e.preventDefault();
                e.stopPropagation();
                setHoverLane(lane.label);
              }}
              onDragLeave={() => {
                if (hoverLane === lane.label) setHoverLane(null);
              }}
              onDrop={(e) => {
                if (!Array.from(e.dataTransfer.types).includes(KANBAN_CARD_MIME)) {
                  return;
                }
                e.preventDefault();
                e.stopPropagation();
                const rowId = e.dataTransfer.getData(KANBAN_CARD_MIME);
                setHoverLane(null);
                setDraggingRowId(null);
                if (rowId) moveCardToLane(rowId, lane.label);
              }}
              className={`flex w-56 shrink-0 flex-col rounded-lg border p-2 transition-colors ${
                isOver
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]'
              }`}
            >
              <div className="mb-2 flex items-center justify-between px-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: lane.color }}
                  />
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {lane.label || t('db.kanbanUncategorized')}
                  </span>
                </div>
                <span className="rounded bg-[var(--bg-hover)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                  {cards.length}
                </span>
              </div>

              <div className="space-y-1.5">
                {cards.map((row) => {
                  const rowIdx = data.rows.findIndex((r) => r.id === row.id);
                  const titleColIdx = data.columns.findIndex(
                    (c) => c.id === titleCol?.id,
                  );
                  const titleEval =
                    titleColIdx >= 0
                      ? evaluateDatabaseCell(
                          data.rows,
                          data.columns,
                          rowIdx,
                          titleColIdx,
                        )
                      : null;

                  return (
                    <div
                      key={row.id}
                      draggable
                      onDragStart={(e) => {
                        e.stopPropagation();
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData(KANBAN_CARD_MIME, row.id);
                        setDraggingRowId(row.id);
                      }}
                      onDragEnd={() => {
                        setDraggingRowId(null);
                        setHoverLane(null);
                      }}
                      className={`cursor-grab rounded-md border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-2 shadow-sm transition-all active:cursor-grabbing ${
                        draggingRowId === row.id ? 'opacity-45 scale-[0.98]' : ''
                      }`}
                    >
                      <div className="flex items-start gap-1.5">
                        <GripVertical className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium text-[var(--text-primary)]">
                            {titleEval?.display || 'Tanpa Judul'}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {data.columns
                              .filter(
                                (c) =>
                                  c.id !== titleCol?.id &&
                                  c.id !== activeSelectCol.id,
                              )
                              .map((extraCol) => {
                                const cIdx = data.columns.findIndex(
                                  (c) => c.id === extraCol.id,
                                );
                                const ev = evaluateDatabaseCell(
                                  data.rows,
                                  data.columns,
                                  rowIdx,
                                  cIdx,
                                );
                                if (!ev.display) return null;
                                return (
                                  <span
                                    key={extraCol.id}
                                    className="rounded bg-[var(--bg-secondary)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]"
                                  >
                                    {extraCol.name}: {ev.display}
                                  </span>
                                );
                              })}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => addCardToLane(lane.label)}
                className="mt-2 flex items-center gap-1 rounded px-2 py-1 text-[11px] text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <Plus className="h-3 w-3" />
                <span>{t('db.kanbanAddCard')}</span>
              </button>
            </div>
          );
        })}

        {/* Inline add group form */}
        <form
          onSubmit={addLaneOption}
          onMouseDown={(e) => e.stopPropagation()}
          className="flex w-52 shrink-0 flex-col justify-start gap-1.5 self-start rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 p-2"
        >
          <input
            type="text"
            value={newLaneName}
            onChange={(e) => setNewLaneName(e.target.value)}
            onMouseDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            placeholder="Nama grup baru..."
            className="w-full select-text rounded border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-1 text-xs text-[var(--text-primary)] caret-[var(--accent)] outline-none focus:border-[var(--accent)]"
          />
          <button
            type="submit"
            disabled={!newLaneName.trim()}
            className="inline-flex items-center justify-center gap-1 rounded bg-[var(--bg-hover)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--accent)] hover:text-white disabled:opacity-45"
          >
            <Plus className="h-3 w-3" />
            <span>{t('db.kanbanAddGroup')}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
