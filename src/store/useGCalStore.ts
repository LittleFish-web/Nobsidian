import { create } from 'zustand';
import type {
  GCalCalendarItem,
  GCalEvent,
  GCalEventInput,
  GCalStatus,
} from '../types/gcal';

interface GCalState {
  status: GCalStatus;
  calendars: GCalCalendarItem[];
  eventsByMonth: Record<string, GCalEvent[]>;
  initialized: boolean;
  connecting: boolean;
  syncing: boolean;
  error: string | null;

  initStatus: () => Promise<void>;
  saveCredentials: (input: {
    clientId: string;
    clientSecret?: string;
    selectedCalendarId?: string;
  }) => Promise<GCalStatus>;
  connect: () => Promise<GCalStatus>;
  disconnect: () => Promise<void>;
  loadCalendars: () => Promise<void>;
  fetchMonthEvents: (year: number, monthZeroBased: number) => Promise<void>;
  createEvent: (input: GCalEventInput) => Promise<GCalEvent>;
  updateEvent: (
    input: GCalEventInput & { eventId: string },
  ) => Promise<GCalEvent>;
  deleteEvent: (eventId: string, calendarId?: string) => Promise<void>;
}

export function getMonthKey(year: number, monthZeroBased: number): string {
  return `${year}-${String(monthZeroBased + 1).padStart(2, '0')}`;
}

export const useGCalStore = create<GCalState>((set, get) => ({
  status: {
    connected: false,
    email: '',
    clientId: '',
    hasClientSecret: false,
    selectedCalendarId: 'primary',
  },
  calendars: [],
  eventsByMonth: {},
  initialized: false,
  connecting: false,
  syncing: false,
  error: null,

  initStatus: async () => {
    try {
      const status = await window.nobsidian.gcal.getStatus();
      set({ status, initialized: true, error: null });
      if (status.connected) {
        void get().loadCalendars();
      }
    } catch (err) {
      set({
        initialized: true,
        error: err instanceof Error ? err.message : 'Gagal memuat status Google Calendar.',
      });
    }
  },

  saveCredentials: async (input) => {
    const status = await window.nobsidian.gcal.saveCredentials(input);
    set({ status, error: null });
    return status;
  },

  connect: async () => {
    set({ connecting: true, error: null });
    try {
      const status = await window.nobsidian.gcal.connect();
      set({ status, connecting: false });
      await get().loadCalendars();
      return status;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menghubungkan Google Calendar.';
      set({ connecting: false, error: msg });
      throw err;
    }
  },

  disconnect: async () => {
    const status = await window.nobsidian.gcal.disconnect();
    set({ status, calendars: [], eventsByMonth: {}, error: null });
  },

  loadCalendars: async () => {
    if (!get().status.connected) return;
    try {
      const calendars = await window.nobsidian.gcal.listCalendars();
      set({ calendars });
    } catch {
      // Non-fatal
    }
  },

  fetchMonthEvents: async (year, monthZeroBased) => {
    if (!get().status.connected) return;
    const key = getMonthKey(year, monthZeroBased);
    set({ syncing: true, error: null });
    try {
      const start = new Date(year, monthZeroBased, 1, 0, 0, 0);
      const end = new Date(year, monthZeroBased + 1, 1, 0, 0, 0);
      const events = await window.nobsidian.gcal.listEvents({
        timeMin: start.toISOString(),
        timeMax: end.toISOString(),
        calendarId: get().status.selectedCalendarId,
      });
      set((state) => ({
        syncing: false,
        eventsByMonth: {
          ...state.eventsByMonth,
          [key]: events,
        },
      }));
    } catch (err) {
      set({
        syncing: false,
        error:
          err instanceof Error
            ? err.message
            : 'Gagal memuat jadwal Google Calendar.',
      });
    }
  },

  createEvent: async (input) => {
    const created = await window.nobsidian.gcal.createEvent({
      ...input,
      calendarId: input.calendarId || get().status.selectedCalendarId,
    });
    const [y, m] = created.date.split('-').map(Number);
    if (y && m) {
      const key = getMonthKey(y, m - 1);
      set((state) => ({
        eventsByMonth: {
          ...state.eventsByMonth,
          [key]: [...(state.eventsByMonth[key] || []), created],
        },
      }));
    }
    return created;
  },

  updateEvent: async (input) => {
    const updated = await window.nobsidian.gcal.updateEvent({
      ...input,
      calendarId: input.calendarId || get().status.selectedCalendarId,
    });
    const [y, m] = updated.date.split('-').map(Number);
    if (y && m) {
      const key = getMonthKey(y, m - 1);
      set((state) => {
        const list = state.eventsByMonth[key] || [];
        const exists = list.some((e) => e.id === updated.id);
        return {
          eventsByMonth: {
            ...state.eventsByMonth,
            [key]: exists
              ? list.map((e) => (e.id === updated.id ? updated : e))
              : [...list, updated],
          },
        };
      });
    }
    return updated;
  },

  deleteEvent: async (eventId, calendarId) => {
    await window.nobsidian.gcal.deleteEvent({
      eventId,
      calendarId: calendarId || get().status.selectedCalendarId,
    });
    set((state) => {
      const nextMap: Record<string, GCalEvent[]> = {};
      for (const [k, list] of Object.entries(state.eventsByMonth)) {
        nextMap[k] = list.filter((e) => e.id !== eventId);
      }
      return { eventsByMonth: nextMap };
    });
  },
}));
