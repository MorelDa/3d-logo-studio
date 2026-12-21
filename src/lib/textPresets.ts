import type { MaterialSettings, TextAlign, TextMaterials, TextSurface } from '../types';
import { createMaterial } from './materials';
import { getTextureDataUrl } from './textures';

export interface TextStylePreset {
  id: string;
  name: string;
  tagline: string;
  swatch: [string, string, string];
  surfaces: Record<TextSurface, Partial<MaterialSettings>>;
  texture?: { surface: TextSurface; id: string; repeat?: number };
}

const surfaceOrder: TextSurface[] = ['front', 'bevel', 'side', 'back'];

export const TEXT_STYLE_PRESETS: TextStylePreset[] = [
  {
    id: 'oro-lujo',
    name: 'Oro lujo',
    tagline: 'Oro macizo con bisel champán',
    swatch: ['#f6dc8f', '#e7c15f', '#7c4f1c'],
    surfaces: {
      front: { color: '#e7c15f', metalness: 0.97, roughness: 0.16, clearcoat: 0.45, envMapIntensity: 1.5 },
      bevel: { color: '#fff0bd', metalness: 1, roughness: 0.07, clearcoat: 0.7, envMapIntensity: 1.8 },
      side: { color: '#8c5a22', metalness: 1, roughness: 0.3, clearcoat: 0.2, envMapIntensity: 1.15 },
      back: { color: '#2b2115', metalness: 0.75, roughness: 0.28, clearcoat: 0.5, envMapIntensity: 1.1 },
    },
  },
  {
    id: 'cromo',
    name: 'Cromo espejo',
    tagline: 'Reflejo líquido de alto brillo',
    swatch: ['#ffffff', '#dfe7f0', '#8e9aa8'],
    surfaces: {
      front: { color: '#f4f7fb', metalness: 1, roughness: 0.05, clearcoat: 0.55, envMapIntensity: 1.75 },
      bevel: { color: '#ffffff', metalness: 1, roughness: 0.03, clearcoat: 0.7, envMapIntensity: 1.9 },
      side: { color: '#9aa5b1', metalness: 1, roughness: 0.18, clearcoat: 0.3, envMapIntensity: 1.4 },
      back: { color: '#59626e', metalness: 1, roughness: 0.3, clearcoat: 0.2, envMapIntensity: 1.2 },
    },
  },
  {
    id: 'obsidiana-oro',
    name: 'Obsidiana y oro',
    tagline: 'Negro brillante con filo dorado',
    swatch: ['#2a2d34', '#e8c26a', '#0b0c0f'],
    surfaces: {
      front: { color: '#111318', metalness: 0.65, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.4 },
      bevel: { color: '#e8c26a', metalness: 1, roughness: 0.12, clearcoat: 0.6, envMapIntensity: 1.7 },
      side: { color: '#090a0c', metalness: 0.5, roughness: 0.2, clearcoat: 0.8, envMapIntensity: 1.2 },
      back: { color: '#0c0d10', metalness: 0.45, roughness: 0.3, clearcoat: 0.5, envMapIntensity: 1 },
    },
  },
  {
    id: 'neon-rosa',
    name: 'Neón rosa',
    tagline: 'Tubo LED con resplandor intenso',
    swatch: ['#ff9ad5', '#ff3ea5', '#3a0d28'],
    surfaces: {
      front: { color: '#ff4fb1', emissive: '#ff2d95', emissiveIntensity: 2.1, metalness: 0.15, roughness: 0.25, clearcoat: 0.7, envMapIntensity: 1.1 },
      bevel: { color: '#ffc1e6', emissive: '#ff4fb1', emissiveIntensity: 2.8, metalness: 0.1, roughness: 0.2, clearcoat: 0.8, envMapIntensity: 1.2 },
      side: { color: '#38102a', metalness: 0.4, roughness: 0.42, clearcoat: 0.4, envMapIntensity: 0.9 },
      back: { color: '#150812', metalness: 0.4, roughness: 0.5, clearcoat: 0.2, envMapIntensity: 0.8 },
    },
  },
  {
    id: 'caramelo',
    name: 'Caramelo rojo',
    tagline: 'Brillo de caramelo con bisel crema',
    swatch: ['#fff4f4', '#e11d2e', '#7f0d18'],
    surfaces: {
      front: { color: '#e11d2e', metalness: 0.05, roughness: 0.09, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.25 },
      bevel: { color: '#fff4f0', metalness: 0.1, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.35 },
      side: { color: '#9c1020', metalness: 0.1, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.1, envMapIntensity: 1.1 },
      back: { color: '#4a0a12', metalness: 0.2, roughness: 0.35, clearcoat: 0.5, envMapIntensity: 0.9 },
    },
  },
  {
    id: 'hielo',
    name: 'Hielo',
    tagline: 'Cristal translúcido con bisel escarchado',
    swatch: ['#f2fbff', '#bfe7f7', '#6fa9c9'],
    surfaces: {
      front: { color: '#c9eeff', metalness: 0, roughness: 0.04, transmission: 0.85, thickness: 1.2, ior: 1.45, clearcoat: 0.6, clearcoatRoughness: 0.05, envMapIntensity: 1.7 },
      bevel: { color: '#f4fcff', metalness: 0.35, roughness: 0.06, clearcoat: 0.9, clearcoatRoughness: 0.04, envMapIntensity: 1.9 },
      side: { color: '#78b6d6', metalness: 0.1, roughness: 0.1, transmission: 0.5, thickness: 1, ior: 1.4, clearcoat: 0.6, envMapIntensity: 1.4 },
      back: { color: '#d7f2ff', metalness: 0.05, roughness: 0.08, transmission: 0.65, thickness: 1, ior: 1.4, clearcoat: 0.5, envMapIntensity: 1.4 },
    },
  },
  {
    id: 'holografico',
    name: 'Holográfico',
    tagline: 'Textura iridiscente con laterales violeta',
    swatch: ['#ffb3d9', '#93d8ff', '#c3a8ff'],
    texture: { surface: 'front', id: 'holo', repeat: 1 },
    surfaces: {
      front: { color: '#ffffff', metalness: 0.78, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.55 },
      bevel: { color: '#a9ecff', metalness: 1, roughness: 0.06, clearcoat: 0.8, envMapIntensity: 1.8 },
      side: { color: '#d68cff', metalness: 0.9, roughness: 0.16, clearcoat: 0.5, envMapIntensity: 1.5 },
      back: { color: '#2a2148', metalness: 0.7, roughness: 0.24, clearcoat: 0.6, envMapIntensity: 1.2 },
    },
  },
  {
    id: 'maquina',
    name: 'Matrix',
    tagline: 'Verde neón sobre cuerpo oscuro',
    swatch: ['#b7ffb0', '#39ff14', '#07140a'],
    surfaces: {
      front: { color: '#123a1b', emissive: '#39ff14', emissiveIntensity: 1.35, metalness: 0.2, roughness: 0.22, clearcoat: 0.8, envMapIntensity: 1.1 },
      bevel: { color: '#6dff4d', emissive: '#39ff14', emissiveIntensity: 2.4, metalness: 0.1, roughness: 0.18, clearcoat: 0.7, envMapIntensity: 1.2 },
      side: { color: '#0a1a0e', metalness: 0.5, roughness: 0.35, clearcoat: 0.4, envMapIntensity: 0.9 },
      back: { color: '#050a06', metalness: 0.4, roughness: 0.45, clearcoat: 0.3, envMapIntensity: 0.8 },
    },
  },
  {
    id: 'navidad',
    name: 'Navidad',
    tagline: 'Rojo cereza, oro y verde abeto',
    swatch: ['#f8e3a3', '#b91c1c', '#0f3d2e'],
    surfaces: {
      front: { color: '#b91c1c', metalness: 0.25, roughness: 0.18, clearcoat: 0.9, clearcoatRoughness: 0.06, envMapIntensity: 1.35 },
      bevel: { color: '#f4d58a', metalness: 1, roughness: 0.12, clearcoat: 0.6, envMapIntensity: 1.7 },
      side: { color: '#0f3d2e', metalness: 0.55, roughness: 0.26, clearcoat: 0.5, envMapIntensity: 1.2 },
      back: { color: '#0a1f17', metalness: 0.5, roughness: 0.35, clearcoat: 0.4, envMapIntensity: 1 },
    },
  },
  {
    id: 'marmol-dorado',
    name: 'Mármol y oro',
    tagline: 'Textura de mármol con filo dorado',
    swatch: ['#f4efe6', '#e2bd72', '#8d6a35'],
    texture: { surface: 'front', id: 'marble', repeat: 1 },
    surfaces: {
      front: { color: '#ffffff', metalness: 0.05, roughness: 0.28, clearcoat: 0.65, clearcoatRoughness: 0.1, envMapIntensity: 1.25 },
      bevel: { color: '#e8c26a', metalness: 1, roughness: 0.13, clearcoat: 0.6, envMapIntensity: 1.7 },
      side: { color: '#a97f43', metalness: 1, roughness: 0.28, clearcoat: 0.3, envMapIntensity: 1.3 },
      back: { color: '#332a1d', metalness: 0.7, roughness: 0.32, clearcoat: 0.4, envMapIntensity: 1 },
    },
  },
  {
    id: 'madera',
    name: 'Madera tallada',
    tagline: 'Veta de roble con laterales cálidos',
    swatch: ['#c98f5c', '#8f5730', '#5f361e'],
    texture: { surface: 'front', id: 'wood', repeat: 1 },
    surfaces: {
      front: { color: '#f0d2b2', metalness: 0, roughness: 0.62, clearcoat: 0.18, clearcoatRoughness: 0.35, envMapIntensity: 0.95 },
      bevel: { color: '#d9a06a', metalness: 0.05, roughness: 0.48, clearcoat: 0.2, envMapIntensity: 1 },
      side: { color: '#6b3d20', metalness: 0.05, roughness: 0.68, clearcoat: 0.12, envMapIntensity: 0.9 },
      back: { color: '#3d2414', metalness: 0.05, roughness: 0.72, clearcoat: 0.1, envMapIntensity: 0.85 },
    },
  },
  {
    id: 'rosa-dorado',
    name: 'Rosa oro',
    tagline: 'Oro rosa pulido con bisel marfil',
    swatch: ['#ffe3ea', '#f1a7b8', '#b56f84'],
    surfaces: {
      front: { color: '#f1a7b8', metalness: 1, roughness: 0.15, clearcoat: 0.45, envMapIntensity: 1.45 },
      bevel: { color: '#ffe6ec', metalness: 1, roughness: 0.07, clearcoat: 0.65, envMapIntensity: 1.75 },
      side: { color: '#b56f84', metalness: 1, roughness: 0.28, clearcoat: 0.25, envMapIntensity: 1.2 },
      back: { color: '#40242d', metalness: 0.75, roughness: 0.3, clearcoat: 0.45, envMapIntensity: 1 },
    },
  },
  {
    id: 'retro',
    name: 'Retro pop',
    tagline: 'Crema, coral y turquesa sesentero',
    swatch: ['#ffd166', '#ff7b54', '#2a7f86'],
    surfaces: {
      front: { color: '#ffe2a8', metalness: 0.1, roughness: 0.32, clearcoat: 0.55, envMapIntensity: 1.05 },
      bevel: { color: '#ff8a5c', metalness: 0.15, roughness: 0.22, clearcoat: 0.7, envMapIntensity: 1.15 },
      side: { color: '#2a7f86', metalness: 0.2, roughness: 0.36, clearcoat: 0.4, envMapIntensity: 1 },
      back: { color: '#173f45', metalness: 0.2, roughness: 0.45, clearcoat: 0.3, envMapIntensity: 0.9 },
    },
  },
  {
    id: 'oro-blanco',
    name: 'Oro blanco',
    tagline: 'Platino luminoso con bisel espejo',
    swatch: ['#ffffff', '#eef2f6', '#9aa5b2'],
    surfaces: {
      front: { color: '#eef2f6', metalness: 1, roughness: 0.12, clearcoat: 0.45, envMapIntensity: 1.55 },
      bevel: { color: '#ffffff', metalness: 1, roughness: 0.05, clearcoat: 0.7, envMapIntensity: 1.85 },
      side: { color: '#b9c2cc', metalness: 1, roughness: 0.22, clearcoat: 0.3, envMapIntensity: 1.35 },
      back: { color: '#4a515b', metalness: 0.8, roughness: 0.3, clearcoat: 0.4, envMapIntensity: 1.05 },
    },
  },
  {
    id: 'cobre-vivo',
    name: 'Cobre vivo',
    tagline: 'Cobre cálido con reflejos rosados',
    swatch: ['#ffe0cc', '#c97a52', '#7c4326'],
    surfaces: {
      front: { color: '#c97a52', metalness: 1, roughness: 0.17, clearcoat: 0.4, envMapIntensity: 1.45 },
      bevel: { color: '#ffd2b8', metalness: 1, roughness: 0.08, clearcoat: 0.65, envMapIntensity: 1.75 },
      side: { color: '#8c4c2c', metalness: 1, roughness: 0.3, clearcoat: 0.25, envMapIntensity: 1.2 },
      back: { color: '#3a2117', metalness: 0.75, roughness: 0.34, clearcoat: 0.35, envMapIntensity: 1 },
    },
  },
  {
    id: 'bronce-antiguo',
    name: 'Bronce antiguo',
    tagline: 'Pátina noble con filo envejecido',
    swatch: ['#e2b77e', '#a9743f', '#4d321c'],
    surfaces: {
      front: { color: '#a9743f', metalness: 1, roughness: 0.36, clearcoat: 0.16, envMapIntensity: 1.25 },
      bevel: { color: '#d9a66a', metalness: 1, roughness: 0.22, clearcoat: 0.3, envMapIntensity: 1.5 },
      side: { color: '#6f4726', metalness: 0.9, roughness: 0.44, clearcoat: 0.12, envMapIntensity: 1.05 },
      back: { color: '#2c1c10', metalness: 0.7, roughness: 0.5, clearcoat: 0.2, envMapIntensity: 0.9 },
    },
  },
  {
    id: 'oro-lamina',
    name: 'Lámina de oro',
    tagline: 'Pan de oro arrugado con destellos',
    swatch: ['#fff0b8', '#e2b24a', '#7a4d14'],
    texture: { surface: 'front', id: 'gold-foil', repeat: 1 },
    surfaces: {
      front: { color: '#fff3cf', metalness: 1, roughness: 0.14, clearcoat: 0.5, envMapIntensity: 1.65 },
      bevel: { color: '#ffe7a3', metalness: 1, roughness: 0.06, clearcoat: 0.7, envMapIntensity: 1.85 },
      side: { color: '#a66a1e', metalness: 1, roughness: 0.3, clearcoat: 0.25, envMapIntensity: 1.25 },
      back: { color: '#3a250c', metalness: 0.8, roughness: 0.36, clearcoat: 0.35, envMapIntensity: 1 },
    },
  },
  {
    id: 'oxido',
    name: 'Óxido industrial',
    tagline: 'Metal corroído con vetas ocres',
    swatch: ['#e09a5c', '#8f4620', '#2c160c'],
    texture: { surface: 'front', id: 'rust', repeat: 1 },
    surfaces: {
      front: { color: '#ffffff', metalness: 0.45, roughness: 0.48, clearcoat: 0.2, envMapIntensity: 1.1 },
      bevel: { color: '#d98a4a', metalness: 0.8, roughness: 0.3, clearcoat: 0.25, envMapIntensity: 1.3 },
      side: { color: '#4a2614', metalness: 0.6, roughness: 0.55, clearcoat: 0.15, envMapIntensity: 0.95 },
      back: { color: '#1e100a', metalness: 0.5, roughness: 0.6, clearcoat: 0.1, envMapIntensity: 0.85 },
    },
  },
  {
    id: 'zafiro',
    name: 'Zafiro real',
    tagline: 'Azul profundo con bisel celeste',
    swatch: ['#9bc2ff', '#1748b8', '#071433'],
    surfaces: {
      front: { color: '#1748b8', metalness: 0.55, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.7 },
      bevel: { color: '#7fb4ff', metalness: 0.9, roughness: 0.06, clearcoat: 0.8, envMapIntensity: 1.9 },
      side: { color: '#0c2a70', metalness: 0.6, roughness: 0.2, clearcoat: 0.6, envMapIntensity: 1.35 },
      back: { color: '#071433', metalness: 0.55, roughness: 0.3, clearcoat: 0.4, envMapIntensity: 1.05 },
    },
  },
  {
    id: 'rubi',
    name: 'Rubí',
    tagline: 'Rojo joya con brillo de cristal',
    swatch: ['#ff9db0', '#c0102c', '#36050d'],
    surfaces: {
      front: { color: '#c0102c', metalness: 0.45, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 },
      bevel: { color: '#ff9db0', metalness: 0.6, roughness: 0.04, clearcoat: 0.9, envMapIntensity: 1.85 },
      side: { color: '#6e0818', metalness: 0.55, roughness: 0.18, clearcoat: 0.65, envMapIntensity: 1.35 },
      back: { color: '#2b040a', metalness: 0.5, roughness: 0.28, clearcoat: 0.45, envMapIntensity: 1 },
    },
  },
  {
    id: 'esmeralda',
    name: 'Esmeralda',
    tagline: 'Verde joya con filo menta',
    swatch: ['#9af0c4', '#0f8f5a', '#052b1d'],
    surfaces: {
      front: { color: '#0f8f5a', metalness: 0.4, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6 },
      bevel: { color: '#9af0c4', metalness: 0.7, roughness: 0.05, clearcoat: 0.85, envMapIntensity: 1.85 },
      side: { color: '#075438', metalness: 0.5, roughness: 0.2, clearcoat: 0.6, envMapIntensity: 1.35 },
      back: { color: '#052b1d', metalness: 0.45, roughness: 0.3, clearcoat: 0.4, envMapIntensity: 1 },
    },
  },
  {
    id: 'amatista',
    name: 'Amatista',
    tagline: 'Violeta profundo con bisel lila',
    swatch: ['#d5b8ff', '#7a4bd1', '#1e103d'],
    surfaces: {
      front: { color: '#7a4bd1', metalness: 0.45, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6 },
      bevel: { color: '#d5b8ff', metalness: 0.75, roughness: 0.05, clearcoat: 0.85, envMapIntensity: 1.85 },
      side: { color: '#45258a', metalness: 0.55, roughness: 0.2, clearcoat: 0.6, envMapIntensity: 1.35 },
      back: { color: '#1e103d', metalness: 0.5, roughness: 0.3, clearcoat: 0.4, envMapIntensity: 1 },
    },
  },
  {
    id: 'galaxia',
    name: 'Galaxia',
    tagline: 'Nebulosa estelar con laterales cósmicos',
    swatch: ['#ffb3f0', '#6a5cff', '#140f2e'],
    texture: { surface: 'front', id: 'galaxy', repeat: 1 },
    surfaces: {
      front: { color: '#ffffff', metalness: 0.55, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.5 },
      bevel: { color: '#8fd8ff', metalness: 0.95, roughness: 0.07, clearcoat: 0.8, envMapIntensity: 1.8 },
      side: { color: '#6e4bd1', metalness: 0.85, roughness: 0.18, clearcoat: 0.6, envMapIntensity: 1.5 },
      back: { color: '#140f2e', metalness: 0.7, roughness: 0.26, clearcoat: 0.5, envMapIntensity: 1.15 },
    },
  },
  {
    id: 'lava',
    name: 'Lava ardiente',
    tagline: 'Rocas volcánicas con grietas al rojo vivo',
    swatch: ['#ffe08a', '#ff6a1f', '#1a0c08'],
    texture: { surface: 'front', id: 'lava', repeat: 1 },
    surfaces: {
      front: { color: '#ffffff', metalness: 0.15, roughness: 0.4, clearcoat: 0.5, emissive: '#ff5a1f', emissiveIntensity: 0.55, envMapIntensity: 1.1 },
      bevel: { color: '#ff9a3d', metalness: 0.2, roughness: 0.25, clearcoat: 0.4, emissive: '#ff4d00', emissiveIntensity: 2.2, envMapIntensity: 1.2 },
      side: { color: '#2a1611', metalness: 0.3, roughness: 0.55, clearcoat: 0.2, envMapIntensity: 0.9 },
      back: { color: '#140b08', metalness: 0.3, roughness: 0.6, clearcoat: 0.15, envMapIntensity: 0.8 },
    },
  },
  {
    id: 'oceano',
    name: 'Océano profundo',
    tagline: 'Olas turquesa con bisel de espuma',
    swatch: ['#c8fbff', '#127f9e', '#062f45'],
    texture: { surface: 'front', id: 'ocean', repeat: 1 },
    surfaces: {
      front: { color: '#ffffff', metalness: 0.35, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.6 },
      bevel: { color: '#9ff3ff', metalness: 0.8, roughness: 0.06, clearcoat: 0.8, envMapIntensity: 1.8 },
      side: { color: '#0b5f8a', metalness: 0.5, roughness: 0.2, clearcoat: 0.6, envMapIntensity: 1.35 },
      back: { color: '#062f45', metalness: 0.45, roughness: 0.3, clearcoat: 0.4, envMapIntensity: 1.05 },
    },
  },
  {
    id: 'synthwave',
    name: 'Synthwave',
    tagline: 'Rejilla neón, sol retro y magenta',
    swatch: ['#ffe66d', '#ff3ec8', '#150628'],
    texture: { surface: 'front', id: 'neon-grid', repeat: 1 },
    surfaces: {
      front: { color: '#ffffff', metalness: 0.45, roughness: 0.18, clearcoat: 0.9, emissive: '#5b1a8a', emissiveIntensity: 0.25, envMapIntensity: 1.4 },
      bevel: { color: '#ff5ad9', metalness: 0.4, roughness: 0.15, clearcoat: 0.7, emissive: '#ff2dbd', emissiveIntensity: 1.8, envMapIntensity: 1.5 },
      side: { color: '#2a145e', metalness: 0.6, roughness: 0.25, clearcoat: 0.5, envMapIntensity: 1.2 },
      back: { color: '#0d0724', metalness: 0.5, roughness: 0.35, clearcoat: 0.4, envMapIntensity: 1 },
    },
  },
  {
    id: 'neon-azul',
    name: 'Neón azul',
    tagline: 'Tubo LED azul eléctrico',
    swatch: ['#b8e6ff', '#189cff', '#06121f'],
    surfaces: {
      front: { color: '#189cff', metalness: 0.15, roughness: 0.25, clearcoat: 0.7, emissive: '#0a84ff', emissiveIntensity: 2.2, envMapIntensity: 1.1 },
      bevel: { color: '#b8e6ff', metalness: 0.1, roughness: 0.2, clearcoat: 0.8, emissive: '#35a8ff', emissiveIntensity: 3, envMapIntensity: 1.2 },
      side: { color: '#0a2540', metalness: 0.4, roughness: 0.42, clearcoat: 0.4, envMapIntensity: 0.9 },
      back: { color: '#06121f', metalness: 0.4, roughness: 0.5, clearcoat: 0.2, envMapIntensity: 0.8 },
    },
  },
  {
    id: 'neon-verde',
    name: 'Neón verde',
    tagline: 'Resplandor esmeralda tipo cartel',
    swatch: ['#c7ffd9', '#1fd65f', '#05140b'],
    surfaces: {
      front: { color: '#1fd65f', metalness: 0.15, roughness: 0.25, clearcoat: 0.7, emissive: '#00e05a', emissiveIntensity: 2, envMapIntensity: 1.1 },
      bevel: { color: '#c7ffd9', metalness: 0.1, roughness: 0.2, clearcoat: 0.8, emissive: '#52ff8a', emissiveIntensity: 2.8, envMapIntensity: 1.2 },
      side: { color: '#0c2a18', metalness: 0.4, roughness: 0.42, clearcoat: 0.4, envMapIntensity: 0.9 },
      back: { color: '#05140b', metalness: 0.4, roughness: 0.5, clearcoat: 0.2, envMapIntensity: 0.8 },
    },
  },
  {
    id: 'neon-amarillo',
    name: 'Neón amarillo',
    tagline: 'Amarillo eléctrico con núcleo cálido',
    swatch: ['#fff6b8', '#ffd21f', '#171204'],
    surfaces: {
      front: { color: '#ffd21f', metalness: 0.15, roughness: 0.25, clearcoat: 0.7, emissive: '#ffc400', emissiveIntensity: 2, envMapIntensity: 1.1 },
      bevel: { color: '#fff6b8', metalness: 0.1, roughness: 0.2, clearcoat: 0.8, emissive: '#ffe14d', emissiveIntensity: 2.8, envMapIntensity: 1.2 },
      side: { color: '#3a2f08', metalness: 0.4, roughness: 0.42, clearcoat: 0.4, envMapIntensity: 0.9 },
      back: { color: '#171204', metalness: 0.4, roughness: 0.5, clearcoat: 0.2, envMapIntensity: 0.8 },
    },
  },
  {
    id: 'chocolate',
    name: 'Chocolate',
    tagline: 'Cacao brillante con filo dorado',
    swatch: ['#e8c06a', '#4a2314', '#150906'],
    surfaces: {
      front: { color: '#4a2314', metalness: 0.1, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.2 },
      bevel: { color: '#e8c06a', metalness: 1, roughness: 0.14, clearcoat: 0.6, envMapIntensity: 1.7 },
      side: { color: '#2a130b', metalness: 0.15, roughness: 0.3, clearcoat: 0.6, envMapIntensity: 1 },
      back: { color: '#150906', metalness: 0.15, roughness: 0.42, clearcoat: 0.4, envMapIntensity: 0.9 },
    },
  },
  {
    id: 'menta',
    name: 'Menta fresca',
    tagline: 'Verde suave con brillo pastel',
    swatch: ['#e8fff7', '#7be3c2', '#143f35'],
    surfaces: {
      front: { color: '#7be3c2', metalness: 0.1, roughness: 0.22, clearcoat: 0.85, clearcoatRoughness: 0.08, envMapIntensity: 1.1 },
      bevel: { color: '#e8fff7', metalness: 0.2, roughness: 0.12, clearcoat: 0.85, envMapIntensity: 1.3 },
      side: { color: '#2f8f78', metalness: 0.15, roughness: 0.34, clearcoat: 0.5, envMapIntensity: 1 },
      back: { color: '#143f35', metalness: 0.2, roughness: 0.45, clearcoat: 0.3, envMapIntensity: 0.9 },
    },
  },
  {
    id: 'lavanda',
    name: 'Lavanda',
    tagline: 'Violeta suave con bisel perlado',
    swatch: ['#efe8ff', '#b59cff', '#2c2350'],
    surfaces: {
      front: { color: '#b59cff', metalness: 0.25, roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.08, envMapIntensity: 1.2 },
      bevel: { color: '#efe8ff', metalness: 0.35, roughness: 0.12, clearcoat: 0.85, envMapIntensity: 1.4 },
      side: { color: '#6a54b8', metalness: 0.3, roughness: 0.32, clearcoat: 0.5, envMapIntensity: 1.05 },
      back: { color: '#2c2350', metalness: 0.3, roughness: 0.45, clearcoat: 0.3, envMapIntensity: 0.9 },
    },
  },
  {
    id: 'terciopelo',
    name: 'Terciopelo rojo',
    tagline: 'Rojo aterciopelado con filo oro',
    swatch: ['#f0cf86', '#7a0f1e', '#1c0508'],
    surfaces: {
      front: { color: '#7a0f1e', metalness: 0, roughness: 0.78, clearcoat: 0.05, envMapIntensity: 0.85 },
      bevel: { color: '#e8c26a', metalness: 1, roughness: 0.15, clearcoat: 0.65, envMapIntensity: 1.7 },
      side: { color: '#3a0810', metalness: 0.1, roughness: 0.7, clearcoat: 0.08, envMapIntensity: 0.85 },
      back: { color: '#1c0508', metalness: 0.1, roughness: 0.78, clearcoat: 0.05, envMapIntensity: 0.8 },
    },
  },
  {
    id: 'leopardo',
    name: 'Leopardo',
    tagline: 'Estampado animal con bisel dorado',
    swatch: ['#f2c86a', '#c9964f', '#30200d'],
    texture: { surface: 'front', id: 'leopard', repeat: 1 },
    surfaces: {
      front: { color: '#ffffff', metalness: 0.15, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.1, envMapIntensity: 1.2 },
      bevel: { color: '#f2c86a', metalness: 1, roughness: 0.14, clearcoat: 0.6, envMapIntensity: 1.7 },
      side: { color: '#7a4a16', metalness: 0.5, roughness: 0.3, clearcoat: 0.4, envMapIntensity: 1.1 },
      back: { color: '#2a1808', metalness: 0.45, roughness: 0.4, clearcoat: 0.3, envMapIntensity: 0.95 },
    },
  },
  {
    id: 'camuflaje',
    name: 'Camuflaje',
    tagline: 'Verdes tácticos de acabado mate',
    swatch: ['#9aa877', '#53623b', '#141a0e'],
    texture: { surface: 'front', id: 'camo', repeat: 1 },
    surfaces: {
      front: { color: '#ffffff', metalness: 0.05, roughness: 0.68, clearcoat: 0.1, envMapIntensity: 0.85 },
      bevel: { color: '#4e5a3a', metalness: 0.1, roughness: 0.55, clearcoat: 0.15, envMapIntensity: 0.95 },
      side: { color: '#2b3320', metalness: 0.1, roughness: 0.62, clearcoat: 0.1, envMapIntensity: 0.85 },
      back: { color: '#141a0e', metalness: 0.1, roughness: 0.7, clearcoat: 0.05, envMapIntensity: 0.8 },
    },
  },
  {
    id: 'ladrillo',
    name: 'Ladrillo urbano',
    tagline: 'Muro rojizo con juntas de mortero',
    swatch: ['#e8b9a0', '#a4442f', '#2e1f1a'],
    texture: { surface: 'front', id: 'brick', repeat: 1 },
    surfaces: {
      front: { color: '#ffffff', metalness: 0, roughness: 0.7, clearcoat: 0.1, envMapIntensity: 0.95 },
      bevel: { color: '#c9c4ba', metalness: 0.05, roughness: 0.6, clearcoat: 0.15, envMapIntensity: 1 },
      side: { color: '#6b463a', metalness: 0.05, roughness: 0.65, clearcoat: 0.1, envMapIntensity: 0.9 },
      back: { color: '#2e1f1a', metalness: 0.05, roughness: 0.72, clearcoat: 0.08, envMapIntensity: 0.85 },
    },
  },
  {
    id: 'circuito',
    name: 'Circuito',
    tagline: 'Placa electrónica con pistas luminosas',
    swatch: ['#9dffd9', '#0f6b4b', '#050d0a'],
    texture: { surface: 'front', id: 'circuit', repeat: 1 },
    surfaces: {
      front: { color: '#ffffff', metalness: 0.55, roughness: 0.22, clearcoat: 0.7, emissive: '#0d5c3d', emissiveIntensity: 0.25, envMapIntensity: 1.3 },
      bevel: { color: '#7dffc8', metalness: 0.5, roughness: 0.15, clearcoat: 0.6, emissive: '#1dff9c', emissiveIntensity: 1.3, envMapIntensity: 1.5 },
      side: { color: '#0d1f18', metalness: 0.6, roughness: 0.3, clearcoat: 0.4, envMapIntensity: 1.1 },
      back: { color: '#050d0a', metalness: 0.5, roughness: 0.4, clearcoat: 0.3, envMapIntensity: 0.95 },
    },
  },
  {
    id: 'acuarela',
    name: 'Acuarela',
    tagline: 'Manchas pastel sobre papel artístico',
    swatch: ['#ffd3e0', '#9fd3e8', '#7f8fd6'],
    texture: { surface: 'front', id: 'watercolor', repeat: 1 },
    surfaces: {
      front: { color: '#ffffff', metalness: 0, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.25, envMapIntensity: 1 },
      bevel: { color: '#ffd3e0', metalness: 0.1, roughness: 0.3, clearcoat: 0.5, envMapIntensity: 1.1 },
      side: { color: '#7f8fd6', metalness: 0.1, roughness: 0.45, clearcoat: 0.25, envMapIntensity: 0.95 },
      back: { color: '#2b2f4a', metalness: 0.1, roughness: 0.55, clearcoat: 0.2, envMapIntensity: 0.9 },
    },
  },
  {
    id: 'terrazzo',
    name: 'Terrazo',
    tagline: 'Chipas de colores con brillo de mármol',
    swatch: ['#fff8ec', '#e86a58', '#2f8f8f'],
    texture: { surface: 'front', id: 'terrazzo', repeat: 1 },
    surfaces: {
      front: { color: '#ffffff', metalness: 0.05, roughness: 0.26, clearcoat: 0.85, clearcoatRoughness: 0.08, envMapIntensity: 1.15 },
      bevel: { color: '#ff8d7a', metalness: 0.1, roughness: 0.2, clearcoat: 0.75, envMapIntensity: 1.25 },
      side: { color: '#2e8f8f', metalness: 0.15, roughness: 0.3, clearcoat: 0.5, envMapIntensity: 1.05 },
      back: { color: '#1a3333', metalness: 0.15, roughness: 0.42, clearcoat: 0.35, envMapIntensity: 0.9 },
    },
  },
  {
    id: 'nieve',
    name: 'Nieve y escarcha',
    tagline: 'Cristales de hielo con bisel glacial',
    swatch: ['#ffffff', '#d6f2ff', '#6fa9c9'],
    texture: { surface: 'front', id: 'snow', repeat: 1 },
    surfaces: {
      front: { color: '#ffffff', metalness: 0.25, roughness: 0.16, clearcoat: 0.9, clearcoatRoughness: 0.06, envMapIntensity: 1.5 },
      bevel: { color: '#d6f2ff', metalness: 0.6, roughness: 0.06, clearcoat: 0.85, envMapIntensity: 1.8 },
      side: { color: '#9cc9e8', metalness: 0.3, roughness: 0.2, clearcoat: 0.65, envMapIntensity: 1.4 },
      back: { color: '#e3f4ff', metalness: 0.2, roughness: 0.24, clearcoat: 0.6, envMapIntensity: 1.3 },
    },
  },
  {
    id: 'serpiente',
    name: 'Piel de serpiente',
    tagline: 'Escamas esmeralda con filo dorado',
    swatch: ['#d9b25c', '#3f7a4c', '#081a12'],
    texture: { surface: 'front', id: 'snake', repeat: 1 },
    surfaces: {
      front: { color: '#ffffff', metalness: 0.45, roughness: 0.24, clearcoat: 0.8, clearcoatRoughness: 0.08, envMapIntensity: 1.3 },
      bevel: { color: '#d9b25c', metalness: 1, roughness: 0.16, clearcoat: 0.65, envMapIntensity: 1.65 },
      side: { color: '#163d2c', metalness: 0.5, roughness: 0.3, clearcoat: 0.5, envMapIntensity: 1.15 },
      back: { color: '#081a12', metalness: 0.45, roughness: 0.4, clearcoat: 0.3, envMapIntensity: 0.95 },
    },
  },
  {
    id: 'mezclilla',
    name: 'Mezclilla',
    tagline: 'Denim índigo con costuras doradas',
    swatch: ['#e0b072', '#294572', '#0c1528'],
    texture: { surface: 'front', id: 'denim', repeat: 1 },
    surfaces: {
      front: { color: '#ffffff', metalness: 0, roughness: 0.75, clearcoat: 0.05, envMapIntensity: 0.8 },
      bevel: { color: '#e0b072', metalness: 0.1, roughness: 0.5, clearcoat: 0.15, envMapIntensity: 0.95 },
      side: { color: '#1c2f55', metalness: 0.05, roughness: 0.7, clearcoat: 0.08, envMapIntensity: 0.85 },
      back: { color: '#0c1528', metalness: 0.05, roughness: 0.76, clearcoat: 0.05, envMapIntensity: 0.8 },
    },
  },
  {
    id: 'confeti',
    name: 'Confeti',
    tagline: 'Fiesta explosiva con filo amarillo',
    swatch: ['#ffd24a', '#ff4d8d', '#1b0f3a'],
    texture: { surface: 'front', id: 'confetti', repeat: 1 },
    surfaces: {
      front: { color: '#ffffff', metalness: 0.25, roughness: 0.24, clearcoat: 0.9, clearcoatRoughness: 0.08, envMapIntensity: 1.3 },
      bevel: { color: '#ffd24a', metalness: 1, roughness: 0.12, clearcoat: 0.65, envMapIntensity: 1.65 },
      side: { color: '#6a2bd9', metalness: 0.6, roughness: 0.2, clearcoat: 0.55, envMapIntensity: 1.25 },
      back: { color: '#1b0f3a', metalness: 0.5, roughness: 0.32, clearcoat: 0.4, envMapIntensity: 1 },
    },
  },
  {
    id: 'arcoiris',
    name: 'Arcoíris',
    tagline: 'Franjas dulces con brillo cristalino',
    swatch: ['#ffffff', '#ff9f43', '#845ef7'],
    texture: { surface: 'front', id: 'rainbow', repeat: 1 },
    surfaces: {
      front: { color: '#ffffff', metalness: 0.3, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.5 },
      bevel: { color: '#ffffff', metalness: 0.85, roughness: 0.06, clearcoat: 0.8, envMapIntensity: 1.75 },
      side: { color: '#6b4bff', metalness: 0.6, roughness: 0.22, clearcoat: 0.55, envMapIntensity: 1.25 },
      back: { color: '#241a4a', metalness: 0.5, roughness: 0.34, clearcoat: 0.4, envMapIntensity: 1 },
    },
  },
];

