export type Vec3 = [number, number, number];

export type Point = [number, number];

/** A logo part: first contour is the outer boundary, following contours are holes. */
export interface LogoShape {
  id: string;
  contours: Point[][];
  color: string;
  visible: boolean;
  area?: number;
}

/**
 * Rectangle of normalized shape space covered by the original image.
 * Stored at import time so the picture stays aligned after the traced
 * contours are re-centered and scaled.
 */
export interface UvRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SourceData {
  name: string;
  kind: 'raster' | 'svg';
  mime: string;
  dataUrl: string;
  width: number;
  height: number;
  shapes: LogoShape[];
  palette: string[];
  /** Original image rectangle in normalized shape space (UV 0..1). */
  uvRect?: UvRect;
}

export type ExtrudeDirection = 'both' | 'front' | 'back';

export interface GeometrySettings {
  depth: number;
  /** Outline offset applied to every contour (negative shrinks). */
  thickness: number;
  spacing: number;
  scale: number;
  direction: ExtrudeDirection;
  /** Curve segments for bevelled corners and curves. */
  detail: number;
  smooth: boolean;
  /** Chaikin rounding of contour corners, 0..1. */
  cornerRounding: number;
  /** Procedural micro relief applied through the material bump map. */
  relief: number;
  bevelEnabled: boolean;
  bevelSize: number;
  bevelThickness: number;
  bevelSegments: number;
}

export interface MaterialSettings {
  presetId: string;
  color: string;
  metalness: number;
  roughness: number;
  opacity: number;
  transmission: number;
  thickness: number;
  ior: number;
  clearcoat: number;
  clearcoatRoughness: number;
  reflectivity: number;
  envMapIntensity: number;
  emissive: string;
  emissiveIntensity: number;
  mapDataUrl: string | null;
  mapRepeat: number;
  wireframe: boolean;
  flatShading: boolean;
  useSourceColors: boolean;
}

export interface TwoFaceSettings {
  enabled: boolean;
  useDifferentBack: boolean;
  mirror: boolean;
  /** Extra Y rotation of the back design in degrees (added to the physical 180°). */
  rotation: number;
  material: MaterialSettings;
}

export type TextAlign = 'left' | 'center' | 'right';

export interface CustomFontData {
  id: string;
  name: string;
  dataUrl: string;
}

/** Text-to-3D settings. The extrusion depth and bevel are shared with geometry. */
export interface TextSettings {
  enabled: boolean;
  content: string;
  fontId: string;
  customFont: CustomFontData | null;
  /** Font size in scene units. */
  size: number;
  /** Tracking between glyphs, in em units. */
  letterSpacing: number;
  lineHeight: number;
  align: TextAlign;
  /** Arc amount: -1 (down) .. 0 (straight) .. 1 (up). */
  curve: number;
  /** Outline offset applied to the letter contours. */
  inflate: number;
}

export type TextSurface = 'front' | 'bevel' | 'side' | 'back';

export interface TextMaterials {
  front: MaterialSettings;
  bevel: MaterialSettings;
  side: MaterialSettings;
  back: MaterialSettings;
}

export interface BackgroundSettings {
  mode: 'transparent' | 'color' | 'image';
  color: string;
  imageDataUrl: string | null;
}

export interface LightingSettings {
  presetId: string;
  ambient: number;
  key: number;
  rim: number;
  envIntensity: number;
  shadows: boolean;
  grid: boolean;
  background: BackgroundSettings;
}

export interface TransformSettings {
  position: Vec3;
  /** Euler rotation in degrees. */
  rotation: Vec3;
  scale: number;
}

export interface CameraSettings {
  fov: number;
  position: Vec3;
  target: Vec3;
}

export interface VisibilitySettings {
  front: boolean;
  back: boolean;
  shadow: boolean;
}

export type Easing =
  | 'linear'
  | 'easeIn'
  | 'easeOut'
  | 'easeInOut'
  | 'step'
  | 'backOut'
  | 'bounceOut'
  | 'elasticOut';

export type Channel =
  | 'posX'
  | 'posY'
  | 'posZ'
  | 'rotX'
  | 'rotY'
  | 'rotZ'
  | 'scale'
  | 'opacity';

export interface Keyframe {
  id: string;
  time: number;
  value: number;
  easing: Easing;
}

export interface AnimationTrack {
  id: string;
  channel: Channel;
  label: string;
  keyframes: Keyframe[];
  muted: boolean;
}

export interface AnimationSettings {
  duration: number;
  fps: number;
  loop: boolean;
  speed: number;
  tracks: AnimationTrack[];
}

export interface ExportSettings {
  width: number;
  height: number;
  fps: number;
  transparent: boolean;
  quality: number;
  videoFormat: 'webm' | 'mp4';
  imageFormat: 'png' | 'jpg';
  modelFormat: 'glb' | 'gltf' | 'obj';
  backgroundColor: string;
}

export interface Project {
  version: 1;
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  sources: {
    front: SourceData | null;
    back: SourceData | null;
  };
  geometry: GeometrySettings;
  material: MaterialSettings;
  twoFace: TwoFaceSettings;
  text: TextSettings;
  textMaterials: TextMaterials;
  transform: TransformSettings;
  lighting: LightingSettings;
  camera: CameraSettings;
  visibility: VisibilitySettings;
  animation: AnimationSettings;
  exportSettings: ExportSettings;
}

export type LeftTab = 'text' | 'objects' | 'layers' | 'materials' | 'animations' | 'presets';
export type DialogName = 'import' | 'export' | 'settings' | 'project' | null;
export type ImportTarget = 'front' | 'back';

export const CHANNEL_LABEL: Record<Channel, string> = {
  posX: 'Position X',
  posY: 'Position Y',
  posZ: 'Position Z',
  rotX: 'Rotation X',
  rotY: 'Rotation Y',
  rotZ: 'Rotation Z',
  scale: 'Scale',
  opacity: 'Opacity',
};

export const CHANNEL_UNIT: Record<Channel, string> = {
  posX: 'u',
  posY: 'u',
  posZ: 'u',
  rotX: '°',
  rotY: '°',
  rotZ: '°',
  scale: '×',
  opacity: '',
};

export function uid(prefix = 'id'): string {
  const value =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2) + Date.now().toString(36);
  return `${prefix}_${value}`;
}
