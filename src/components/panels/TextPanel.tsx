import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardPaste,
  Copy,
  LayoutTemplate,
  Paintbrush,
  Palette,
  PenTool,
  Search,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import type { GeometrySettings, MaterialSettings, TextSettings, TextSurface } from '../../types';
import { uid } from '../../types';
import { useStudio } from '../../store/studioStore';
import { Button, IconButton, PanelSection, Segmented, Slider, Toggle } from '../ui';
import { MaterialControls, type MaterialPatch } from './MaterialControls';
import { MaterialSwatches } from './MaterialsPanel';
import { MATERIAL_PRESETS, applyMaterialPreset } from '../../lib/materials';
import {
  FONT_CATEGORIES,
  FONT_CATEGORY_LABEL,
  TEXT_FONTS,
  fontDisplayName,
  parseFontDataUrl,
  type FontCategory,
} from '../../lib/fonts';
import {
  TEXT_STYLE_PRESETS,
  TEXT_TEMPLATES,
  applyTextStylePreset,
  getTextStylePreset,
  type TextTemplate,
  type TextStylePreset,
} from '../../lib/textPresets';
import {
  TEXTURE_PRESETS,
  getTextureDataUrl,
  getTexturePresetId,
} from '../../lib/textures';
import { fileToDataUrl } from '../../lib/utils';

const CUSTOM_FONT_FAMILY = 'TextStudioCustomFont';

const SURFACES: { value: TextSurface; label: string; title: string }[] = [
  { value: 'front', label: 'Frente', title: 'Cara frontal de las letras' },
  { value: 'bevel', label: 'Bisel', title: 'Bordes biselados' },
  { value: 'side', label: 'Lateral', title: 'Paredes laterales y contrahuellas' },
  { value: 'back', label: 'Dorso', title: 'Cara trasera de las letras' },
];

const SURFACE_KEYS: TextSurface[] = ['front', 'bevel', 'side', 'back'];

let styleClipboard: MaterialSettings | null = null;

function TextureSwatch({
  id,
  name,
  active,
  onSelect,
}: {
  id: string;
  name: string;
  active: boolean;
  onSelect: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      try {
        setUrl(getTextureDataUrl(id, 128));
      } catch {
        setUrl(null);
      }
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [id]);

  return (
    <button
      type="button"
      title={name}
      onClick={onSelect}
      className={`group overflow-hidden rounded-md border text-left transition-colors ${
        active ? 'border-accent/80 ring-1 ring-accent/40' : 'border-line hover:border-line-2'
      }`}
    >
      <span className="block h-10 w-full bg-panel2">
        {url && <img src={url} alt={name} className="h-full w-full object-cover" draggable={false} />}
      </span>
      <span
        className={`block truncate px-1 py-0.5 text-center text-[8.5px] ${
          active ? 'text-accent2' : 'text-muted group-hover:text-fg'
        }`}
      >
        {name}
      </span>
    </button>
  );
}

function TemplateGrid({ onPick }: { onPick: (template: TextTemplate) => void }) {
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {TEXT_TEMPLATES.map((template) => (
        <button
          key={template.id}
          type="button"
          onClick={() => onPick(template)}
          className="group rounded-md border border-line bg-panel2 px-2 py-2 text-left transition-colors hover:border-accent/55 hover:bg-elevated"
        >
          <span className="block truncate text-[10.5px] font-medium text-fg">{template.name}</span>
          <span className="mt-0.5 block truncate text-[9px] text-faint">
            {fontDisplayName(template.fontId, null)}
          </span>
        </button>
      ))}
    </div>
  );
}

