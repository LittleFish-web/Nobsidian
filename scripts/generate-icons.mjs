import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const VIEWBOX = 512;
const CENTER = 256;
const ORBIT_RX = 172;
const ORBIT_RY = 74;
const RING_R = 128;
const ANGLE_DEG = 35;

function getOrbitPoint(angleDeg, phiDeg) {
  const th = (angleDeg * Math.PI) / 180;
  const ph = (phiDeg * Math.PI) / 180;
  const ex = ORBIT_RX * Math.cos(ph);
  const ey = ORBIT_RY * Math.sin(ph);
  return {
    x: CENTER + ex * Math.cos(th) - ey * Math.sin(th),
    y: CENTER + ex * Math.sin(th) + ey * Math.cos(th),
  };
}

// 4 symmetrical satellite nodes sitting directly on the two intersecting orbits
const SATELLITES = [
  { ...getOrbitPoint(ANGLE_DEG, 22), color: [56, 189, 248], hex: '#38BDF8' }, // cyan
  { ...getOrbitPoint(ANGLE_DEG, 202), color: [56, 189, 248], hex: '#38BDF8' }, // cyan
  { ...getOrbitPoint(-ANGLE_DEG, 158), color: [248, 250, 252], hex: '#F8FAFC' }, // white
  { ...getOrbitPoint(-ANGLE_DEG, 338), color: [248, 250, 252], hex: '#F8FAFC' }, // white
];

