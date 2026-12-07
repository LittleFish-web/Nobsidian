import crypto from 'node:crypto';
import http from 'node:http';
import { shell } from 'electron';
import {
  clearGCalTokens,
  loadGCalSecrets,
  saveGCalSecrets,
} from './secretStore';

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
  date: string; // YYYY-MM-DD (all-day or start date)
  startTime?: string; // HH:MM when timed
  endTime?: string;
  isAllDay: boolean;
  htmlLink?: string;
}

export interface GCalEventInput {
  calendarId?: string;
  summary: string;
  description?: string;
  date: string; // YYYY-MM-DD
  startTime?: string; // HH:MM optional
  endTime?: string; // HH:MM optional
}

const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_ENDPOINT = 'https://www.googleapis.com/oauth2/v2/userinfo';
const GOOGLE_CALENDAR_API = 'https://www.googleapis.com/calendar/v3';

const OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/userinfo.email',
].join(' ');

function base64UrlEncode(buf: Buffer): string {
  return buf
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function addDaysToIsoDate(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  return dt.toISOString().slice(0, 10);
}

function toStatus(secrets = loadGCalSecrets()): GCalStatus {
  return {
    connected: Boolean(secrets.refreshToken || secrets.accessToken),
    email: secrets.email,
    clientId: secrets.clientId,
    hasClientSecret: Boolean(secrets.clientSecret),
    selectedCalendarId: secrets.selectedCalendarId || 'primary',
  };
}

export function getGCalStatus(): GCalStatus {
  return toStatus();
}

export function saveGCalCredentials(input: {
  clientId: string;
  clientSecret?: string;
  selectedCalendarId?: string;
}): GCalStatus {
  const current = loadGCalSecrets();
  const next = {
    ...current,
    clientId: input.clientId.trim(),
    clientSecret:
      input.clientSecret !== undefined
        ? input.clientSecret.trim()
        : current.clientSecret,
    selectedCalendarId: input.selectedCalendarId
      ? input.selectedCalendarId.trim()
      : current.selectedCalendarId || 'primary',
  };
  saveGCalSecrets(next);
  return toStatus(next);
}

export function disconnectGoogleCalendar(): GCalStatus {
  const next = clearGCalTokens();
  return toStatus(next);
}

function waitForOAuthCallback(): Promise<{
  redirectUri: string;
  authUrlPromise: (url: string) => void;
  resultPromise: Promise<{ code: string; redirectUri: string }>;
}> {
  return new Promise((resolveSetup, rejectSetup) => {
    let stateExpected = '';
    let resolveCode!: (val: { code: string; redirectUri: string }) => void;
    let rejectCode!: (err: Error) => void;

    const resultPromise = new Promise<{ code: string; redirectUri: string }>(
      (res, rej) => {
        resolveCode = res;
        rejectCode = rej;
      },
    );

    const server = http.createServer((req, res) => {
      if (!req.url) {
        res.writeHead(400);
        res.end('Bad Request');
        return;
      }

      const reqUrl = new URL(req.url, 'http://127.0.0.1');
      if (reqUrl.pathname !== '/oauth2callback') {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }

      const errorParam = reqUrl.searchParams.get('error');
      const codeParam = reqUrl.searchParams.get('code');
      const stateParam = reqUrl.searchParams.get('state');

      if (errorParam) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(
          '<html><body style="font-family:sans-serif;padding:32px;text-align:center;"><h2>Otorisasi Dibatalkan</h2><p>Anda dapat menutup tab ini dan kembali ke Nobsidian.</p></body></html>',
        );
        cleanup();
        rejectCode(new Error(`Google OAuth dibatalkan: ${errorParam}`));
        return;
      }

      if (!codeParam || stateParam !== stateExpected) {
        res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(
          '<html><body style="font-family:sans-serif;padding:32px;text-align:center;"><h2>State OAuth Tidak Valid</h2></body></html>',
        );
        cleanup();
        rejectCode(new Error('Verifikasi state OAuth gagal.'));
        return;
      }

      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(
        '<html><body style="font-family:sans-serif;padding:32px;text-align:center;"><h2>Google Calendar Terhubung!</h2><p>Anda dapat menutup tab browser ini dan kembali ke aplikasi Nobsidian.</p></body></html>',
      );
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      const redirectUri = `http://127.0.0.1:${port}/oauth2callback`;
      cleanup();
      resolveCode({ code: codeParam, redirectUri });
    });

    const timeout = setTimeout(() => {
      cleanup();
      rejectCode(new Error('Waktu tunggu login Google Calendar habis (3 menit).'));
    }, 180_000);

    function cleanup() {
      clearTimeout(timeout);
      server.close();
    }

    server.on('error', (err) => {
      cleanup();
      rejectSetup(err);
    });

    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        cleanup();
        rejectSetup(new Error('Gagal memulai loopback server OAuth.'));
        return;
      }
      const redirectUri = `http://127.0.0.1:${addr.port}/oauth2callback`;
      resolveSetup({
        redirectUri,
        authUrlPromise: (state: string) => {
          stateExpected = state;
        },
        resultPromise,
      });
    });
  });
}

