import { useEffect, useState, type ReactNode } from 'react';
import {
  Copy,
  FilePlus2,
  FolderOpen,
  HardDrive,
  Info,
  RotateCcw,
  Save,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useStudio } from '../../store/studioStore';
import { Button, Chip, Modal } from '../ui';
import { openProjectFile, saveProjectFile } from '../../lib/fileActions';
import { clearAutosave, loadAutosave, projectToBlob } from '../../lib/project';

function formatDate(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleString('es-ES', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '—';
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function ActionCard({
  icon,
  title,
  description,
  onClick,
  disabled,
  accent,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  onClick: () => void;
  disabled?: boolean;
  accent?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`group flex items-start gap-2.5 rounded-md border px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        accent
          ? 'border-accent/45 bg-accent/8 hover:border-accent/70 hover:bg-accent/15'
          : 'border-line bg-[#0c0e12] hover:border-[#3a414d] hover:bg-[#13161b]'
      }`}
    >
      <span className={`mt-[1px] flex h-7 w-7 shrink-0 items-center justify-center rounded border ${accent ? 'border-accent/40 bg-accent/10 text-accent2' : 'border-line bg-panel text-muted group-hover:text-fg'}`}>
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-[11px] font-semibold text-fg">{title}</span>
        <span className="mt-0.5 block text-[10px] leading-relaxed text-muted">{description}</span>
      </span>
    </button>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded border border-line bg-panel px-2.5 py-1.5">
      <div className="text-[9px] font-semibold uppercase tracking-[0.08em] text-faint">{label}</div>
      <div className="mt-0.5 truncate font-mono text-[10.5px] text-fg" title={typeof value === 'string' ? value : undefined}>
        {value}
      </div>
    </div>
  );
}

export function ProjectMenu() {
  const open = useStudio((state) => state.dialog === 'project');
  const project = useStudio((state) => state.project);
  const dirty = useStudio((state) => state.dirty);
  const setDialog = useStudio((state) => state.setDialog);
  const setProject = useStudio((state) => state.setProject);
  const setImportTarget = useStudio((state) => state.setImportTarget);
  const pushToast = useStudio((state) => state.pushToast);
  const [hasLocal, setHasLocal] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    loadAutosave().then((restored) => {
      if (alive) setHasLocal(!!restored);
    });
    return () => {
      alive = false;
    };
  }, [open]);

  const close = () => {
    if (!busy) setDialog(null);
  };

  const confirmDiscard = (): boolean => {
    const state = useStudio.getState();
    if (!state.dirty) return true;
    return window.confirm('Hay cambios sin guardar en el proyecto actual. Se perderán al continuar. ¿Quieres continuar?');
  };

  const onNew = () => {
    if (!confirmDiscard()) return;
    useStudio.getState().newProject();
  };

  const onOpen = async () => {
    if (!confirmDiscard()) return;
    setBusy(true);
    try {
      await openProjectFile();
    } finally {
      setBusy(false);
      if (useStudio.getState().dialog === 'project') setDialog(null);
    }
  };

  const onSave = () => {
    saveProjectFile();
    setDialog(null);
  };

  const onDuplicate = () => {
    useStudio.getState().duplicateProject();
    setDialog(null);
  };

  const onSample = () => {
    if (!confirmDiscard()) return;
    useStudio.getState().loadSample();
    setDialog(null);
  };

  const onRestoreLocal = async () => {
    if (!confirmDiscard()) return;
    const restored = await loadAutosave();
    if (!restored) {
      setHasLocal(false);
      pushToast('No hay ninguna copia local guardada en este navegador.', 'info');
      return;
    }
    setProject(restored);
    pushToast(`Sesión restaurada: ${restored.name}`, 'success');
    setDialog(null);
  };

  const onClearLocal = async () => {
    if (!window.confirm('¿Borrar la copia local guardada en este navegador? El proyecto abierto no se modifica.')) return;
    await clearAutosave();
    setHasLocal(false);
    pushToast('Copia local eliminada', 'info');
  };

  const openImport = (target: 'front' | 'back') => {
    setImportTarget(target);
    setDialog('import');
  };

  const front = project.sources.front;
  const back = project.sources.back;
  const frontShapes = front?.shapes.length ?? 0;
  const backShapes = back?.shapes.length ?? 0;
  const tracks = project.animation.tracks;
  const keyframes = tracks.reduce((total, track) => total + track.keyframes.length, 0);
  const sizeBytes = new Blob([JSON.stringify({ app: '3d-logo-studio', formatVersion: 1, project })]).size;
  const visibleFront = front ? front.shapes.filter((shape) => shape.visible).length : 0;

  return (
    <Modal
      open={open}
      onClose={close}
      title="Archivo y proyecto"
      subtitle="Crea, abre, guarda o duplica proyectos. Los archivos .3dlogo incluyen imágenes, geometría, materiales, animación y ajustes de exportación."
      icon={<FolderOpen size={15} />}
      width="max-w-[760px]"
      footer={
        <>
          <span className="mr-auto flex items-center gap-1.5 text-[10.5px] text-faint">
            <HardDrive size={12} /> Copia local: {hasLocal ? 'disponible en este navegador' : 'sin copia guardada'}
          </span>
          <Button variant="default" onClick={close} disabled={busy}>
            Cerrar
          </Button>
        </>
      }
    >
      <div className="space-y-4 px-5 py-4">
        {dirty && (
          <div className="flex items-start gap-2 rounded-md border border-[rgba(217,166,92,0.35)] bg-[rgba(217,166,92,0.07)] px-3 py-2 text-[10.5px] leading-relaxed text-[#e5ba7f]">
            <Info size={13} className="mt-[1px] shrink-0" />
            <span>
              Hay cambios sin guardar en <span className="font-semibold">{project.name}</span>. Descarga el archivo{' '}
              <span className="font-mono">.3dlogo</span> con «Guardar proyecto» antes de cerrar o cambiar de proyecto.
            </span>
          </div>
        )}

        <div>
          <h3 className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted">Proyecto</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            <ActionCard
              icon={<FilePlus2 size={14} />}
              title="Nuevo proyecto"
              description="Lienzo vacío con materiales y cámara por defecto. Listo para importar tu logotipo."
              onClick={onNew}
              disabled={busy}
            />
            <ActionCard
              icon={<FolderOpen size={14} />}
              title="Abrir proyecto…"
              description="Carga un archivo .3dlogo o .json exportado desde 3D Logo Studio."
              onClick={() => void onOpen()}
              disabled={busy}
            />
            <ActionCard
              icon={<Save size={14} />}
              title="Guardar proyecto (.3dlogo)"
              description="Descarga un único JSON con imágenes incrustadas, geometría, materiales, animación y cámara."
              onClick={onSave}
              disabled={busy}
              accent
            />
            <ActionCard
              icon={<Copy size={14} />}
              title="Duplicar proyecto"
              description="Crea una copia independiente con nuevo identificador para experimentar sin miedo."
              onClick={onDuplicate}
              disabled={busy}
            />
            <ActionCard
              icon={<Sparkles size={14} />}
              title="Cargar ejemplo «AURUM Emblem»"
              description="Proyecto de muestra con tres anillos hexagonales, materiales metálicos y animación lista."
              onClick={onSample}
              disabled={busy}
            />
            <ActionCard
              icon={<RotateCcw size={14} />}
              title="Restaurar sesión local"
              description={
                hasLocal
                  ? 'Recupera la última copia guardada automáticamente en el IndexedDB de este navegador.'
                  : 'No hay ninguna copia local guardada en este navegador.'
              }
              onClick={() => void onRestoreLocal()}
              disabled={busy || !hasLocal}
            />
          </div>
          {hasLocal && (
            <div className="mt-2 flex items-center justify-between gap-2 px-1">
              <span className="text-[10px] text-faint">La copia local no sustituye al archivo .3dlogo descargado.</span>
              <button
                type="button"
                onClick={() => void onClearLocal()}
                className="text-[10px] text-muted underline decoration-dotted underline-offset-2 hover:text-danger"
              >
                Borrar copia local
              </button>
            </div>
          )}
        </div>

        <div>
          <h3 className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted">Importar logotipo 2D</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            <ActionCard
              icon={<Upload size={14} />}
              title={front ? 'Reemplazar logotipo delantero…' : 'Importar logotipo delantero…'}
              description="PNG, JPG, JPEG, WEBP o SVG. Traza contornos, colores y huecos para generar la extrusión 3D."
              onClick={() => openImport('front')}
              disabled={busy}
            />
            <ActionCard
              icon={<Upload size={14} />}
              title={back ? 'Reemplazar diseño trasero…' : 'Importar diseño trasero (dos caras)…'}
              description="Diseño independiente para el reverso; activa automáticamente el modo de dos caras."
              onClick={() => openImport('back')}
              disabled={busy}
            />
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted">Resumen del proyecto</h3>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            <Stat label="Nombre" value={project.name} />
            <Stat label="Tamaño estimado" value={formatBytes(sizeBytes)} />
            <Stat label="Formas delanteras" value={`${visibleFront} visibles / ${frontShapes}`} />
            <Stat label="Formas traseras" value={back ? `${backShapes}` : '—'} />
            <Stat label="Pistas de animación" value={`${tracks.length}`} />
            <Stat label="Fotogramas clave" value={`${keyframes}`} />
            <Stat label="Duración" value={`${project.animation.duration.toFixed(1)} s · ${project.animation.fps} fps`} />
            <Stat label="Exportación" value={`${project.exportSettings.width}×${project.exportSettings.height}`} />
          </div>
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
            <div className="rounded border border-line bg-panel px-2.5 py-2 text-[10px] leading-relaxed">
              <div className="mb-1 flex items-center gap-1.5">
                <span className="font-semibold text-fg">Cara delantera</span>
                {front ? <Chip tone="accent">{front.kind.toUpperCase()}</Chip> : <Chip tone="neutral">Vacía</Chip>}
              </div>
              {front ? (
                <span className="text-muted">
                  <span className="font-mono text-fg/80">{front.name}</span> · {front.width}×{front.height} px · {frontShapes} formas ·{' '}
                  {front.palette.length} colores
                </span>
              ) : (
                <span className="text-muted">Sin logotipo. Importa una imagen para empezar.</span>
              )}
            </div>
            <div className="rounded border border-line bg-panel px-2.5 py-2 text-[10px] leading-relaxed">
              <div className="mb-1 flex items-center gap-1.5">
                <span className="font-semibold text-fg">Cara trasera</span>
                {back ? <Chip tone="accent">{back.kind.toUpperCase()}</Chip> : <Chip tone="neutral">Vacía</Chip>}
                {project.twoFace.enabled && <Chip tone="success">Dos caras activo</Chip>}
              </div>
              {back ? (
                <span className="text-muted">
                  <span className="font-mono text-fg/80">{back.name}</span> · {back.width}×{back.height} px · {backShapes} formas
                </span>
              ) : (
                <span className="text-muted">
                  {project.twoFace.enabled
                    ? 'Se usa el diseño delantero como reverso.'
                    : 'Modo de dos caras desactivado en Propiedades → Dos caras.'}
                </span>
              )}
            </div>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-faint">
            Creado: {formatDate(project.createdAt)} · Última modificación: {formatDate(project.updatedAt)} · Id:{' '}
            <span className="font-mono">{project.id}</span>. El nombre se edita directamente en la barra superior.
          </p>
        </div>
      </div>
    </Modal>
  );
}
