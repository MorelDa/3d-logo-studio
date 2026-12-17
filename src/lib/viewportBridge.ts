import type { Group, PerspectiveCamera, Scene, Texture, WebGLRenderer } from 'three';

export type ViewPreset =
  | 'perspective'
  | 'front'
  | 'back'
  | 'left'
  | 'right'
  | 'top'
  | 'bottom';

export interface ViewportBridge {
  gl: WebGLRenderer | null;
  scene: Scene | null;
  camera: PerspectiveCamera | null;
  controls: { target: { set: (x: number, y: number, z: number) => void }; update: () => void } | null;
  logo: Group | null;
  canvas: HTMLCanvasElement | null;
  applyTime: ((time: number) => void) | null;
  invalidate: (() => void) | null;
  setView: ((view: ViewPreset) => void) | null;
  resetView: (() => void) | null;
}

export const viewport: ViewportBridge = {
  gl: null,
  scene: null,
  camera: null,
  controls: null,
  logo: null,
  canvas: null,
  applyTime: null,
  invalidate: null,
  setView: null,
  resetView: null,
};

export function setViewFromPreset(
  view: ViewPreset,
  camera: PerspectiveCamera,
  controls: ViewportBridge['controls'],
) {
  const distance = 4.6;
  const positions: Record<ViewPreset, [number, number, number]> = {
    perspective: [3.1, 2.1, 3.5],
    front: [0, 0.15, distance],
    back: [0, 0.15, -distance],
    left: [-distance, 0.15, 0],
    right: [distance, 0.15, 0],
    top: [0, distance, 0.001],
    bottom: [0, -distance, 0.001],
  };
  const pos = positions[view];
  camera.position.set(...pos);
  camera.up.set(0, 1, 0);
  if (view === 'top') camera.up.set(0, 0, -1);
  if (view === 'bottom') camera.up.set(0, 0, 1);
  if (controls) {
    controls.target.set(0, 0, 0);
    controls.update();
  }
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
}