export async function connectGoogleCalendar(): Promise<GCalStatus> {
  const secrets = loadGCalSecrets();
  if (!secrets.clientId) {
    throw new Error('Isi Google OAuth Client ID terlebih dahulu di Pengaturan.');
  }

  const codeVerifier = base64UrlEncode(crypto.randomBytes(48));
  const codeChallenge = base64UrlEncode(
    crypto.createHash('sha256').update(codeVerifier).digest(),
  );
  const state = base64UrlEncode(crypto.randomBytes(24));

  const setup = await waitForOAuthCallback();
  setup.authUrlPromise(state);

  const authParams = new URLSearchParams({
    client_id: secrets.clientId,
    redirect_uri: setup.redirectUri,
    response_type: 'code',
    scope: OAUTH_SCOPES,
    access_type: 'offline',
    prompt: 'consent',
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    state,
  });

  await shell.openExternal(`${GOOGLE_AUTH_ENDPOINT}?${authParams.toString()}`);

  const { code, redirectUri } = await setup.resultPromise;

  const tokenBody = new URLSearchParams({
    client_id: secrets.clientId,
    code,
    code_verifier: codeVerifier,
    grant_type: 'authorization_code',
    redirect_uri: redirectUri,
  });
  if (secrets.clientSecret) {
    tokenBody.set('client_secret', secrets.clientSecret);
  }

  const tokenRes = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: tokenBody.toString(),
  });

  const tokenJson = (await tokenRes.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error_description?: string;
    error?: string;
  };

  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(
      tokenJson.error_description ||
        tokenJson.error ||
        'Gagal menukar kode OAuth Google.',
    );
  }

  let email = secrets.email;
  try {
    const userRes = await fetch(GOOGLE_USERINFO_ENDPOINT, {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (userRes.ok) {
      const userJson = (await userRes.json()) as { email?: string };
      if (userJson.email) email = userJson.email;
    }
  } catch {
    // Non-fatal
  }

  const updated = {
    ...secrets,
    accessToken: tokenJson.access_token,
    refreshToken: tokenJson.refresh_token || secrets.refreshToken,
    expiryDate: Date.now() + (tokenJson.expires_in || 3600) * 1000,
    email,
  };
  saveGCalSecrets(updated);
  return toStatus(updated);
}

async function getValidAccessToken(): Promise<{
  accessToken: string;
  calendarId: string;
}> {
  const secrets = loadGCalSecrets();
  if (!secrets.accessToken && !secrets.refreshToken) {
    throw new Error('Google Calendar belum terhubung.');
  }

  const calendarId = secrets.selectedCalendarId || 'primary';
  const isExpiringSoon = !secrets.accessToken || Date.now() >= secrets.expiryDate - 60_000;

  if (!isExpiringSoon) {
    return { accessToken: secrets.accessToken, calendarId };
  }

  if (!secrets.refreshToken || !secrets.clientId) {
    throw new Error('Token kadaluarsa. Silakan hubungkan ulang Google Calendar.');
  }

  const body = new URLSearchParams({
    client_id: secrets.clientId,
    refresh_token: secrets.refreshToken,
    grant_type: 'refresh_token',
  });
  if (secrets.clientSecret) {
    body.set('client_secret', secrets.clientSecret);
  }

  const res = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  const json = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
    error_description?: string;
    error?: string;
  };

  if (!res.ok || !json.access_token) {
    throw new Error(
      json.error_description || json.error || 'Gagal memperbarui token Google Calendar.',
    );
  }

  const updated = {
    ...secrets,
    accessToken: json.access_token,
    expiryDate: Date.now() + (json.expires_in || 3600) * 1000,
  };
  saveGCalSecrets(updated);

  return { accessToken: updated.accessToken, calendarId };
}

function mapGoogleEvent(raw: {
  id?: string;
  summary?: string;
  description?: string;
  htmlLink?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
}): GCalEvent | null {
  if (!raw.id) return null;
  const startDate = raw.start?.date;
  const startDateTime = raw.start?.dateTime;

  if (startDate) {
    return {
      id: raw.id,
      summary: raw.summary || '(Tanpa Judul)',
      description: raw.description,
      date: startDate,
      isAllDay: true,
      htmlLink: raw.htmlLink,
    };
  }

  if (startDateTime) {
    const dt = new Date(startDateTime);
    const localDate = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const startTime = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    let endTime: string | undefined;
    if (raw.end?.dateTime) {
      const endDt = new Date(raw.end.dateTime);
      endTime = `${String(endDt.getHours()).padStart(2, '0')}:${String(endDt.getMinutes()).padStart(2, '0')}`;
    }
    return {
      id: raw.id,
      summary: raw.summary || '(Tanpa Judul)',
      description: raw.description,
      date: localDate,
      startTime,
      endTime,
      isAllDay: false,
      htmlLink: raw.htmlLink,
    };
  }

  return null;
}