export interface TextTemplate {
  id: string;
  name: string;
  content: string;
  fontId: string;
  presetId: string;
  align?: TextAlign;
  curve?: number;
  size?: number;
}

export const TEXT_TEMPLATES: TextTemplate[] = [
  { id: 'letras-3d', name: 'Letras 3D', content: 'LETRAS\n3D', fontId: 'bungee', presetId: 'oro-lujo', align: 'center', size: 0.86 },
  { id: 'black-friday', name: 'Black Friday', content: 'BLACK\nFRIDAY', fontId: 'anton', presetId: 'obsidiana-oro', align: 'center', size: 0.82 },
  { id: 'navidad', name: 'Feliz Navidad', content: 'FELIZ\nNAVIDAD', fontId: 'cinzel', presetId: 'navidad', align: 'center', size: 0.74 },
  { id: 'liquida', name: 'Liquida todo', content: 'LIQUIDA\nTODO', fontId: 'bebas', presetId: 'caramelo', align: 'center', size: 0.98 },
  { id: 'apertura', name: 'Gran apertura', content: 'GRAN\nAPERTURA', fontId: 'poppins', presetId: 'cromo', align: 'center', size: 0.76 },
  { id: 'neon', name: 'Neón', content: 'OPEN', fontId: 'monoton', presetId: 'neon-rosa', align: 'center', size: 0.92 },
  { id: 'amor', name: 'Amor', content: 'Amor', fontId: 'great-vibes', presetId: 'rosa-dorado', align: 'center', size: 1.15 },
  { id: 'cyber', name: 'Cyber Pulse', content: 'CYBER\nPULSE', fontId: 'russo', presetId: 'holografico', align: 'center', size: 0.8 },
  { id: 'arco', name: 'Arco feliz', content: 'FELIZ DÍA', fontId: 'pacifico', presetId: 'caramelo', align: 'center', curve: 0.55, size: 0.9 },
  { id: 'amor-lobster', name: 'Te amo', content: 'TE AMO', fontId: 'lobster', presetId: 'rubi', align: 'center', size: 1.1 },
  { id: 'verano', name: 'Verano', content: 'VERANO', fontId: 'luckiest-guy', presetId: 'oceano', align: 'center', size: 0.9 },
  { id: 'halloween', name: 'Halloween', content: 'HALLOWEEN', fontId: 'evil-empire', presetId: 'lava', align: 'center', size: 0.78 },
  { id: 'fiesta', name: 'Fiesta', content: 'FIESTA', fontId: 'quacker', presetId: 'confeti', align: 'center', size: 0.95 },
  { id: 'cafe', name: 'Café', content: 'CAFÉ', fontId: 'lobster', presetId: 'chocolate', align: 'center', size: 1.05 },
  { id: 'lujo', name: 'Luxury', content: 'LUXURY', fontId: 'montserrat', presetId: 'oro-blanco', align: 'center', size: 0.82 },
  { id: 'real', name: 'Real', content: 'REAL', fontId: 'cinzel', presetId: 'esmeralda', align: 'center', size: 0.92 },
  { id: 'graffiti', name: 'Street', content: 'STREET', fontId: 'don-graffiti', presetId: 'ladrillo', align: 'center', size: 0.9 },
  { id: 'invierno', name: 'Invierno', content: 'INVIERNO', fontId: 'bebas', presetId: 'nieve', align: 'center', size: 1 },
  { id: 'synthwave', name: 'Neon Nights', content: 'NEON\nNIGHTS', fontId: 'monoton', presetId: 'synthwave', align: 'center', size: 0.78 },
  { id: 'universo', name: 'Cosmos', content: 'COSMOS', fontId: 'arthines', presetId: 'galaxia', align: 'center', size: 0.9 },
  { id: 'dulce', name: 'Dulce', content: 'DULCE', fontId: 'leckerli', presetId: 'menta', align: 'center', size: 1.05 },
];

export function getTextStylePreset(id: string): TextStylePreset | undefined {
  return TEXT_STYLE_PRESETS.find((preset) => preset.id === id);
}

export function buildTextMaterialsFromPreset(
  current: TextMaterials,
  preset: TextStylePreset,
): TextMaterials {
  const next: TextMaterials = { ...current };
  for (const surface of surfaceOrder) {
    const patch = preset.surfaces[surface] ?? {};
    const textureId = preset.texture?.surface === surface ? preset.texture.id : null;
    const mapDataUrl = textureId ? getTextureDataUrl(textureId, 512) : null;
    next[surface] = {
      ...createMaterial(),
      ...patch,
      presetId: preset.id,
      mapDataUrl,
      mapRepeat: mapDataUrl ? (preset.texture?.repeat ?? 1) : 1,
      wireframe: false,
      useSourceColors: false,
    };
  }
  return next;
}

export function applyTextStylePreset(
  materials: TextMaterials,
  preset: TextStylePreset,
): TextMaterials {
  return buildTextMaterialsFromPreset(materials, preset);
}
