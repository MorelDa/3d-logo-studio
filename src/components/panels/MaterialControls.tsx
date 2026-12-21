import { useRef } from 'react';
import { Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import type { MaterialSettings } from '../../types';
import { ColorField, Field, Row, Slider, Toggle } from '../ui';
import { fileToDataUrl } from '../../lib/utils';
import { COLOR_PALETTE } from '../../lib/colorPalette';

export type MaterialPatch = Partial<MaterialSettings>;

export function MaterialControls({
  settings,
  onPatch,
  showSourceColors = false,
  compact = false,
}: {
  settings: MaterialSettings;
  onPatch: (patch: MaterialPatch) => void;
  showSourceColors?: boolean;
  compact?: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);

  const uploadTexture = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      onPatch({ mapDataUrl: dataUrl });
    } catch {
      /* the parent surfaces errors through toasts when relevant */
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-2">
        <ColorField label="Color" value={settings.color} onChange={(color) => onPatch({ color })} />
        <Field label="Emisivo">
          <div className="flex items-center gap-1.5">
            <ColorField value={settings.emissive} onChange={(emissive) => onPatch({ emissive })} compact />
            <div className="min-w-0 flex-1">
              <Slider
                label="Intensidad"
                value={settings.emissiveIntensity}
                min={0}
                max={3}
                step={0.01}
                onChange={(emissiveIntensity) => onPatch({ emissiveIntensity })}
                defaultValue={0}
              />
            </div>
          </div>
        </Field>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="text-[10px] font-medium text-muted">Paleta de colores</span>
          <span className="font-mono text-[9px] text-faint">
            {COLOR_PALETTE.length} colores · {settings.color.toUpperCase()}
          </span>
        </div>
        <div className="grid max-h-[142px] grid-cols-8 gap-1 overflow-y-auto scroll-thin pr-0.5">
          {COLOR_PALETTE.map((entry) => {
            const active = settings.color.toLowerCase() === entry.hex.toLowerCase();
            return (
              <button
                key={`${entry.group}-${entry.name}`}
                type="button"
                title={`${entry.name} · ${entry.hex.toUpperCase()} (${entry.group})`}
                aria-label={`Color ${entry.name}`}
                aria-pressed={active}
                onClick={() => onPatch({ color: entry.hex })}
                className={`h-[22px] w-full rounded border transition-transform hover:scale-105 ${
                  active
                    ? 'border-white ring-2 ring-accent/70'
                    : 'border-black/50 hover:border-white/70'
                }`}
                style={{ background: entry.hex }}
              />
            );
          })}
        </div>
      </div>

      <Slider
        label="Metalicidad"
        value={settings.metalness}
        min={0}
        max={1}
        step={0.01}
        onChange={(metalness) => onPatch({ metalness })}
        defaultValue={0.9}
      />
      <Slider
        label="Rugosidad"
        value={settings.roughness}
        min={0}
        max={1}
        step={0.01}
        onChange={(roughness) => onPatch({ roughness })}
        defaultValue={0.25}
      />
      <Slider
        label="Opacidad"
        value={settings.opacity}
        min={0}
        max={1}
        step={0.01}
        onChange={(opacity) => onPatch({ opacity })}
        defaultValue={1}
      />
      <Slider
        label="Intensidad de entorno"
        value={settings.envMapIntensity}
        min={0}
        max={3}
        step={0.01}
        onChange={(envMapIntensity) => onPatch({ envMapIntensity })}
        defaultValue={1.25}
      />

      {!compact && (
        <>
          <div className="divider" />
          <p className="text-[9.5px] font-semibold uppercase tracking-[0.09em] text-faint">Recubrimiento</p>
          <Slider
            label="Clearcoat"
            value={settings.clearcoat}
            min={0}
            max={1}
            step={0.01}
            onChange={(clearcoat) => onPatch({ clearcoat })}
            defaultValue={0.25}
          />
          <Slider
            label="Rugosidad clearcoat"
            value={settings.clearcoatRoughness}
            min={0}
            max={1}
            step={0.01}
            onChange={(clearcoatRoughness) => onPatch({ clearcoatRoughness })}
            defaultValue={0.2}
          />
          <Slider
            label="Reflectividad"
            value={settings.reflectivity}
            min={0}
            max={1}
            step={0.01}
            onChange={(reflectivity) => onPatch({ reflectivity })}
            defaultValue={0.5}
          />

          <div className="divider" />
          <p className="text-[9.5px] font-semibold uppercase tracking-[0.09em] text-faint">Transmisión</p>
          <Slider
            label="Transmisión"
            value={settings.transmission}
            min={0}
            max={1}
            step={0.01}
            onChange={(transmission) => onPatch({ transmission })}
            defaultValue={0}
          />
          <Row>
            <Slider
              label="Espesor"
              value={settings.thickness}
              min={0}
              max={3}
              step={0.01}
              onChange={(thickness) => onPatch({ thickness })}
              defaultValue={0.5}
            />
            <Slider
              label="IOR"
              value={settings.ior}
              min={1}
              max={2.3}
              step={0.01}
              onChange={(ior) => onPatch({ ior })}
              defaultValue={1.5}
            />
          </Row>
        </>
      )}

      <div className="divider" />
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10.5px] font-medium text-muted">Textura de superficie</span>
          {settings.mapDataUrl && (
            <button
              type="button"
              className="icon-btn"
              title="Quitar textura"
              style={{ width: 22, height: 22 }}
              onClick={() => onPatch({ mapDataUrl: null })}
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
        {settings.mapDataUrl ? (
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 shrink-0 overflow-hidden rounded border border-line-2 bg-panel2">
              <img src={settings.mapDataUrl} alt="Textura" className="h-full w-full object-cover" />
            </div>
            <div className="min-w-0 flex-1">
              <Slider
                label="Repetición"
                value={settings.mapRepeat}
                min={0.1}
                max={8}
                step={0.05}
                onChange={(mapRepeat) => onPatch({ mapRepeat })}
                defaultValue={1}
              />
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full items-center justify-center gap-1.5 rounded border border-dashed border-line-2 py-2 text-[10.5px] text-muted transition-colors hover:border-accent/50 hover:text-fg"
          >
            <Upload size={12} />
            Cargar textura
            <ImageIcon size={11} className="text-faint" />
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(event) => {
            void uploadTexture(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1">
        <Toggle checked={settings.wireframe} onChange={(wireframe) => onPatch({ wireframe })} label="Wireframe" />
        <Toggle checked={settings.flatShading} onChange={(flatShading) => onPatch({ flatShading })} label="Sombras planas" />
      </div>
      {showSourceColors && (
        <Toggle
          checked={settings.useSourceColors}
          onChange={(useSourceColors) => onPatch({ useSourceColors })}
          label="Usar colores del logotipo"
          hint="Cada forma conserva el color muestreado de la imagen original."
        />
      )}
    </div>
  );
}
