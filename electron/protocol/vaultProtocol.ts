import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { protocol } from 'electron';
import { resolveSafePath } from '../ipc/vaultService';

const ALLOWED_MIME_TYPES: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
};

/**
 * Registers the `vault://` custom scheme as privileged before `app.whenReady()`.
 */
export function registerVaultScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'vault',
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
        stream: true,
      },
    },
  ]);
}

/**
 * Handles `vault://local/<relative-path>` requests safely within the active Vault.
 */
export function setupVaultProtocol(): void {
  protocol.handle('vault', async (request) => {
    try {
      const parsed = new URL(request.url);
      if (parsed.hostname !== 'local') {
        return new Response('Host vault tidak valid.', { status: 400 });
      }

      const rawPathname = parsed.pathname.replace(/^\/+/, '');
      if (!rawPathname) {
        return new Response('Path file kosong.', { status: 400 });
      }

      const decodedRelPath = rawPathname
        .split('/')
        .map((segment) => decodeURIComponent(segment))
        .join('/');

      const safeAbsPath = resolveSafePath(decodedRelPath);
      const ext = path.extname(safeAbsPath).toLowerCase();
      const mimeType = ALLOWED_MIME_TYPES[ext];

      if (!mimeType) {
        return new Response('Tipe file tidak diizinkan oleh protokol vault://.', {
          status: 403,
        });
      }

      if (!fs.existsSync(safeAbsPath)) {
        return new Response('File tidak ditemukan.', { status: 404 });
      }

      const fileBuffer = await fsp.readFile(safeAbsPath);
      return new Response(new Uint8Array(fileBuffer), {
        status: 200,
        headers: {
          'Content-Type': mimeType,
          'Cache-Control': 'no-cache',
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal membaca file vault.';
      return new Response(message, { status: 403 });
    }
  });
}
