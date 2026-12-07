import { useEffect, useRef, useState } from 'react';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import {
  BarChart3,
  Calendar,
  Kanban,
  Table2,
  Trash2,
  WrapText,
} from 'lucide-react';
import { normalizeDatabaseData } from '../../../lib/noteUtils';
import { useTranslation } from '../../../store/useLanguageStore';
import type { DatabaseData, DatabaseViewMode } from '../../../types/note';
import { DatabaseCalendarView } from './DatabaseCalendarView';
import { DatabaseChartPanel } from './DatabaseChartPanel';
import { DatabaseKanbanView } from './DatabaseKanbanView';
import { DatabaseTableView } from './DatabaseTableView';

export function DatabaseBlockView({
  node,
  editor,
  getPos,
  updateAttributes,
  deleteNode,
}: NodeViewProps) {
  const { t } = useTranslation();
  const rawData = node.attrs.data as Partial<DatabaseData> | undefined;
  const data = normalizeDatabaseData(rawData);

  const [titleDraft, setTitleDraft] = useState(data.title);
  const titleFocusedRef = useRef(false);

  useEffect(() => {
    if (!titleFocusedRef.current) {
      setTitleDraft(data.title);
    }
  }, [data.title]);

  const updateData = (next: DatabaseData) => {
    updateAttributes({ data: next });
  };

  const commitTitle = () => {
    if (titleDraft !== data.title) {
      updateData({ ...data, title: titleDraft });
    }
  };

  const chartConfig = data.chart || {
    enabled: false,
    type: 'bar' as const,
    labelColumnId: data.columns[0]?.id || '',
    valueColumnId:
      data.columns.find((c) => c.type === 'number')?.id ||
      data.columns[0]?.id ||
      '',
  };

  const toggleChart = () => {
    updateData({
      ...data,
      chart: {
        ...chartConfig,
        enabled: !chartConfig.enabled,
      },
    });
  };

  const toggleWrapCells = () => {
    const nextWrap = !Boolean(data.wrapCells);
    const nextCols = data.columns.map((c) => {
      const { wrap: _removed, ...rest } = c;
      return rest;
    });
    updateData({
      ...data,
      wrapCells: nextWrap,
      columns: nextCols,
    });
  };

  const focusParagraphBelow = () => {
    if (!editor || editor.isDestroyed) return;
    const pos = typeof getPos === 'function' ? getPos() : undefined;
    if (typeof pos !== 'number') {
      editor.chain().focus('end').run();
      return;
    }

    const afterPos = pos + node.nodeSize;
    const nodeAfter = editor.state.doc.nodeAt(afterPos);
    if (nodeAfter && nodeAfter.isTextblock) {
      editor.chain().focus().setTextSelection(afterPos + 1).run();
    } else {
      editor
        .chain()
        .focus()
        .insertContentAt(afterPos, { type: 'paragraph' })
        .setTextSelection(afterPos + 1)
        .run();
    }
  };

  const views: Array<{ id: DatabaseViewMode; label: string; icon: React.ReactNode }> = [
    { id: 'table', label: t('db.viewTable'), icon: <Table2 className="h-3.5 w-3.5" /> },
    { id: 'kanban', label: t('db.viewKanban'), icon: <Kanban className="h-3.5 w-3.5" /> },
    { id: 'calendar', label: t('db.viewCalendar'), icon: <Calendar className="h-3.5 w-3.5" /> },
  ];

  return (
    <NodeViewWrapper
      className="my-5"
      draggable={false}
      onKeyDown={(e: React.KeyboardEvent) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          focusParagraphBelow();
        }
      }}
    >
      <div
        data-database-root="true"
        className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)]"
      >
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3 py-2 text-xs">
          <div className="flex min-w-0 items-center gap-2">
            <Table2 className="h-4 w-4 shrink-0 text-[var(--accent)]" />
            <input
              type="text"
              value={titleDraft}
              placeholder={t('db.untitled')}
              onChange={(e) => setTitleDraft(e.target.value)}
              onFocus={() => {
                titleFocusedRef.current = true;
              }}
              onBlur={() => {
                titleFocusedRef.current = false;
                commitTitle();
              }}
              onMouseDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitTitle();
                  e.currentTarget.blur();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setTitleDraft(data.title);
                  titleFocusedRef.current = false;
                  e.currentTarget.blur();
                }
              }}
              className="min-w-[120px] select-text bg-transparent text-xs font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] caret-[var(--accent)] outline-none focus:underline"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 select-none">
            {/* View Switcher */}
            <div className="flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-0.5">
              {views.map((v) => {
                const active = data.activeView === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => updateData({ ...data, activeView: v.id })}
                    className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {v.icon}
                    <span>{v.label}</span>
                  </button>
                );
              })}
            </div>

            {data.activeView === 'table' && (
              <button
                type="button"
                onClick={toggleWrapCells}
                aria-pressed={Boolean(data.wrapCells)}
                title={t('db.wrapCellsTooltip')}
                className={`flex items-center gap-1 rounded-none border px-2 py-1 text-[11px] font-medium transition-colors ${
                  data.wrapCells
                    ? 'border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <WrapText className="h-3.5 w-3.5" />
                <span>{t('db.wrapCells')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleChart}
              className={`flex items-center gap-1 rounded-none border px-2 py-1 text-[11px] font-medium transition-colors ${
                chartConfig.enabled
                  ? 'border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>{t('db.showChart')}</span>
            </button>

            <button
              type="button"
              onClick={deleteNode}
              title={t('db.deleteBlockTooltip')}
              className="rounded p-1 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Active View Body */}
        {data.activeView === 'kanban' ? (
          <DatabaseKanbanView data={data} onChange={updateData} />
        ) : data.activeView === 'calendar' ? (
          <DatabaseCalendarView data={data} onChange={updateData} />
        ) : (
          <DatabaseTableView data={data} onChange={updateData} />
        )}

        {/* Optional Recharts Panel */}
        {chartConfig.enabled && (
          <DatabaseChartPanel
            data={data}
            chart={chartConfig}
            onChangeChart={(nextChart) => updateData({ ...data, chart: nextChart })}
            onUpdateData={updateData}
          />
        )}
      </div>
    </NodeViewWrapper>
  );
}