function buildSvgSource() {
  const n1 = SATELLITES[0];
  const n2 = SATELLITES[1];
  const n3 = SATELLITES[2];
  const n4 = SATELLITES[3];

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" fill="none">
  <!-- Sharp-cornered obsidian background (#0F1115), zero gloss -->
  <rect x="0" y="0" width="512" height="512" fill="#0F1115" />

  <!-- Subtle 1px-proportion technical outer border -->
  <rect x="12" y="12" width="488" height="488" stroke="#222733" stroke-width="4" />

  <!-- Subtle sharp corner ticks -->
  <path d="M12 44 V12 H44 M468 12 H500 V44 M500 468 V500 H468 M44 500 H12 V468" stroke="#38BDF8" stroke-opacity="0.38" stroke-width="5" stroke-linecap="square" />

  <!-- Thin inner circular graph orbit -->
  <circle cx="256" cy="256" r="${RING_R}" stroke="#38BDF8" stroke-opacity="0.32" stroke-width="8" />

  <!-- Intersecting orbital ellipses -->
  <ellipse cx="256" cy="256" rx="${ORBIT_RX}" ry="${ORBIT_RY}" transform="rotate(-${ANGLE_DEG} 256 256)" stroke="#E2E8F0" stroke-opacity="0.88" stroke-width="13" />
  <ellipse cx="256" cy="256" rx="${ORBIT_RX}" ry="${ORBIT_RY}" transform="rotate(${ANGLE_DEG} 256 256)" stroke="#38BDF8" stroke-width="14" />

  <!-- Graph node satellites with dark #0F1115 cutouts for crisp intersections -->
  <g>
    <circle cx="${n1.x.toFixed(1)}" cy="${n1.y.toFixed(1)}" r="28" fill="#0F1115" />
    <circle cx="${n1.x.toFixed(1)}" cy="${n1.y.toFixed(1)}" r="17" fill="${n1.hex}" />

    <circle cx="${n2.x.toFixed(1)}" cy="${n2.y.toFixed(1)}" r="28" fill="#0F1115" />
    <circle cx="${n2.x.toFixed(1)}" cy="${n2.y.toFixed(1)}" r="17" fill="${n2.hex}" />

    <circle cx="${n3.x.toFixed(1)}" cy="${n3.y.toFixed(1)}" r="26" fill="#0F1115" />
    <circle cx="${n3.x.toFixed(1)}" cy="${n3.y.toFixed(1)}" r="15" fill="${n3.hex}" />

    <circle cx="${n4.x.toFixed(1)}" cy="${n4.y.toFixed(1)}" r="26" fill="#0F1115" />
    <circle cx="${n4.x.toFixed(1)}" cy="${n4.y.toFixed(1)}" r="15" fill="${n4.hex}" />
  </g>

  <!-- Central radiant hub node -->
  <circle cx="256" cy="256" r="52" fill="#0F1115" />
  <circle cx="256" cy="256" r="46" fill="#38BDF8" fill-opacity="0.16" />
  <circle cx="256" cy="256" r="36" stroke="#38BDF8" stroke-width="9" fill="#0F1115" />
  <circle cx="256" cy="256" r="21" fill="#F8FAFC" />
</svg>
`;
}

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
    raw[rowStart] = 0;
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

function distanceToRotatedEllipse(x, y, cx, cy, rx, ry, angleDeg) {
  const th = (angleDeg * Math.PI) / 180;
  const cosT = Math.cos(th);
  const sinT = Math.sin(th);
  const dx = x - cx;
  const dy = y - cy;
  const lx = dx * cosT + dy * sinT;
  const ly = -dx * sinT + dy * cosT;

  const rx2 = rx * rx;
  const ry2 = ry * ry;
  const f = (lx * lx) / rx2 + (ly * ly) / ry2 - 1;
  const gx = (2 * lx) / rx2;
  const gy = (2 * ly) / ry2;
  const grad = Math.hypot(gx, gy);
  if (grad < 1e-6) return Math.min(rx, ry);
  return Math.abs(f) / grad;
}

function smoothCoverage(dist, halfWidth, aaWidth) {
  const edge = dist - halfWidth;
  if (edge <= -aaWidth) return 1;
  if (edge >= aaWidth) return 0;
  return 0.5 - edge / (2 * aaWidth);
}

function blendColor(curR, curG, curB, fg, alpha) {
  if (alpha <= 0) return [curR, curG, curB];
  const a = Math.min(1, Math.max(0, alpha));
  const inv = 1 - a;
  return [
    curR * inv + fg[0] * a,
    curG * inv + fg[1] * a,
    curB * inv + fg[2] * a,
  ];
}

/**
 * Supersampled anti-aliased rasterizer matching `build/icon.svg` cleanly
 * across sizes from 16x16 up to 512x512, compensating line weight slightly at tiny icon sizes.
 */
function renderOrbitalGraphRgba(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const sub = size <= 64 ? 6 : 4;

  const bg = [15, 17, 21]; // #0F1115
  const frameCol = [34, 39, 51]; // #222733
  const cyan = [56, 189, 248]; // #38BDF8
  const white = [248, 250, 252]; // #F8FAFC
  const offWhite = [226, 232, 240]; // #E2E8F0

  // Small icons (16..32 px) get slightly bolder strokes for sharp Windows taskbar legibility
  const strokeScale = size <= 24 ? 1.55 : size <= 48 ? 1.25 : 1.0;
  const aa = (VIEWBOX / size) * 0.65;

  const ringHalfW = 4.0 * strokeScale;
  const whiteOrbitHalfW = 6.5 * strokeScale;
  const cyanOrbitHalfW = 7.0 * strokeScale;
  const frameThickness = size <= 24 ? 14 : 4.5;
  const nodeScale = size <= 24 ? 1.28 : size <= 48 ? 1.12 : 1.0;

  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;

      for (let sy = 0; sy < sub; sy += 1) {
        for (let sx = 0; sx < sub; sx += 1) {
          const vx = ((px + (sx + 0.5) / sub) / size) * VIEWBOX;
          const vy = ((py + (sy + 0.5) / sub) / size) * VIEWBOX;

          let r = bg[0];
          let g = bg[1];
          let b = bg[2];

          // Crisp sharp-cornered outer border
          if (
            vx >= 10 &&
            vx <= 502 &&
            vy >= 10 &&
            vy <= 502 &&
            (vx < 10 + frameThickness ||
              vx > 502 - frameThickness ||
              vy < 10 + frameThickness ||
              vy > 502 - frameThickness)
          ) {
            [r, g, b] = blendColor(r, g, b, frameCol, 0.95);
            // Subtle cyan corner ticks
            const inCornerX = vx < 46 || vx > 466;
            const inCornerY = vy < 46 || vy > 466;
            if (inCornerX && inCornerY) {
              [r, g, b] = blendColor(r, g, b, cyan, 0.38);
            }
          }

          const distCenter = Math.hypot(vx - CENTER, vy - CENTER);

          // Thin circular inner orbit
          const ringCov = smoothCoverage(
            Math.abs(distCenter - RING_R),
            ringHalfW,
            aa,
          );
          if (ringCov > 0) {
            [r, g, b] = blendColor(r, g, b, cyan, ringCov * 0.34);
          }

          // White tilted orbit (-35 deg)
          const dWhiteOrbit = distanceToRotatedEllipse(
            vx,
            vy,
            CENTER,
            CENTER,
            ORBIT_RX,
            ORBIT_RY,
            -ANGLE_DEG,
          );
          const whiteOrbitCov = smoothCoverage(dWhiteOrbit, whiteOrbitHalfW, aa);
          if (whiteOrbitCov > 0) {
            [r, g, b] = blendColor(r, g, b, offWhite, whiteOrbitCov * 0.9);
          }

          // Cyan tilted orbit (+35 deg)
          const dCyanOrbit = distanceToRotatedEllipse(
            vx,
            vy,
            CENTER,
            CENTER,
            ORBIT_RX,
            ORBIT_RY,
            ANGLE_DEG,
          );
          const cyanOrbitGlow = smoothCoverage(dCyanOrbit, cyanOrbitHalfW + 8, aa * 2);
          if (cyanOrbitGlow > 0) {
            [r, g, b] = blendColor(r, g, b, cyan, cyanOrbitGlow * 0.14);
          }
          const cyanOrbitCov = smoothCoverage(dCyanOrbit, cyanOrbitHalfW, aa);
          if (cyanOrbitCov > 0) {
            [r, g, b] = blendColor(r, g, b, cyan, cyanOrbitCov);
          }

          // 4 Satellite graph nodes with #0F1115 dark cutout halos
          for (let i = 0; i < SATELLITES.length; i += 1) {
            const sat = SATELLITES[i];
            const dSat = Math.hypot(vx - sat.x, vy - sat.y);
            const nodeR = (i < 2 ? 17 : 15) * nodeScale;
            const cutoutR = nodeR + 10.5 * nodeScale;

            const cutCov = smoothCoverage(dSat, cutoutR, aa);
            if (cutCov > 0) {
              [r, g, b] = blendColor(r, g, b, bg, cutCov);
            }
            const satGlow = smoothCoverage(dSat, nodeR + 6 * nodeScale, aa * 1.5);
            if (satGlow > 0 && i < 2) {
              [r, g, b] = blendColor(r, g, b, cyan, satGlow * 0.25);
            }
            const dotCov = smoothCoverage(dSat, nodeR, aa);
            if (dotCov > 0) {
              [r, g, b] = blendColor(r, g, b, sat.color, dotCov);
            }
          }

          // Central radiant hub node
          const hubCutCov = smoothCoverage(distCenter, 52 * nodeScale, aa);
          if (hubCutCov > 0) {
            [r, g, b] = blendColor(r, g, b, bg, hubCutCov);
          }
          const hubHalo = smoothCoverage(distCenter, 48 * nodeScale, aa * 2);
          if (hubHalo > 0) {
            [r, g, b] = blendColor(r, g, b, cyan, hubHalo * 0.18);
          }
          const hubRingCov = smoothCoverage(
            Math.abs(distCenter - 36 * nodeScale),
            4.5 * strokeScale,
            aa,
          );
          if (hubRingCov > 0) {
            [r, g, b] = blendColor(r, g, b, cyan, hubRingCov);
          }
          const hubCoreCov = smoothCoverage(distCenter, 21 * nodeScale, aa);
          if (hubCoreCov > 0) {
            [r, g, b] = blendColor(r, g, b, white, hubCoreCov);
          }

          rSum += r;
          gSum += g;
          bSum += b;
        }
      }

      const samples = sub * sub;
      const idx = (py * size + px) * 4;
      rgba[idx] = Math.round(rSum / samples);
      rgba[idx + 1] = Math.round(gSum / samples);
      rgba[idx + 2] = Math.round(bSum / samples);
      rgba[idx + 3] = 255;
    }
  }

  return rgba;
}

function encodeIco(pngFrames) {
  const count = pngFrames.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;

  for (const frame of pngFrames) {
    const entry = Buffer.alloc(16);
    entry[0] = frame.size >= 256 ? 0 : frame.size;
    entry[1] = frame.size >= 256 ? 0 : frame.size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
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
  const publicDir = path.resolve(rootDir, 'public');
  fs.mkdirSync(buildDir, { recursive: true });
  fs.mkdirSync(publicDir, { recursive: true });

  const svgSource = buildSvgSource();
  fs.writeFileSync(path.join(buildDir, 'icon.svg'), svgSource, 'utf-8');
  fs.writeFileSync(path.join(publicDir, 'icon.svg'), svgSource, 'utf-8');

  const icon512 = encodePng(512, 512, renderOrbitalGraphRgba(512));
  fs.writeFileSync(path.join(buildDir, 'icon.png'), icon512);

  const icoSizes = [16, 24, 32, 48, 64, 128, 256];
  const icoFrames = icoSizes.map((size) => ({
    size,
    png: encodePng(size, size, renderOrbitalGraphRgba(size)),
  }));
  const icoBuffer = encodeIco(icoFrames);
  fs.writeFileSync(path.join(buildDir, 'icon.ico'), icoBuffer);

  console.log(
    '[icons] Generated build/icon.svg, public/icon.svg, build/icon.png (512x512), and build/icon.ico (16..256px).',
  );
}

main();
