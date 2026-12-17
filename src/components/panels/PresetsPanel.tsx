import { useRef } from 'react';
import {
  Camera,
  Image as ImageIcon,
  Lightbulb,
  Palette,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { BackgroundSettings } from '../../types';
import { useStudio } from '../../store/studioStore';
import { Button, ColorField, Field, IconButton, PanelSection, Row, Segmented } from '../ui';
import { LOOK_PRESETS, LIGHTING_PRESETS, applyLightingPreset, buildLookPatch } from '../../lib/presets';
import { MATERIAL_PRESETS } from '../../lib/materials';
import { viewport, type ViewPreset } from '../../lib/viewportBridge';
import { fileToDataUrl } from '../../lib/utils';
import { isLight, mixHex } from '../../lib/color';

const VIEWS: { value: ViewPreset; label: string }[] = [
  { value: 'perspective', label: 'Perspectiva' },
  { value: 'front', label: 'Frontal' },
  { value: 'back', label: 'Trasera' },
  { value: 'left', label: 'Izquierda' },
  { value: 'right', label: 'Derecha' },
  { value: 'top', label: 'Superior' },
  { value: 'bottom', label: 'Inferior' },
];

export function PresetsPanel() {
  const project = useStudio((state) => state.project);
  const update = useStudio((state) => state.update);
  const pushToast = useStudio((state) => state.pushToast);
  const fileRef = useRef<HTMLInputElement>(null);
  const background = project.lighting.background;

  const applyLook = (lookId: string) => {
    const look = LOOK_PRESETS.find((item) => item.id === lookId);
    if (!look) return;
    const patch = buildLookPatch(look, project.material);
    update('apply-look', (draft) => {
      draft.material = patch.material;
      draft.lighting = patch.lighting;
      draft.geometry = patch.geometry;
    });
    pushToast(`Estilo aplicado: ${look.name}`, 'success');
  };

  const applyLighting = (presetId: string) => {
    const preset = LIGHTING_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    update('apply-lighting', (draft) => {
      draft.lighting = applyLightingPreset(draft.lighting, preset);
    });
  };

  const patchBackground = (patch: Partial<BackgroundSettings>) => {
    update(
      `background-${Object.keys(patch).join('-')}`,
      (draft) => {
        Object.assign(draft.lighting.background, patch);
      },
      { coalesce: true },
    );
  };

  const setView = (view: ViewPreset) => {
    if (!viewport.setView) {
      pushToast('El visor 3D aún no está listo.', 'warning');
      return;
    }
    viewport.setView(view);
  };

  return (
    <div>
      <PanelSection title="Estilos de acabado" icon={<Sparkles size={12} />}>
        <div className="space-y-1.5">
          {LOOK_PRESETS.map((look) => {
            const active =
              project.material.presetId === look.materialId && project.lighting.presetId === look.lightingId;
            const swatch = MATERIAL_PRESETS.find((preset) => preset.id === look.materialId)?.swatch ?? '#c9a35c';
            const bg = look.background;
            return (
              <button
                key={look.id}
                type="button"
                onClick={() => applyLook(look.id)}
                className={`flex w-full items-center gap-2.5 rounded-md border p-2 text-left transition-colors ${
                  active
                    ? 'border-accent/55 bg-accent/8'
                    : 'border-line bg-panel2 hover:border-line-2 hover:bg-elevated'
                }`}
              >
                <span
                  className="relative flex h-10 w-12 shrink-0 items-center justify-center overflow-hidden rounded border border-black/50"
                  style={{
                    background: `radial-gradient(circle at 50% 45%, ${mixHex(bg, swatch, 0.35)} 0%, ${bg} 72%)`,
                  }}
                >
                  <span
                    className="material-orb block h-5 w-5 rounded-full border border-black/40"
                    style={{
                      background: `radial-gradient(circle at 32% 28%, #fff 0%, ${swatch} 40%, ${mixHex(swatch, '#000000', 0.55)} 100%)`,
                    }}
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-[11px] font-medium text-fg">{look.name}</span>
                    {isLight(bg) && <span className="chip chip-neutral !h-[14px] !px-1 !text-[8px]">claro</span>}
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-[9.5px] leading-snug text-muted">
                    {look.description}
                  </span>
                </span>
              </button>
            );
          })}
          <p className="text-[9.5px] leading-relaxed text-faint">
            Aplica material, iluminación, fondo y bisel a la vez. El logotipo y su animación no se modifican.
          </p>
        </div>
      </PanelSection>

      <PanelSection title="Iluminación" icon={<Lightbulb size={12} />}>
        <div className="grid grid-cols-1 gap-1">
          {LIGHTING_PRESETS.map((preset) => {
            const active = project.lighting.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                title={preset.description}
                onClick={() => applyLighting(preset.id)}
                className={`flex items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-left transition-colors ${
                  active
                    ? 'border-accent/55 bg-accent/8'
                    : 'border-line bg-panel2 hover:border-line-2 hover:bg-elevated'
                }`}
              >
                <span className="min-w-0">
                  <span className={`block text-[10.5px] font-medium ${active ? 'text-accent2' : 'text-fg/90'}`}>
                    {preset.name}
                  </span>
                  <span className="block truncate text-[9px] text-faint">{preset.description}</span>
                </span>
                <span className="shrink-0 font-mono text-[8.5px] text-faint">
                  {preset.values.key.toFixed(1)}×
                </span>
              </button>
            );
          })}
        </div>
      </PanelSection>

      <PanelSection title="Fondo del visor" icon={<ImageIcon size={12} />}>
        <div className="space-y-2.5">
          <Segmented
            value={background.mode}
            onChange={(mode) => patchBackground({ mode })}
            options={[
              { value: 'transparent', label: 'Transparente' },
              { value: 'color', label: 'Color' },
              { value: 'image', label: 'Imagen' },
            ]}
            size="sm"
          />
          {background.mode === 'transparent' && (
            <p className="text-[9.5px] leading-relaxed text-muted">
              El visor muestra un damero para indicar transparencia. Los formatos con alfa conservarán el fondo
              transparente.
            </p>
          )}
          {background.mode === 'color' && (
            <Field label="Color de fondo">
              <ColorField value={background.color} onChange={(color) => patchBackground({ color })} />
            </Field>
          )}
          {background.mode === 'image' && (
            <div className="space-y-2">
              {background.imageDataUrl ? (
                <div className="relative overflow-hidden rounded-md border border-line-2">
                  <img
                    src={background.imageDataUrl}
                    alt="Fondo"
                    className="h-20 w-full object-cover"
                    draggable={false}
                  />
                  <div className="absolute right-1 top-1">
                    <IconButton
                      size={22}
                      title="Quitar imagen de fondo"
                      icon={<Trash2 size={11} />}
                      onClick={() => patchBackground({ imageDataUrl: null })}
                      className="!bg-black/60"
                    />
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-line-2 py-3 text-[10.5px] text-muted hover:border-accent/50 hover:text-fg"
                >
                  <Upload size={12} /> Subir imagen de fondo
                </button>
              )}
              {background.imageDataUrl && (
                <Button variant="outline" className="w-full" icon={<Upload size={12} />} onClick={() => fileRef.current?.click()}>
                  Cambiar imagen
                </Button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (!file) return;
                  try {
                    const dataUrl = await fileToDataUrl(file);
                    patchBackground({ imageDataUrl: dataUrl });
                    pushToast('Imagen de fondo cargada', 'success');
                  } catch {
                    pushToast('No se pudo leer la imagen de fondo', 'error');
                  }
                }}
              />
              {!background.imageDataUrl && (
                <p className="text-[9.5px] text-faint">Mientras no haya imagen se usará el color de fondo.</p>
              )}
            </div>
          )}
        </div>
      </PanelSection>

      <PanelSection title="Cámara" icon={<Camera size={12} />}>
        <div className="grid grid-cols-2 gap-1">
          {VIEWS.map((view) => (
            <button
              key={view.value}
              type="button"
              onClick={() => setView(view.value)}
              className="h-7 rounded-md border border-line bg-panel2 text-[10px] text-muted transition-colors hover:border-accent/50 hover:text-fg"
            >
              {view.label}
            </button>
          ))}
        </div>
        <Row className="mt-2">
          <Button
            variant="outline"
            className="w-full"
            icon={<RotateCcw size={12} />}
            onClick={() => viewport.resetView?.()}
          >
            Restablecer cámara
          </Button>
        </Row>
        <Row className="mt-2 items-center">
          <Palette size={12} className="text-faint" />
          <span className="text-[9.5px] text-faint">
            Arrastra en el visor para orbitar; rueda para acercar; clic derecho para desplazar.
          </span>
        </Row>
      </PanelSection>
    </div>
  );
}