function buildGoogleEventPayload(input: GCalEventInput): Record<string, unknown> {
  const base: Record<string, unknown> = {
    summary: input.summary.trim() || 'Agenda Nobsidian',
    ...(input.description ? { description: input.description } : {}),
  };

  if (input.startTime) {
    const tzOffsetMin = -new Date().getTimezoneOffset();
    const sign = tzOffsetMin >= 0 ? '+' : '-';
    const absMin = Math.abs(tzOffsetMin);
    const tz = `${sign}${String(Math.floor(absMin / 60)).padStart(2, '0')}:${String(absMin % 60).padStart(2, '0')}`;
    const startIso = `${input.date}T${input.startTime}:00${tz}`;
    let endTime = input.endTime;
    if (!endTime) {
      const [h, m] = input.startTime.split(':').map(Number);
      const nextH = (h + 1) % 24;
      endTime = `${String(nextH).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}`;
    }
    const endIso = `${input.date}T${endTime}:00${tz}`;
    return {
      ...base,
      start: { dateTime: startIso },
      end: { dateTime: endIso },
    };
  }

  return {
    ...base,
    start: { date: input.date },
    end: { date: addDaysToIsoDate(input.date, 1) },
  };
}

export async function listGCalCalendars(): Promise<GCalCalendarItem[]> {
  const { accessToken } = await getValidAccessToken();
  const res = await fetch(`${GOOGLE_CALENDAR_API}/users/me/calendarList`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const json = (await res.json()) as {
    items?: Array<{
      id?: string;
      summary?: string;
      primary?: boolean;
      backgroundColor?: string;
    }>;
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(json.error?.message || 'Gagal memuat daftar kalender.');
  }
  return (json.items || [])
    .filter((c): c is Required<Pick<typeof c, 'id' | 'summary'>> & typeof c =>
      Boolean(c.id && c.summary),
    )
    .map((c) => ({
      id: c.id,
      summary: c.summary,
      primary: c.primary,
      backgroundColor: c.backgroundColor,
    }));
}

export async function listGCalEvents(params: {
  timeMin: string;
  timeMax: string;
  calendarId?: string;
}): Promise<GCalEvent[]> {
  const { accessToken, calendarId: defaultCal } = await getValidAccessToken();
  const calId = encodeURIComponent(params.calendarId || defaultCal);
  const query = new URLSearchParams({
    timeMin: params.timeMin,
    timeMax: params.timeMax,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '250',
  });

  const res = await fetch(
    `${GOOGLE_CALENDAR_API}/calendars/${calId}/events?${query.toString()}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  const json = (await res.json()) as {
    items?: Array<Parameters<typeof mapGoogleEvent>[0]>;
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(json.error?.message || 'Gagal mengambil event Google Calendar.');
  }

  return (json.items || [])
    .map(mapGoogleEvent)
    .filter((ev): ev is GCalEvent => ev !== null);
}

export async function createGCalEvent(input: GCalEventInput): Promise<GCalEvent> {
  const { accessToken, calendarId: defaultCal } = await getValidAccessToken();
  const calId = encodeURIComponent(input.calendarId || defaultCal);

  const res = await fetch(`${GOOGLE_CALENDAR_API}/calendars/${calId}/events`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(buildGoogleEventPayload(input)),
  });

  const json = (await res.json()) as Parameters<typeof mapGoogleEvent>[0] & {
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(json.error?.message || 'Gagal membuat event Google Calendar.');
  }
  const mapped = mapGoogleEvent(json);
  if (!mapped) {
    throw new Error('Respons event Google Calendar tidak lengkap.');
  }
  return mapped;
}

export async function updateGCalEvent(
  input: GCalEventInput & { eventId: string },
): Promise<GCalEvent> {
  const { accessToken, calendarId: defaultCal } = await getValidAccessToken();
  const calId = encodeURIComponent(input.calendarId || defaultCal);
  const evId = encodeURIComponent(input.eventId);

  const res = await fetch(
    `${GOOGLE_CALENDAR_API}/calendars/${calId}/events/${evId}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(buildGoogleEventPayload(input)),
    },
  );

  const json = (await res.json()) as Parameters<typeof mapGoogleEvent>[0] & {
    error?: { message?: string; code?: number };
  };
  if (!res.ok) {
    const err = new Error(json.error?.message || 'Gagal memperbarui event Google Calendar.');
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }
  const mapped = mapGoogleEvent(json);
  if (!mapped) {
    throw new Error('Respons update Google Calendar tidak lengkap.');
  }
  return mapped;
}

export async function deleteGCalEvent(params: {
  eventId: string;
  calendarId?: string;
}): Promise<void> {
  const { accessToken, calendarId: defaultCal } = await getValidAccessToken();
  const calId = encodeURIComponent(params.calendarId || defaultCal);
  const evId = encodeURIComponent(params.eventId);

  const res = await fetch(
    `${GOOGLE_CALENDAR_API}/calendars/${calId}/events/${evId}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!res.ok && res.status !== 404 && res.status !== 410) {
    const text = await res.text();
    throw new Error(text || 'Gagal menghapus event Google Calendar.');
  }
}
