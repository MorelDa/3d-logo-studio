import type { Point } from '../types';

export interface TraceOptions {
  alphaThreshold: number;
  luminanceThreshold: number;
  useLuminance: boolean;
  invert: boolean;
  bgColor: [number, number, number] | null;
  bgTolerance: number;
  removeBgFromBorders: boolean;
  cleanup: number;
  simplify: number;
  minArea: number;
  maxShapes?: number;
}

export interface TraceShape {
  outer: Point[];
  holes: Point[][];
  area: number;
}

export interface TraceResult {
  shapes: TraceShape[];
  width: number;
  height: number;
  loops: number;
  points: number;
  engine: string;
}

export const DEFAULT_TRACE_OPTIONS: TraceOptions = {
  alphaThreshold: 24,
  luminanceThreshold: 200,
  useLuminance: false,
  invert: false,
  bgColor: null,
  bgTolerance: 28,
  removeBgFromBorders: true,
  cleanup: 0,
  simplify: 1,
  minArea: 12,
  maxShapes: 512,
};

/**
 * JavaScript fallback of the Rust contour engine. Used only when the WASM
 * module cannot be initialised so that the application always remains usable.
 */
export function traceImageDataFallback(imageData: ImageData, options: TraceOptions): TraceResult {
  const { width: w, height: h, data } = imageData;
  const opts = { ...DEFAULT_TRACE_OPTIONS, ...options };
  let mask = buildMask(data, w, h, opts);
  if (opts.invert) mask = mask.map((v) => (v ? 0 : 1));
  if (opts.cleanup > 0) {
    mask = open(close(mask, w, h, opts.cleanup), w, h, opts.cleanup);
  }
  const loops = traceMask(mask, w, h)
    .map((pts) => simplifyClosed(pts, opts.simplify))
    .filter((pts) => pts.length >= 3)
    .map((pts) => ({ pts, area: Math.abs(polygonArea(pts)) }))
    .filter((l) => l.area >= opts.minArea);

  const order = loops.map((_, i) => i).sort((a, b) => loops[b].area - loops[a].area);
  const parent: (number | null)[] = loops.map(() => null);
  const depth: number[] = loops.map(() => 0);
  for (const i of order) {
    const probe = loops[i].pts[0];
    let best: number | null = null;
    for (const j of order) {
      if (j === i || loops[j].area <= loops[i].area + 0.001) continue;
      if (pointInPolygon(probe, loops[j].pts)) {
        if (best === null || loops[j].area < loops[best].area) best = j;
      }
    }
    parent[i] = best;
    depth[i] = best === null ? 0 : depth[best] + 1;
  }
  const holeOf: (number | null)[] = loops.map(() => null);
  for (let i = 0; i < loops.length; i++) {
    if (depth[i] % 2 === 1) {
      let p = parent[i];
      while (p !== null) {
        if (depth[p] % 2 === 0) {
          holeOf[i] = p;
          break;
        }
        p = parent[p];
      }
    }
  }

  const scale = Math.max(w, h) / 2;
  const normalize = (pts: Point[]): Point[] =>
    pts.map(([x, y]) => [(x - w / 2) / scale, (h / 2 - y) / scale]);

  const shapes: TraceShape[] = [];
  for (let i = 0; i < loops.length; i++) {
    if (depth[i] % 2 !== 0) continue;
    const holes = loops
      .map((l, j) => ({ l, j }))
      .filter(({ j }) => holeOf[j] === i)
      .map(({ l }) => normalize(l.pts));
    const outer = normalize(loops[i].pts);
    if (outer.length < 3) continue;
    shapes.push({ outer, holes, area: loops[i].area });
  }
  shapes.sort((a, b) => b.area - a.area);
  return {
    shapes: shapes.slice(0, opts.maxShapes ?? 512),
    width: w,
    height: h,
    loops: loops.length,
    points: loops.reduce((sum, l) => sum + l.pts.length, 0),
    engine: 'js-fallback',
  };
}

function buildMask(data: Uint8ClampedArray, w: number, h: number, opts: TraceOptions): Uint8Array {
  const mask = new Uint8Array(w * h);
  const bg = opts.bgColor;
  const tol2 = opts.bgTolerance * opts.bgTolerance * 3;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const a = data[i + 3];
      let fg = a >= opts.alphaThreshold;
      if (fg && opts.useLuminance) {
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        fg = lum >= opts.luminanceThreshold;
      }
      mask[y * w + x] = fg ? 1 : 0;
    }
  }
  if (bg && opts.removeBgFromBorders && opts.bgTolerance > 0) {
    const visited = new Uint8Array(w * h);
    const stack: number[] = [];
    const seed = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const p = y * w + x;
      if (visited[p] || !mask[p]) return;
      const i = p * 4;
      const dr = data[i] - bg[0];
      const dg = data[i + 1] - bg[1];
      const db = data[i + 2] - bg[2];
      if (dr * dr + dg * dg + db * db <= tol2) {
        visited[p] = 1;
        stack.push(p);
      }
    };
    for (let x = 0; x < w; x++) {
      seed(x, 0);
      seed(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      seed(0, y);
      seed(w - 1, y);
    }
    while (stack.length) {
      const p = stack.pop()!;
      const x = p % w;
      const y = (p / w) | 0;
      mask[p] = 0;
      seed(x - 1, y);
      seed(x + 1, y);
      seed(x, y - 1);
      seed(x, y + 1);
    }
  }
  return mask;
}

