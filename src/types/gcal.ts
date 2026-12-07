export interface GCalStatus {
  connected: boolean;
  email: string;
  clientId: string;
  hasClientSecret: boolean;
  selectedCalendarId: string;
}

export interface GCalCalendarItem {
  id: string;
  summary: string;
  primary?: boolean;
  backgroundColor?: string;
}

export interface GCalEvent {
  id: string;
  summary: string;
  description?: string;
  date: string;
  startTime?: string;
  endTime?: string;
  isAllDay: boolean;
  htmlLink?: string;
}

export interface GCalEventInput {
  calendarId?: string;
  summary: string;
  description?: string;
  date: string;
  startTime?: string;
  endTime?: string;
}
