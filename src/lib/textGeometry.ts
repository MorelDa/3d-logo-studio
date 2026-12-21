import * as THREE from 'three';
import type { Font, Path } from 'opentype.js';
import type { GeometrySettings, Point, TextSettings } from '../types';
import {
  offsetPolygon,
  smoothNormals,
  type BuiltLogo,
  type GeometryLayer,
  type GeometryPart,
} from './geometry';

interface ContourSet {
  outer: Point[];
  holes: Point[][];
}

interface GlyphOutline {
  shapes: ContourSet[];
  /** Advance width at 1000 units. */
  advance: number;
}

interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

interface PlacedGlyph {
  shapes: ContourSet[];
  x: number;
  advance: number;
}

interface PlacedLine {
  glyphs: PlacedGlyph[];
  width: number;
  startX: number;
  baselineY: number;
}

type TextLayer = 'front' | 'back' | 'bevel' | 'side';

interface LayerBuffers {
  position: number[];
  normal: number[];
  uv: number[];
}

const EMPTY: BuiltLogo = { parts: [], triangles: 0, vertices: 0 };

function signedArea(points: Point[]): number {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    area += x1 * y2 - x2 * y1;
  }
  return area / 2;
}

function ensureCCW(points: Point[]): Point[] {
  return signedArea(points) < 0 ? [...points].reverse() : points;
}

function ensureCW(points: Point[]): Point[] {
  return signedArea(points) > 0 ? [...points].reverse() : points;
}

function pointInPolygon(point: Point, polygon: Point[]): boolean {
  let inside = false;
  const [px, py] = point;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    const intersects = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/* ------------------------------------------------------------------ */
/* Font outline extraction                                             */
/* ------------------------------------------------------------------ */

function pathToContours(path: Path, detail: number): Point[][] {
  const contours: Point[][] = [];
  let current: Point[] = [];
  let open = false;
  const steps = Math.max(3, Math.min(24, Math.round(detail)));

  const flush = () => {
    if (current.length > 1) {
      const first = current[0];
      const last = current[current.length - 1];
      if (Math.hypot(first[0] - last[0], first[1] - last[1]) < 1e-4) current.pop();
    }
    if (current.length >= 3) contours.push(current);
    current = [];
    open = false;
  };

  for (const command of path.commands) {
    switch (command.type) {
      case 'M':
        flush();
        current = [[command.x, -command.y]];
        open = true;
        break;
      case 'L':
        if (open) current.push([command.x, -command.y]);
        break;
      case 'Q': {
        if (!open || !current.length) break;
        const p0 = current[current.length - 1];
        const p1: Point = [command.x1, -command.y1];
        const p2: Point = [command.x, -command.y];
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          const mt = 1 - t;
          const x = mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0];
          const y = mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1];
          current.push([x, y]);
        }
        break;
      }
      case 'C': {
        if (!open || !current.length) break;
        const p0 = current[current.length - 1];
        const p1: Point = [command.x1, -command.y1];
        const p2: Point = [command.x2, -command.y2];
        const p3: Point = [command.x, -command.y];
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          const mt = 1 - t;
          const x = mt * mt * mt * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t * t * t * p3[0];
          const y = mt * mt * mt * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t * t * t * p3[1];
          current.push([x, y]);
        }
        break;
      }
      case 'Z':
        flush();
        break;
    }
  }
  flush();

  // Remove consecutive duplicate points left by curve junctions.
  return contours
    .map((contour) => {
      const cleaned: Point[] = [];
      for (const point of contour) {
        const prev = cleaned[cleaned.length - 1];
        if (!prev || Math.hypot(point[0] - prev[0], point[1] - prev[1]) > 1e-4) cleaned.push(point);
      }
      return cleaned;
    })
    .filter((contour) => contour.length >= 3 && Math.abs(signedArea(contour)) > 1e-4);
}

/**
 * Groups raw contours into outer/hole sets using winding-independent
 * containment depth, so counters (A, O, B), islands (®, i dots) and nested
 * shapes all become valid three.js shapes.
 */
