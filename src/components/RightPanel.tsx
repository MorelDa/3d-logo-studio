import {
  Box,
  Camera,
  Download,
  Eye,
  Lightbulb,
  Move3d,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Type,
} from 'lucide-react';
import type { ExportSettings, GeometrySettings, MaterialSettings, Vec3 } from '../types';
import { useStudio } from '../store/studioStore';
import { Button, ColorField, IconButton, NumberInput, PanelSection, Row, Segmented, Select, Slider, Toggle } from './ui';
import { viewport } from '../lib/viewportBridge';
import { LIGHTING_PRESETS } from '../lib/presets';
import { MATERIAL_PRESETS, applyMaterialPreset } from '../lib/materials';

const DEG = '°';

export function RightPanel() {
  const project = useStudio((state) => state.project);
  const update = useStudio((state) => state.update);
  const setLeftTab = useStudio((state) => state.setLeftTab);
  const setDialog = useStudio((state) => state.setDialog);
  const { transform, geometry, material, twoFace, text, textMaterials, lighting, camera, visibility, exportSettings } =
    project;
  const textMode = text.enabled;
  const frontMaterial = textMode ? textMaterials.front : material;

  const patchTransform = (recipe: (draft: { position: Vec3; rotation: Vec3; scale: number }) => void) => {
    update('transform', (draft) => recipe(draft.transform), { coalesce: true });
  };

  const patchGeometry = <K extends keyof GeometrySettings>(key: K, value: GeometrySettings[K]) => {
    update(`geometry-${String(key)}`, (draft) => Object.assign(draft.geometry, { [key]: value }), { coalesce: true });
  };

  const patchMaterial = (patch: Partial<MaterialSettings>, target: 'front' | 'back' = 'front') => {
    const key = `material-${target}-${Object.keys(patch).join('-')}`;
    update(
      key,
      (draft) => {
        const settings =
          target === 'front'
            ? draft.text.enabled
              ? draft.textMaterials.front
              : draft.material
            : draft.twoFace.material;
        Object.assign(settings, patch);
        if (!('useSourceColors' in patch)) settings.presetId = 'custom';
      },
      { coalesce: true },
    );
  };

  const applyMaterial = (presetId: string, target: 'front' | 'back' = 'front') => {
    const preset = MATERIAL_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    update(`material-${target}-preset`, (draft) => {
      if (target === 'back') draft.twoFace.material = applyMaterialPreset(draft.twoFace.material, preset);
      else if (draft.text.enabled) {
        draft.textMaterials.front = applyMaterialPreset(draft.textMaterials.front, preset);
      } else draft.material = applyMaterialPreset(draft.material, preset);
    });
  };

  const patchLighting = (patch: Partial<typeof lighting>) => {
    update(`lighting-${Object.keys(patch).join('-')}`, (draft) => Object.assign(draft.lighting, patch), {
      coalesce: true,
    });
  };

  const patchCamera = (patch: Partial<typeof camera>) => {
    update(`camera-${Object.keys(patch).join('-')}`, (draft) => Object.assign(draft.camera, patch), {
      coalesce: true,
    });
  };

  const patchExport = (patch: Partial<ExportSettings>) => {
    update(`export-${Object.keys(patch).join('-')}`, (draft) => Object.assign(draft.exportSettings, patch), {
      coalesce: true,
    });
  };

  const vecField = (
    label: string,
    value: Vec3,
    step: number,
    onChange: (index: number, next: number) => void,
  ) => (
    <div>
      <span className="mb-1 block text-[10.5px] font-medium text-muted">{label}</span>
      <div className="grid grid-cols-3 gap-1.5">
        {(['X', 'Y', 'Z'] as const).map((axis, index) => (
          <NumberInput
            key={axis}
            value={value[index]}
            step={step}
            compact
            suffix={axis}
            onChange={(next) => onChange(index, next)}
          />
        ))}
      </div>
    </div>
  );

  return (
    <aside className="flex w-[296px] shrink-0 flex-col border-l border-line bg-panel">
      <div className="panel-heading shrink-0">
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={13} className="text-accent" />
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted">Propiedades</span>
        </div>
        <span className="max-w-[150px] truncate font-mono text-[9px] text-faint" title={project.name}>
          {project.name}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto scroll-thin">
        {textMode && (
          <div className="mx-3 mt-3 flex items-center gap-2 rounded-md border border-accent/30 bg-accent/[0.07] px-2.5 py-2">
            <Type size={13} className="shrink-0 text-accent2" />
            <div className="min-w-0 flex-1">
              <p className="text-[10.5px] font-medium text-fg">Modo letras 3D activo</p>
              <p className="text-[9px] leading-snug text-muted">
                Tipografía, arco y acabados por superficie están en la pestaña Texto 3D.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-outline !h-6 shrink-0 !px-2 !text-[9.5px]"
              onClick={() => setLeftTab('text')}
            >
              Abrir
            </button>
          </div>
        )}
        <PanelSection
          title="Transformación"
          icon={<Move3d size={12} />}
          actions={
            <IconButton
              size={22}
              title="Restablecer transformación"
              icon={<RotateCcw size={11} />}
              onClick={() =>
                update('transform-reset', (draft) => {
                  draft.transform = { position: [0, 0, 0], rotation: [0, 0, 0], scale: 1 };
                })
              }
            />
          }
        >
          <div className="space-y-2.5">
            {vecField('Posición', transform.position, 0.05, (index, next) =>
              patchTransform((draft) => {
                draft.position[index] = next;
              }),
            )}
            {vecField('Rotación', transform.rotation, 1, (index, next) =>
              patchTransform((draft) => {
                draft.rotation[index] = next;
              }),
            )}
            <Slider
              label="Escala"
              value={transform.scale}
              min={0.2}
              max={3}
              step={0.01}
              unit="×"
              onChange={(scale) => patchTransform((draft) => void (draft.scale = scale))}
              defaultValue={1}
            />
            <p className="text-[9.5px] leading-relaxed text-faint">
              Valores base del objeto. La animación suma sus desplazamientos sobre esta pose.
            </p>
          </div>
        </PanelSection>

        <PanelSection title="Geometría y extrusión" icon={<Box size={12} />}>
          <div className="space-y-2.5">
            <Slider
              label="Profundidad total"
              value={geometry.depth}
              min={0.03}
              max={1.6}
              step={0.005}
              onChange={(depth) => patchGeometry('depth', depth)}
              defaultValue={0.26}
            />
            {!textMode && (
              <>
                <Slider
                  label="Grosor de contorno"
                  value={geometry.thickness}
                  min={-0.08}
                  max={0.12}
                  step={0.002}
                  hint="Contrae o expande los contornos. Los valores negativos afinan las formas."
                  onChange={(thickness) => patchGeometry('thickness', thickness)}
                  defaultValue={0}
                />
                <Slider
                  label="Separación de piezas"
                  value={geometry.spacing}
                  min={-0.25}
                  max={0.8}
                  step={0.01}
                  onChange={(spacing) => patchGeometry('spacing', spacing)}
                  defaultValue={0}
                />
                <Slider
                  label="Escala de formas"
                  value={geometry.scale}
                  min={0.4}
                  max={1.8}
                  step={0.01}
                  unit="×"
                  onChange={(scale) => patchGeometry('scale', scale)}
                  defaultValue={1}
                />
              </>
            )}

            {!textMode && twoFace.enabled ? (
              <p className="rounded border border-line bg-panel2 px-2 py-1.5 text-[9.5px] leading-relaxed text-faint">
                Con la cara trasera activa el cuerpo se centra en Z automáticamente para alinear el dorso.
              </p>
            ) : (
              <div>
                <span className="mb-1 block text-[10.5px] font-medium text-muted">Dirección de extrusión</span>
                <Segmented
                  size="sm"
                  value={geometry.direction}
                  onChange={(direction) => patchGeometry('direction', direction)}
                  options={[
                    { value: 'both', label: 'Centrado' },
                    { value: 'front', label: 'Hacia delante' },
                    { value: 'back', label: 'Hacia atrás' },
                  ]}
                />
              </div>
            )}

            <div className="divider" />
            <Toggle checked={geometry.bevelEnabled} onChange={(value) => patchGeometry('bevelEnabled', value)} label="Bisel activado" />
            {geometry.bevelEnabled && (
              <>
                <Slider
                  label="Tamaño del bisel"
                  value={geometry.bevelSize}
                  min={0}
                  max={0.08}
                  step={0.001}
                  onChange={(value) => patchGeometry('bevelSize', value)}
                  defaultValue={0.018}
                />
                <Slider
                  label="Grosor del bisel"
                  value={geometry.bevelThickness}
                  min={0}
                  max={0.08}
                  step={0.001}
                  onChange={(value) => patchGeometry('bevelThickness', value)}
                  defaultValue={0.018}
                />
                <Slider
                  label="Segmentos del bisel"
                  value={geometry.bevelSegments}
                  min={1}
                  max={8}
                  step={1}
                  onChange={(value) => patchGeometry('bevelSegments', Math.round(value))}
                  defaultValue={3}
                />
              </>
            )}
            <div className="divider" />
            {!textMode && (
              <Slider
                label="Redondeo de esquinas"
                value={geometry.cornerRounding}
                min={0}
                max={1}
                step={0.01}
                onChange={(value) => patchGeometry('cornerRounding', value)}
                defaultValue={0}
              />
            )}
            <Slider
              label="Detalle de curvas"
              value={geometry.detail}
              min={2}
              max={24}
              step={1}
              onChange={(value) => patchGeometry('detail', Math.round(value))}
              defaultValue={10}
            />
            <Slider
              label="Relieve superficial"
              value={geometry.relief}
              min={0}
              max={1}
              step={0.01}
              hint="Añade un micro-relieve procedural al material."
              onChange={(value) => patchGeometry('relief', value)}
              defaultValue={0}
            />
            <Toggle checked={geometry.smooth} onChange={(value) => patchGeometry('smooth', value)} label="Suavizar normales" />
            {textMode && (
              <p className="text-[9.5px] leading-relaxed text-faint">
                El tamaño, espaciado, arco e inflado de las letras se ajustan en la pestaña Texto 3D.
              </p>
            )}
          </div>
        </PanelSection>

        <PanelSection title={textMode ? 'Material frontal (letras)' : 'Material frontal'} icon={<Palette size={12} />}>
          <div className="space-y-2.5">
            <Select
              label="Preset"
              value={frontMaterial.presetId}
              onChange={(presetId) => applyMaterial(presetId, 'front')}
              options={[
                { value: 'custom', label: 'Personalizado' },
                ...MATERIAL_PRESETS.map((preset) => ({ value: preset.id, label: preset.name })),
              ]}
            />
            <div className="grid grid-cols-2 gap-2">
              <ColorField
                label="Color"
                value={frontMaterial.color}
                onChange={(color) => patchMaterial({ color }, 'front')}
              />
              <div>
                <Slider
                  label="Opacidad"
                  value={frontMaterial.opacity}
                  min={0}
                  max={1}
                  step={0.01}
                  onChange={(opacity) => patchMaterial({ opacity }, 'front')}
                  defaultValue={1}
                />
              </div>
            </div>
            <Slider label="Metalicidad" value={frontMaterial.metalness} min={0} max={1} step={0.01} onChange={(value) => patchMaterial({ metalness: value }, 'front')} defaultValue={0.9} />
            <Slider label="Rugosidad" value={frontMaterial.roughness} min={0} max={1} step={0.01} onChange={(value) => patchMaterial({ roughness: value }, 'front')} defaultValue={0.25} />
            <Slider label="Clearcoat" value={frontMaterial.clearcoat} min={0} max={1} step={0.01} onChange={(value) => patchMaterial({ clearcoat: value }, 'front')} defaultValue={0.25} />
            <Slider label="Transmisión" value={frontMaterial.transmission} min={0} max={1} step={0.01} onChange={(value) => patchMaterial({ transmission: value }, 'front')} defaultValue={0} />
            {!textMode && (
              <Toggle
                checked={material.useSourceColors}
                onChange={(useSourceColors) => patchMaterial({ useSourceColors }, 'front')}
                label="Colores originales del logotipo"
              />
            )}
            <Button
              variant="ghost"
              className="w-full"
              icon={<Palette size={12} />}
              onClick={() => setLeftTab(textMode ? 'text' : 'materials')}
            >
              {textMode ? 'Abrir estudio de letras' : 'Abrir todos los ajustes de material'}
            </Button>
          </div>
        </PanelSection>

        {textMode ? (
          <PanelSection title="Cara trasera y superficies" icon={<Box size={12} />} defaultOpen={false}>
            <div className="space-y-2.5">
              <p className="text-[9.5px] leading-relaxed text-faint">
                En modo letras 3D, el frente, el bisel, el lateral y el dorso tienen acabados independientes. El
                logotipo importado se conserva para cuando desactives el modo letras.
              </p>
              <Button
                variant="outline"
                className="w-full"
                icon={<Type size={12} />}
                onClick={() => setLeftTab('text')}
              >
                Editar acabados por superficie
              </Button>
            </div>
          </PanelSection>
        ) : (
          <PanelSection title="Cara trasera" icon={<Box size={12} />} defaultOpen={false}>
            <div className="space-y-2.5">
              <Toggle
                checked={twoFace.enabled}
                onChange={(enabled) =>
                  update('two-face-toggle', (draft) => {
                    draft.twoFace.enabled = enabled;
                  })
                }
                label="Activar cara trasera"
              />
              {twoFace.enabled && (
                <>
                  <Toggle
                    checked={twoFace.useDifferentBack}
                    onChange={(value) =>
                      update('two-face-different', (draft) => {
                        draft.twoFace.useDifferentBack = value;
                      })
                    }
                    label="Diseño trasero distinto"
                  />
                  <Toggle
                    checked={twoFace.mirror}
                    onChange={(value) =>
                      update('two-face-mirror', (draft) => {
                        draft.twoFace.mirror = value;
                      })
                    }
                    label="Espejar horizontalmente"
                  />
                  <Slider
                    label="Rotación extra"
                    value={twoFace.rotation}
                    min={-180}
                    max={180}
                    step={1}
                    unit={DEG}
                    onChange={(value) =>
                      update('two-face-rotation', (draft) => void (draft.twoFace.rotation = value), { coalesce: true })
                    }
                    defaultValue={0}
                  />
                  <div className="divider" />
                  <Select
                    label="Material trasero"
                    value={twoFace.material.presetId}
                    onChange={(presetId) => applyMaterial(presetId, 'back')}
                    options={[
                      { value: 'custom', label: 'Personalizado' },
                      ...MATERIAL_PRESETS.map((preset) => ({ value: preset.id, label: preset.name })),
                    ]}
                  />
                  <ColorField
                    label="Color trasero"
                    value={twoFace.material.color}
                    onChange={(color) => patchMaterial({ color }, 'back')}
                  />
                  <Slider
                    label="Metalicidad trasera"
                    value={twoFace.material.metalness}
                    min={0}
                    max={1}
                    step={0.01}
                    onChange={(value) => patchMaterial({ metalness: value }, 'back')}
                    defaultValue={0.9}
                  />
                  <Slider
                    label="Rugosidad trasera"
                    value={twoFace.material.roughness}
                    min={0}
                    max={1}
                    step={0.01}
                    onChange={(value) => patchMaterial({ roughness: value }, 'back')}
                    defaultValue={0.25}
                  />
                </>
              )}
            </div>
          </PanelSection>
        )}

        <PanelSection title="Iluminación y fondo" icon={<Lightbulb size={12} />} defaultOpen={false}>
          <div className="space-y-2.5">
            <Select
              label="Preset de iluminación"
              value={lighting.presetId}
              onChange={(presetId) => {
                const preset = LIGHTING_PRESETS.find((item) => item.id === presetId);
                if (!preset) return;
                update('lighting-preset', (draft) => {
                  Object.assign(draft.lighting, preset.values, { presetId: preset.id });
                });
              }}
              options={LIGHTING_PRESETS.map((preset) => ({ value: preset.id, label: preset.name }))}
            />
            <Slider label="Luz ambiental" value={lighting.ambient} min={0} max={2} step={0.01} onChange={(value) => patchLighting({ ambient: value, presetId: 'custom' })} defaultValue={0.35} />
            <Slider label="Luz principal" value={lighting.key} min={0} max={6} step={0.05} onChange={(value) => patchLighting({ key: value, presetId: 'custom' })} defaultValue={2.2} />
            <Slider label="Luz de contra" value={lighting.rim} min={0} max={5} step={0.05} onChange={(value) => patchLighting({ rim: value, presetId: 'custom' })} defaultValue={1.1} />
            <Slider label="Entorno (reflejos)" value={lighting.envIntensity} min={0} max={3} step={0.01} onChange={(value) => patchLighting({ envIntensity: value })} defaultValue={1} />
            <div className="grid grid-cols-2 gap-2">
              <Toggle
                checked={lighting.shadows}
                onChange={(shadows) =>
                  update('lighting-shadows', (draft) => {
                    draft.lighting.shadows = shadows;
                    draft.visibility.shadow = shadows;
                  })
                }
                label="Sombra"
              />
              <Toggle checked={lighting.grid} onChange={(grid) => patchLighting({ grid })} label="Rejilla" />
            </div>
            <div>
              <span className="mb-1 block text-[10.5px] font-medium text-muted">Fondo</span>
              <Segmented
                size="sm"
                value={lighting.background.mode}
                onChange={(mode) =>
                  update('background-mode', (draft) => {
                    draft.lighting.background.mode = mode;
                  })
                }
                options={[
                  { value: 'transparent', label: 'Alfa' },
                  { value: 'color', label: 'Color' },
                  { value: 'image', label: 'Imagen' },
                ]}
              />
            </div>
            {lighting.background.mode === 'color' && (
              <ColorField
                label="Color de fondo"
                value={lighting.background.color}
                onChange={(color) =>
                  update('background-color', (draft) => void (draft.lighting.background.color = color), { coalesce: true })
                }
              />
            )}
            {lighting.background.mode === 'image' && (
              <p className="text-[9.5px] text-faint">Sube la imagen de fondo desde la pestaña Estilos.</p>
            )}
          </div>
        </PanelSection>

        <PanelSection title="Cámara" icon={<Camera size={12} />} defaultOpen={false}>
          <div className="space-y-2.5">
            <Slider
              label="Campo de visión (FOV)"
              value={camera.fov}
              min={15}
              max={90}
              step={1}
              unit={DEG}
              onChange={(fov) => patchCamera({ fov })}
              defaultValue={35}
            />
            {vecField('Posición de cámara', camera.position, 0.1, (index, next) =>
              patchCamera({
                position: camera.position.map((value, i) => (i === index ? next : value)) as Vec3,
              }),
            )}
            <Button
              variant="outline"
              className="w-full"
              icon={<RotateCcw size={12} />}
              onClick={() => viewport.resetView?.()}
            >
              Restablecer vista
            </Button>
            <p className="text-[9.5px] leading-relaxed text-faint">
              Al orbitar en el visor, la posición y el objetivo se guardan en el proyecto para usarlos al exportar.
            </p>
          </div>
        </PanelSection>

        <PanelSection title="Exportación" icon={<Download size={12} />} defaultOpen={false}>
          <div className="space-y-2.5">
            <Toggle
              checked={exportSettings.transparent}
              onChange={(transparent) => patchExport({ transparent })}
              label="Fondo transparente al exportar"
            />
            <div className="grid grid-cols-2 gap-2">
              <Select
                label="Vídeo"
                value={exportSettings.videoFormat}
                onChange={(videoFormat) => patchExport({ videoFormat })}
                options={[
                  { value: 'webm', label: 'WebM' },
                  { value: 'mp4', label: 'MP4' },
                ]}
              />
              <Select
                label="Imagen"
                value={exportSettings.imageFormat}
                onChange={(imageFormat) => patchExport({ imageFormat })}
                options={[
                  { value: 'png', label: 'PNG' },
                  { value: 'jpg', label: 'JPG' },
                ]}
              />
              <Select
                label="Modelo 3D"
                value={exportSettings.modelFormat}
                onChange={(modelFormat) => patchExport({ modelFormat })}
                options={[
                  { value: 'glb', label: 'GLB' },
                  { value: 'gltf', label: 'GLTF' },
                  { value: 'obj', label: 'OBJ' },
                ]}
              />
              <Select
                label="FPS de exportación"
                value={String(exportSettings.fps)}
                onChange={(fps) => patchExport({ fps: Number(fps) })}
                options={[24, 25, 30, 50, 60].map((fps) => ({ value: String(fps), label: `${fps} fps` }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <NumberInput
                label="Ancho"
                value={exportSettings.width}
                min={64}
                max={7680}
                step={2}
                suffix="px"
                onChange={(width) => patchExport({ width: Math.round(width / 2) * 2 })}
              />
              <NumberInput
                label="Alto"
                value={exportSettings.height}
                min={64}
                max={4320}
                step={2}
                suffix="px"
                onChange={(height) => patchExport({ height: Math.round(height / 2) * 2 })}
              />
            </div>
            <Button variant="accent" className="w-full" icon={<Download size={12} />} onClick={() => setDialog('export')}>
              Abrir centro de exportación
            </Button>
          </div>
        </PanelSection>

        <PanelSection title="Visibilidad" icon={<Eye size={12} />} defaultOpen={false}>
          <div className="space-y-1.5">
            <Toggle
              checked={visibility.front}
              onChange={(front) => update('visibility-front', (draft) => void (draft.visibility.front = front))}
              label="Mostrar frente"
            />
            <Toggle
              checked={visibility.back}
              onChange={(back) => update('visibility-back', (draft) => void (draft.visibility.back = back))}
              label="Mostrar dorso"
            />
            <Toggle
              checked={visibility.shadow}
              onChange={(shadow) =>
                update('visibility-shadow', (draft) => {
                  draft.visibility.shadow = shadow;
                  draft.lighting.shadows = shadow;
                })
              }
              label="Mostrar sombra"
            />
          </div>
        </PanelSection>
        <div className="h-4" />
      </div>
    </aside>
  );
}
