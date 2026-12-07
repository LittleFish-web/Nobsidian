import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Link2,
  Plus,
  RefreshCw,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { evaluateDatabaseCell } from '../../../lib/formulaEngine';
import { getLocalDateString } from '../../../lib/noteUtils';
import { getMonthKey, useGCalStore } from '../../../store/useGCalStore';
import { useUiStore } from '../../../store/useUiStore';
import type { GCalEvent } from '../../../types/gcal';
import type { DatabaseData, DatabaseRow } from '../../../types/note';

interface DatabaseCalendarViewProps {
  data: DatabaseData;
  onChange: (next: DatabaseData) => void;
}

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function DatabaseCalendarView({ data, onChange }: DatabaseCalendarViewProps) {
  const dateColumns = data.columns.filter((c) => c.type === 'date');
  const activeDateCol =
    dateColumns.find((c) => c.id === data.dateColumnId) || dateColumns[0];

  const todayStr = getLocalDateString();
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const gcalStatus = useGCalStore((s) => s.status);
  const gcalInitialized = useGCalStore((s) => s.initialized);
  const eventsByMonth = useGCalStore((s) => s.eventsByMonth);
  const syncing = useGCalStore((s) => s.syncing);
  const initStatus = useGCalStore((s) => s.initStatus);
  const fetchMonthEvents = useGCalStore((s) => s.fetchMonthEvents);
  const createGCalEvent = useGCalStore((s) => s.createEvent);
  const updateGCalEvent = useGCalStore((s) => s.updateEvent);
  const deleteGCalEvent = useGCalStore((s) => s.deleteEvent);

  const openSettingsModal = useUiStore((s) => s.openSettingsModal);
  const showToast = useUiStore((s) => s.showToast);

  const [newEventOpen, setNewEventOpen] = useState(false);
  const [newSummary, setNewSummary] = useState('');
  const [newDate, setNewDate] = useState(todayStr);
  const [newStartTime, setNewStartTime] = useState('');
  const [newEndTime, setNewEndTime] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [creatingEvent, setCreatingEvent] = useState(false);
  const [syncingRowId, setSyncingRowId] = useState<string | null>(null);
  const [selectedGCalEvent, setSelectedGCalEvent] = useState<GCalEvent | null>(
    null,
  );

  useEffect(() => {
    if (!gcalInitialized) {
      void initStatus();
    }
  }, [gcalInitialized, initStatus]);

  useEffect(() => {
    if (gcalStatus.connected) {
      void fetchMonthEvents(cursor.year, cursor.month);
    }
  }, [
    gcalStatus.connected,
    gcalStatus.selectedCalendarId,
    cursor.year,
    cursor.month,
    fetchMonthEvents,
  ]);

  const monthKey = getMonthKey(cursor.year, cursor.month);
  const monthGCalEvents = eventsByMonth[monthKey] || [];

  const titleCol =
    data.columns.find((c) => c.type === 'text') || data.columns[0];

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(cursor.year, cursor.month, 1);
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    const cells: Array<{ dateStr: string; dayNumber: number; inMonth: boolean }> = [];
    for (let i = 0; i < totalCells; i += 1) {
      const dateObj = new Date(cursor.year, cursor.month, 1 - startOffset + i);
      cells.push({
        dateStr: getLocalDateString(dateObj),
        dayNumber: dateObj.getDate(),
        inMonth: dateObj.getMonth() === cursor.month,
      });
    }
    return cells;
  }, [cursor]);

  if (!activeDateCol) {
    const addDateColumn = () => {
      const newCol = {
        id: `col-date-${Date.now()}`,
        name: 'Date',
        type: 'date' as const,
        width: 160,
      };
      const nextRows = data.rows.map((r) => ({
        ...r,
        cells: { ...r.cells, [newCol.id]: '' },
      }));
      onChange({
        ...data,
        columns: [...data.columns, newCol],
        rows: nextRows,
        dateColumnId: newCol.id,
      });
    };

    return (
      <div className="flex flex-col items-center justify-center gap-2.5 bg-[var(--bg-primary)] p-6 text-center text-xs text-[var(--text-muted)]">
        <p>
          Belum ada kolom bertipe <strong>Date</strong> pada tabel ini.
        </p>
        <button
          type="button"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={addDateColumn}
          className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
        >
          <Plus className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span>Tambah Kolom Date</span>
        </button>
      </div>
    );
  }

  const addRowOnDate = (dateStr: string) => {
    const newRow: DatabaseRow = {
      id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      cells: {
        ...(titleCol ? { [titleCol.id]: 'Agenda Baru' } : {}),
        [activeDateCol.id]: dateStr,
      },
    };
    onChange({ ...data, rows: [...data.rows, newRow] });
  };

  const shiftMonth = (delta: number) => {
    setCursor((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const handleSyncRowToGCal = async (row: DatabaseRow, title: string, dateStr: string) => {
    if (!gcalStatus.connected) {
      openSettingsModal('gcal');
      return;
    }

    setSyncingRowId(row.id);
    try {
      const summary = title || 'Agenda Nobsidian';
      const detailLines = data.columns
        .filter((c) => c.id !== titleCol?.id && c.id !== activeDateCol.id)
        .map((c) => {
          const val = row.cells[c.id];
          if (val === null || val === undefined || val === '') return null;
          return `${c.name}: ${String(val)}`;
        })
        .filter(Boolean)
        .join('\n');

      let eventResult: GCalEvent;
      if (row.gcalEventId) {
        try {
          eventResult = await updateGCalEvent({
            eventId: row.gcalEventId,
            summary,
            date: dateStr,
            description: detailLines || undefined,
          });
        } catch (err) {
          const status = (err as Error & { status?: number }).status;
          if (status === 404 || status === 410) {
            eventResult = await createGCalEvent({
              summary,
              date: dateStr,
              description: detailLines || undefined,
            });
          } else {
            throw err;
          }
        }
      } else {
        eventResult = await createGCalEvent({
          summary,
          date: dateStr,
          description: detailLines || undefined,
        });
      }

      if (row.gcalEventId !== eventResult.id) {
        onChange({
          ...data,
          rows: data.rows.map((r) =>
            r.id === row.id ? { ...r, gcalEventId: eventResult.id } : r,
          ),
        });
      }

      showToast(`"${summary}" tersinkron ke Google Calendar.`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyinkronkan ke Google Calendar.',
        'error',
      );
    } finally {
      setSyncingRowId(null);
    }
  };

  const handleCreateGCalEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSummary.trim() || !newDate) return;
    setCreatingEvent(true);
    try {
      await createGCalEvent({
        summary: newSummary.trim(),
        date: newDate,
        startTime: newStartTime || undefined,
        endTime: newEndTime || undefined,
        description: newDescription.trim() || undefined,
      });
      setNewSummary('');
      setNewStartTime('');
      setNewEndTime('');
      setNewDescription('');
      setNewEventOpen(false);
      await fetchMonthEvents(cursor.year, cursor.month);
      showToast('Event berhasil dibuat di Google Calendar.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal membuat event Google Calendar.',
        'error',
      );
    } finally {
      setCreatingEvent(false);
    }
  };

  const handleDeleteSelectedGCalEvent = async (ev: GCalEvent) => {
    try {
      await deleteGCalEvent(ev.id);
      setSelectedGCalEvent(null);
      showToast(`Event "${ev.summary}" dihapus dari Google Calendar.`, 'info');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menghapus event.',
        'error',
      );
    }
  };

  return (
    <div className="relative bg-[var(--bg-primary)] p-3">
      {/* Calendar Header */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="rounded border border-[var(--border-subtle)] p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[130px] text-center text-xs font-semibold text-[var(--text-primary)]">
            {MONTH_NAMES[cursor.month]} {cursor.year}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="rounded border border-[var(--border-subtle)] p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setCursor({ year: now.getFullYear(), month: now.getMonth() });
            }}
            className="rounded border border-[var(--border-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          >
            Hari Ini
          </button>

          {dateColumns.length > 1 && (
            <select
              value={activeDateCol.id}
              onChange={(e) => onChange({ ...data, dateColumnId: e.target.value })}
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2 py-0.5 text-xs text-[var(--text-primary)] outline-none"
            >
              {dateColumns.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Google Calendar Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {gcalStatus.connected ? (
            <>
              <button
                type="button"
                disabled={syncing}
                onClick={() => void fetchMonthEvents(cursor.year, cursor.month)}
                title={`Sync Google Calendar (${gcalStatus.email || 'Connected'})`}
                className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 disabled:opacity-60"
              >
                <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} />
                <span>Sync</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewDate(todayStr);
                  setNewEventOpen((v) => !v);
                }}
                className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-500"
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                <span>+ Event Google Calendar</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => openSettingsModal('gcal')}
              className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:border-emerald-500/50 hover:text-[var(--text-primary)]"
            >
              <Link2 className="h-3.5 w-3.5 text-emerald-500" />
              <span>Hubungkan Google Calendar</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Create GCal Event Form */}
      {newEventOpen && gcalStatus.connected && (
        <form
          onSubmit={(e) => void handleCreateGCalEvent(e)}
          className="mb-3 space-y-2 rounded border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs"
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[var(--text-primary)]">
              Tambah Jadwal Baru ke Google Calendar
            </span>
            <button
              type="button"
              onClick={() => setNewEventOpen(false)}
              className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-4">
            <input
              autoFocus
              type="text"
              required
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder="Judul acara..."
              className="sm:col-span-2 rounded border border-[var(--border-strong)] bg-[var(--bg-primary)] px-2.5 py-1 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500"
            />
            <input
              type="date"
              required
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="rounded border border-[var(--border-strong)] bg-[var(--bg-primary)] px-2 py-1 text-xs text-[var(--text-primary)] outline-none"
            />
            <div className="flex items-center gap-1">
              <input
                type="time"
                value={newStartTime}
                onChange={(e) => setNewStartTime(e.target.value)}
                title="Jam mulai (opsional; kosong = seharian)"
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-primary)] px-1.5 py-1 text-xs text-[var(--text-primary)] outline-none"
              />
              <span className="text-[var(--text-muted)]">-</span>
              <input
                type="time"
                value={newEndTime}
                onChange={(e) => setNewEndTime(e.target.value)}
                title="Jam selesai (opsional)"
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-primary)] px-1.5 py-1 text-xs text-[var(--text-primary)] outline-none"
              />
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder="Catatan/deskripsi acara (opsional)..."
              className="flex-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1 text-xs text-[var(--text-primary)] outline-none"
            />
            <button
              type="submit"
              disabled={creatingEvent}
              className="rounded bg-emerald-600 px-3 py-1 font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {creatingEvent ? 'Menyimpan...' : 'Simpan ke GCal'}
            </button>
          </div>
        </form>
      )}

      {/* Monthly Grid */}
      <div className="grid grid-cols-7 border-l border-t border-[var(--border-subtle)]">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="border-b border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)] py-1.5 text-center text-[11px] font-semibold text-[var(--text-secondary)]"
          >
            {day}
          </div>
        ))}

        {calendarCells.map((cell) => {
          const dayRows = data.rows.filter(
            (r) => String(r.cells[activeDateCol.id] ?? '').slice(0, 10) === cell.dateStr,
          );
          const dayGCalEvents = monthGCalEvents.filter(
            (ev) => ev.date === cell.dateStr,
          );
          const isToday = cell.dateStr === todayStr;

          return (
            <div
              key={cell.dateStr}
              className={`group/day min-h-[96px] border-b border-r border-[var(--border-subtle)] p-1.5 ${
                cell.inMonth ? 'bg-[var(--bg-primary)]' : 'bg-[var(--bg-secondary)]/40'
              }`}
            >
              <div className="mb-1 flex items-center justify-between">
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${
                    isToday
                      ? 'bg-[var(--accent)] font-bold text-white'
                      : cell.inMonth
                        ? 'font-medium text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)]'
                  }`}
                >
                  {cell.dayNumber}
                </span>
                <button
                  type="button"
                  onClick={() => addRowOnDate(cell.dateStr)}
                  title={`Tambah item lokal pada ${cell.dateStr}`}
                  className="rounded p-0.5 text-[var(--text-muted)] opacity-0 transition-opacity hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] group-hover/day:opacity-100"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>

              <div className="space-y-1">
                {/* Google Calendar Events (Emerald/Teal style) */}
                {dayGCalEvents.map((ev) => (
                  <button
                    key={`gcal-${ev.id}`}
                    type="button"
                    onClick={() => setSelectedGCalEvent(ev)}
                    title={`${ev.startTime ? `${ev.startTime} ` : ''}${ev.summary} (Google Calendar)`}
                    className="flex w-full items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/12 px-1.5 py-0.5 text-left text-[10px] font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                  >
                    <Calendar className="h-2.5 w-2.5 shrink-0" />
                    <span className="truncate">
                      {ev.startTime ? `${ev.startTime} ` : ''}
                      {ev.summary}
                    </span>
                  </button>
                ))}

                {/* Local Database Rows with Sync-to-GCal action */}
                {dayRows.map((row) => {
                  const rowIdx = data.rows.findIndex((r) => r.id === row.id);
                  const titleColIdx = data.columns.findIndex(
                    (c) => c.id === titleCol?.id,
                  );
                  const ev =
                    titleColIdx >= 0
                      ? evaluateDatabaseCell(
                          data.rows,
                          data.columns,
                          rowIdx,
                          titleColIdx,
                        )
                      : null;
                  const rowTitle = ev?.display || 'Tanpa Judul';
                  const isRowSyncing = syncingRowId === row.id;

                  return (
                    <div
                      key={row.id}
                      className="group/item flex items-center justify-between gap-1 rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent)]"
                    >
                      <span title={rowTitle} className="truncate">
                        {rowTitle}
                      </span>
                      <button
                        type="button"
                        disabled={isRowSyncing}
                        onClick={() =>
                          void handleSyncRowToGCal(row, rowTitle, cell.dateStr)
                        }
                        title={
                          row.gcalEventId
                            ? 'Perbarui di Google Calendar (sudah tersinkron)'
                            : 'Sync ke GCal'
                        }
                        className={`shrink-0 rounded p-0.5 transition-opacity hover:bg-white/20 ${
                          row.gcalEventId
                            ? 'opacity-90 text-emerald-500'
                            : 'opacity-0 group-hover/item:opacity-100'
                        }`}
                      >
                        {isRowSyncing ? (
                          <RefreshCw className="h-2.5 w-2.5 animate-spin" />
                        ) : row.gcalEventId ? (
                          <Check className="h-2.5 w-2.5" />
                        ) : (
                          <UploadCloud className="h-2.5 w-2.5" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected GCal Event Detail Popover */}
      {selectedGCalEvent && (
        <div className="mt-3 flex items-start justify-between gap-3 rounded border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
              <span className="truncate">{selectedGCalEvent.summary}</span>
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              {selectedGCalEvent.date}
              {selectedGCalEvent.isAllDay
                ? ' (Seharian)'
                : ` • ${selectedGCalEvent.startTime}${
                    selectedGCalEvent.endTime ? ` - ${selectedGCalEvent.endTime}` : ''
                  }`}
            </div>
            {selectedGCalEvent.description && (
              <p className="mt-1 whitespace-pre-wrap text-[11px] text-[var(--text-secondary)]">
                {selectedGCalEvent.description}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {selectedGCalEvent.htmlLink && (
              <button
                type="button"
                onClick={() =>
                  void window.nobsidian.openExternal(selectedGCalEvent.htmlLink!)
                }
                title="Buka di Google Calendar"
                className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleDeleteSelectedGCalEvent(selectedGCalEvent)}
              title="Hapus Event Google Calendar"
              className="rounded p-1 text-rose-500 hover:bg-rose-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedGCalEvent(null)}
              className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
