import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GeometrySettings, LogoShape, Point, SourceData, UvRect } from '../types';
import { degToRad } from './utils';
import { resolveUvRect } from './uv';

export type GeometryLayer = 'face' | 'backFace' | 'bevel' | 'side';

export interface GeometryPart {
  geometry: THREE.BufferGeometry;
  color: string;
  layer: GeometryLayer;
}

export interface BuiltLogo {
  parts: GeometryPart[];
  triangles: number;
  vertices: number;
}

function polygonArea(points: Point[]): number {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    area += x1 * y2 - x2 * y1;
  }
  return area / 2;
}

function ensureCCW(points: Point[]): Point[] {
  return polygonArea(points) < 0 ? [...points].reverse() : points;
}

function ensureCW(points: Point[]): Point[] {
  return polygonArea(points) > 0 ? [...points].reverse() : points;
}

function chaikin(points: Point[], iterations: number, t: number): Point[] {
  let pts = points;
  for (let it = 0; it < iterations; it++) {
    if (pts.length < 3) return pts;
    const out: Point[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      out.push([a[0] + (b[0] - a[0]) * (1 - t), a[1] + (b[1] - a[1]) * (1 - t)]);
    }
    pts = out;
  }
  return pts;
}

export function offsetPolygon(points: Point[], amount: number): Point[] {
  if (Math.abs(amount) < 1e-6 || points.length < 3) return points;
  const out: Point[] = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const prev = points[(i - 1 + n) % n];
    const cur = points[i];
    const next = points[(i + 1) % n];
    const e1x = cur[0] - prev[0];
    const e1y = cur[1] - prev[1];
    const e2x = next[0] - cur[0];
    const e2y = next[1] - cur[1];
    const l1 = Math.hypot(e1x, e1y) || 1;
    const l2 = Math.hypot(e2x, e2y) || 1;
    const n1x = e1y / l1;
    const n1y = -e1x / l1;
    const n2x = e2y / l2;
    const n2y = -e2x / l2;
    let mx = n1x + n2x;
    let my = n1y + n2y;
    const ml = Math.hypot(mx, my);
    if (ml < 1e-5) {
      mx = n2x;
      my = n2y;
    } else {
      mx /= ml;
      my /= ml;
    }
    const dot = Math.max(0.35, mx * n1x + my * n1y);
    out.push([cur[0] + (mx * amount) / dot, cur[1] + (my * amount) / dot]);
  }
  return out;
}

function prepareContour(
  contour: Point[],
  center: Point,
  scale: number,
  settings: GeometrySettings,
  isHole: boolean,
): Point[] {
  let pts = contour.map(([x, y]) => [center[0] + (x - center[0]) * scale, center[1] + (y - center[1]) * scale] as Point);
  pts = ensureCCW(pts);
  if (settings.cornerRounding > 0.001) {
    const iterations = settings.cornerRounding > 0.45 ? 2 : 1;
    const t = 0.06 + 0.2 * settings.cornerRounding;
    pts = chaikin(pts, iterations, t);
  }
  if (Math.abs(settings.thickness) > 1e-6) {
    pts = offsetPolygon(pts, isHole ? -settings.thickness : settings.thickness);
  }
  return pts;
}

interface ShapeTransform {
  shape: THREE.Shape;
  center: Point;
  scale: number;
}

function shapeToThreeShape(
  shape: LogoShape,
  settings: GeometrySettings,
  mirror: boolean,
): ShapeTransform | null {
  const contours = shape.contours;
  if (!contours.length || contours[0].length < 3) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x0, y0] of contours[0]) {
    const x = mirror ? -x0 : x0;
    const y = y0;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const center: Point = [(minX + maxX) / 2, (minY + maxY) / 2];
  const scale = Math.max(0.05, settings.scale * (1 + settings.spacing));

  const mapPoints = (contour: Point[], isHole: boolean): Point[] => {
    const mirrored = contour.map(([x, y]) => [mirror ? -x : x, y] as Point);
    return prepareContour(mirrored, center, scale, settings, isHole);
  };

  const outer = mapPoints(contours[0], false);
  if (outer.length < 3) return null;
  const shape3 = new THREE.Shape(outer.map(([x, y]) => new THREE.Vector2(x, y)));
  for (let i = 1; i < contours.length; i++) {
    if (contours[i].length < 3) continue;
    const hole = ensureCW(mapPoints(contours[i], true));
    if (hole.length < 3) continue;
    shape3.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
  }
  return { shape: shape3, center, scale };
}

