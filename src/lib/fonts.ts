import { parse, type Font } from 'opentype.js';
import type { CustomFontData } from '../types';

export type FontCategory = 'impacto' | 'condensada' | 'geométrica' | 'serif' | 'script' | 'display' | 'techno';

export interface FontOption {
  id: string;
  name: string;
  /** CSS font-family declared in index.css for previews. */
  family: string;
  category: FontCategory;
  file: string;
  sample: string;
}

export const FONT_CATEGORY_LABEL: Record<FontCategory, string> = {
  impacto: 'Impacto',
  condensada: 'Condensada',
  geométrica: 'Geométrica',
  serif: 'Serif',
  script: 'Script',
  display: 'Display',
  techno: 'Techno',
};

export const FONT_CATEGORIES = Object.keys(FONT_CATEGORY_LABEL) as FontCategory[];

/**
 * Bundled display fonts parsed with opentype.js for 3D text geometry.
 * They are emitted as separate assets by Vite and only downloaded from the
 * app when the text studio (or a preview) needs them.
 */
export const TEXT_FONTS: FontOption[] = [
  { id: 'anton', name: 'Anton', family: 'Anton', category: 'impacto', file: 'anton.ttf', sample: 'Aa' },
  { id: 'bebas', name: 'Bebas Neue', family: 'Bebas Neue', category: 'condensada', file: 'bebas-neue.ttf', sample: 'Aa' },
  { id: 'bebas-bold', name: 'Bebas Neue Bold', family: 'Bebas Neue Bold', category: 'condensada', file: 'bebas-neue-bold.otf', sample: 'Aa' },
  { id: 'archivo', name: 'Archivo Black', family: 'Archivo Black', category: 'impacto', file: 'archivo-black.ttf', sample: 'Aa' },
  { id: 'poppins', name: 'Poppins Black', family: 'Poppins Black', category: 'geométrica', file: 'poppins-black.ttf', sample: 'Aa' },
  { id: 'bungee', name: 'Bungee', family: 'Bungee', category: 'display', file: 'bungee.ttf', sample: 'Aa' },
  { id: 'titan', name: 'Titan One', family: 'Titan One', category: 'display', file: 'titan-one.ttf', sample: 'Aa' },
  { id: 'alfa', name: 'Alfa Slab One', family: 'Alfa Slab One', category: 'serif', file: 'alfa-slab-one.ttf', sample: 'Aa' },
  { id: 'cinzel', name: 'Cinzel Decorative', family: 'Cinzel Decorative', category: 'serif', file: 'cinzel-decorative-black.ttf', sample: 'Aa' },
  { id: 'pacifico', name: 'Pacifico', family: 'Pacifico', category: 'script', file: 'pacifico.ttf', sample: 'Aa' },
  { id: 'great-vibes', name: 'Great Vibes', family: 'Great Vibes', category: 'script', file: 'great-vibes.ttf', sample: 'Aa' },
  { id: 'russo', name: 'Russo One', family: 'Russo One', category: 'techno', file: 'russo-one.ttf', sample: 'Aa' },
  { id: 'monoton', name: 'Monoton', family: 'Monoton', category: 'techno', file: 'monoton.ttf', sample: 'Aa' },
  { id: 'black-ops', name: 'Black Ops One', family: 'Black Ops One', category: 'impacto', file: 'black-ops-one.ttf', sample: 'Aa' },
  { id: 'arco', name: 'Arco', family: 'Arco', category: 'geométrica', file: 'arco.otf', sample: 'Aa' },
  { id: 'anja-eliane', name: 'Anja Eliane', family: 'Anja Eliane', category: 'script', file: 'anja-eliane.ttf', sample: 'Aa' },
  { id: 'arthines', name: 'Arthines', family: 'Arthines', category: 'display', file: 'arthines.otf', sample: 'Aa' },
  { id: 'batuphat', name: 'Batuphat Script', family: 'Batuphat Script', category: 'script', file: 'batuphat-script.otf', sample: 'Aa' },
  { id: 'blackfat', name: 'Blackfat', family: 'Blackfat', category: 'impacto', file: 'blackfat.ttf', sample: 'Aa' },
  { id: 'don-graffiti', name: 'Don Graffiti', family: 'Don Graffiti', category: 'display', file: 'don-graffiti.otf', sample: 'Aa' },
  { id: 'easports', name: 'EA Sports 15', family: 'EA Sports 15', category: 'impacto', file: 'easports15.ttf', sample: 'Aa' },
  { id: 'evil-empire', name: 'Evil Empire', family: 'Evil Empire', category: 'display', file: 'evil-empire.otf', sample: 'Aa' },
  { id: 'hadfield', name: 'Hadfield', family: 'Hadfield', category: 'display', file: 'hadfield.ttf', sample: 'Aa' },
  { id: 'handycheera', name: 'Handycheera', family: 'Handycheera', category: 'script', file: 'handycheera.otf', sample: 'Aa' },
  { id: 'hunters', name: 'Hunters', family: 'Hunters', category: 'display', file: 'hunters.otf', sample: 'Aa' },
  { id: 'iciel-alina', name: 'iCiel Alina', family: 'iCiel Alina', category: 'script', file: 'iciel-alina.otf', sample: 'Aa' },
  { id: 'junegull', name: 'Junegull', family: 'Junegull', category: 'display', file: 'junegull.otf', sample: 'Aa' },
  { id: 'leckerli', name: 'Leckerli One', family: 'Leckerli One', category: 'script', file: 'leckerli-one.otf', sample: 'Aa' },
  { id: 'lobster', name: 'Lobster', family: 'Lobster', category: 'script', file: 'lobster.otf', sample: 'Aa' },
  { id: 'luckiest-guy', name: 'Luckiest Guy', family: 'Luckiest Guy', category: 'display', file: 'luckiest-guy.ttf', sample: 'Aa' },
  { id: 'mat-saleh', name: 'Mat Saleh', family: 'Mat Saleh', category: 'display', file: 'mat-saleh.ttf', sample: 'Aa' },
  { id: 'milkshake', name: 'Milkshake', family: 'Milkshake', category: 'script', file: 'milkshake.otf', sample: 'Aa' },
  { id: 'monkey-banana', name: 'Monkey & Banana', family: 'Monkey & Banana', category: 'display', file: 'monkey-banana.ttf', sample: 'Aa' },
  { id: 'montserrat', name: 'Montserrat ExtraBold', family: 'Montserrat ExtraBold', category: 'geométrica', file: 'montserrat-extra-bold.otf', sample: 'Aa' },
  { id: 'nougat', name: 'Nougat ExtraBlack', family: 'Nougat ExtraBlack', category: 'impacto', file: 'nougat.ttf', sample: 'Aa' },
  { id: 'phoenix-island', name: 'Phoenix Island', family: 'Phoenix Island', category: 'display', file: 'phoenix-island.otf', sample: 'Aa' },
  { id: 'product-sans', name: 'Product Sans Bold', family: 'Product Sans Bold', category: 'geométrica', file: 'product-sans-bold.ttf', sample: 'Aa' },
  { id: 'quacker', name: 'Quacker', family: 'Quacker', category: 'display', file: 'quacker.ttf', sample: 'Aa' },
  { id: 'raustila', name: 'Raustila', family: 'Raustila', category: 'script', file: 'raustila.otf', sample: 'Aa' },
  { id: 'roustel', name: 'Roustel', family: 'Roustel', category: 'script', file: 'roustel.ttf', sample: 'Aa' },
  { id: 'rubik', name: 'Rubik Bold', family: 'Rubik Bold', category: 'geométrica', file: 'rubik-bold.ttf', sample: 'Aa' },
  { id: 'slivky', name: 'Slivky AllCaps', family: 'Slivky AllCaps', category: 'display', file: 'slivky.otf', sample: 'Aa' },
  { id: 'vignettic', name: 'Vignettic', family: 'Vignettic', category: 'techno', file: 'vignettic.otf', sample: 'Aa' },
  { id: 'wandertucker', name: 'Wandertucker', family: 'Wandertucker', category: 'display', file: 'wandertucker.ttf', sample: 'Aa' },
  { id: 'matchmaker', name: 'Matchmaker', family: 'Matchmaker', category: 'display', file: 'matchmaker.ttf', sample: 'Aa' },
];

