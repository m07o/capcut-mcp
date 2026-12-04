// Pure-Node zero-dependency RGBA PNG generator for CapCut motion-graphics assets:
// solid/gradient backgrounds, circles, rounded rectangles, grids, soft shadows, and Bezier curved lines.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

function parseHexColor(hex, defaultAlpha = 255) {
  if (!hex) return [255, 255, 255, defaultAlpha];
  const h = hex.replace('#', '').trim();
  if (h.length === 3) {
    return [
      parseInt(h[0] + h[0], 16),
      parseInt(h[1] + h[1], 16),
      parseInt(h[2] + h[2], 16),
      defaultAlpha,
    ];
  }
  if (h.length === 6 || h.length === 8) {
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
      h.length === 8 ? parseInt(h.slice(6, 8), 16) : defaultAlpha,
    ];
  }
  return [255, 255, 255, defaultAlpha];
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

export function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function lerpColor(c1, c2, t) {
  const u = Math.max(0, Math.min(1, t));
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * u),
    Math.round(c1[1] + (c2[1] - c1[1]) * u),
    Math.round(c1[2] + (c2[2] - c1[2]) * u),
    Math.round(c1[3] + (c2[3] - c1[3]) * u),
  ];
}

function blendPixel(buf, idx, r, g, b, a) {
  if (a <= 0) return;
  const sa = a / 255;
  const da = buf[idx + 3] / 255;
  const outA = sa + da * (1 - sa);
  if (outA <= 0) return;
  buf[idx] = Math.round((r * sa + buf[idx] * da * (1 - sa)) / outA);
  buf[idx + 1] = Math.round((g * sa + buf[idx + 1] * da * (1 - sa)) / outA);
  buf[idx + 2] = Math.round((b * sa + buf[idx + 2] * da * (1 - sa)) / outA);
  buf[idx + 3] = Math.round(outA * 255);
}

function distPointToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function sampleGradient(c1, c2, x, y, w, h, angleDeg = 135) {
  if (!c2) return c1;
  const rad = (angleDeg * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const nx = (x / Math.max(1, w - 1)) - 0.5;
  const ny = (y / Math.max(1, h - 1)) - 0.5;
  const t = nx * dx + ny * dy + 0.5;
  return lerpColor(c1, c2, t);
}

export function renderShapePng(outPath, opts = {}) {
  const shape = (opts.shape || 'rectangle').toLowerCase();
  const w = Math.max(16, Math.min(2160, Math.round(opts.width || 600)));
  const h = Math.max(16, Math.min(3840, Math.round(opts.height || 600)));
  const fill1 = parseHexColor(opts.color || '#333333', opts.alpha != null ? Math.round(opts.alpha * 255) : 255);
  const fill2 = opts.colorEnd ? parseHexColor(opts.colorEnd, fill1[3]) : null;
  const angle = opts.gradientAngle != null ? opts.gradientAngle : 135;
  const strokeCol = opts.strokeColor ? parseHexColor(opts.strokeColor, 255) : null;
  const strokeW = Math.max(0, opts.strokeWidth || 0);
  const buf = Buffer.alloc(w * h * 4, 0);

  if (shape === 'solid' || shape === 'gradient' || shape === 'background') {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const [r, g, b, a] = sampleGradient(fill1, fill2, x, y, w, h, angle);
        const i = (y * w + x) * 4;
        buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = a;
      }
    }
  } else if (shape === 'circle') {
    const cx = w / 2, cy = h / 2;
    const radius = Math.min(w, h) / 2 - 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) - radius;
        const idx = (y * w + x) * 4;
        if (strokeCol && strokeW > 0) {
          const innerD = d + strokeW;
          if (d <= 1) {
            const outerCov = Math.max(0, Math.min(1, 0.5 - d));
            if (innerD <= 0) {
              const col = sampleGradient(fill1, fill2, x, y, w, h, angle);
              blendPixel(buf, idx, col[0], col[1], col[2], Math.round(col[3] * outerCov));
            } else {
              const fillCov = Math.max(0, Math.min(1, 0.5 - innerD));
              const col = sampleGradient(fill1, fill2, x, y, w, h, angle);
              if (fillCov > 0) blendPixel(buf, idx, col[0], col[1], col[2], Math.round(col[3] * fillCov));
              blendPixel(buf, idx, strokeCol[0], strokeCol[1], strokeCol[2], Math.round(strokeCol[3] * outerCov * (1 - fillCov)));
            }
          }
        } else if (d <= 1) {
          const cov = Math.max(0, Math.min(1, 0.5 - d));
          const col = sampleGradient(fill1, fill2, x, y, w, h, angle);
          blendPixel(buf, idx, col[0], col[1], col[2], Math.round(col[3] * cov));
        }
      }
    }
  } else if (shape === 'rectangle' || shape === 'rounded_rect' || shape === 'square') {
    const rad = Math.max(0, Math.min(Math.min(w, h) / 2, opts.cornerRadius || 0));
    const pad = 1;
    const hw = w / 2 - pad - rad;
    const hh = h / 2 - pad - rad;
    const cx = w / 2, cy = h / 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const qx = Math.abs(x + 0.5 - cx) - hw;
        const qy = Math.abs(y + 0.5 - cy) - hh;
        const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rad;
        if (d <= 1) {
          const idx = (y * w + x) * 4;
          const cov = Math.max(0, Math.min(1, 0.5 - d));
          if (strokeCol && strokeW > 0 && d > -strokeW) {
            const fillCov = Math.max(0, Math.min(1, 0.5 - (d + strokeW)));
            const col = sampleGradient(fill1, fill2, x, y, w, h, angle);
            if (fillCov > 0) blendPixel(buf, idx, col[0], col[1], col[2], Math.round(col[3] * fillCov));
            blendPixel(buf, idx, strokeCol[0], strokeCol[1], strokeCol[2], Math.round(strokeCol[3] * cov * (1 - fillCov)));
          } else {
            const col = sampleGradient(fill1, fill2, x, y, w, h, angle);
            blendPixel(buf, idx, col[0], col[1], col[2], Math.round(col[3] * cov));
          }
        }
      }
    }
  } else if (shape === 'grid') {
    const spacing = Math.max(8, Math.round(opts.gridSpacing || 60));
    const lw = Math.max(1, Math.round(opts.strokeWidth || 2));
    const col = opts.strokeColor ? parseHexColor(opts.strokeColor, fill1[3]) : fill1;
    for (let y = 0; y < h; y++) {
      const onY = (y % spacing) < lw;
      for (let x = 0; x < w; x++) {
        if (onY || (x % spacing) < lw) {
          const idx = (y * w + x) * 4;
          buf[idx] = col[0]; buf[idx + 1] = col[1]; buf[idx + 2] = col[2]; buf[idx + 3] = col[3];
        }
      }
    }
  } else if (shape === 'shadow') {
    const cx = w / 2, cy = h / 2;
    const rx = w / 2, ry = h / 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const nx = (x + 0.5 - cx) / rx;
        const ny = (y + 0.5 - cy) / ry;
        const r = Math.hypot(nx, ny);
        if (r < 1) {
          const falloff = Math.pow(1 - r, 2);
          const idx = (y * w + x) * 4;
          buf[idx] = fill1[0]; buf[idx + 1] = fill1[1]; buf[idx + 2] = fill1[2];
          buf[idx + 3] = Math.round(fill1[3] * falloff);
        }
      }
    }
  } else if (shape === 'letterbox') {
    const barH = Math.max(20, Math.round(h * (opts.barRatio || 0.12)));
    for (let y = 0; y < h; y++) {
      if (y < barH || y >= h - barH) {
        for (let x = 0; x < w; x++) {
          const idx = (y * w + x) * 4;
          buf[idx] = fill1[0]; buf[idx + 1] = fill1[1]; buf[idx + 2] = fill1[2]; buf[idx + 3] = fill1[3];
        }
      }
    }
  } else if (shape === 'wave') {
    const amp = Math.max(8, Math.round(h * 0.08));
    const cycles = 2.5;
    const baseY = h * 0.45;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const waveY = baseY + Math.sin((x / w) * Math.PI * 2 * cycles) * amp;
        const d = waveY - y;
        if (d <= 1) {
          const cov = Math.max(0, Math.min(1, 0.5 - d));
          const col = sampleGradient(fill1, fill2, x, y, w, h, angle);
          blendPixel(buf, (y * w + x) * 4, col[0], col[1], col[2], Math.round(col[3] * cov));
        }
      }
    }
  } else if (shape === 'curved_line' || shape === 'line' || shape === 'pen') {
    let pts = Array.isArray(opts.points) && opts.points.length >= 2
      ? opts.points
      : [
          [0.1 * w, 0.75 * h],
          [0.35 * w, 0.25 * h],
          [0.65 * w, 0.85 * h],
          [0.9 * w, 0.25 * h],
        ];
    if (pts.every(([x, y]) => x >= 0 && x <= 1 && y >= 0 && y <= 1)) {
      pts = pts.map(([x, y]) => [x * w, y * h]);
    }
    const samples = [];
    const steps = 120;
    if (pts.length === 4) {
      const [p0, p1, p2, p3] = pts;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, u = 1 - t;
        samples.push([
          u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
          u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
        ]);
      }
    } else if (pts.length === 3) {
      const [p0, p1, p2] = pts;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, u = 1 - t;
        samples.push([
          u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
          u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
        ]);
      }
    } else {
      for (const p of pts) samples.push(p);
    }
    const halfW = Math.max(1, (strokeW || opts.weight || 8) / 2);
    const col = strokeCol || fill1;
    let minX = w, minY = h, maxX = 0, maxY = 0;
    for (const [sx, sy] of samples) {
      if (sx < minX) minX = sx; if (sy < minY) minY = sy;
      if (sx > maxX) maxX = sx; if (sy > maxY) maxY = sy;
    }
    const x0 = Math.max(0, Math.floor(minX - halfW - 2));
    const y0 = Math.max(0, Math.floor(minY - halfW - 2));
    const x1 = Math.min(w - 1, Math.ceil(maxX + halfW + 2));
    const y1 = Math.min(h - 1, Math.ceil(maxY + halfW + 2));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        let minD = Infinity;
        for (let i = 1; i < samples.length; i++) {
          const d = distPointToSegment(x + 0.5, y + 0.5, samples[i - 1][0], samples[i - 1][1], samples[i][0], samples[i][1]);
          if (d < minD) minD = d;
        }
        const edge = minD - halfW;
        if (edge <= 1) {
          const cov = Math.max(0, Math.min(1, 0.5 - edge));
          blendPixel(buf, (y * w + x) * 4, col[0], col[1], col[2], Math.round(col[3] * cov));
        }
      }
    }
  } else {
    throw new Error(`Unknown shape: ${shape}. Supported: solid, gradient, circle, rectangle, rounded_rect, grid, shadow, letterbox, wave, curved_line, line`);
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, encodePng(w, h, buf));
  return { path: outPath, width: w, height: h, shape };
}
