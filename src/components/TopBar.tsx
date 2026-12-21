import { useEffect, useState } from 'react';
import {
  ChevronDown,
  Cpu,
  Download,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  Redo2,
  Settings,
  Undo2,
  Upload,
} from 'lucide-react';
import { useStudio } from '../store/studioStore';
import { exportStillImage } from '../lib/exporters';
import { Button, IconButton } from './ui';

function timeLabel(timestamp: number | null): string {
  if (!timestamp) return '';
  try {
    return new Date(timestamp).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function TopBar() {
  const project = useStudio((state) => state.project);
  const dirty = useStudio((state) => state.dirty);
  const savedAt = useStudio((state) => state.savedAt);
  const pastLength = useStudio((state) => state.past.length);
  const futureLength = useStudio((state) => state.future.length);
  const engineStatus = useStudio((state) => state.engineStatus);
  const engineVersion = useStudio((state) => state.engineVersion);
  const undo = useStudio((state) => state.undo);
  const redo = useStudio((state) => state.redo);
  const renameProject = useStudio((state) => state.renameProject);
  const setDialog = useStudio((state) => state.setDialog);
  const setImportTarget = useStudio((state) => state.setImportTarget);

  const [name, setName] = useState(project.name);
  const [pngBusy, setPngBusy] = useState(false);

  useEffect(() => {
    setName(project.name);
  }, [project.name, project.id]);

  /** Descarga directa de un PNG estático del objeto actual, sin tocar animación. */
  const exportPngNow = async () => {
    if (pngBusy) return;
    const state = useStudio.getState();
    const current = state.project;
    if (!current.sources.front && !current.text.enabled) {
      state.pushToast('No hay ningún logotipo ni texto 3D para exportar.', 'error');
      return;
    }
    setPngBusy(true);
    state.pause();
    const es = current.exportSettings;
    try {
      const filename = await exportStillImage({
        format: 'png',
        width: es.width,
        height: es.height,
        transparent: es.transparent,
        backgroundColor: es.backgroundColor,
        time: state.time,
      });
      state.pushToast(`PNG exportado: ${filename}`, 'success');
    } catch (err) {
      state.pushToast(err instanceof Error ? err.message : 'No se pudo exportar el PNG.', 'error');
    } finally {
      setPngBusy(false);
    }
  };

  const commitName = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setName(project.name);
      return;
    }
    if (trimmed !== project.name) renameProject(trimmed);
  };

  const engineChip =
    engineStatus === 'ready' ? (
      <span className="chip chip-success" title={`Motor de contornos Rust/WASM ${engineVersion}`}>
        <Cpu size={10} /> WASM {engineVersion.replace(/^v/i, '')}
      </span>
    ) : engineStatus === 'fallback' ? (
      <span className="chip chip-warning" title="El módulo WASM no se pudo cargar; se usa el trazador JavaScript integrado.">
        <Cpu size={10} /> JS fallback
      </span>
    ) : (
      <span className="chip chip-neutral" title="Cargando el motor de contornos Rust/WASM…">
        <Loader2 size={10} className="animate-spin" /> Motor
      </span>
    );

  return (
    <header className="flex h-[46px] shrink-0 items-center gap-2 border-b border-line bg-panel px-3">
      {/* Brand */}
      <div className="flex shrink-0 items-center gap-2 pr-1">
        <svg width="24" height="24" viewBox="0 0 64 64" aria-hidden className="shrink-0">
          <path d="M32 7 55 20v24L32 57 9 44V20Z" fill="none" stroke="#c9a566" strokeWidth="3.5" />
          <path d="M32 20 43 26.5v13L32 46 21 39.5v-13Z" fill="#c9a566" />
          <path d="M32 28 36 30.3v5.4L32 38l-4-2.3v-5.4Z" fill="#0f1115" />
        </svg>
        <div className="leading-none">
          <div className="text-[12px] font-bold tracking-[0.14em] text-fg">3D LOGO STUDIO</div>
          <div className="mt-1 hidden text-[8px] font-medium uppercase tracking-[0.16em] text-faint sm:block">
            Extrusión · Animación · Exportación
          </div>
        </div>
      </div>

      <div className="mx-1 h-6 w-px shrink-0 bg-line" />

      {/* Project name & save status */}
      <div className="flex min-w-0 items-center gap-2">
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={commitName}
          onFocus={(event) => event.target.select()}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
            if (event.key === 'Escape') {
              setName(project.name);
              event.currentTarget.blur();
            }
          }}
          className="h-7 w-[148px] min-w-0 rounded border border-transparent bg-transparent px-1.5 text-[11.5px] font-medium text-fg outline-none transition-colors hover:border-line focus:border-accent/55 focus:bg-[#0b0d10]"
          title="Nombre del proyecto (clic para editar)"
          aria-label="Nombre del proyecto"
        />
        <div className="hidden items-center gap-1.5 xl:flex" title={dirty ? 'Cambios sin guardar' : 'Proyecto guardado'}>
          {dirty ? (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-warning" />
              <span className="whitespace-nowrap text-[9.5px] text-warning">Sin guardar</span>
            </>
          ) : savedAt ? (
            <span className="whitespace-nowrap text-[9.5px] text-faint">Guardado {timeLabel(savedAt)}</span>
          ) : (
            <span className="whitespace-nowrap text-[9.5px] text-faint">Listo</span>
          )}
        </div>
      </div>

      <div className="mx-0.5 h-6 w-px shrink-0 bg-line" />

      {/* File menu + history */}
      <div className="flex shrink-0 items-center gap-0.5">
        <Button variant="ghost" icon={<FolderOpen size={13} />} onClick={() => setDialog('project')} title="Nuevo, abrir, guardar y ejemplos">
          Archivo
          <ChevronDown size={11} className="text-faint" />
        </Button>
        <IconButton
          icon={<Undo2 size={14} />}
          title="Deshacer (Ctrl+Z)"
          disabled={pastLength === 0}
          onClick={undo}
        />
        <IconButton
          icon={<Redo2 size={14} />}
          title="Rehacer (Ctrl+Mayús+Z)"
          disabled={futureLength === 0}
          onClick={redo}
        />
      </div>

      <div className="mx-0.5 h-6 w-px shrink-0 bg-line" />

      <div className="flex shrink-0 items-center gap-1.5">
        <Button
          variant="outline"
          icon={<Upload size={13} />}
          onClick={() => {
            setImportTarget('front');
            setDialog('import');
          }}
          title="Importar logotipo 2D (Ctrl+I)"
        >
          Importar
        </Button>
        <Button
          variant="outline"
          icon={pngBusy ? <Loader2 size={13} className="animate-spin" /> : <ImageIcon size={13} />}
          onClick={() => void exportPngNow()}
          disabled={pngBusy}
          title="Descargar PNG estático del objeto actual, sin animación"
        >
          {pngBusy ? 'PNG…' : 'PNG'}
        </Button>
        <Button variant="accent" icon={<Download size={13} />} onClick={() => setDialog('export')} title="Exportar vídeo, imágenes o modelos (Ctrl+E)">
          Exportar
        </Button>
      </div>

      <div className="min-w-0 flex-1" />

      {/* Engine + settings */}
      <div className="flex shrink-0 items-center gap-1.5">
        {engineChip}
        <IconButton icon={<Settings size={15} />} title="Ajustes, diagnóstico y ayuda (Ctrl+,)" onClick={() => setDialog('settings')} />
      </div>
    </header>
  );
}
