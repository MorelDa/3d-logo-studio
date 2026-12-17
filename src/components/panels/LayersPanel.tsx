import {
  Box,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  Sun,
  Grid3x3,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useStudio } from '../../store/studioStore';
import { EmptyHint, PanelSection } from '../ui';

function LayerRow({
  icon,
  label,
  meta,
  depth = 0,
  visible,
  onToggle,
  muted,
}: {
  icon?: ReactNode;
  label: string;
  meta?: string;
  depth?: number;
  visible?: boolean;
  onToggle?: () => void;
  muted?: boolean;
}) {
  return (
    <div
      className={`group flex h-7 items-center gap-1.5 rounded px-1.5 hover:bg-panel2 ${muted ? 'opacity-45' : ''}`}
      style={{ paddingLeft: 6 + depth * 14 }}
    >
      {icon && <span className="shrink-0 text-faint">{icon}</span>}
      <span className="min-w-0 flex-1 truncate text-[10.5px] text-fg/90">{label}</span>
      {meta && <span className="shrink-0 font-mono text-[9px] text-faint">{meta}</span>}
      {onToggle && (
        <button
          type="button"
          title={visible ? 'Ocultar capa' : 'Mostrar capa'}
          aria-label={visible ? 'Ocultar capa' : 'Mostrar capa'}
          onClick={onToggle}
          className="icon-btn !h-5 !w-5 shrink-0"
        >
          {visible ? <Eye size={12} /> : <EyeOff size={12} />}
        </button>
      )}
    </div>
  );
}