export function smoothNormals(geometry: THREE.BufferGeometry) {
  const normal = geometry.getAttribute('normal') as THREE.BufferAttribute | undefined;
  const position = geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (!normal || !position) return;
  const map = new Map<string, THREE.Vector3>();
  const count = position.count;
  for (let i = 0; i < count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
    let v = map.get(key);
    if (!v) {
      v = new THREE.Vector3();
      map.set(key, v);
    }
    v.x += normal.getX(i);
    v.y += normal.getY(i);
    v.z += normal.getZ(i);
  }
  for (const v of map.values()) v.normalize();
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const key = `${Math.round(position.getX(i) * 1e4)},${Math.round(position.getY(i) * 1e4)},${Math.round(position.getZ(i) * 1e4)}`;
    const v = map.get(key);
    out[i * 3] = v?.x ?? 0;
    out[i * 3 + 1] = v?.y ?? 0;
    out[i * 3 + 2] = v?.z ?? 1;
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(out, 3));
}

interface ExtrudeOptions {
  totalDepth: number;
  bevelEnabled: boolean;
  bevelThickness: number;
  bevelSize: number;
  bevelSegments: number;
  detail: number;
  smooth: boolean;
  zMode: 'center' | 'front' | 'back';
}

function extrudeShapes(shapes: THREE.Shape[], opts: ExtrudeOptions): THREE.BufferGeometry | null {
  if (!shapes.length) return null;
  const bt = opts.bevelEnabled ? Math.max(0, opts.bevelThickness) : 0;
  const bevelSize = opts.bevelEnabled ? Math.max(0, opts.bevelSize) : 0;
  const depth = Math.max(0.002, opts.totalDepth - bt * 2);
  const geometry = new THREE.ExtrudeGeometry(shapes, {
    depth,
    bevelEnabled: opts.bevelEnabled,
    bevelThickness: bt,
    bevelSize,
    bevelSegments: Math.max(1, Math.round(opts.bevelSegments)),
    bevelOffset: 0,
    curveSegments: Math.max(1, Math.round(opts.detail)),
    steps: 1,
  });
  const actual = depth + bt * 2;
  let zOffset = 0;
  if (opts.zMode === 'center') zOffset = -actual / 2;
  else if (opts.zMode === 'front') zOffset = bt;
  else zOffset = -(depth + bt);
  geometry.translate(0, 0, zOffset);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  if (opts.smooth) smoothNormals(geometry);
  return geometry;
}

function countTriangles(geometry: THREE.BufferGeometry): number {
  const position = geometry.getAttribute('position');
  if (!position) return 0;
  return geometry.getIndex() ? geometry.getIndex()!.count / 3 : position.count / 3;
}

function extractRange(
  geometry: THREE.BufferGeometry,
  start: number,
  count: number,
): THREE.BufferGeometry | null {
  if (count <= 0) return null;
  const result = new THREE.BufferGeometry();
  for (const name of Object.keys(geometry.attributes)) {
    const attribute = geometry.getAttribute(name) as THREE.BufferAttribute;
    const itemSize = attribute.itemSize;
    const from = start * itemSize;
    const to = (start + count) * itemSize;
    const array = (attribute.array as Float32Array).slice(from, to);
    result.setAttribute(name, new THREE.BufferAttribute(array, itemSize, attribute.normalized));
  }
  result.computeBoundingBox();
  result.computeBoundingSphere();
  return result;
}

