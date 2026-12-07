import fs from 'node:fs';
import path from 'node:path';
import { app, safeStorage } from 'electron';

export interface GCalSecrets {
  clientId: string;
  clientSecret: string;
  accessToken: string;
  refreshToken: string;
  expiryDate: number;
  email: string;
  selectedCalendarId: string;
}

const DEFAULT_SECRETS: GCalSecrets = {
  clientId: '',
  clientSecret: '',
  accessToken: '',
  refreshToken: '',
  expiryDate: 0,
  email: '',
  selectedCalendarId: 'primary',
};

interface StoredSecretEnvelope {
  encrypted: boolean;
  payload: string;
}

function getSecretFilePath(): string {
  return path.join(app.getPath('userData'), 'nobsidian-gcal-secrets.json');
}

export function loadGCalSecrets(): GCalSecrets {
  const filePath = getSecretFilePath();
  try {
    if (!fs.existsSync(filePath)) {
      return { ...DEFAULT_SECRETS };
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    const envelope = JSON.parse(raw) as Partial<StoredSecretEnvelope>;
    let jsonText = '';

    if (envelope.encrypted && typeof envelope.payload === 'string') {
      if (!safeStorage.isEncryptionAvailable()) {
        return { ...DEFAULT_SECRETS };
      }
      const decrypted = safeStorage.decryptString(
        Buffer.from(envelope.payload, 'base64'),
      );
      jsonText = decrypted;
    } else if (typeof envelope.payload === 'string') {
      jsonText = envelope.payload;
    } else {
      return { ...DEFAULT_SECRETS };
    }

    const parsed = JSON.parse(jsonText) as Partial<GCalSecrets>;
    return {
      clientId: typeof parsed.clientId === 'string' ? parsed.clientId : '',
      clientSecret: typeof parsed.clientSecret === 'string' ? parsed.clientSecret : '',
      accessToken: typeof parsed.accessToken === 'string' ? parsed.accessToken : '',
      refreshToken: typeof parsed.refreshToken === 'string' ? parsed.refreshToken : '',
      expiryDate: typeof parsed.expiryDate === 'number' ? parsed.expiryDate : 0,
      email: typeof parsed.email === 'string' ? parsed.email : '',
      selectedCalendarId:
        typeof parsed.selectedCalendarId === 'string' && parsed.selectedCalendarId
          ? parsed.selectedCalendarId
          : 'primary',
    };
  } catch {
    return { ...DEFAULT_SECRETS };
  }
}

export function saveGCalSecrets(secrets: GCalSecrets): void {
  const filePath = getSecretFilePath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const serialized = JSON.stringify(secrets);

  let envelope: StoredSecretEnvelope;
  if (safeStorage.isEncryptionAvailable()) {
    const encryptedBuf = safeStorage.encryptString(serialized);
    envelope = {
      encrypted: true,
      payload: encryptedBuf.toString('base64'),
    };
  } else {
    envelope = {
      encrypted: false,
      payload: serialized,
    };
  }

  fs.writeFileSync(filePath, JSON.stringify(envelope, null, 2), 'utf-8');
}

export function clearGCalTokens(): GCalSecrets {
  const current = loadGCalSecrets();
  const next: GCalSecrets = {
    ...current,
    accessToken: '',
    refreshToken: '',
    expiryDate: 0,
    email: '',
  };
  saveGCalSecrets(next);
  return next;
}
