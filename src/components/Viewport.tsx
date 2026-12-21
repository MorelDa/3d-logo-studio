import { useEffect, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  Box,
  Cpu,
  Grid3x3,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  Sun,
  Type,
  Upload,
} from 'lucide-react';
import type { Mesh } from 'three';
import { useStudio } from '../store/studioStore';
import { Scene } from './three/Scene';
import { viewport, type ViewPreset } from '../lib/viewportBridge';
import { Button, IconButton } from './ui';

const VIEWS: { value: ViewPreset; label: string }[] = [
  { value: 'perspective', label: 'Perspectiva' },
  { value: 'front', label: 'Frente' },
  { value: 'back', label: 'Dorso' },
  { value: 'left', label: 'Izq.' },
  { value: 'right', label: 'Der.' },
  { value: 'top', label: 'Sup.' },
  { value: 'bottom', label: 'Inf.' },
];

interface MeshStats {
  triangles: number;
  meshes: number;
}

export function Viewport() {
  const project = useStudio((state) => state.project);
  const engineStatus = useStudio((state) => state.engineStatus);
  const engineVersion = useStudio((state) => state.engineVersion);
  const exporting = useStudio((state) => state.exporting);
  const previewQuality = useStudio((state) => state.previewQuality);
  const update = useStudio((state) => state.update);
  const setDialog = useStudio((state) => state.setDialog);
  const setLeftTab = useStudio((state) => state.setLeftTab);
  const setImportTarget = useStudio((state) => state.setImportTarget);
  const loadSample = useStudio((state) => state.loadSample);

  const [activeView, setActiveView] = useState<ViewPreset | null>('perspective');
  const [stats, setStats] = useState<MeshStats>({ triangles: 0, meshes: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);

  const lighting = project.lighting;
  const background = lighting.background;
  const hasLogo =
    project.text.enabled || !!project.sources.front || (project.twoFace.enabled && !!project.sources.back);

  const startTextMode = () => {
    update('text-enabled', (draft) => {
      draft.text.enabled = true;
    });
    setLeftTab('text');
  };

  useEffect(() => {
    setActiveView(null);
  }, [project.id]);

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    const compute = () => {
      const logo = viewport.logo;
      let triangles = 0;
      let meshes = 0;
      logo?.traverse((object) => {
        const mesh = object as unknown as Mesh;
        if (!mesh.isMesh || !mesh.geometry) return;
        const position = mesh.geometry.getAttribute('position');
        const index = mesh.geometry.getIndex();
        triangles += index ? index.count / 3 : (position?.count ?? 0) / 3;
        meshes++;
      });
      const rounded = Math.round(triangles);
      setStats((previous) =>
        previous.triangles === rounded && previous.meshes === meshes
          ? previous
          : { triangles: rounded, meshes },
      );
    };
    compute();
    const timer = window.setInterval(compute, 900);
    return () => window.clearInterval(timer);
  }, [
    project.sources.front,
    project.sources.back,
    project.geometry,
    project.twoFace.enabled,
    project.twoFace.useDifferentBack,
    project.twoFace.mirror,
    project.twoFace.rotation,
    project.text,
  ]);

  const applyView = (view: ViewPreset) => {
    if (!viewport.setView) return;
    viewport.setView(view);
    setActiveView(view);
  };

  const resetView = () => {
    viewport.resetView?.();
    setActiveView('perspective');
  };

  const toggleGrid = () => {
    update('lighting-grid', (draft) => {
      draft.lighting.grid = !draft.lighting.grid;
    });
  };

  const toggleShadow = () => {
    update('lighting-shadows', (draft) => {
      const next = !(draft.lighting.shadows && draft.visibility.shadow);
      draft.lighting.shadows = next;
      draft.visibility.shadow = next;
    });
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen().catch(() => undefined);
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).tagName === 'CANVAS' && event.button === 0) {
      setActiveView(null);
    }
  };

  const shadowOn = lighting.shadows && project.visibility.shadow;

  return (
    <div
      className={`relative min-h-0 flex-1 overflow-hidden ${background.mode === 'transparent' ? 'checkerboard' : 'stage-bg'}`}
      onPointerDown={handlePointerDown}
    >
      <div className="absolute inset-0">
        <Scene />
      </div>

      {/* View presets */}
      {hasLogo && (
        <div className="pointer-events-none absolute left-3 top-3 flex max-w-[calc(100%-260px)] flex-wrap items-center gap-2">
          <div className="glass-bar pointer-events-auto flex items-center gap-0.5 rounded-md border border-line p-0.5 shadow-lg">
            {VIEWS.map((view) => {
              const active = activeView === view.value;
              return (
                <button
                  key={view.value}
                  type="button"
                  onClick={() => applyView(view.value)}
                  title={`Vista ${view.label.toLowerCase()}`}
                  className={`h-[25px] rounded px-2 text-[10px] font-medium transition-colors ${
                    active
                      ? 'bg-[#272d37] text-accent2 shadow-[inset_0_0_0_1px_#3a4250]'
                      : 'text-muted hover:bg-[#1a1e25] hover:text-fg'
                  }`}
                >
                  {view.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick toggles */}
      <div className="pointer-events-auto absolute right-3 top-3 flex items-center gap-0.5 rounded-md border border-line glass-bar p-0.5 shadow-lg">
        <IconButton
          size={27}
          active={lighting.grid}
          icon={<Grid3x3 size={13} />}
          title={lighting.grid ? 'Ocultar rejilla' : 'Mostrar rejilla'}
          onClick={toggleGrid}
        />
        <IconButton
          size={27}
          active={shadowOn}
          icon={<Sun size={13} />}
          title={shadowOn ? 'Ocultar sombra proyectada' : 'Mostrar sombra proyectada'}
          onClick={toggleShadow}
        />
        <div className="mx-0.5 h-4 w-px bg-line" />
        <IconButton size={27} icon={<RotateCcw size={13} />} title="Restablecer vista" onClick={resetView} />
        <IconButton
          size={27}
          icon={isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
          onClick={toggleFullscreen}
        />
      </div>

      {/* Status chips */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-1.5">
        <span className="chip chip-neutral glass-bar !h-[20px]">
          <Cpu size={10} />
          {engineStatus === 'ready'
            ? `Rust/WASM ${engineVersion}`
            : engineStatus === 'fallback'
              ? 'Motor JS (fallback)'
              : 'Cargando motor…'}
        </span>
        <span className="chip chip-neutral glass-bar !h-[20px]" title="Triángulos de la geometría 3D actual">
          {stats.triangles.toLocaleString('es-ES')} triángulos
        </span>
        <span className="chip chip-neutral glass-bar !h-[20px]" title="Mallas dibujadas (una por color y cara)">
          {stats.meshes} mallas
        </span>
        <span className="chip chip-neutral glass-bar !h-[20px]" title="Calidad de renderizado (píxeles por punto)">
          DPR {previewQuality}×
        </span>
        <span className="chip chip-accent glass-bar !h-[20px]" title="Fondo actual del visor">
          {background.mode === 'transparent'
            ? 'Fondo transparente'
            : background.mode === 'image'
              ? 'Fondo con imagen'
              : `Fondo ${background.color}`}
        </span>
        {exporting && <span className="chip chip-success glass-bar !h-[20px]">Exportando…</span>}
      </div>

      {hasLogo && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 hidden -translate-x-1/2 items-center gap-1.5 rounded-full border border-line/70 bg-[#0c0e12]/75 px-2.5 py-1 text-[9px] text-faint backdrop-blur-sm 2xl:flex">
          Arrastra para orbitar · Rueda para zoom · Clic derecho para desplazar
        </div>
      )}

      {/* Empty state */}
      {!hasLogo && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8">
          <div className="pointer-events-auto w-full max-w-[420px] rounded-xl border border-dashed border-line-2 bg-[#0f1115]/92 p-8 text-center shadow-2xl backdrop-blur">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl border border-accent/30 bg-accent/10 text-accent2">
              <Box size={26} />
            </div>
            <h2 className="text-[15px] font-semibold tracking-tight text-fg">Arrastra tu logotipo aquí</h2>
            <p className="mx-auto mt-2 max-w-[320px] text-[11px] leading-relaxed text-muted">
              Suelta un archivo PNG, JPG, WEBP o SVG en cualquier parte de la ventana. Se traza en tu navegador y se
              convierte en geometría 3D real, sin subir nada a ningún servidor.
            </p>
            <div className="mt-5 flex items-center justify-center gap-2">
              <Button
                variant="accent"
                icon={<Upload size={13} />}
                onClick={() => {
                  setImportTarget('front');
                  setDialog('import');
                }}
              >
                Importar logotipo
              </Button>
              <Button variant="outline" icon={<Sparkles size={13} />} onClick={loadSample}>
                Probar ejemplo
              </Button>
            </div>
            <button
              type="button"
              onClick={startTextMode}
              className="mx-auto mt-3 flex items-center justify-center gap-1.5 text-[10.5px] font-medium text-accent2 transition-colors hover:text-accent"
            >
              <Type size={12} />
              O crea letras 3D con el estudio de texto
            </button>
            <p className="mt-2 text-[9.5px] text-faint">También puedes pegar una imagen con Ctrl+V.</p>
          </div>
        </div>
      )}
    </div>
  );
}