interface CapUvTransform {
  center: Point;
  scale: number;
  mirror: boolean;
}

/**
 * Projects the original image over the extruded cap. The UVs are computed in
 * the pre-transform contour space and then the per-shape scale/offset is
 * inverted, so changing geometry scale or spacing moves the picture with the
 * logo instead of cropping it. The rear cap is horizontally mirrored so it
 * reads correctly when the object is seen from behind.
 */
function bakeCapUvs(
  geometry: THREE.BufferGeometry,
  uvRect: UvRect,
  transform: CapUvTransform,
) {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (!position) return;
  let normal = geometry.getAttribute('normal') as THREE.BufferAttribute | undefined;
  let uv = geometry.getAttribute('uv') as THREE.BufferAttribute | undefined;
  if (!normal) {
    normal = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
    geometry.setAttribute('normal', normal);
  }
  if (!uv) {
    uv = new THREE.BufferAttribute(new Float32Array(position.count * 2), 2);
    geometry.setAttribute('uv', uv);
  }

  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const midZ = box ? (box.min.z + box.max.z) / 2 : 0;
  const invScale = 1 / Math.max(1e-6, transform.scale);
  const rectW = Math.max(1e-6, uvRect.width);
  const rectH = Math.max(1e-6, uvRect.height);

  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const top = z >= midZ;
    const contourX = transform.center[0] + (x - transform.center[0]) * invScale;
    const contourY = transform.center[1] + (y - transform.center[1]) * invScale;
    const originalX = transform.mirror ? -contourX : contourX;
    let u = (originalX - uvRect.x) / rectW;
    const v = (contourY - uvRect.y) / rectH;
    if (!top) u = 1 - u;
    uv.setXY(i, u, v);
    normal.setXYZ(i, 0, 0, top ? 1 : -1);
  }
  uv.needsUpdate = true;
  normal.needsUpdate = true;
}

function splitExtrusion(
  geometry: THREE.BufferGeometry,
  uvRect: UvRect,
  transform: CapUvTransform,
): { caps: THREE.BufferGeometry[]; sides: THREE.BufferGeometry[] } {
  const source = geometry.index ? geometry.toNonIndexed() : geometry;
  const caps: THREE.BufferGeometry[] = [];
  const sides: THREE.BufferGeometry[] = [];

  if (source.groups.length === 0) {
    const position = source.getAttribute('position');
    if (position) {
      const all = extractRange(source, 0, position.count);
      if (all) sides.push(all);
    }
  } else {
    for (const group of source.groups) {
      const extracted = extractRange(source, group.start, group.count);
      if (!extracted) continue;
      if (group.materialIndex === 0) {
        bakeCapUvs(extracted, uvRect, transform);
        caps.push(extracted);
      } else {
        sides.push(extracted);
      }
    }
  }

  if (source !== geometry) source.dispose();
  return { caps, sides };
}