function dilate(src: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const tmp = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++)
        if (src[y * w + k]) {
          tmp[y * w + x] = 1;
          break;
        }
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++)
        if (tmp[k * w + x]) {
          out[y * w + x] = 1;
          break;
        }
  return out;
}

function erode(src: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const tmp = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let v = 1;
      for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++)
        if (!src[y * w + k]) {
          v = 0;
          break;
        }
      tmp[y * w + x] = v;
    }
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let v = 1;
      for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++)
        if (!tmp[k * w + x]) {
          v = 0;
          break;
        }
      out[y * w + x] = v;
    }
  return out;
}

const close = (m: Uint8Array, w: number, h: number, r: number) => erode(dilate(m, w, h, r), w, h, r);
const open = (m: Uint8Array, w: number, h: number, r: number) => dilate(erode(m, w, h, r), w, h, r);

function traceMask(mask: Uint8Array, w: number, h: number): Point[][] {
  const pw = w + 1;
  const head = new Int32Array(pw * (h + 1)).fill(-1);
  const segStart: number[] = [];
  const segDir: number[] = [];
  const nextSeg: number[] = [];
  const add = (sx: number, sy: number, dir: number) => {
    const key = sy * pw + sx;
    const id = segDir.length;
    segStart.push(key);
    segDir.push(dir);
    nextSeg.push(head[key]);
    head[key] = id;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      if (y === 0 || !mask[(y - 1) * w + x]) add(x, y, 0);
      if (x + 1 === w || !mask[y * w + x + 1]) add(x + 1, y, 1);
      if (y + 1 === h || !mask[(y + 1) * w + x]) add(x + 1, y + 1, 2);
      if (x === 0 || !mask[y * w + x - 1]) add(x, y + 1, 3);
    }
  }
  const used = new Uint8Array(segStart.length);
  const loops: Point[][] = [];
  const dx = [1, 0, -1, 0];
  const dy = [0, 1, 0, -1];
  for (let s = 0; s < segStart.length; s++) {
    if (used[s]) continue;
    const startKey = segStart[s];
    const pts: Point[] = [];
    let cur = s;
    let closed = false;
    let guard = 0;
    while (guard++ < segStart.length + 4) {
      const key = segStart[cur];
      const dir = segDir[cur];
      used[cur] = 1;
      pts.push([key % pw, Math.floor(key / pw)]);
      const nx = (key % pw) + dx[dir];
      const ny = Math.floor(key / pw) + dy[dir];
      const nextKey = ny * pw + nx;
      if (nextKey === startKey) {
        closed = true;
        break;
      }
      let best = -1;
      let bestScore = 9;
      for (let cand = head[nextKey]; cand !== -1; cand = nextSeg[cand]) {
        if (used[cand]) continue;
        const turn = (segDir[cand] - dir + 4) % 4;
        const score = turn === 1 ? 0 : turn === 0 ? 1 : turn === 3 ? 2 : 3;
        if (score < bestScore) {
          bestScore = score;
          best = cand;
        }
      }
      if (best === -1) break;
      cur = best;
    }
    if (closed && pts.length >= 3) loops.push(pts);
  }
  return loops;
}

function rdp(pts: Point[], eps: number): Point[] {
  if (pts.length <= 2 || eps <= 0) return pts.slice();
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  const eps2 = eps * eps;
  while (stack.length) {
    const [a, b] = stack.pop()!;
    if (b <= a + 1) continue;
    let maxD = 0;
    let maxI = a;
    for (let i = a + 1; i < b; i++) {
      const d = distSqToSegment(pts[i], pts[a], pts[b]);
      if (d > maxD) {
        maxD = d;
        maxI = i;
      }
    }
    if (maxD > eps2) {
      keep[maxI] = 1;
      stack.push([a, maxI], [maxI, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

function simplifyClosed(pts: Point[], eps: number): Point[] {
  if (pts.length < 4) return pts.slice();
  const simplified = rdp([...pts, pts[0]], eps);
  simplified.pop();
  return simplified;
}

function distSqToSegment(p: Point, a: Point, b: Point): number {
  const vx = b[0] - a[0];
  const vy = b[1] - a[1];
  const wx = p[0] - a[0];
  const wy = p[1] - a[1];
  const len2 = vx * vx + vy * vy;
  if (len2 < 1e-8) return wx * wx + wy * wy;
  const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / len2));
  const dx = wx - t * vx;
  const dy = wy - t * vy;
  return dx * dx + dy * dy;
}

function polygonArea(pts: Point[]): number {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return sum / 2;
}

function pointInPolygon(p: Point, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi + 1e-12) + xi) {
      inside = !inside;
    }
  }
  return inside;
}
