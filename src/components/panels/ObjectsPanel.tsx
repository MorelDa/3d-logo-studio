import { Box, Eye, EyeOff, Image as ImageIcon, Plus, RefreshCw, Trash2, Upload } from 'lucide-react';
import type { LogoShape, SourceData } from '../../types';
import { useStudio } from '../../store/studioStore';
import { Button, EmptyHint, Field, IconButton, PanelSection, Segmented, Slider, Toggle } from '../ui';
import { sourceSummary } from '../../lib/importer';

function SourceThumb({ source, size = 64 }: { source: SourceData; size?: number }) {
  return (
    <div
      className="checkerboard shrink-0 overflow-hidden rounded-md border border-line-2"
      style={{ width: size, height: size }}
    >
      <img src={source.dataUrl} alt={source.name} className="h-full w-full object-contain" draggable={false} />
    </div>
  );
}

function ShapeRow({
  shape,
  target,
  index,
}: {
  shape: LogoShape;
  target: 'front' | 'back';
  index: number;
}) {
  const updateShape = useStudio((state) => state.updateShape);
  const deleteShape = useStudio((state) => state.deleteShape);
  const visibleContours = shape.contours.reduce((sum, contour) => sum + contour.length, 0);
  return (
    <div className="group flex items-center gap-1.5 rounded-md border border-transparent px-1 py-1 hover:border-line hover:bg-panel2">
      <div className="relative h-5 w-5 shrink-0 overflow-hidden rounded border border-line-2">
        <input
          type="color"
          aria-label={`Color de la forma ${index + 1}`}
          value={/^#[0-9a-f]{6}$/i.test(shape.color) ? shape.color : '#d9b66b'}
          onChange={(event) => updateShape(target, shape.id, { color: event.target.value })}
          className="absolute -left-1 -top-1 h-8 w-8 cursor-pointer border-0 bg-transparent p-0"
        />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[10.5px] text-fg/90">Forma {index + 1}</span>
          {shape.contours.length > 1 && (
            <span className="chip chip-neutral !h-[14px] !px-1 !text-[8px]">{shape.contours.length - 1} hueco(s)</span>
          )}
        </div>
        <div className="truncate font-mono text-[9px] text-faint">
          {shape.contours[0]?.length ?? 0} nodos · {visibleContours} pts
        </div>
      </div>
      <IconButton
        size={22}
        title={shape.visible ? 'Ocultar forma' : 'Mostrar forma'}
        icon={shape.visible ? <Eye size={12} /> : <EyeOff size={12} />}
        onClick={() => updateShape(target, shape.id, { visible: !shape.visible })}
      />
      <IconButton
        size={22}
        title="Eliminar forma"
        icon={<Trash2 size={12} />}
        onClick={() => deleteShape(target, shape.id)}
      />
    </div>
  );
}

export function ObjectsPanel() {
  const project = useStudio((state) => state.project);
  const update = useStudio((state) => state.update);
  const setDialog = useStudio((state) => state.setDialog);
  const setImportTarget = useStudio((state) => state.setImportTarget);
  const removeSource = useStudio((state) => state.removeSource);
  const source = project.sources.front;
  const backSource = project.sources.back;
  const { twoFace } = project;

  const openImport = (target: 'front' | 'back') => {
    setImportTarget(target);
    setDialog('import');
  };

  return (
    <div>
      <PanelSection title="Logotipo frontal" icon={<Box size={12} />}>
        {source ? (
          <div className="space-y-2.5">
            <div className="flex items-start gap-2.5">
              <SourceThumb source={source} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11.5px] font-medium text-fg" title={source.name}>
                  {source.name}
                </p>
                <p className="mt-0.5 text-[10px] text-muted">{sourceSummary(source)}</p>
                <p className="mt-0.5 font-mono text-[9px] uppercase tracking-wide text-faint">
                  {source.kind === 'svg' ? 'Vector SVG' : source.mime.replace('image/', '').toUpperCase()} ·{' '}
                  {source.width}×{source.height}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                className="flex-1"
                variant="outline"
                icon={<RefreshCw size={12} />}
                onClick={() => openImport('front')}
              >
                Reemplazar
              </Button>
              <Button
                variant="ghost"
                icon={<Trash2 size={12} />}
                title="Quitar logotipo frontal"
                onClick={() => removeSource('front')}
              >
                Quitar
              </Button>
            </div>
            {source.palette.length > 0 && (
              <div>
                <span className="mb-1 block text-[10px] text-muted">Paleta detectada</span>
                <div className="flex flex-wrap gap-1">
                  {source.palette.map((color, index) => (
                    <span
                      key={`${color}-${index}`}
                      className="h-4 w-4 rounded-sm border border-black/40 shadow-sm"
                      style={{ background: color }}
                      title={color}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-md border border-dashed border-line-2 px-3 py-4 text-center">
            <ImageIcon size={20} className="mx-auto mb-1.5 text-faint" />
            <p className="text-[11px] text-muted">Aún no hay ningún logotipo.</p>
            <p className="mt-0.5 text-[10px] text-faint">PNG, JPG, WEBP o SVG · se procesa en tu navegador.</p>
            <Button
              className="mt-2.5"
              variant="accent"
              icon={<Upload size={12} />}
              onClick={() => openImport('front')}
            >
              Importar logotipo
            </Button>
          </div>
        )}
      </PanelSection>

      <PanelSection title="Cara trasera (dos caras)" icon={<Box size={12} />}>
        <div className="space-y-2.5">
          <Toggle
            checked={twoFace.enabled}
            onChange={(enabled) =>
              update('two-face-toggle', (draft) => {
                draft.twoFace.enabled = enabled;
              })
            }
            label="Activar dorso 3D"
            hint="Añade una placa sólida detrás con su propio material y diseño opcional."
          />
          {twoFace.enabled && (
            <>
              <Toggle
                checked={twoFace.useDifferentBack}
                onChange={(useDifferentBack) =>
                  update('two-face-different', (draft) => {
                    draft.twoFace.useDifferentBack = useDifferentBack;
                  })
                }
                label="Diseño trasero distinto"
              />
              {twoFace.useDifferentBack ? (
                backSource ? (
                  <div className="flex items-start gap-2.5 rounded-md border border-line bg-panel2 p-2">
                    <SourceThumb source={backSource} size={46} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[10.5px] font-medium text-fg">{backSource.name}</p>
                      <p className="text-[9.5px] text-muted">{sourceSummary(backSource)}</p>
                      <div className="mt-1 flex gap-1">
                        <button
                          type="button"
                          className="btn btn-outline !h-6 !px-2 !text-[10px]"
                          onClick={() => openImport('back')}
                        >
                          Reemplazar
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost !h-6 !px-2 !text-[10px]"
                          onClick={() => removeSource('back')}
                        >
                          Quitar
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-md border border-dashed border-line-2 p-3 text-center">
                    <p className="text-[10.5px] text-muted">Importa un diseño para la cara trasera.</p>
                    <Button
                      className="mt-2"
                      variant="outline"
                      icon={<Plus size={12} />}
                      onClick={() => openImport('back')}
                    >
                      Importar dorso
                    </Button>
                  </div>
                )
              ) : (
                <EmptyHint>
                  Se reutiliza el diseño frontal en la cara trasera. Activa «Diseño trasero distinto» para importar
                  otro logotipo.
                </EmptyHint>
              )}
              <Toggle
                checked={twoFace.mirror}
                onChange={(mirror) =>
                  update('two-face-mirror', (draft) => {
                    draft.twoFace.mirror = mirror;
                  })
                }
                label="Espejar dorso horizontalmente"
              />
              <Slider
                label="Rotación extra del dorso"
                value={twoFace.rotation}
                min={-180}
                max={180}
                step={1}
                unit="°"
                onChange={(rotation) =>
                  update(
                    'two-face-rotation',
                    (draft) => {
                      draft.twoFace.rotation = rotation;
                    },
                    { coalesce: true },
                  )
                }
                defaultValue={0}
              />
              <p className="text-[9.5px] leading-relaxed text-faint">
                La placa trasera se coloca detrás del cuerpo frontal y gira 180° de forma automática.
              </p>
            </>
          )}
        </div>
      </PanelSection>

      <PanelSection title="Formas del logotipo" icon={<Box size={12} />}>
        {!source ? (
          <EmptyHint>Importa un logotipo para ver y editar sus formas y huecos.</EmptyHint>
        ) : source.shapes.length === 0 ? (
          <EmptyHint>No quedan formas. Vuelve a importar el logotipo o pulsa «Reemplazar».</EmptyHint>
        ) : (
          <div className="space-y-0.5">
            {source.shapes.map((shape, index) => (
              <ShapeRow key={shape.id} shape={shape} target="front" index={index} />
            ))}
          </div>
        )}
        {twoFace.enabled && twoFace.useDifferentBack && backSource && (
          <div className="mt-3">
            <p className="mb-1 text-[9.5px] font-semibold uppercase tracking-[0.09em] text-faint">
              Formas del dorso
            </p>
            <div className="space-y-0.5">
              {backSource.shapes.map((shape, index) => (
                <ShapeRow key={shape.id} shape={shape} target="back" index={index} />
              ))}
            </div>
          </div>
        )}
      </PanelSection>
    </div>
  );
}