function mergeGeometryList(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry[] {
  if (geometries.length <= 1) return geometries;
  const merged = mergeGeometries(geometries, false);
  if (!merged) return geometries;
  for (const geometry of geometries) geometry.dispose();
  return [merged];
}

function buildPartsForShapes(
  shapes: LogoShape[],
  settings: GeometrySettings,
  opts: {
    mirror: boolean;
    sourceColors: boolean;
    totalDepth: number;
    zMode: 'center' | 'front' | 'back';
    bevel: boolean;
    colorOverride?: string;
    uvRect: UvRect;
  },
): GeometryPart[] {
  const capGeometries: THREE.BufferGeometry[] = [];
  const sideGroups = new Map<string, THREE.BufferGeometry[]>();

  for (const shape of shapes) {
    if (!shape.visible) continue;
    const built = shapeToThreeShape(shape, settings, opts.mirror);
    if (!built) continue;
    const geometry = extrudeShapes([built.shape], {
      totalDepth: opts.totalDepth,
      bevelEnabled: opts.bevel,
      bevelThickness: settings.bevelThickness,
      bevelSize: settings.bevelSize,
      bevelSegments: settings.bevelSegments,
      detail: settings.detail,
      smooth: settings.smooth,
      zMode: opts.zMode,
    });
    if (!geometry) continue;

    const split = splitExtrusion(geometry, opts.uvRect, {
      center: built.center,
      scale: built.scale,
      mirror: opts.mirror,
    });
    geometry.dispose();
    capGeometries.push(...split.caps);

    const color = opts.sourceColors ? shape.color : (opts.colorOverride ?? '#ffffff');
    // Keep side geometry grouped by colour so metallic presets remain independent from the face image.
    const list = sideGroups.get(color) ?? [];
    list.push(...split.sides);
    sideGroups.set(color, list);
  }

  const parts: GeometryPart[] = [];
  for (const geometry of mergeGeometryList(capGeometries)) {
    parts.push({ geometry, color: '#ffffff', layer: 'face' });
  }
  for (const [color, geometries] of sideGroups) {
    for (const geometry of mergeGeometryList(geometries)) {
      parts.push({ geometry, color, layer: 'side' });
    }
  }
  return parts;
}

export function buildFrontGeometry(
  source: SourceData | null,
  settings: GeometrySettings,
  sourceColors: boolean,
): BuiltLogo {
  if (!source) return { parts: [], triangles: 0, vertices: 0 };
  const parts = buildPartsForShapes(source.shapes, settings, {
    mirror: false,
    sourceColors,
    totalDepth: settings.depth,
    zMode: settings.direction === 'both' ? 'center' : settings.direction,
    bevel: settings.bevelEnabled,
    colorOverride: '#ffffff',
    uvRect: resolveUvRect(source),
  });
  return summarize(parts);
}

/** Thin back-face relief: a real solid layer with its own geometry/material. */
export function buildBackGeometry(
  source: SourceData | null,
  settings: GeometrySettings,
  sourceColors: boolean,
  options: { mirror: boolean; rotation: number; bodyDepth: number },
): BuiltLogo {
  if (!source) return { parts: [], triangles: 0, vertices: 0 };
  const plateDepth = Math.min(0.07, Math.max(0.01, settings.depth * 0.22));
  const parts = buildPartsForShapes(source.shapes, settings, {
    mirror: options.mirror,
    sourceColors,
    totalDepth: plateDepth,
    zMode: 'front',
    bevel: false,
    colorOverride: '#ffffff',
    uvRect: resolveUvRect(source),
  });
  const rotation = Math.PI + degToRad(options.rotation);
  for (const part of parts) {
    part.geometry.rotateY(rotation);
    part.geometry.translate(0, 0, -options.bodyDepth / 2 + 0.001);
    part.geometry.computeBoundingBox();
    part.geometry.computeBoundingSphere();
  }
  return summarize(parts);
}

function summarize(parts: GeometryPart[]): BuiltLogo {
  let triangles = 0;
  let vertices = 0;
  for (const part of parts) {
    triangles += countTriangles(part.geometry);
    vertices += part.geometry.getAttribute('position')?.count ?? 0;
  }
  return { parts, triangles: Math.round(triangles), vertices };
}

export function disposeBuiltLogo(logo: BuiltLogo | null | undefined) {
  if (!logo) return;
  for (const part of logo.parts) part.geometry.dispose();
}

export function createNoiseBumpTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = 120 + Math.random() * 70;
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

/** Offsets shape groups for an exploded preview. Kept for future per-part controls. */
export function explodeOffset(index: number, total: number, amount: number): THREE.Vector3 {
  if (total <= 1 || amount === 0) return new THREE.Vector3();
  const angle = (index / total) * Math.PI * 2;
  return new THREE.Vector3(Math.cos(angle) * amount, Math.sin(angle) * amount, 0);
}
