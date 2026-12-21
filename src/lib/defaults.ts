import type {
  AnimationSettings,
  CameraSettings,
  ExportSettings,
  GeometrySettings,
  LightingSettings,
  LogoShape,
  MaterialSettings,
  Point,
  Project,
  SourceData,
  TextMaterials,
  TextSettings,
  TransformSettings,
  TwoFaceSettings,
  VisibilitySettings,
} from '../types';
import { uid } from '../types';
import { normalizeShapesDetailed, svgUvRect, transformUvRect } from './uv';
import { createMaterial } from './materials';

export function defaultGeometry(): GeometrySettings {
  return {
    depth: 0.26,
    thickness: 0,
    spacing: 0,
    scale: 1,
    direction: 'both',
    detail: 10,
    smooth: true,
    cornerRounding: 0,
    relief: 0,
    bevelEnabled: true,
    bevelSize: 0.018,
    bevelThickness: 0.018,
    bevelSegments: 3,
  };
}

export function defaultMaterial(): MaterialSettings {
  return createMaterial({
    presetId: 'custom',
    color: '#d6b25e',
    metalness: 0.88,
    roughness: 0.24,
    clearcoat: 0.35,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.3,
    useSourceColors: true,
  });
}

export function defaultTwoFace(material: MaterialSettings): TwoFaceSettings {
  return {
    enabled: false,
    useDifferentBack: false,
    mirror: false,
    rotation: 0,
    material: { ...material, color: '#9aa4ae', presetId: 'silver', useSourceColors: false },
  };
}

export function defaultText(): TextSettings {
  return {
    enabled: false,
    content: 'LETRAS 3D',
    fontId: 'anton',
    customFont: null,
    size: 0.9,
    letterSpacing: 0.015,
    lineHeight: 1.02,
    align: 'center',
    curve: 0,
    inflate: 0,
  };
}

export function defaultTextMaterials(): TextMaterials {
  return {
    front: createMaterial({
      presetId: 'gold',
      color: '#e7c15f',
      metalness: 0.96,
      roughness: 0.18,
      clearcoat: 0.45,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.45,
    }),
    bevel: createMaterial({
      presetId: 'gold',
      color: '#fff0bd',
      metalness: 1,
      roughness: 0.08,
      clearcoat: 0.65,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.75,
    }),
    side: createMaterial({
      presetId: 'bronze',
      color: '#8c5a22',
      metalness: 1,
      roughness: 0.3,
      clearcoat: 0.2,
      envMapIntensity: 1.15,
    }),
    back: createMaterial({
      presetId: 'obsidian',
      color: '#171a20',
      metalness: 0.55,
      roughness: 0.28,
      clearcoat: 0.7,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.1,
    }),
  };
}

export function defaultTransform(): TransformSettings {
  return { position: [0, 0, 0], rotation: [0, 0, 0], scale: 1 };
}

export function defaultLighting(): LightingSettings {
  return {
    presetId: 'studio',
    ambient: 0.35,
    key: 2.2,
    rim: 1.1,
    envIntensity: 1,
    shadows: true,
    grid: true,
    background: { mode: 'color', color: '#0d0f13', imageDataUrl: null },
  };
}

export function defaultCamera(): CameraSettings {
  return { fov: 35, position: [3.1, 2.1, 3.5], target: [0, 0, 0] };
}

export function defaultAnimation(): AnimationSettings {
  return { duration: 6, fps: 30, loop: true, speed: 1, tracks: [] };
}

export function defaultExportSettings(): ExportSettings {
  return {
    width: 1920,
    height: 1080,
    fps: 30,
    transparent: true,
    quality: 12,
    videoFormat: 'webm',
    imageFormat: 'png',
    modelFormat: 'glb',
    backgroundColor: '#0d0f13',
  };
}

export function defaultVisibility(): VisibilitySettings {
  return { front: true, back: true, shadow: true };
}

export function createEmptyProject(name = 'Proyecto sin título'): Project {
  const now = Date.now();
  const material = defaultMaterial();
  return {
    version: 1,
    id: uid('prj'),
    name,
    createdAt: now,
    updatedAt: now,
    sources: { front: null, back: null },
    geometry: defaultGeometry(),
    material,
    twoFace: defaultTwoFace(material),
    text: defaultText(),
    textMaterials: defaultTextMaterials(),
    transform: defaultTransform(),
    lighting: defaultLighting(),
    camera: defaultCamera(),
    visibility: defaultVisibility(),
    animation: defaultAnimation(),
    exportSettings: defaultExportSettings(),
  };
}

function hexagon(radius: number): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 3;
    pts.push([Math.cos(a) * radius, Math.sin(a) * radius]);
  }
  return pts;
}

export const SAMPLE_SVG = (() => {
  const path = (coords: Point[]) =>
    coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`).join(' ') + ' Z';
  const ring = (o: number, h: number) => `${path(hexagon(o))} ${path(hexagon(h))}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="-112 -112 224 224">
  <path fill="#d9b66b" fill-rule="evenodd" d="${ring(100, 76)}"/>
  <path fill="#23262d" fill-rule="evenodd" d="${ring(58, 40)}"/>
  <path fill="#d9b66b" d="${path(hexagon(28))}"/>
</svg>`;
})();

export function createSampleSource(): SourceData {
  const toShape = (color: string, contours: Point[][]): LogoShape => ({
    id: uid('shape'),
    contours,
    color,
    visible: true,
  });
  const raw: LogoShape[] = [
    toShape('#d9b66b', [hexagon(100), hexagon(76)]),
    toShape('#23262d', [hexagon(58), hexagon(40)]),
    toShape('#d9b66b', [hexagon(28)]),
  ];
  const normalized = normalizeShapesDetailed(raw);
  const rawRect = svgUvRect(SAMPLE_SVG, 512, 512);
  const uvRect = rawRect ? transformUvRect(rawRect, normalized.transform) : undefined;
  const shapes = normalized.shapes.map((s, i) => ({
    ...s,
    area: [3200, 1400, 600][i] ?? 500,
  }));
  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SAMPLE_SVG)}`;
  return {
    name: 'aurum-emblem.svg',
    kind: 'svg',
    mime: 'image/svg+xml',
    dataUrl,
    width: 512,
    height: 512,
    shapes,
    palette: ['#d9b66b', '#23262d'],
    uvRect,
  };
}

export function createSampleProject(): Project {
  const project = createEmptyProject('AURUM Emblem');
  const source = createSampleSource();
  project.sources.front = source;
  return project;
}

export function createDuplicateProject(project: Project, copyLabel = 'copia'): Project {
  const now = Date.now();
  return {
    ...structuredClone(project),
    id: uid('prj'),
    name: `${project.name} (${copyLabel})`,
    createdAt: now,
    updatedAt: now,
  };
}
