import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import type { LogoShape, Point, SourceData, UvRect } from '../types';
import { uid } from '../types';
import { extractPalette, rgbToHex, sampleShapeColor } from './color';
import { traceImageData, type TraceOptions, type TraceResult } from './engine';
import {
  fallbackUvRect,
  normalizeShapesDetailed,
  rasterUvRect,
  svgIntrinsicSize,
  svgUvRect,
  transformUvRect,
} from './uv';

export { normalizeShapes } from './uv';

export interface DecodedImage {
  name: string;
  mime: string;
  dataUrl: string;
  kind: 'raster' | 'svg';
  svgText?: string;
  imageData: ImageData;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
}

function isSvgFile(file: File) {
  return file.type === 'image/svg+xml' || /\.svg$/i.test(file.name);
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Unable to read file'));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image. Use PNG, JPG, WEBP or SVG.'));
    img.src = src;
  });
}

export async function renderToImageData(
  src: string,
  maxSize: number,
): Promise<{ imageData: ImageData; width: number; height: number; originalWidth: number; originalHeight: number }> {
  const img = await loadHtmlImage(src);
  const ow = img.naturalWidth || img.width || 1024;
  const oh = img.naturalHeight || img.height || 1024;
  const ratio = Math.min(1, maxSize / Math.max(ow, oh));
  const width = Math.max(1, Math.round(ow * ratio));
  const height = Math.max(1, Math.round(oh * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D is unavailable in this browser.');
  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);
  return {
    imageData: ctx.getImageData(0, 0, width, height),
    width,
    height,
    originalWidth: ow,
    originalHeight: oh,
  };
}

export async function decodeFile(file: File, maxSize = 1024): Promise<DecodedImage> {
  const mime = file.type || (/\.png$/i.test(file.name) ? 'image/png' : 'image/jpeg');
  if (isSvgFile(file)) {
    const svgText = await file.text();
    const dataUrl = await readAsDataUrl(file);
    const rendered = await renderToImageData(dataUrl, maxSize);
    return {
      name: file.name,
      mime: 'image/svg+xml',
      dataUrl,
      kind: 'svg',
      svgText,
      imageData: rendered.imageData,
      width: rendered.width,
      height: rendered.height,
      originalWidth: rendered.originalWidth,
      originalHeight: rendered.originalHeight,
    };
  }
  const dataUrl = await readAsDataUrl(file);
  const rendered = await renderToImageData(dataUrl, maxSize);
  return {
    name: file.name,
    mime,
    dataUrl,
    kind: 'raster',
    imageData: rendered.imageData,
    width: rendered.width,
    height: rendered.height,
    originalWidth: rendered.originalWidth,
    originalHeight: rendered.originalHeight,
  };
}

export interface SvgImport {
  shapes: LogoShape[];
  uvRect: UvRect;
}

/** Parse SVG paths into normalized shapes, preserving original fill colours. */
export function svgToShapesDetailed(
  svgText: string,
  detail = 18,
  imageWidth = 0,
  imageHeight = 0,
): SvgImport {
  const data = new SVGLoader().parse(svgText);
  const raw: LogoShape[] = [];
  for (const path of data.paths) {
    let subShapes;
    try {
      subShapes = SVGLoader.createShapes(path);
    } catch {
      continue;
    }
    const color = `#${path.color.getHexString()}`;
    for (const sub of subShapes) {
      const extracted = sub.extractPoints(detail);
      const outer: Point[] = extracted.shape.map((v) => [v.x, -v.y]);
      const holes: Point[][] = extracted.holes.map((hole) => hole.map((v) => [v.x, -v.y]));
      if (outer.length < 3) continue;
      raw.push({
        id: uid('shape'),
        contours: [outer, ...holes],
        color,
        visible: true,
      });
    }
  }
  if (raw.length === 0) throw new Error('No filled vector paths were found in this SVG.');

  const normalized = normalizeShapesDetailed(raw);
  const rawRect = svgUvRect(svgText, imageWidth, imageHeight);
  const uvRect = rawRect
    ? transformUvRect(rawRect, normalized.transform)
    : fallbackUvRect(normalized.shapes, imageWidth, imageHeight);
  return { shapes: normalized.shapes, uvRect };
}

export function svgToShapes(svgText: string, detail = 18): LogoShape[] {
  return svgToShapesDetailed(svgText, detail).shapes;
}

export interface ImportedShapes {
  shapes: LogoShape[];
  palette: string[];
  trace?: TraceResult;
  /** Image rectangle in the tracer's centered coordinate space. */
  uvRect: UvRect;
}

/** Trace a raster image and attach a sampled original colour to every shape. */
export function traceRaster(
  imageData: ImageData,
  options: Partial<TraceOptions>,
  fallbackColor = '#c9a35c',
): ImportedShapes {
  const result = traceImageData(imageData, options);
  const palette = extractPalette(imageData);
  const shapes: LogoShape[] = result.shapes.map((shape) => {
    const logoShape: LogoShape = {
      id: uid('shape'),
      contours: [shape.outer, ...shape.holes],
      color: fallbackColor,
      visible: true,
      area: shape.area,
    };
    const sampled = sampleShapeColor(imageData, logoShape, options.alphaThreshold ?? 24);
    return { ...logoShape, color: sampled || palette[0] || fallbackColor };
  });
  return {
    shapes,
    palette,
    trace: result,
    uvRect: rasterUvRect(imageData.width, imageData.height),
  };
}

/**
 * Normalizes the contours and moves the original-image rectangle through the
 * exact same transform, so the picture stays aligned with the traced logo.
 * `uvRect` must be expressed in the same coordinate space as `shapes`.
 */
export function buildSource(
  decoded: DecodedImage,
  shapes: LogoShape[],
  palette: string[],
  uvRect?: UvRect | null,
): SourceData {
  const normalized = normalizeShapesDetailed(shapes);
  const sourceRect =
    uvRect ??
    (decoded.kind === 'raster' ? rasterUvRect(decoded.width, decoded.height) : null);
  const finalRect = sourceRect
    ? transformUvRect(sourceRect, normalized.transform)
    : fallbackUvRect(normalized.shapes, decoded.width, decoded.height);
  return {
    name: decoded.name,
    kind: decoded.kind,
    mime: decoded.mime,
    dataUrl: decoded.dataUrl,
    width: decoded.width,
    height: decoded.height,
    shapes: normalized.shapes,
    palette: palette.length ? palette : shapes.slice(0, 6).map((s) => s.color),
    uvRect: finalRect,
  };
}

export function sourceFromSvg(svgText: string, name: string, dataUrl?: string): SourceData {
  const size = svgIntrinsicSize(svgText);
  const imported = svgToShapesDetailed(svgText, 18, size.width, size.height);
  const palette = [...new Set(imported.shapes.map((s) => s.color))].slice(0, 8);
  const encoded =
    dataUrl ??
    `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
  return {
    name,
    kind: 'svg',
    mime: 'image/svg+xml',
    dataUrl: encoded,
    width: size.width,
    height: size.height,
    shapes: imported.shapes,
    palette,
    uvRect: imported.uvRect,
  };
}

export function defaultTraceOptionsFor(decoded: DecodedImage): Partial<TraceOptions> {
  if (decoded.kind === 'svg') return {};
  // Sample the corners to guess a flat JPG background.
  const { imageData } = decoded;
  const { width, height, data } = imageData;
  const corners: [number, number][] = [
    [2, 2],
    [width - 3, 2],
    [2, height - 3],
    [width - 3, height - 3],
  ];
  const colors: [number, number, number][] = corners.map(([x, y]) => {
    const i = (y * width + x) * 4;
    return [data[i], data[i + 1], data[i + 2]];
  });
  const avg: [number, number, number] = [
    Math.round(colors.reduce((s, c) => s + c[0], 0) / 4),
    Math.round(colors.reduce((s, c) => s + c[1], 0) / 4),
    Math.round(colors.reduce((s, c) => s + c[2], 0) / 4),
  ];
  const variance =
    colors.reduce((s, c) => s + Math.abs(c[0] - avg[0]) + Math.abs(c[1] - avg[1]) + Math.abs(c[2] - avg[2]), 0) / 4;
  const hasAlpha = data[3] < 250;
  return {
    alphaThreshold: 24,
    luminanceThreshold: 200,
    useLuminance: false,
    bgColor: hasAlpha ? null : variance < 24 ? avg : null,
    bgTolerance: 30,
    removeBgFromBorders: !hasAlpha,
    cleanup: 0,
    simplify: 1,
    minArea: 12,
  };
}

export function palettePreviewColor(shape: LogoShape) {
  return shape.color;
}

export function sourceSummary(source: SourceData | null): string {
  if (!source) return 'No logo';
  return `${source.shapes.filter((s) => s.visible).length} shapes · ${source.width}×${source.height}`;
}

export function sampleAverageColor(imageData: ImageData): string {
  const { data } = imageData;
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let i = 0; i < data.length; i += 4 * 97) {
    if (data[i + 3] < 40) continue;
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
    n++;
  }
  if (!n) return '#c9a35c';
  return rgbToHex(r / n, g / n, b / n);
}
