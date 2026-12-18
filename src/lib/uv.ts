import type { LogoShape, Point, SourceData, UvRect } from '../types';

/**
 * Uniform transform applied by `normalizeShapes`: p' = (p - center) * scale.
 * Kept explicit so image UV rectangles can be moved into the same space as
 * the traced contours.
 */
export interface UvTransform {
  cx: number;
  cy: number;
  scale: number;
}

export interface ShapeBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function shapeBounds(shapes: LogoShape[]): ShapeBounds | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const shape of shapes) {
    for (const contour of shape.contours) {
      for (const [x, y] of contour) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (!Number.isFinite(minX)) return null;
  return { minX, minY, maxX, maxY };
}

export function normalizeShapesDetailed(shapes: LogoShape[]): {
  shapes: LogoShape[];
  transform: UvTransform;
} {
  const bounds = shapeBounds(shapes);
  if (!bounds) return { shapes, transform: { cx: 0, cy: 0, scale: 1 } };
  const w = Math.max(1e-6, bounds.maxX - bounds.minX);
  const h = Math.max(1e-6, bounds.maxY - bounds.minY);
  const scale = 2 / Math.max(w, h);
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  return {
    shapes: shapes.map((shape) => ({
      ...shape,
      contours: shape.contours.map((contour) =>
        contour.map(([x, y]) => [(x - cx) * scale, (y - cy) * scale] as Point),
      ),
    })),
    transform: { cx, cy, scale },
  };
}

/** Re-center and uniformly scale shapes to a 2-unit max dimension (aspect preserved). */
export function normalizeShapes(shapes: LogoShape[]): LogoShape[] {
  return normalizeShapesDetailed(shapes).shapes;
}

export function transformUvRect(rect: UvRect, transform: UvTransform): UvRect {
  return {
    x: (rect.x - transform.cx) * transform.scale,
    y: (rect.y - transform.cy) * transform.scale,
    width: rect.width * transform.scale,
    height: rect.height * transform.scale,
  };
}

/** Full image rectangle in the raster tracer's centered, y-up coordinate space. */
export function rasterUvRect(width: number, height: number): UvRect {
  const w = Math.max(1, width || 1);
  const h = Math.max(1, height || 1);
  const max = Math.max(w, h);
  return { x: -w / max, y: -h / max, width: (2 * w) / max, height: (2 * h) / max };
}

export function isValidUvRect(value: unknown): value is UvRect {
  if (!value || typeof value !== 'object') return false;
  const rect = value as Partial<UvRect>;
  return (
    Number.isFinite(rect.x) &&
    Number.isFinite(rect.y) &&
    Number.isFinite(rect.width) &&
    Number.isFinite(rect.height) &&
    (rect.width as number) > 1e-6 &&
    (rect.height as number) > 1e-6
  );
}

/**
 * Legacy projects did not store the original image rectangle. Expand the
 * visible content bounds to the image aspect ratio so the picture keeps its
 * proportions instead of being stretched.
 */
export function fallbackUvRect(shapes: LogoShape[], imageWidth: number, imageHeight: number): UvRect {
  const bounds = shapeBounds(shapes) ?? { minX: -1, minY: -1, maxX: 1, maxY: 1 };
  const w = Math.max(1e-6, bounds.maxX - bounds.minX);
  const h = Math.max(1e-6, bounds.maxY - bounds.minY);
  const aspect = imageWidth > 0 && imageHeight > 0 ? imageWidth / imageHeight : 1;
  let rectW = w;
  let rectH = h;
  if (w / h > aspect) rectH = w / aspect;
  else rectW = h * aspect;
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  return { x: cx - rectW / 2, y: cy - rectH / 2, width: rectW, height: rectH };
}

export function resolveUvRect(source: SourceData): UvRect {
  if (isValidUvRect(source.uvRect)) return source.uvRect;
  return fallbackUvRect(source.shapes, source.width, source.height);
}

function parseViewBox(value: string | null): { x: number; y: number; width: number; height: number } | null {
  if (!value) return null;
  const parts = value.trim().split(/[\s,]+/).map(Number);
  if (parts.length !== 4 || !parts.every(Number.isFinite)) return null;
  const [x, y, width, height] = parts;
  if (width <= 0 || height <= 0) return null;
  return { x, y, width, height };
}

function parseLength(value: string | null): number | null {
  if (!value) return null;
  const match = value.trim().match(/^([+-]?(?:\d+\.?\d*|\.\d+))(?:px)?$/i);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parseSvgRoot(svgText: string): Element | null {
  if (typeof DOMParser === 'undefined') return null;
  try {
    const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
    const root = doc.documentElement;
    if (!root || root.nodeName.toLowerCase() !== 'svg') return null;
    return root;
  } catch {
    return null;
  }
}

export function svgIntrinsicSize(svgText: string): { width: number; height: number } {
  const root = parseSvgRoot(svgText);
  if (!root) return { width: 512, height: 512 };
  const width = parseLength(root.getAttribute('width'));
  const height = parseLength(root.getAttribute('height'));
  if (width && height) return { width, height };
  const viewBox = parseViewBox(root.getAttribute('viewBox'));
  if (viewBox) return { width: viewBox.width, height: viewBox.height };
  return { width: width ?? 512, height: height ?? 512 };
}

/**
 * Rectangle of SVG user coordinates covered by the complete rendered image.
 * SVG shapes are parsed in user units, while the texture contains the whole
 * SVG viewport (including letterboxing when aspect ratios differ).
 */
export function svgUvRect(svgText: string, imageWidth = 0, imageHeight = 0): UvRect | null {
  const root = parseSvgRoot(svgText);
  if (!root) return null;
  const viewBox = parseViewBox(root.getAttribute('viewBox'));
  const widthAttr = parseLength(root.getAttribute('width'));
  const heightAttr = parseLength(root.getAttribute('height'));
  const imgW = imageWidth > 0 ? imageWidth : widthAttr ?? viewBox?.width ?? 512;
  const imgH = imageHeight > 0 ? imageHeight : heightAttr ?? viewBox?.height ?? 512;

  if (!viewBox) {
    const w = widthAttr ?? imgW;
    const h = heightAttr ?? imgH;
    return { x: 0, y: -h, width: w, height: h };
  }

  const preserve = (root.getAttribute('preserveAspectRatio') ?? '').trim();
  if (preserve === 'none') {
    return {
      x: viewBox.x,
      y: -(viewBox.y + viewBox.height),
      width: viewBox.width,
      height: viewBox.height,
    };
  }

  const tokens = preserve ? preserve.split(/\s+/) : [];
  const align = tokens[0] || 'xMidYMid';
  const meetOrSlice = tokens[1] === 'slice' ? 'slice' : 'meet';
  const scaleX = imgW / viewBox.width;
  const scaleY = imgH / viewBox.height;
  const scale = meetOrSlice === 'slice' ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
  const alignX = align.includes('xMin') ? 0 : align.includes('xMax') ? 1 : 0.5;
  const alignY = align.includes('YMin') ? 0 : align.includes('YMax') ? 1 : 0.5;
  const offsetX = (imgW - viewBox.width * scale) * alignX;
  const offsetY = (imgH - viewBox.height * scale) * alignY;
  const x = viewBox.x - offsetX / scale;
  const y = viewBox.y - offsetY / scale;
  return {
    x,
    y: -(y + imgH / scale),
    width: imgW / scale,
    height: imgH / scale,
  };
}