function groupContours(contours: Point[][]): ContourSet[] {
  if (!contours.length) return [];
  const items = contours.map((points, index) => ({
    points,
    index,
    area: Math.abs(signedArea(points)),
    depth: 0,
  }));

  for (let i = 0; i < items.length; i++) {
    for (let j = 0; j < items.length; j++) {
      if (i === j) continue;
      if (pointInPolygon(items[i].points[0], items[j].points)) items[i].depth++;
    }
  }

  const outers = items
    .filter((item) => item.depth % 2 === 0)
    .map((item) => ({ outer: item.points, holes: [] as Point[][], area: item.area }));

  const holes = items.filter((item) => item.depth % 2 === 1).sort((a, b) => a.area - b.area);
  for (const hole of holes) {
    const parent = outers
      .filter((outer) => outer.area > hole.area && pointInPolygon(hole.points[0], outer.outer))
      .sort((a, b) => a.area - b.area)[0];
    if (parent) parent.holes.push(hole.points);
    else outers.push({ outer: hole.points, holes: [], area: hole.area });
  }

  return outers.map((entry) => ({ outer: entry.outer, holes: entry.holes }));
}

const glyphCache = new WeakMap<Font, Map<string, GlyphOutline>>();

function getGlyphOutline(font: Font, char: string, detail: number): GlyphOutline {
  let map = glyphCache.get(font);
  if (!map) {
    map = new Map();
    glyphCache.set(font, map);
  }
  const key = `${char}|${detail}`;
  const cached = map.get(key);
  if (cached) return cached;

  const path = font.getPath(char, 0, 0, 1000);
  const shapes = groupContours(pathToContours(path, detail));
  const outline: GlyphOutline = {
    shapes,
    advance: font.getAdvanceWidth(char, 1000),
  };
  map.set(key, outline);
  return outline;
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

function kerningValue(font: Font, left: string, right: string): number {
  try {
    return font.getKerningValue(font.charToGlyph(left), font.charToGlyph(right));
  } catch {
    return 0;
  }
}

function transformGlyphPoint(
  lx: number,
  ly: number,
  scale: number,
  advance: number,
  centerX: number,
  lineCenterX: number,
  baselineY: number,
  lineWidth: number,
  curve: number,
): Point {
  const localX = lx * scale - advance / 2;
  const localY = ly * scale;

  if (Math.abs(curve) < 0.001 || lineWidth < 0.001) {
    return [centerX + localX, baselineY + localY];
  }

  const absR = Math.max(0.001, lineWidth / (1.5 * Math.abs(curve)));
  const phi = (centerX - lineCenterX) / absR;
  const sin = Math.sin(phi);
  const cos = Math.cos(phi);
  const baseX = lineCenterX + absR * sin;

  if (curve > 0) {
    const baseY = baselineY + absR * (1 - cos);
    return [baseX + localX * cos - localY * sin, baseY + localX * sin + localY * cos];
  }
  const baseY = baselineY - absR * (1 - cos);
  return [baseX + localX * cos + localY * sin, baseY - localX * sin + localY * cos];
}

interface TextLayout {
  shapes: ContourSet[];
  bounds: Bounds;
}

function layoutText(font: Font, settings: TextSettings, detail: number): TextLayout | null {
  const rawLines = settings.content.replace(/\r/g, '').split('\n').slice(0, 10);
  if (!rawLines.some((line) => line.trim().length > 0)) return null;

  const size = Math.max(0.05, settings.size);
  const scale = size / 1000;
  const spacing = settings.letterSpacing * size;
  const lineHeight = Math.max(0.2, settings.lineHeight) * size;
  const fontScale = size / font.unitsPerEm;

  const lines: PlacedLine[] = rawLines.map((lineText, lineIndex) => {
    const chars = Array.from(lineText);
    let cursor = 0;
    let prev: string | null = null;
    const glyphs: PlacedGlyph[] = [];

    for (const rawChar of chars) {
      let char = rawChar;
      if (char !== ' ' && char !== '\t' && !font.hasChar(char)) char = '?';
      if (prev !== null) cursor += kerningValue(font, prev, char) * fontScale;

      let advance = 0;
      try {
        advance = font.getAdvanceWidth(char, 1000) * scale;
      } catch {
        advance = size * 0.3;
      }

      if (char.trim() !== '') {
        try {
          const outline = getGlyphOutline(font, char, detail);
          if (outline.shapes.length) glyphs.push({ shapes: outline.shapes, x: cursor, advance });
        } catch (error) {
          console.warn('[3D Logo Studio] No se pudo trazar el carácter', char, error);
        }
      }

      cursor += advance + spacing;
      prev = char;
    }

    const width = Math.max(0, cursor - (chars.length ? spacing : 0));
    return {
      glyphs,
      width,
      startX: 0,
      baselineY: (rawLines.length - 1 - lineIndex) * lineHeight,
    };
  });

  for (const line of lines) {
    line.startX =
      settings.align === 'left' ? 0 : settings.align === 'right' ? -line.width : -line.width / 2;
  }

  const shapes: ContourSet[] = [];
  for (const line of lines) {
    const lineCenterX = line.startX + line.width / 2;
    for (const glyph of line.glyphs) {
      const centerX = line.startX + glyph.x + glyph.advance / 2;
      for (const shape of glyph.shapes) {
        const mapContour = (contour: Point[]): Point[] =>
          contour.map(([x, y]) =>
            transformGlyphPoint(
              x,
              y,
              scale,
              glyph.advance,
              centerX,
              lineCenterX,
              line.baselineY,
              line.width,
              settings.curve,
            ),
          );
        shapes.push({ outer: mapContour(shape.outer), holes: shape.holes.map(mapContour) });
      }
    }
  }
  if (!shapes.length) return null;

  const inflate = settings.inflate;
  const finalShapes: ContourSet[] = [];
  for (const shape of shapes) {
    let outer = ensureCCW(shape.outer);
    let holes = shape.holes.map((hole) => ensureCCW(hole));
    if (Math.abs(inflate) > 1e-5) {
      outer = offsetPolygon(outer, inflate);
      holes = holes.map((hole) => offsetPolygon(hole, -inflate));
    }
    if (outer.length < 3 || Math.abs(signedArea(outer)) < 1e-5) continue;
    const cleanHoles = holes
      .map((hole) => ensureCW(hole))
      .filter(
        (hole) =>
          hole.length >= 3 &&
          Math.abs(signedArea(hole)) > 1e-5 &&
          pointInPolygon(hole[0], outer),
      );
    finalShapes.push({ outer, holes: cleanHoles });
  }
  if (!finalShapes.length) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const shape of finalShapes) {
    for (const [x, y] of shape.outer) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const centered = finalShapes.map((shape) => ({
    outer: shape.outer.map(([x, y]) => [x - cx, y - cy] as Point),
    holes: shape.holes.map((hole) => hole.map(([x, y]) => [x - cx, y - cy] as Point)),
  }));
  return {
    shapes: centered,
    bounds: { minX: minX - cx, maxX: maxX - cx, minY: minY - cy, maxY: maxY - cy },
  };
}

/* ------------------------------------------------------------------ */
/* Extrusion & surface splitting                                       */
/* ------------------------------------------------------------------ */

function createBuffers(): LayerBuffers {
  return { position: [], normal: [], uv: [] };
}

function pushVertex(
  buffer: LayerBuffers,
  x: number,
  y: number,
  z: number,
  nx: number,
  ny: number,
  nz: number,
  u: number,
  v: number,
) {
  buffer.position.push(x, y, z);
  buffer.normal.push(nx, ny, nz);
  buffer.uv.push(u, v);
}

function splitExtrusionLayers(
  extruded: THREE.BufferGeometry,
  bounds: Bounds,
  smooth: boolean,
): Record<TextLayer, THREE.BufferGeometry | null> {
  const source = extruded.index ? extruded.toNonIndexed() : extruded;
  const position = source.getAttribute('position') as THREE.BufferAttribute;
  const normal = source.getAttribute('normal') as THREE.BufferAttribute;
  const uv = source.getAttribute('uv') as THREE.BufferAttribute | undefined;
  const groups = source.groups.length
    ? source.groups
    : [{ start: 0, count: position.count, materialIndex: 0 }];

  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < position.count; i++) {
    const z = position.getZ(i);
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const midZ = (minZ + maxZ) / 2;

  const buffers: Record<TextLayer, LayerBuffers> = {
    front: createBuffers(),
    back: createBuffers(),
    bevel: createBuffers(),
    side: createBuffers(),
  };
  const width = Math.max(1e-6, bounds.maxX - bounds.minX);
  const height = Math.max(1e-6, bounds.maxY - bounds.minY);

  for (const group of groups) {
    const isCap = group.materialIndex === 0;
    const start = group.start;
    const end = Math.min(position.count, group.start + group.count);
    for (let i = start; i + 2 < end; i += 3) {
      let avgZ = 0;
      let avgNz = 0;
      for (let k = 0; k < 3; k++) {
        avgZ += position.getZ(i + k);
        avgNz += normal.getZ(i + k);
      }
      avgZ /= 3;
      avgNz /= 3;

      let layer: TextLayer;
      if (isCap) layer = avgZ >= midZ ? 'front' : 'back';
      else layer = Math.abs(avgNz) > 0.06 ? 'bevel' : 'side';

      const buffer = buffers[layer];
      for (let k = 0; k < 3; k++) {
        const index = i + k;
        const x = position.getX(index);
        const y = position.getY(index);
        const z = position.getZ(index);
        let u = uv ? uv.getX(index) : 0;
        let v = uv ? uv.getY(index) : 0;
        if (layer === 'front' || layer === 'back') {
          u = (x - bounds.minX) / width;
          v = (y - bounds.minY) / height;
          if (layer === 'back') u = 1 - u;
        }
        pushVertex(
          buffer,
          x,
          y,
          z,
          normal.getX(index),
          normal.getY(index),
          normal.getZ(index),
          u,
          v,
        );
      }
    }
  }

  if (source !== extruded) source.dispose();

  const makeGeometry = (layer: TextLayer): THREE.BufferGeometry | null => {
    const buffer = buffers[layer];
    if (!buffer.position.length) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(buffer.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(buffer.normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(buffer.uv, 2));
    if (smooth && (layer === 'bevel' || layer === 'side')) smoothNormals(geometry);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  };

  return {
    front: makeGeometry('front'),
    back: makeGeometry('back'),
    bevel: makeGeometry('bevel'),
    side: makeGeometry('side'),
  };
}

/**
 * Converts the current text settings into four independent surface layers:
 * front cap, rear cap, bevel and straight side walls. The layers share the
 * same triangle winding and are ready for per-surface PBR materials.
 */
export function buildTextGeometry(
  settings: TextSettings,
  geometrySettings: GeometrySettings,
  font: Font,
): BuiltLogo {
  if (!settings.enabled || !settings.content.trim()) return EMPTY;

  const detail = Math.max(2, Math.round(geometrySettings.detail));
  const layout = layoutText(font, settings, detail);
  if (!layout) return EMPTY;

  const shapes = layout.shapes.map((shape) => {
    const threeShape = new THREE.Shape(shape.outer.map(([x, y]) => new THREE.Vector2(x, y)));
    for (const hole of shape.holes) {
      threeShape.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
    }
    return threeShape;
  });

  const totalDepth = Math.max(0.01, geometrySettings.depth);
  const bevelEnabled = geometrySettings.bevelEnabled;
  const bevelThickness = bevelEnabled ? Math.max(0, geometrySettings.bevelThickness) : 0;
  const bevelSize = bevelEnabled ? Math.max(0, geometrySettings.bevelSize) : 0;
  const depth = Math.max(0.002, totalDepth - bevelThickness * 2);

  let extruded: THREE.ExtrudeGeometry;
  try {
    extruded = new THREE.ExtrudeGeometry(shapes, {
      depth,
      bevelEnabled,
      bevelThickness,
      bevelSize,
      bevelSegments: Math.max(1, Math.round(geometrySettings.bevelSegments)),
      bevelOffset: 0,
      curveSegments: 1,
      steps: 1,
    });
  } catch (error) {
    console.warn('[3D Logo Studio] No se pudo extruir el texto', error);
    return EMPTY;
  }

  const actual = depth + bevelThickness * 2;
  if (geometrySettings.direction === 'both') extruded.translate(0, 0, -actual / 2);
  else if (geometrySettings.direction === 'front') extruded.translate(0, 0, bevelThickness);
  else extruded.translate(0, 0, -(depth + bevelThickness));

  const layers = splitExtrusionLayers(extruded, layout.bounds, geometrySettings.smooth);
  extruded.dispose();

  const parts: GeometryPart[] = [];
  const add = (layer: GeometryLayer, geometry: THREE.BufferGeometry | null) => {
    if (geometry) parts.push({ geometry, color: '#ffffff', layer });
  };
  add('face', layers.front);
  add('backFace', layers.back);
  add('bevel', layers.bevel);
  add('side', layers.side);

  let triangles = 0;
  let vertices = 0;
  for (const part of parts) {
    const count = part.geometry.getAttribute('position')?.count ?? 0;
    triangles += count / 3;
    vertices += count;
  }
  return { parts, triangles: Math.round(triangles), vertices };
}