const FONT_URLS: Record<string, string> = {
  ...(import.meta.glob('../assets/fonts/*.ttf', {
    query: '?url',
    import: 'default',
    eager: true,
  }) as Record<string, string>),
  ...(import.meta.glob('../assets/fonts/*.otf', {
    query: '?url',
    import: 'default',
    eager: true,
  }) as Record<string, string>),
};

function urlForFile(file: string): string | undefined {
  return FONT_URLS[`../assets/fonts/${file}`];
}

export function getFontOption(fontId: string): FontOption {
  return TEXT_FONTS.find((font) => font.id === fontId) ?? TEXT_FONTS[0];
}

export function fontDisplayName(fontId: string, custom: CustomFontData | null): string {
  if (fontId === 'custom' && custom) return custom.name;
  return getFontOption(fontId).name;
}

export function parseFontBuffer(buffer: ArrayBuffer): Font {
  const font = parse(buffer);
  if (!font || !font.unitsPerEm || !font.glyphs) {
    throw new Error('La fuente no contiene contornos válidos.');
  }
  return font;
}

const fontCache = new Map<string, Promise<Font>>();

/** Loads and caches an opentype.js font for the 3D text studio. */
export function loadTextFont(fontId: string, custom: CustomFontData | null): Promise<Font> {
  const useCustom = fontId === 'custom' && !!custom?.dataUrl;
  const option = getFontOption(fontId);
  const key = useCustom ? `custom:${custom!.id}:${custom!.dataUrl.length}` : `builtin:${option.id}`;
  const cached = fontCache.get(key);
  if (cached) return cached;

  const promise = (async () => {
    const url = useCustom ? custom!.dataUrl : urlForFile(option.file);
    if (!url) throw new Error(`No se encontró el archivo de la fuente ${option.name}.`);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`No se pudo descargar la fuente ${option.name}.`);
    const buffer = await response.arrayBuffer();
    return parseFontBuffer(buffer);
  })();

  fontCache.set(key, promise);
  promise.catch(() => fontCache.delete(key));
  return promise;
}

/** Validates an uploaded font data URL before it is stored in the project. */
export async function parseFontDataUrl(dataUrl: string): Promise<Font> {
  const response = await fetch(dataUrl);
  const buffer = await response.arrayBuffer();
  return parseFontBuffer(buffer);
}