export function LayersPanel() {
  const project = useStudio((state) => state.project);
  const update = useStudio((state) => state.update);
  const updateShape = useStudio((state) => state.updateShape);
  const front = project.sources.front;
  const back = project.sources.back;
  const { visibility, twoFace, lighting, animation } = project;
  const usesBackSource = twoFace.useDifferentBack && back;

  return (
    <div>
      <PanelSection title="Árbol de escena" icon={<Layers size={12} />}>
        <div className="space-y-0.5">
          <LayerRow icon={<Layers size={12} />} label="Escena 3D" meta="raíz" />

          <LayerRow
            icon={<Box size={12} />}
            label="Logotipo frontal"
            meta={front ? `${front.shapes.length} formas` : 'vacío'}
            depth={1}
            visible={visibility.front}
            onToggle={() =>
              update('layer-front', (draft) => {
                draft.visibility.front = !draft.visibility.front;
              })
            }
            muted={!front}
          />
          {front?.shapes.map((shape, index) => (
            <LayerRow
              key={shape.id}
              depth={2}
              label={`Forma ${index + 1}`}
              meta={`${shape.contours.length} cont.`}
              icon={
                <span
                  className="block h-2.5 w-2.5 rounded-sm border border-black/40"
                  style={{ background: shape.color }}
                />
              }
              visible={shape.visible}
              onToggle={() => updateShape('front', shape.id, { visible: !shape.visible })}
              muted={!shape.visible}
            />
          ))}

          <LayerRow
            icon={<Box size={12} />}
            label="Cara trasera"
            meta={twoFace.enabled ? (usesBackSource ? 'diseño propio' : 'espejo frontal') : 'desactivada'}
            depth={1}
            visible={twoFace.enabled && visibility.back}
            onToggle={
              twoFace.enabled
                ? () =>
                    update('layer-back', (draft) => {
                      draft.visibility.back = !draft.visibility.back;
                    })
                : undefined
            }
            muted={!twoFace.enabled}
          />
          {twoFace.enabled &&
            usesBackSource &&
            back.shapes.map((shape, index) => (
              <LayerRow
                key={shape.id}
                depth={2}
                label={`Dorso ${index + 1}`}
                meta={`${shape.contours.length} cont.`}
                icon={
                  <span
                    className="block h-2.5 w-2.5 rounded-sm border border-black/40"
                    style={{ background: shape.color }}
                  />
                }
                visible={shape.visible}
                onToggle={() => updateShape('back', shape.id, { visible: !shape.visible })}
                muted={!shape.visible || !visibility.back}
              />
            ))}

          <div className="my-1.5 h-px bg-line" />

          <LayerRow
            icon={<Sun size={12} />}
            label="Sombra proyectada"
            meta={lighting.shadows ? 'activa' : 'off'}
            depth={1}
            visible={lighting.shadows && visibility.shadow}
            onToggle={() => {
              const next = !(lighting.shadows && visibility.shadow);
              update('layer-shadow', (draft) => {
                draft.lighting.shadows = next;
                draft.visibility.shadow = next;
              });
            }}
          />
          <LayerRow
            icon={<Grid3x3 size={12} />}
            label="Rejilla y suelo"
            meta={lighting.grid ? 'visible' : 'off'}
            depth={1}
            visible={lighting.grid}
            onToggle={() =>
              update('layer-grid', (draft) => {
                draft.lighting.grid = !draft.lighting.grid;
              })
            }
          />
          <LayerRow
            icon={<ImageIcon size={12} />}
            label="Fondo"
            meta={
              lighting.background.mode === 'transparent'
                ? 'transparente'
                : lighting.background.mode === 'image'
                  ? 'imagen'
                  : lighting.background.color
            }
            depth={1}
          />
          <LayerRow
            icon={<Lightbulb size={12} />}
            label="Iluminación"
            meta={lighting.presetId}
            depth={1}
          />
          <LayerRow
            icon={<Film size={12} />}
            label="Animación"
            meta={`${animation.tracks.length} pistas`}
            depth={1}
          />
        </div>
      </PanelSection>

      <PanelSection title="Visibilidad rápida" icon={<Eye size={12} />}>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              ['front', 'Frente', visibility.front],
              ['back', 'Dorso', visibility.back],
              ['shadow', 'Sombra', visibility.shadow && lighting.shadows],
            ] as const
          ).map(([key, label, value]) => (
            <button
              key={key}
              type="button"
              disabled={key === 'back' && !twoFace.enabled}
              onClick={() => {
                update(`quick-layer-${key}`, (draft) => {
                  if (key === 'shadow') {
                    const next = !(draft.lighting.shadows && draft.visibility.shadow);
                    draft.lighting.shadows = next;
                    draft.visibility.shadow = next;
                  } else {
                    draft.visibility[key] = !draft.visibility[key];
                  }
                });
              }}
              className={`flex h-8 items-center justify-center gap-1.5 rounded-md border text-[10px] transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                value
                  ? 'border-accent/45 bg-accent/10 text-accent2'
                  : 'border-line bg-panel2 text-muted hover:border-line-2'
              }`}
            >
              {value ? <Eye size={11} /> : <EyeOff size={11} />}
              {label}
            </button>
          ))}
        </div>
      </PanelSection>

      <PanelSection title="Organización" icon={<Layers size={12} />} defaultOpen={false}>
        {front ? (
          <div className="space-y-1.5 text-[10px] text-muted">
            <div className="flex justify-between gap-2">
              <span>Contornos frontales</span>
              <span className="font-mono text-fg/90">
                {front.shapes.reduce((sum, shape) => sum + shape.contours.length, 0)}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Nodos totales</span>
              <span className="font-mono text-fg/90">
                {front.shapes.reduce(
                  (sum, shape) => sum + shape.contours.reduce((s, contour) => s + contour.length, 0),
                  0,
                )}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Colores únicos</span>
              <span className="font-mono text-fg/90">
                {new Set(front.shapes.map((shape) => shape.color.toLowerCase())).size}
              </span>
            </div>
          </div>
        ) : (
          <EmptyHint>Sin logotipo frontal todavía.</EmptyHint>
        )}
      </PanelSection>
    </div>
  );
}
