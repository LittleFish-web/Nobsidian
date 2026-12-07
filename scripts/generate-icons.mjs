import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([lenBuf, body, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type None
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return Math.hypot(px - ax, py - ay);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - bx, py - by);
  const t = c1 / c2;
  const projX = ax + t * vx;
  const projY = ay + t * vy;
  return Math.hypot(px - projX, py - projY);
}

function blendPixel(buf, idx, r, g, b, alpha) {
  if (alpha <= 0) return;
  const inv = 1 - alpha;
  buf[idx] = Math.round(buf[idx] * inv + r * alpha);
  buf[idx + 1] = Math.round(buf[idx + 1] * inv + g * alpha);
  buf[idx + 2] = Math.round(buf[idx + 2] * inv + b * alpha);
  buf[idx + 3] = 255;
}

/**
 * Renders a crisp, sharp-cornered (rounded-none) geometric Nobsidian icon at `size x size`.
 */
function renderNobsidianRgba(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const sub = 4; // 4x4 supersampling for clean edges

  // Colors: obsidian dark background, crisp slate border, pure white stems, cobalt accent diagonal
  const bg = [17, 17, 20];
  const innerBg = [23, 24, 29];
  const borderCol = [56, 59, 70];
  const stemCol = [244, 244, 247];
  const accentCol = [59, 130, 246];
  const accentGlow = [96, 165, 250];

  const pad = 0.24;
  const xLeft = pad;
  const xRight = 1 - pad;
  const yTop = 0.22;
  const yBottom = 0.78;
  const stemHalfW = 0.068;
  const diagHalfW = 0.062;
  const borderPx = Math.max(1 / size, 0.032);

  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      let rAcc = 0;
      let gAcc = 0;
      let bAcc = 0;

      for (let sy = 0; sy < sub; sy += 1) {
        for (let sx = 0; sx < sub; sx += 1) {
          const nx = (px + (sx + 0.5) / sub) / size;
          const ny = (py + (sy + 0.5) / sub) / size;

          let r = bg[0];
          let g = bg[1];
          let b = bg[2];

          // Inner recessed square field
          if (nx > 0.08 && nx < 0.92 && ny > 0.08 && ny < 0.92) {
            r = innerBg[0];
            g = innerBg[1];
            b = innerBg[2];
          }

          // Sharp 1px/scaled border frame (rounded-none)
          if (
            nx < borderPx ||
            nx > 1 - borderPx ||
            ny < borderPx ||
            ny > 1 - borderPx
          ) {
            r = borderCol[0];
            g = borderCol[1];
            b = borderCol[2];
          }

          // Top subtle accent line
          if (ny >= borderPx && ny < borderPx * 1.9 && nx >= borderPx && nx <= 1 - borderPx) {
            r = accentCol[0];
            g = accentCol[1];
            b = accentCol[2];
          }

          // Diagonal cobalt stroke of "N"
          const dDiag = distToSegment(
            nx,
            ny,
            xLeft + stemHalfW * 0.45,
            yTop + 0.025,
            xRight - stemHalfW * 0.45,
            yBottom - 0.025,
          );
          if (dDiag <= diagHalfW && ny >= yTop && ny <= yBottom) {
            r = ny < 0.5 ? accentGlow[0] : accentCol[0];
            g = ny < 0.5 ? accentGlow[1] : accentCol[1];
            b = ny < 0.5 ? accentGlow[2] : accentCol[2];
          }

          // Left & right crisp vertical stems of "N"
          const inLeftStem =
            Math.abs(nx - xLeft) <= stemHalfW && ny >= yTop && ny <= yBottom;
          const inRightStem =
            Math.abs(nx - xRight) <= stemHalfW && ny >= yTop && ny <= yBottom;

          if (inLeftStem || inRightStem) {
            r = stemCol[0];
            g = stemCol[1];
            b = stemCol[2];
          }

          rAcc += r;
          gAcc += g;
          bAcc += b;
        }
      }

      const samples = sub * sub;
      const idx = (py * size + px) * 4;
      rgba[idx] = Math.round(rAcc / samples);
      rgba[idx + 1] = Math.round(gAcc / samples);
      rgba[idx + 2] = Math.round(bAcc / samples);
      rgba[idx + 3] = 255;

      // Tiny crisp notch accent at bottom-right corner
      if (px >= Math.floor(size * 0.84) && py >= Math.floor(size * 0.84) && px < Math.floor(size * 0.91) && py < Math.floor(size * 0.91)) {
        blendPixel(rgba, idx, accentCol[0], accentCol[1], accentCol[2], 0.95);
      }
    }
  }

  return rgba;
}

function encodeIco(pngFrames) {
  const count = pngFrames.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // ICO type
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;

  for (const frame of pngFrames) {
    const entry = Buffer.alloc(16);
    entry[0] = frame.size >= 256 ? 0 : frame.size;
    entry[1] = frame.size >= 256 ? 0 : frame.size;
    entry[2] = 0; // palette count
    entry[3] = 0; // reserved
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(frame.png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += frame.png.length;
  }

  return Buffer.concat([
    header,
    ...dirEntries,
    ...pngFrames.map((f) => f.png),
  ]);
}

function main() {
  const buildDir = path.resolve(rootDir, 'build');
  fs.mkdirSync(buildDir, { recursive: true });

  const icon512 = encodePng(512, 512, renderNobsidianRgba(512));
  fs.writeFileSync(path.join(buildDir, 'icon.png'), icon512);

  const icoSizes = [16, 24, 32, 48, 64, 128, 256];
  const icoFrames = icoSizes.map((size) => ({
    size,
    png: encodePng(size, size, renderNobsidianRgba(size)),
  }));
  const icoBuffer = encodeIco(icoFrames);
  fs.writeFileSync(path.join(buildDir, 'icon.ico'), icoBuffer);

  console.log('[icons] Generated build/icon.png (512x512) and build/icon.ico (multi-res up to 256x256).');
}

main();
