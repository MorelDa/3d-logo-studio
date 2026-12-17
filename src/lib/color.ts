import type { LogoShape, Point } from '../types';

export function clamp01(v: number) {
  return Math.min(1, Math.max(0, v));
}

export function componentToHex(c: number) {
  return Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, '0');
}

export function rgbToHex(r: number, g: number, b: number) {
  return `#${componentToHex(r)}${componentToHex(g)}${componentToHex(b)}`;
}

export function hexToRgb(hex: string): [number, number, number] {
  let value = hex.replace('#', '').trim();
  if (value.length === 3) value = value.split('').map((c) => c + c).join('');
  if (value.length !== 6) return [255, 255, 255];
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

export function colorLuminance(hex: string) {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

export function isLight(hex: string) {
  return colorLuminance(hex) > 0.62;
}

export function mixHex(a: string, b: string, t: number) {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  return rgbToHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
}

export function lighten(hex: string, amount: number) {
  return mixHex(hex, '#ffffff', amount);
}

export function darken(hex: string, amount: number) {
  return mixHex(hex, '#000000', amount);
}

export function normalizeHex(hex: string, fallback = '#ffffff') {
  const cleaned = hex.trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(cleaned)) {
    if (cleaned.length === 4) {
      return `#${cleaned[1]}${cleaned[1]}${cleaned[2]}${cleaned[2]}${cleaned[3]}${cleaned[3]}`.toLowerCase();
    }
    return cleaned.toLowerCase();
  }
  if (/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(cleaned)) {
    return normalizeHex(`#${cleaned}`, fallback);
  }
  return fallback;
}

export function pointInPolygon(p: Point, poly: Point[]): boolean {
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

export function polygonArea(points: Point[]): number {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    area += x1 * y2 - x2 * y1;
  }
  return area / 2;
}

/** Quantized dominant-color extraction inside a shape's outer contour. */
export function sampleShapeColor(
  imageData: ImageData,
  shape: LogoShape,
  alphaThreshold = 32,
): string {
  const { width, height, data } = imageData;
  const outer = shape.contours[0];
  if (!outer || outer.length < 3) return shape.color || '#c9a35c';
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of outer) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const s = Math.max(width, height) / 2;
  const toPx = (p: Point): Point => [p[0] * s + width / 2, height / 2 - p[1] * s];
  const [x0, y0] = toPx([minX, maxY]);
  const [x1, y1] = toPx([maxX, minY]);
  const px0 = Math.max(0, Math.floor(x0));
  const px1 = Math.min(width - 1, Math.ceil(x1));
  const py0 = Math.max(0, Math.floor(y0));
  const py1 = Math.min(height - 1, Math.ceil(y1));
  const stepX = Math.max(1, Math.floor((px1 - px0) / 64));
  const stepY = Math.max(1, Math.floor((py1 - py0) / 64));
  const holes = shape.contours.slice(1);

  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();
  let sampled = 0;

  for (let y = py0; y <= py1; y += stepY) {
    for (let x = px0; x <= px1; x += stepX) {
      const idx = (y * width + x) * 4;
      if (data[idx + 3] < alphaThreshold) continue;
      const nx = (x - width / 2) / s;
      const ny = (height / 2 - y) / s;
      if (!pointInPolygon([nx, ny], outer)) continue;
      let inHole = false;
      for (const hole of holes) {
        if (pointInPolygon([nx, ny], hole)) {
          inHole = true;
          break;
        }
      }
      if (inHole) continue;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      // Ignore near-white / near-black matte pixels only if they dominate the border.
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const bucket = buckets.get(key);
      if (bucket) {
        bucket.count++;
        bucket.r += r;
        bucket.g += g;
        bucket.b += b;
      } else {
        buckets.set(key, { count: 1, r, g, b });
      }
      sampled++;
    }
  }

  if (!sampled || buckets.size === 0) return shape.color || '#c9a35c';
  let best = buckets.values().next().value as { count: number; r: number; g: number; b: number };
  for (const bucket of buckets.values()) {
    if (bucket.count > best.count) best = bucket;
  }
  return rgbToHex(best.r / best.count, best.g / best.count, best.b / best.count);
}

export function extractPalette(imageData: ImageData, alphaThreshold = 40, max = 6): string[] {
  const { data } = imageData;
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();
  const stride = Math.max(4, Math.floor(data.length / 4 / 24000) * 4);
  for (let i = 0; i < data.length; i += stride) {
    if (data[i + 3] < alphaThreshold) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.count++;
      bucket.r += r;
      bucket.g += g;
      bucket.b += b;
    } else {
      buckets.set(key, { count: 1, r, g, b });
    }
  }
  return [...buckets.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, max)
    .map((b) => rgbToHex(b.r / b.count, b.g / b.count, b.b / b.count));
}
