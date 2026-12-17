// Verification harness for the Rust/WASM contour engine.
// Run with: node scripts/verify-wasm.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { initSync, trace_rgba, engine_version } from '../src/wasm/pkg/logo_engine.js';

const here = dirname(fileURLToPath(import.meta.url));
const wasmBytes = readFileSync(join(here, '../src/wasm/pkg/logo_engine_bg.wasm'));
initSync({ module: wasmBytes });
console.log(engine_version());

function image(width, height, predicate) {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const on = predicate(x, y);
      const i = (y * width + x) * 4;
      data[i] = on ? 240 : 0;
      data[i + 1] = on ? 210 : 0;
      data[i + 2] = on ? 120 : 0;
      data[i + 3] = on ? 255 : 0;
    }
  }
  return data;
}

const opts = {
  alphaThreshold: 20,
  luminanceThreshold: 200,
  useLuminance: false,
  invert: false,
  bgColor: null,
  bgTolerance: 30,
  removeBgFromBorders: true,
  cleanup: 0,
  simplify: 0.6,
  minArea: 2,
};

// 1) Solid square -> 1 shape, no holes.
{
  const data = image(20, 20, (x, y) => x >= 5 && x < 15 && y >= 5 && y < 15);
  const r = trace_rgba(data, 20, 20, opts);
  console.log('square:', r.shapes.length, 'holes:', r.shapes[0]?.holes.length, 'outer pts:', r.shapes[0]?.outer.length);
  if (r.shapes.length !== 1 || r.shapes[0].holes.length !== 0) throw new Error('square failed');
}

// 2) Donut -> 1 shape with 1 hole.
{
  const data = image(40, 40, (x, y) => {
    const d = Math.hypot(x - 20, y - 20);
    return d > 6 && d < 16;
  });
  const r = trace_rgba(data, 40, 40, opts);
  console.log('donut:', r.shapes.length, 'holes:', r.shapes[0]?.holes.length, 'pts:', r.shapes[0]?.outer.length);
  if (r.shapes.length !== 1 || r.shapes[0].holes.length !== 1) throw new Error('donut failed');
}

// 3) Two disconnected squares -> 2 shapes.
{
  const data = image(40, 20, (x, y) => (x >= 3 && x < 13 && y >= 5 && y < 15) || (x >= 25 && x < 35 && y >= 5 && y < 15));
  const r = trace_rgba(data, 40, 20, opts);
  console.log('two squares:', r.shapes.length);
  if (r.shapes.length !== 2) throw new Error('two squares failed');
}

// 4) Diagonal touching squares -> 2 loops (4-connected foreground).
{
  const data = image(10, 10, (x, y) => (x === 3 && y === 3) || (x === 4 && y === 4));
  const r = trace_rgba(data, 10, 10, { ...opts, minArea: 0.5 });
  console.log('diagonal pixels:', r.shapes.length);
  if (r.shapes.length !== 2) throw new Error('diagonal failed');
}

// 5) Flat JPG background removal (no alpha).
{
  const w = 30, h = 30;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const on = x >= 10 && x < 20 && y >= 10 && y < 20;
    const v = on ? 30 : 250;
    data[i] = v; data[i + 1] = v; data[i + 2] = v; data[i + 3] = 255;
  }
  const r = trace_rgba(data, w, h, { ...opts, bgColor: [250, 250, 250], bgTolerance: 20 });
  console.log('jpg bg removal:', r.shapes.length);
  if (r.shapes.length !== 1) throw new Error('bg removal failed');
}

// 6) Normalized coordinates are centered and within ~[-1, 1].
{
  const data = image(100, 50, (x, y) => x >= 25 && x < 75 && y >= 10 && y < 40);
  const r = trace_rgba(data, 100, 50, opts);
  const xs = r.shapes[0].outer.map((p) => p[0]);
  const ys = r.shapes[0].outer.map((p) => p[1]);
  console.log('normalized bbox:', Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys));
  if (Math.max(...xs) > 1.01 || Math.min(...xs) < -1.01) throw new Error('normalization x failed');
  if (Math.max(...ys) > 1.01 || Math.min(...ys) < -1.01) throw new Error('normalization y failed');
}

console.log('All WASM contour checks passed.');
