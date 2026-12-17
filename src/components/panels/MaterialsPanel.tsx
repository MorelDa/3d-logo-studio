import { Palette } from 'lucide-react';
import type { MaterialSettings } from '../../types';
import { useStudio } from '../../store/studioStore';
import { MaterialControls, type MaterialPatch } from './MaterialControls';
import { PanelSection, Toggle } from '../ui';
import { MATERIAL_PRESETS, applyMaterialPreset } from '../../lib/materials';
import { isLight } from '../../lib/color';

export function MaterialSwatches({
  settings,
  onApply,
}: {
  settings: MaterialSettings;
  onApply: (presetId: string) => void;
}) {
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {MATERIAL_PRESETS.map((preset) => {
        const active = settings.presetId === preset.id;
        const swatchColor = preset.settings.color ?? preset.swatch;
        return (
          <button
            key={preset.id}
            type="button"
            title={`${preset.name} · ${preset.category}`}
            onClick={() => onApply(preset.id)}
            className={`group flex flex-col items-center gap-1 rounded-md border px-1 pb-1.5 pt-2 transition-colors ${
              active
                ? 'border-accent/70 bg-accent/10'
                : 'border-line bg-panel2 hover:border-line-2 hover:bg-elevated'
            }`}
          >
            <span
              className="material-orb h-7 w-7 rounded-full border border-black/40"
              style={{
                background: `radial-gradient(circle at 32% 28%, #ffffff 0%, ${swatchColor} 38%, ${swatchColor} 58%, rgba(0,0,0,0.55) 100%)`,
                boxShadow: `inset -2px -3px 6px rgba(0,0,0,0.35), 0 2px 6px rgba(0,0,0,0.35)`,
              }}
            />
            <span
              className={`w-full truncate text-center text-[9px] leading-tight ${
                active ? 'text-accent2' : 'text-muted group-hover:text-fg'
              }`}
            >
              {preset.name}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function MaterialsPanel() {
  const project = useStudio((state) => state.project);
  const update = useStudio((state) => state.update);
  const { material, twoFace, sources } = project;

  const patchFront = (patch: MaterialPatch) => {
    update(
      `material-front-${Object.keys(patch).join('-')}`,
      (draft) => {
        Object.assign(draft.material, patch);
        if (!('useSourceColors' in patch)) draft.material.presetId = 'custom';
      },
      { coalesce: true },
    );
  };

  const applyFrontPreset = (presetId: string) => {
    const preset = MATERIAL_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    update('material-front-preset', (draft) => {
      draft.material = applyMaterialPreset(draft.material, preset);
    });
  };

  const patchBack = (patch: MaterialPatch) => {
    update(
      `material-back-${Object.keys(patch).join('-')}`,
      (draft) => {
        Object.assign(draft.twoFace.material, patch);
        if (!('useSourceColors' in patch)) draft.twoFace.material.presetId = 'custom';
      },
      { coalesce: true },
    );
  };

  const applyBackPreset = (presetId: string) => {
    const preset = MATERIAL_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    update('material-back-preset', (draft) => {
      draft.twoFace.material = applyMaterialPreset(draft.twoFace.material, preset);
    });
  };

  const frontSwatchForOrb = material.useSourceColors ? sources.front?.palette[0] ?? material.color : material.color;

  return (
    <div>
      <PanelSection title="Material frontal" icon={<Palette size={12} />}>
        <div className="space-y-3">
          <div className="flex items-center gap-2.5 rounded-md border border-line bg-panel2 p-2">
            <span
              className="material-orb h-9 w-9 shrink-0 rounded-full border border-black/40"
              style={{
                background: `radial-gradient(circle at 32% 28%, #ffffff 0%, ${frontSwatchForOrb} 36%, ${frontSwatchForOrb} 58%, rgba(0,0,0,0.6) 100%)`,
                boxShadow: 'inset -2px -3px 7px rgba(0,0,0,0.4), 0 3px 8px rgba(0,0,0,0.4)',
              }}
            />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium text-fg">
                {MATERIAL_PRESETS.find((p) => p.id === material.presetId)?.name ?? 'Personalizado'}
              </p>
              <p className="truncate text-[9.5px] text-muted">
                {material.useSourceColors
                  ? 'Colores originales del logotipo'
                  : `${material.metalness.toFixed(2)} metal · ${material.roughness.toFixed(2)} rug.`}
              </p>
            </div>
            <span
              className={`h-5 w-5 rounded border border-black/40 ${isLight(material.color) ? '' : ''}`}
              style={{ background: material.color }}
              title={material.color}
            />
          </div>

          <MaterialSwatches settings={material} onApply={applyFrontPreset} />

          <div className="divider" />
          <MaterialControls
            settings={material}
            onPatch={patchFront}
            showSourceColors={!!sources.front}
          />
          {material.useSourceColors && sources.front && (
            <p className="rounded border border-accent/20 bg-accent/5 px-2 py-1.5 text-[9.5px] leading-relaxed text-muted">
              Las propiedades metálicas, rugosidad y transmisión se aplican a cada color muestreado del logotipo.
            </p>
          )}
        </div>
      </PanelSection>

      <PanelSection title="Material de la cara trasera" icon={<Palette size={12} />} defaultOpen={twoFace.enabled}>
        {!twoFace.enabled ? (
          <p className="text-[10.5px] leading-relaxed text-muted">
            Activa «Cara trasera (dos caras)» en la pestaña Objetos para dar al dorso su propio material.
          </p>
        ) : (
          <div className="space-y-3">
            <MaterialSwatches settings={twoFace.material} onApply={applyBackPreset} />
            <Toggle
              checked={twoFace.material.useSourceColors}
              onChange={(useSourceColors) => patchBack({ useSourceColors })}
              label="Usar colores del diseño trasero"
            />
            <MaterialControls
              settings={twoFace.material}
              onPatch={patchBack}
              showSourceColors={!!(sources.back ?? sources.front)}
              compact
            />
          </div>
        )}
      </PanelSection>
    </div>
  );
}
