import * as THREE from 'three';
import type { MaterialSettings } from '../types';
import { createNoiseBumpTexture } from './geometry';

let noiseTexture: THREE.CanvasTexture | null = null;

export function getNoiseTexture(): THREE.CanvasTexture {
  if (!noiseTexture) noiseTexture = createNoiseBumpTexture(256);
  return noiseTexture;
}

export function createThreeMaterial(
  settings: MaterialSettings,
  opts: { color: string; map?: THREE.Texture | null; bump?: boolean },
): THREE.MeshPhysicalMaterial {
  const material = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(opts.color),
    metalness: THREE.MathUtils.clamp(settings.metalness, 0, 1),
    roughness: THREE.MathUtils.clamp(settings.roughness, 0.02, 1),
    opacity: THREE.MathUtils.clamp(settings.opacity, 0, 1),
    transparent: settings.opacity < 0.999,
    transmission: THREE.MathUtils.clamp(settings.transmission, 0, 1),
    thickness: Math.max(0, settings.thickness),
    ior: THREE.MathUtils.clamp(settings.ior, 1, 2.333),
    clearcoat: THREE.MathUtils.clamp(settings.clearcoat, 0, 1),
    clearcoatRoughness: THREE.MathUtils.clamp(settings.clearcoatRoughness, 0, 1),
    reflectivity: THREE.MathUtils.clamp(settings.reflectivity, 0, 1),
    envMapIntensity: Math.max(0, settings.envMapIntensity),
    emissive: new THREE.Color(settings.emissive),
    emissiveIntensity: Math.max(0, settings.emissiveIntensity),
    map: opts.map ?? null,
    bumpMap: opts.bump ? getNoiseTexture() : null,
    bumpScale: 0.012,
    wireframe: settings.wireframe,
    flatShading: settings.flatShading,
    side: THREE.FrontSide,
    depthWrite: settings.opacity >= 0.999,
  });
  if (opts.map) {
    opts.map.colorSpace = THREE.SRGBColorSpace;
  }
  material.name = settings.presetId;
  return material;
}

export function updateThreeMaterial(
  material: THREE.MeshPhysicalMaterial,
  settings: MaterialSettings,
  opacityMultiplier: number,
) {
  const opacity = THREE.MathUtils.clamp(settings.opacity * opacityMultiplier, 0, 1);
  const transparent = opacity < 0.999;
  if (Math.abs(material.opacity - opacity) > 0.0005) material.opacity = opacity;
  if (material.transparent !== transparent) {
    material.transparent = transparent;
    material.depthWrite = !transparent;
    material.needsUpdate = true;
  }
}