export function TextPanel() {
  const project = useStudio((state) => state.project);
  const update = useStudio((state) => state.update);
  const pushToast = useStudio((state) => state.pushToast);
  const { text, textMaterials, geometry } = project;

  const [surface, setSurface] = useState<TextSurface>('front');
  const [hasClipboard, setHasClipboard] = useState(!!styleClipboard);
  const [fontQuery, setFontQuery] = useState('');
  const [fontCategory, setFontCategory] = useState<FontCategory | 'todas'>('todas');
  const fontInputRef = useRef<HTMLInputElement>(null);

  const currentSettings = textMaterials[surface];

  const visibleFonts = useMemo(() => {
    const query = fontQuery.trim().toLowerCase();
    return TEXT_FONTS.filter((font) => {
      if (fontCategory !== 'todas' && font.category !== fontCategory) return false;
      if (!query) return true;
      return `${font.name} ${FONT_CATEGORY_LABEL[font.category]}`.toLowerCase().includes(query);
    });
  }, [fontQuery, fontCategory]);

  const customFontQuery = fontQuery.trim().toLowerCase();
  const showCustomFont =
    !!text.customFont &&
    fontCategory === 'todas' &&
    (!customFontQuery || text.customFont.name.toLowerCase().includes(customFontQuery));

  /* Preview the uploaded font in its selector card. */
  useEffect(() => {
    const custom = text.customFont;
    if (!custom) return;
    let cancelled = false;
    const face = new FontFace(CUSTOM_FONT_FAMILY, `url(${custom.dataUrl})`);
    face
      .load()
      .then((loaded) => {
        if (cancelled) return;
        document.fonts.add(loaded);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      try {
        document.fonts.delete(face);
      } catch {
        /* ignore */
      }
    };
  }, [text.customFont?.id]);

  const setEnabled = (enabled: boolean) => {
    update('text-enabled', (draft) => {
      draft.text.enabled = enabled;
    });
  };

  const patchText = (patch: Partial<TextSettings>) => {
    update(
      `text-${Object.keys(patch).join('-')}`,
      (draft) => {
        Object.assign(draft.text, patch);
      },
      { coalesce: true },
    );
  };

  const patchGeometry = <K extends keyof GeometrySettings>(key: K, value: GeometrySettings[K]) => {
    update(`text-geometry-${String(key)}`, (draft) => Object.assign(draft.geometry, { [key]: value }), {
      coalesce: true,
    });
  };

  const patchSurface = (patch: MaterialPatch) => {
    update(
      `text-material-${surface}-${Object.keys(patch).join('-')}`,
      (draft) => {
        Object.assign(draft.textMaterials[surface], patch);
        if (!('presetId' in patch)) draft.textMaterials[surface].presetId = 'custom';
      },
      { coalesce: true },
    );
  };

  const applyPresetToSurface = (presetId: string) => {
    const preset = MATERIAL_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    update(`text-material-${surface}-preset`, (draft) => {
      draft.textMaterials[surface] = applyMaterialPreset(draft.textMaterials[surface], preset);
    });
  };

  const copyToAllSurfaces = () => {
    const source = { ...textMaterials[surface] };
    update('text-material-copy-all', (draft) => {
      for (const key of SURFACE_KEYS) {
        if (key === surface) continue;
        draft.textMaterials[key] = { ...source };
      }
    });
    pushToast(`Acabado de ${SURFACES.find((item) => item.value === surface)?.label.toLowerCase()} aplicado a todas las superficies`, 'success');
  };

  const copyStyle = () => {
    styleClipboard = { ...currentSettings };
    setHasClipboard(true);
    pushToast('Acabado copiado', 'info');
  };

  const pasteStyle = () => {
    if (!styleClipboard) return;
    const clip = styleClipboard;
    update(`text-material-${surface}-paste`, (draft) => {
      draft.textMaterials[surface] = { ...clip };
    });
    pushToast('Acabado pegado', 'success');
  };

  const applyTexture = (textureId: string, name: string) => {
    const dataUrl = getTextureDataUrl(textureId, 512);
    update(`text-material-${surface}-texture-${textureId}`, (draft) => {
      draft.textMaterials[surface].mapDataUrl = dataUrl;
      draft.textMaterials[surface].mapRepeat = 1;
      draft.textMaterials[surface].presetId = 'custom';
    });
    pushToast(`Textura «${name}» aplicada a ${SURFACES.find((item) => item.value === surface)?.label.toLowerCase()}`, 'success');
  };

  const applyStyle = (preset: TextStylePreset) => {
    const nextMaterials = applyTextStylePreset(textMaterials, preset);
    update(`text-style-${preset.id}`, (draft) => {
      draft.textMaterials = nextMaterials;
    });
    pushToast(`Estilo «${preset.name}» aplicado`, 'success');
  };

  const applyTemplate = (template: TextTemplate) => {
    const preset = getTextStylePreset(template.presetId);
    const materials = preset ? applyTextStylePreset(textMaterials, preset) : null;
    update(`text-template-${template.id}`, (draft) => {
      draft.text.enabled = true;
      draft.text.content = template.content;
      draft.text.fontId = template.fontId;
      draft.text.align = template.align ?? 'center';
      draft.text.curve = template.curve ?? 0;
      draft.text.size = template.size ?? 0.9;
      if (materials) draft.textMaterials = materials;
    });
    pushToast(`Plantilla «${template.name}» aplicada`, 'success');
  };

  const uploadFont = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.(ttf|otf|woff)$/i.test(file.name)) {
      pushToast('Usa una fuente TTF, OTF o WOFF.', 'error');
      return;
    }
    if (file.size > 6_000_000) {
      pushToast('La fuente supera los 6 MB permitidos.', 'error');
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      await parseFontDataUrl(dataUrl);
      const customFont = {
        id: uid('font'),
        name: file.name.replace(/\.[^.]+$/, ''),
        dataUrl,
      };
      update('text-font-upload', (draft) => {
        draft.text.customFont = customFont;
        draft.text.fontId = 'custom';
      });
      pushToast(`Fuente «${customFont.name}» cargada`, 'success');
    } catch (error) {
      pushToast(
        error instanceof Error ? error.message : 'No se pudo leer la fuente. Prueba con un archivo TTF u OTF.',
        'error',
      );
    }
  };

  const removeCustomFont = () => {
    update('text-font-remove', (draft) => {
      draft.text.customFont = null;
      if (draft.text.fontId === 'custom') draft.text.fontId = 'anton';
    });
    pushToast('Fuente personalizada eliminada', 'info');
  };

  const currentPresetName =
    MATERIAL_PRESETS.find((preset) => preset.id === currentSettings.presetId)?.name ??
    TEXT_STYLE_PRESETS.find((preset) => preset.id === currentSettings.presetId)?.name ??
    'Personalizado';
  const activeTextureId = getTexturePresetId(currentSettings.mapDataUrl);
  const surfaceLabel = SURFACES.find((item) => item.value === surface)?.label.toLowerCase() ?? '';

  return (
    <div>
      {/* Mode switch */}
      <div className="flex items-center gap-2 border-b border-line px-3 py-2.5">
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border ${
            text.enabled
              ? 'border-accent/40 bg-accent/10 text-accent2'
              : 'border-line bg-panel2 text-faint'
          }`}
        >
          <Type size={15} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] font-semibold text-fg">Estudio de texto 3D</p>
          <p className="truncate text-[9.5px] text-muted">
            {text.enabled ? 'El visor muestra las letras 3D' : 'Activa el modo letras para empezar'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEnabled(!text.enabled)}
          className={`btn ${text.enabled ? 'btn-outline' : 'btn-accent'} !h-7 !px-2.5 !text-[10.5px]`}
        >
          {text.enabled ? 'Desactivar' : 'Activar'}
        </button>
      </div>

      {!text.enabled ? (
        <div className="space-y-4 p-3">
          <div className="rounded-lg border border-accent/25 bg-accent/[0.06] p-3">
            <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-md border border-accent/35 bg-accent/10 text-accent2">
              <Type size={17} />
            </div>
            <h3 className="text-[12px] font-semibold tracking-tight text-fg">Letras 3D con volumen real</h3>
            <p className="mt-1 text-[10px] leading-relaxed text-muted">
              Escribe tu texto, elige tipografía y da a cada superficie su propio color, metal, brillo y textura.
              Usa la misma iluminación, animación y exportación que tu logotipo.
            </p>
            <Button
              variant="accent"
              className="mt-2.5 w-full"
              icon={<Sparkles size={12} />}
              onClick={() => setEnabled(true)}
            >
              Activar letras 3D
            </Button>
          </div>

          <PanelSection title="Empezar con una plantilla" icon={<LayoutTemplate size={12} />}>
            <TemplateGrid onPick={applyTemplate} />
          </PanelSection>

          <p className="px-1 text-[9.5px] leading-relaxed text-faint">
            Al activar el texto, el logotipo importado se conserva y vuelve a mostrarse al desactivar el modo letras.
          </p>
        </div>
      ) : (
        <>
          <PanelSection title="Texto" icon={<Type size={12} />}>
            <div className="space-y-2.5">
              <textarea
                value={text.content}
                rows={3}
                maxLength={160}
                spellCheck={false}
                placeholder="ESCRIBE TU TEXTO"
                aria-label="Contenido del texto 3D"
                onChange={(event) => patchText({ content: event.target.value.slice(0, 160) })}
                className="w-full resize-none rounded-md border border-line bg-[#0b0d10] px-2.5 py-2 text-[12.5px] font-medium leading-snug tracking-wide text-fg outline-none transition-colors placeholder:text-faint focus:border-accent/60"
              />
              <div className="flex items-center justify-between text-[9px] text-faint">
                <span>Usa saltos de línea para varias líneas</span>
                <span className="font-mono">{text.content.length}/160</span>
              </div>
            </div>
          </PanelSection>

          <PanelSection title={`Tipografía · ${TEXT_FONTS.length} fuentes`} icon={<Type size={12} />} defaultOpen>
            <div className="space-y-2.5">
              <div className="relative">
                <Search size={12} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-faint" />
                <input
                  value={fontQuery}
                  onChange={(event) => setFontQuery(event.target.value)}
                  placeholder="Buscar fuente por nombre…"
                  aria-label="Buscar fuente"
                  spellCheck={false}
                  className="h-[27px] w-full rounded border border-line bg-[#0b0d10] pl-7 pr-7 text-[10.5px] text-fg outline-none transition-colors placeholder:text-faint focus:border-accent/60"
                />
                {fontQuery && (
                  <button
                    type="button"
                    title="Limpiar búsqueda"
                    aria-label="Limpiar búsqueda"
                    onClick={() => setFontQuery('')}
                    className="absolute right-1.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded text-faint hover:bg-panel2 hover:text-fg"
                  >
                    <X size={11} />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setFontCategory('todas')}
                  className={`rounded-full border px-2 py-[3px] text-[9px] transition-colors ${
                    fontCategory === 'todas'
                      ? 'border-accent/60 bg-accent/15 text-accent2'
                      : 'border-line bg-panel2 text-muted hover:border-line-2 hover:text-fg'
                  }`}
                >
                  Todas
                </button>
                {FONT_CATEGORIES.map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setFontCategory(category)}
                    className={`rounded-full border px-2 py-[3px] text-[9px] transition-colors ${
                      fontCategory === category
                        ? 'border-accent/60 bg-accent/15 text-accent2'
                        : 'border-line bg-panel2 text-muted hover:border-line-2 hover:text-fg'
                    }`}
                  >
                    {FONT_CATEGORY_LABEL[category]}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between text-[9px] text-faint">
                <span>
                  Mostrando {visibleFonts.length + (showCustomFont ? 1 : 0)} de{' '}
                  {TEXT_FONTS.length + (text.customFont ? 1 : 0)} fuentes
                </span>
                <span>Desliza la lista ↕</span>
              </div>

              <div className="grid max-h-[286px] grid-cols-2 gap-1.5 overflow-y-auto scroll-thin pr-1">
                {visibleFonts.map((font) => {
                  const active = text.fontId === font.id;
                  return (
                    <button
                      key={font.id}
                      type="button"
                      title={`${font.name} · ${FONT_CATEGORY_LABEL[font.category]}`}
                      onClick={() => patchText({ fontId: font.id })}
                      className={`group rounded-md border px-2 py-1.5 text-left transition-colors ${
                        active
                          ? 'border-accent/70 bg-accent/10'
                          : 'border-line bg-panel2 hover:border-line-2 hover:bg-elevated'
                      }`}
                    >
                      <span
                        className="block truncate text-[18px] leading-none text-fg"
                        style={{ fontFamily: `"${font.family}", sans-serif` }}
                      >
                        {font.sample}
                      </span>
                      <span
                        className={`mt-1 block truncate text-[9px] ${
                          active ? 'text-accent2' : 'text-muted group-hover:text-fg'
                        }`}
                      >
                        {font.name}
                      </span>
                    </button>
                  );
                })}
                {showCustomFont && text.customFont && (
                  <button
                    type="button"
                    title={`${text.customFont.name} · Fuente personalizada`}
                    onClick={() => patchText({ fontId: 'custom' })}
                    className={`group rounded-md border px-2 py-1.5 text-left transition-colors ${
                      text.fontId === 'custom'
                        ? 'border-accent/70 bg-accent/10'
                        : 'border-line bg-panel2 hover:border-line-2 hover:bg-elevated'
                    }`}
                  >
                    <span
                      className="block truncate text-[18px] leading-none text-fg"
                      style={{ fontFamily: `"${CUSTOM_FONT_FAMILY}", sans-serif` }}
                    >
                      Aa
                    </span>
                    <span
                      className={`mt-1 block truncate text-[9px] ${
                        text.fontId === 'custom' ? 'text-accent2' : 'text-muted group-hover:text-fg'
                      }`}
                    >
                      {text.customFont.name}
                    </span>
                  </button>
                )}
              </div>

              {visibleFonts.length === 0 && !showCustomFont && (
                <p className="rounded border border-dashed border-line-2 px-2 py-3 text-center text-[10px] leading-relaxed text-faint">
                  No hay fuentes con ese filtro. Prueba con otra categoría o sube tu propia fuente.
                </p>
              )}

              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  className="flex-1"
                  icon={<Upload size={12} />}
                  onClick={() => fontInputRef.current?.click()}
                >
                  Subir fuente
                </Button>
                {text.customFont && (
                  <IconButton
                    size={27}
                    icon={<Trash2 size={12} />}
                    title="Quitar fuente personalizada"
                    onClick={removeCustomFont}
                  />
                )}
              </div>
              <input
                ref={fontInputRef}
                type="file"
                accept=".ttf,.otf,.woff,font/ttf,font/otf,font/woff"
                className="hidden"
                onChange={(event) => {
                  void uploadFont(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
              <p className="text-[9px] leading-relaxed text-faint">
                TTF, OTF o WOFF · la fuente se procesa en tu navegador y se guarda con el proyecto.
              </p>
            </div>
          </PanelSection>

          <PanelSection title="Forma y trazado" icon={<PenTool size={12} />} defaultOpen>
            <div className="space-y-2.5">
              <Slider
                label="Tamaño de letra"
                value={text.size}
                min={0.3}
                max={2.2}
                step={0.01}
                onChange={(size) => patchText({ size })}
                defaultValue={0.9}
              />
              <Slider
                label="Espaciado entre letras"
                value={text.letterSpacing}
                min={-0.08}
                max={0.3}
                step={0.005}
                unit="em"
                onChange={(letterSpacing) => patchText({ letterSpacing })}
                defaultValue={0.015}
              />
              <Slider
                label="Altura de línea"
                value={text.lineHeight}
                min={0.75}
                max={1.7}
                step={0.01}
                unit="×"
                onChange={(lineHeight) => patchText({ lineHeight })}
                defaultValue={1.02}
              />
              <div>
                <span className="mb-1 block text-[10.5px] font-medium text-muted">Alineación</span>
                <Segmented
                  size="sm"
                  value={text.align}
                  onChange={(align) => patchText({ align })}
                  options={[
                    { value: 'left', label: 'Izq.' },
                    { value: 'center', label: 'Centro' },
                    { value: 'right', label: 'Der.' },
                  ]}
                />
              </div>
              <Slider
                label="Arco del texto"
                value={text.curve}
                min={-1}
                max={1}
                step={0.01}
                hint="Valores positivos arquean hacia arriba; negativos hacia abajo. Doble clic para volver a recto."
                onChange={(curve) => patchText({ curve })}
                defaultValue={0}
              />
              <Slider
                label="Inflar letras"
                value={text.inflate}
                min={-0.03}
                max={0.08}
                step={0.001}
                hint="Engrosa o adelgaza los contornos de las letras."
                onChange={(inflate) => patchText({ inflate })}
                defaultValue={0}
              />

              <div className="divider" />
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.09em] text-faint">Volumen</p>
              <Slider
                label="Profundidad"
                value={geometry.depth}
                min={0.03}
                max={1.4}
                step={0.005}
                onChange={(depth) => patchGeometry('depth', depth)}
                defaultValue={0.26}
              />
              <Toggle
                checked={geometry.bevelEnabled}
                onChange={(bevelEnabled) => patchGeometry('bevelEnabled', bevelEnabled)}
                label="Bisel activado"
              />
              {geometry.bevelEnabled && (
                <>
                  <Slider
                    label="Tamaño del bisel"
                    value={geometry.bevelSize}
                    min={0}
                    max={0.08}
                    step={0.001}
                    onChange={(bevelSize) => patchGeometry('bevelSize', bevelSize)}
                    defaultValue={0.018}
                  />
                  <Slider
                    label="Grosor del bisel"
                    value={geometry.bevelThickness}
                    min={0}
                    max={0.08}
                    step={0.001}
                    onChange={(bevelThickness) => patchGeometry('bevelThickness', bevelThickness)}
                    defaultValue={0.018}
                  />
                  <Slider
                    label="Segmentos del bisel"
                    value={geometry.bevelSegments}
                    min={1}
                    max={8}
                    step={1}
                    onChange={(bevelSegments) => patchGeometry('bevelSegments', Math.round(bevelSegments))}
                    defaultValue={3}
                  />
                </>
              )}
            </div>
          </PanelSection>

          <PanelSection title="Acabado por superficie" icon={<Palette size={12} />} defaultOpen>
            <div className="space-y-2.5">
              <Segmented
                size="sm"
                value={surface}
                onChange={setSurface}
                options={SURFACES.map((item) => ({ value: item.value, label: item.label, title: item.title }))}
              />

              <div className="flex items-center gap-2.5 rounded-md border border-line bg-panel2 p-2">
                <span
                  className="material-orb h-9 w-9 shrink-0 rounded-full border border-black/40"
                  style={{
                    background: `radial-gradient(circle at 32% 28%, #ffffff 0%, ${currentSettings.color} 36%, ${currentSettings.color} 58%, rgba(0,0,0,0.6) 100%)`,
                    boxShadow: 'inset -2px -3px 7px rgba(0,0,0,0.4), 0 3px 8px rgba(0,0,0,0.4)',
                  }}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium text-fg">
                    {SURFACES.find((item) => item.value === surface)?.label} · {currentPresetName}
                  </p>
                  <p className="truncate text-[9.5px] text-muted">
                    {currentSettings.metalness.toFixed(2)} metal · {currentSettings.roughness.toFixed(2)} rug.
                    {currentSettings.mapDataUrl ? ' · con textura' : ''}
                  </p>
                </div>
                <span
                  className="h-5 w-5 rounded border border-black/40"
                  style={{ background: currentSettings.color }}
                  title={currentSettings.color}
                />
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  className="btn btn-outline !h-6 flex-1 !px-1.5 !text-[9.5px]"
                  title="Copiar el acabado de esta superficie"
                  onClick={copyStyle}
                >
                  <Copy size={10} /> Copiar
                </button>
                <button
                  type="button"
                  className="btn btn-outline !h-6 flex-1 !px-1.5 !text-[9.5px]"
                  title="Pegar el acabado copiado en esta superficie"
                  disabled={!hasClipboard}
                  onClick={pasteStyle}
                >
                  <ClipboardPaste size={10} /> Pegar
                </button>
                <button
                  type="button"
                  className="btn btn-outline !h-6 flex-1 !px-1.5 !text-[9.5px]"
                  title="Aplicar este acabado a frente, bisel, lateral y dorso"
                  onClick={copyToAllSurfaces}
                >
                  <Paintbrush size={10} /> A todas
                </button>
              </div>

              <MaterialSwatches settings={currentSettings} onApply={applyPresetToSurface} />

              <div className="divider" />

              <MaterialControls settings={currentSettings} onPatch={patchSurface} showSourceColors={false} />

              <div className="divider" />
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-medium text-muted">
                  Texturas rápidas · {TEXTURE_PRESETS.length}
                </span>
                {currentSettings.mapDataUrl && (
                  <button
                    type="button"
                    className="text-[9.5px] text-accent2 hover:underline"
                    onClick={() => patchSurface({ mapDataUrl: null, presetId: 'custom' })}
                  >
                    Quitar textura
                  </button>
                )}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {TEXTURE_PRESETS.map((texture) => (
                  <TextureSwatch
                    key={texture.id}
                    id={texture.id}
                    name={texture.name}
                    active={activeTextureId === texture.id}
                    onSelect={() => applyTexture(texture.id, texture.name)}
                  />
                ))}
              </div>
              <p className="text-[9px] leading-relaxed text-faint">
                La textura se aplica a la superficie seleccionada ({surfaceLabel}). Ajusta su repetición en
                «Textura de superficie» o cárgala desde tu equipo.
              </p>
            </div>
          </PanelSection>

          <PanelSection title={`Estilos rápidos · ${TEXT_STYLE_PRESETS.length}`} icon={<Sparkles size={12} />} defaultOpen>
            <div className="space-y-1.5">
              <div className="grid max-h-[356px] grid-cols-2 gap-1.5 overflow-y-auto scroll-thin pr-1">
                {TEXT_STYLE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.tagline}
                    onClick={() => applyStyle(preset)}
                    className="group rounded-md border border-line bg-panel2 p-1.5 text-left transition-colors hover:border-accent/55 hover:bg-elevated"
                  >
                    <span
                      className="mb-1.5 block h-8 w-full rounded border border-black/30"
                      style={{
                        background: `radial-gradient(circle at 28% 22%, #ffffff 0%, ${preset.swatch[1]} 34%, ${preset.swatch[1]} 52%, ${preset.swatch[2]} 100%)`,
                        boxShadow: 'inset -2px -3px 7px rgba(0,0,0,0.35)',
                      }}
                    />
                    <span className="block truncate text-[10.5px] font-medium text-fg">{preset.name}</span>
                    <span className="mt-0.5 block truncate text-[8.5px] text-faint">{preset.tagline}</span>
                  </button>
                ))}
              </div>
              <p className="text-[9px] text-faint">Desliza la lista para ver todos los estilos rápidos.</p>
            </div>
          </PanelSection>

          <PanelSection title={`Plantillas · ${TEXT_TEMPLATES.length}`} icon={<LayoutTemplate size={12} />}>
            <TemplateGrid onPick={applyTemplate} />
          </PanelSection>

          <div className="px-3 pb-4 pt-1">
            <div className="flex items-start gap-2 rounded-md border border-line bg-panel2 px-2.5 py-2 text-[9.5px] leading-relaxed text-muted">
              <Wand2 size={12} className="mt-[1px] shrink-0 text-accent2" />
              <span>
                Las letras se exportan como PNG, GLB, GLTF, OBJ y vídeo desde el centro de exportación. Los ajustes
                de luz, cámara, animación y fondo siguen funcionando igual.
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
