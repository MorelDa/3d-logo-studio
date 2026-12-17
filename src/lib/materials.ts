import type { MaterialSettings } from '../types';

export interface MaterialPreset {
  id: string;
  name: string;
  category: 'metales' | 'acabados';
  swatch: string;
  settings: Partial<MaterialSettings>;
}

const base: MaterialSettings = {
  presetId: 'custom',
  color: '#c9a35c',
  metalness: 0.9,
  roughness: 0.25,
  opacity: 1,
  transmission: 0,
  thickness: 0.5,
  ior: 1.5,
  clearcoat: 0.25,
  clearcoatRoughness: 0.2,
  reflectivity: 0.5,
  envMapIntensity: 1.25,
  emissive: '#000000',
  emissiveIntensity: 0,
  mapDataUrl: null,
  mapRepeat: 1,
  wireframe: false,
  flatShading: false,
  useSourceColors: false,
};

export function createMaterial(overrides: Partial<MaterialSettings> = {}): MaterialSettings {
  return { ...base, ...overrides };
}

export const MATERIAL_PRESETS: MaterialPreset[] = [
  {
    id: 'gold',
    name: 'Oro',
    category: 'metales',
    swatch: '#e4bb63',
    settings: { color: '#e4bb63', metalness: 1, roughness: 0.18, clearcoat: 0.35, envMapIntensity: 1.4 },
  },
  {
    id: 'rose-gold',
    name: 'Oro rosa',
    category: 'metales',
    swatch: '#e8a48c',
    settings: { color: '#e8a48c', metalness: 1, roughness: 0.2, clearcoat: 0.3, envMapIntensity: 1.35 },
  },
  {
    id: 'silver',
    name: 'Plata',
    category: 'metales',
    swatch: '#d7dce2',
    settings: { color: '#d7dce2', metalness: 1, roughness: 0.14, clearcoat: 0.3, envMapIntensity: 1.4 },
  },
  {
    id: 'chrome',
    name: 'Cromo',
    category: 'metales',
    swatch: '#f2f5f8',
    settings: { color: '#f2f5f8', metalness: 1, roughness: 0.045, clearcoat: 0.5, envMapIntensity: 1.6 },
  },
  {
    id: 'steel',
    name: 'Acero',
    category: 'metales',
    swatch: '#9aa4ae',
    settings: { color: '#9aa4ae', metalness: 1, roughness: 0.3, clearcoat: 0.2, envMapIntensity: 1.2 },
  },
  {
    id: 'bronze',
    name: 'Bronce',
    category: 'metales',
    swatch: '#a9743f',
    settings: { color: '#a9743f', metalness: 1, roughness: 0.32, clearcoat: 0.2, envMapIntensity: 1.2 },
  },
  {
    id: 'titanium',
    name: 'Titanio',
    category: 'metales',
    swatch: '#8d8f93',
    settings: { color: '#8d8f93', metalness: 1, roughness: 0.26, clearcoat: 0.2, envMapIntensity: 1.25 },
  },
  {
    id: 'copper',
    name: 'Cobre',
    category: 'metales',
    swatch: '#c07a52',
    settings: { color: '#c07a52', metalness: 1, roughness: 0.24, clearcoat: 0.25, envMapIntensity: 1.3 },
  },
  {
    id: 'plastic',
    name: 'Plástico',
    category: 'acabados',
    swatch: '#d5483f',
    settings: {
      color: '#d5483f',
      metalness: 0,
      roughness: 0.38,
      clearcoat: 0.8,
      clearcoatRoughness: 0.18,
      envMapIntensity: 0.9,
    },
  },
  {
    id: 'acrylic',
    name: 'Acrílico',
    category: 'acabados',
    swatch: '#7fc7dd',
    settings: {
      color: '#7fc7dd',
      metalness: 0,
      roughness: 0.1,
      transmission: 0.55,
      thickness: 0.9,
      ior: 1.49,
      clearcoat: 0.7,
      envMapIntensity: 1.2,
    },
  },
  {
    id: 'glass',
    name: 'Cristal',
    category: 'acabados',
    swatch: '#cfe7ee',
    settings: {
      color: '#cfe7ee',
      metalness: 0,
      roughness: 0.03,
      transmission: 1,
      thickness: 1.4,
      ior: 1.52,
      clearcoat: 0.4,
      envMapIntensity: 1.5,
    },
  },
  {
    id: 'ceramic',
    name: 'Cerámica',
    category: 'acabados',
    swatch: '#eee9de',
    settings: {
      color: '#eee9de',
      metalness: 0,
      roughness: 0.24,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1,
    },
  },
  {
    id: 'matte',
    name: 'Mate',
    category: 'acabados',
    swatch: '#767c86',
    settings: { color: '#767c86', metalness: 0.1, roughness: 0.92, clearcoat: 0, envMapIntensity: 0.7 },
  },
  {
    id: 'satin',
    name: 'Satinado',
    category: 'acabados',
    swatch: '#c3c7cd',
    settings: { color: '#c3c7cd', metalness: 0.55, roughness: 0.46, clearcoat: 0.25, envMapIntensity: 1 },
  },
  {
    id: 'glossy',
    name: 'Brillante',
    category: 'acabados',
    swatch: '#ffffff',
    settings: {
      color: '#ffffff',
      metalness: 0.1,
      roughness: 0.07,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.2,
    },
  },
  {
    id: 'obsidian',
    name: 'Obsidiana',
    category: 'acabados',
    swatch: '#191b20',
    settings: {
      color: '#191b20',
      metalness: 0.35,
      roughness: 0.16,
      clearcoat: 0.9,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.1,
    },
  },
];

export function presetById(id: string): MaterialPreset | undefined {
  return MATERIAL_PRESETS.find((p) => p.id === id);
}

export function applyMaterialPreset(current: MaterialSettings, preset: MaterialPreset): MaterialSettings {
  return {
    ...current,
    ...preset.settings,
    presetId: preset.id,
    mapDataUrl: current.mapDataUrl,
    mapRepeat: current.mapRepeat,
    wireframe: current.wireframe,
    useSourceColors: false,
  };
}

export const MATERIAL_CATEGORY_LABEL: Record<MaterialPreset['category'], string> = {
  metales: 'Metales',
  acabados: 'Acabados',
};
