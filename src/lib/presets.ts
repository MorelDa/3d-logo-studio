import type { GeometrySettings, LightingSettings, MaterialSettings } from '../types';
import { MATERIAL_PRESETS, applyMaterialPreset } from './materials';
import { defaultGeometry, defaultLighting } from './defaults';

export interface LightingPreset {
  id: string;
  name: string;
  description: string;
  values: Pick<LightingSettings, 'ambient' | 'key' | 'rim' | 'envIntensity'>;
}

export const LIGHTING_PRESETS: LightingPreset[] = [
  {
    id: 'studio',
    name: 'Estudio',
    description: 'Luz principal suave con relleno equilibrado.',
    values: { ambient: 0.35, key: 2.2, rim: 1.1, envIntensity: 1 },
  },
  {
    id: 'soft',
    name: 'Suave',
    description: 'Iluminación difusa para superficies mates.',
    values: { ambient: 0.7, key: 1.35, rim: 0.7, envIntensity: 0.85 },
  },
  {
    id: 'dramatic',
    name: 'Dramático',
    description: 'Contraste alto y reflejos marcados.',
    values: { ambient: 0.1, key: 3.2, rim: 2.1, envIntensity: 0.7 },
  },
  {
    id: 'neutral',
    name: 'Neutral',
    description: 'Iluminación técnica uniforme.',
    values: { ambient: 0.5, key: 1.9, rim: 0.8, envIntensity: 1.15 },
  },
  {
    id: 'product',
    name: 'Producto',
    description: 'Fondo limpio y luz de catálogo.',
    values: { ambient: 0.55, key: 2.5, rim: 0.55, envIntensity: 1.1 },
  },
];

export function applyLightingPreset(current: LightingSettings, preset: LightingPreset): LightingSettings {
  return { ...current, ...preset.values, presetId: preset.id };
}

export interface LookPreset {
  id: string;
  name: string;
  description: string;
  materialId: string;
  lightingId: string;
  background: string;
  geometry: Partial<GeometrySettings>;
  grid: boolean;
}

export const LOOK_PRESETS: LookPreset[] = [
  {
    id: 'gold-studio',
    name: 'Oro de estudio',
    description: 'Oro pulido con fondo grafito y bisel fino.',
    materialId: 'gold',
    lightingId: 'studio',
    background: '#0d0f13',
    geometry: { depth: 0.26, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 3, cornerRounding: 0 },
    grid: true,
  },
  {
    id: 'chrome-noir',
    name: 'Cromo nocturno',
    description: 'Cromo espejo con iluminación dramática.',
    materialId: 'chrome',
    lightingId: 'dramatic',
    background: '#050608',
    geometry: { depth: 0.22, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.014, bevelSegments: 4, cornerRounding: 0.15 },
    grid: false,
  },
  {
    id: 'matte-product',
    name: 'Producto mate',
    description: 'Acabado mate sobre fondo claro de catálogo.',
    materialId: 'matte',
    lightingId: 'product',
    background: '#e7e5df',
    geometry: { depth: 0.2, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, cornerRounding: 0.35 },
    grid: false,
  },
  {
    id: 'glass-premium',
    name: 'Cristal premium',
    description: 'Cristal con transmisión y reflejos limpios.',
    materialId: 'glass',
    lightingId: 'neutral',
    background: '#10141a',
    geometry: { depth: 0.3, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.025, bevelSegments: 5, cornerRounding: 0.2 },
    grid: false,
  },
  {
    id: 'titanium-editorial',
    name: 'Titanio editorial',
    description: 'Titanio satinado con luz neutra.',
    materialId: 'titanium',
    lightingId: 'neutral',
    background: '#15171b',
    geometry: { depth: 0.24, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, cornerRounding: 0.05 },
    grid: true,
  },
  {
    id: 'ceramic-warm',
    name: 'Cerámica cálida',
    description: 'Cerámica brillante con luz suave.',
    materialId: 'ceramic',
    lightingId: 'soft',
    background: '#1a1714',
    geometry: { depth: 0.28, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.022, bevelSegments: 4, cornerRounding: 0.3 },
    grid: false,
  },
];

export interface LookPatch {
  material: MaterialSettings;
  lighting: LightingSettings;
  geometry: GeometrySettings;
}

export function buildLookPatch(look: LookPreset, currentMaterial: MaterialSettings): LookPatch {
  const preset = MATERIAL_PRESETS.find((p) => p.id === look.materialId);
  const lighting = LIGHTING_PRESETS.find((p) => p.id === look.lightingId);
  const baseLighting = defaultLighting();
  return {
    material: preset ? applyMaterialPreset(currentMaterial, preset) : currentMaterial,
    lighting: {
      ...(lighting ? applyLightingPreset(baseLighting, lighting) : baseLighting),
      background: { ...baseLighting.background, mode: 'color', color: look.background },
      grid: look.grid,
    },
    geometry: { ...defaultGeometry(), ...look.geometry },
  };
}
