import { Plus } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { evaluateDatabaseCell } from '../../../lib/formulaEngine';
import { useTranslation } from '../../../store/useLanguageStore';
import { useThemeStore } from '../../../store/useThemeStore';
import type {
  DatabaseChartConfig,
  DatabaseChartType,
  DatabaseData,
} from '../../../types/note';

const CHART_COLORS = [
  '#38bdf8',
  '#34d399',
  '#f59e0b',
  '#a78bfa',
  '#fb7185',
  '#2dd4bf',
];

interface DatabaseChartPanelProps {
  data: DatabaseData;
  chart: DatabaseChartConfig;
  onChangeChart: (next: DatabaseChartConfig) => void;
  onUpdateData: (next: DatabaseData) => void;
}

export function DatabaseChartPanel({
  data,
  chart,
  onChangeChart,
  onUpdateData,
}: DatabaseChartPanelProps) {
  const { t } = useTranslation();
  const theme = useThemeStore((s) => s.theme);
  const isDark = theme === 'dark';

  const numericCols = data.columns.filter((c) => c.type === 'number');

  if (numericCols.length === 0) {
    const addNumberColumn = () => {
      const newCol = {
        id: `col-num-${Date.now()}`,
        name: 'Value',
        type: 'number' as const,
        width: 160,
      };
      const nextRows = data.rows.map((r) => ({
        ...r,
        cells: { ...r.cells, [newCol.id]: null },
      }));
      onUpdateData({
        ...data,
        columns: [...data.columns, newCol],
        rows: nextRows,
        chart: {
          ...chart,
          valueColumnId: newCol.id,
        },
      });
    };

    return (
      <div className="flex flex-col items-center justify-center gap-2.5 border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 p-6 text-center text-xs text-[var(--text-muted)]">
        <p>{t('db.chartNoNumber')}</p>
        <button
          type="button"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={addNumberColumn}
          className="inline-flex items-center gap-1.5 rounded-none border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
        >
          <Plus className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span>{t('db.chartAddNumber')}</span>
        </button>
      </div>
    );
  }

  const labelColIdx = Math.max(
    0,
    data.columns.findIndex((c) => c.id === chart.labelColumnId),
  );
  const fallbackValueCol = numericCols[0] || data.columns[data.columns.length - 1];
  const valueColIdx = Math.max(
    0,
    data.columns.findIndex(
      (c) => c.id === (chart.valueColumnId || fallbackValueCol?.id),
    ),
  );

  const chartPoints = data.rows.map((_row, rIdx) => {
    const labelEv = evaluateDatabaseCell(data.rows, data.columns, rIdx, labelColIdx);
    const valEv = evaluateDatabaseCell(data.rows, data.columns, rIdx, valueColIdx);
    return {
      name: labelEv.display || t('db.chartRowFallback', { num: rIdx + 1 }),
      value: valEv.numeric ?? 0,
    };
  });

  const axisColor = isDark ? '#a1a19f' : '#6b6860';
  const gridColor = isDark ? '#2c2c2c' : '#e9e9e7';
  const tooltipStyle = {
    backgroundColor: isDark ? '#252525' : '#ffffff',
    border: `1px solid ${isDark ? '#3d3d3d' : '#e9e9e7'}`,
    borderRadius: '6px',
    fontSize: '12px',
    color: isDark ? '#e6e6e4' : '#37352f',
  };

  return (
    <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 p-3">
      <div className="mb-3 flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-[var(--text-muted)]">{t('db.chartType')}</span>
          {(['bar', 'line', 'pie'] as DatabaseChartType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onChangeChart({ ...chart, type: t })}
              className={`rounded px-2 py-0.5 text-[11px] font-medium capitalize transition-colors ${
                chart.type === t
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {t === 'bar' ? 'Bar' : t === 'line' ? 'Line' : 'Pie'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[var(--text-muted)]">{t('db.chartLabel')}</span>
          <select
            value={data.columns[labelColIdx]?.id || ''}
            onChange={(e) =>
              onChangeChart({ ...chart, labelColumnId: e.target.value })
            }
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-0.5 text-xs text-[var(--text-primary)] outline-none"
          >
            {data.columns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[var(--text-muted)]">{t('db.chartValue')}</span>
          <select
            value={data.columns[valueColIdx]?.id || ''}
            onChange={(e) =>
              onChangeChart({ ...chart, valueColumnId: e.target.value })
            }
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-0.5 text-xs text-[var(--text-primary)] outline-none"
          >
            {data.columns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="h-56 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-2">
        <ResponsiveContainer width="100%" height="100%">
          {chart.type === 'bar' ? (
            <BarChart data={chartPoints}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} />
              <YAxis tick={{ fill: axisColor, fontSize: 11 }} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="value" radius={[3, 3, 0, 0]}>
                {chartPoints.map((_, idx) => (
                  <Cell
                    key={`bar-${idx}`}
                    fill={CHART_COLORS[idx % CHART_COLORS.length]}
                  />
                ))}
              </Bar>
            </BarChart>
          ) : chart.type === 'line' ? (
            <LineChart data={chartPoints}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} />
              <YAxis tick={{ fill: axisColor, fontSize: 11 }} />
              <Tooltip contentStyle={tooltipStyle} />
              <Line
                type="monotone"
                dataKey="value"
                stroke="#38bdf8"
                strokeWidth={2}
                dot={{ r: 4, fill: '#38bdf8' }}
              />
            </LineChart>
          ) : (
            <PieChart>
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Pie
                data={chartPoints}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={72}
                label
              >
                {chartPoints.map((_, idx) => (
                  <Cell
                    key={`pie-${idx}`}
                    fill={CHART_COLORS[idx % CHART_COLORS.length]}
                  />
                ))}
              </Pie>
            </PieChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
