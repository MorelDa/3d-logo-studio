import { useEffect, useRef, useState, type DragEvent as ReactDragEvent } from 'react';
import { FileImage, FolderOpen, Upload } from 'lucide-react';
import { useStudio } from './store/studioStore';
import { TopBar } from './components/TopBar';
import { LeftPanel } from './components/LeftPanel';
import { RightPanel } from './components/RightPanel';
import { Viewport } from './components/Viewport';
import { Timeline } from './components/Timeline';
import { Toasts } from './components/Toasts';
import { ImportDialog } from './components/dialogs/ImportDialog';
import { ExportDialog } from './components/dialogs/ExportDialog';
import { SettingsDialog } from './components/dialogs/SettingsDialog';
import { ProjectMenu } from './components/dialogs/ProjectMenu';
import { initEngine } from './lib/engine';
import { loadAutosave, readProjectFile, saveAutosave } from './lib/project';
import { openProjectFile, saveProjectFile } from './lib/fileActions';
import { queueImport } from './lib/importBus';
import type { Project } from './types';

/* ------------------------------------------------------------------ */
/* Startup helpers (module scope so StrictMode double-mount is safe)   */
/* ------------------------------------------------------------------ */

let bootProjectPromise: Promise<Project | null> | null = null;
let bootProjectApplied = false;

function loadBootProject(): Promise<Project | null> {
  if (!bootProjectPromise) bootProjectPromise = loadAutosave().catch(() => null);
  return bootProjectPromise;
}

function isFormTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  const role = target.getAttribute('role');
  return role === 'slider' || role === 'textbox' || role === 'combobox' || role === 'spinbutton';
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'BUTTON' || tag === 'A' || target.getAttribute('role') === 'button' || target.getAttribute('role') === 'tab';
}

const IMAGE_RE = /\.(png|jpe?g|webp|svg)$/i;
const PROJECT_RE = /\.(3dlogo|json)$/i;

export default function App() {
  const project = useStudio((state) => state.project);
  const dirty = useStudio((state) => state.dirty);
  const autosave = useStudio((state) => state.autosave);
  const dialog = useStudio((state) => state.dialog);
  const exporting = useStudio((state) => state.exporting);

  const [hydrated, setHydrated] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const dragDepth = useRef(0);
  const autosavedProjectRef = useRef<Project | null>(null);

  /* ---------------- Engine boot ---------------- */
  useEffect(() => {
    let cancelled = false;
    initEngine()
      .then((version) => {
        if (cancelled) return;
        useStudio.getState().setEngineStatus('ready', version);
      })
      .catch(() => {
        if (cancelled) return;
        useStudio.getState().setEngineStatus('fallback');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /* ---------------- Restore autosave once ---------------- */
  useEffect(() => {
    let active = true;
    const enabled = useStudio.getState().autosave;
    (async () => {
      let restored: Project | null = null;
      if (enabled) {
        restored = await loadBootProject();
      }
      if (!active) return;
      const state = useStudio.getState();
      if (restored && !bootProjectApplied && !state.dirty) {
        bootProjectApplied = true;
        state.setProject(restored);
        state.pushToast(`Sesión anterior restaurada: ${restored.name}`, 'info');
      }
      setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  /* ---------------- Debounced IndexedDB autosave ---------------- */
  useEffect(() => {
    if (!hydrated) return;
    const saved = autosavedProjectRef.current;
    if (saved === null) {
      // Baseline: the freshly started/restored project is not rewritten until it changes.
      autosavedProjectRef.current = project;
      return;
    }
    if (!autosave || saved === project) return;
    const timer = window.setTimeout(() => {
      const current = useStudio.getState().project;
      autosavedProjectRef.current = current;
      void saveAutosave(current);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [hydrated, autosave, project]);

  /* ---------------- Document title ---------------- */
  useEffect(() => {
    document.title = `${dirty ? '● ' : ''}${project.name} — 3D Logo Studio`;
  }, [project.name, dirty]);

  /* ---------------- Unload guard when autosave is off ---------------- */
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      const state = useStudio.getState();
      if (state.dirty && !state.autosave) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  /* ---------------- Keyboard shortcuts ---------------- */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const state = useStudio.getState();
      if (state.dialog) return;
      if (isFormTarget(event.target)) return;
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key;
      const lower = key.toLowerCase();

      if (mod) {
        if (lower === 'z') {
          event.preventDefault();
          if (event.shiftKey) state.redo();
          else state.undo();
          return;
        }
        if (lower === 'y') {
          event.preventDefault();
          state.redo();
          return;
        }
        if (lower === 's') {
          event.preventDefault();
          saveProjectFile();
          return;
        }
        if (lower === 'o') {
          event.preventDefault();
          if (!state.dirty || window.confirm('Hay cambios sin guardar. ¿Abrir otro proyecto y descartarlos?')) {
            void openProjectFile();
          }
          return;
        }
        if (lower === 'e') {
          event.preventDefault();
          state.setDialog('export');
          return;
        }
        if (lower === 'i') {
          event.preventDefault();
          state.setImportTarget('front');
          state.setDialog('import');
          return;
        }
        if (key === ',') {
          event.preventDefault();
          state.setDialog('settings');
          return;
        }
        return;
      }
      if (event.altKey) return;

      if (key === ' ' || event.code === 'Space') {
        if (isInteractiveTarget(event.target)) return;
        event.preventDefault();
        state.togglePlay();
        return;
      }

      if (key === 'Delete' || key === 'Backspace') {
        const selected = state.selectedKeyframe;
        if (selected) {
          event.preventDefault();
          state.removeKeyframe(selected.trackId, selected.keyframeId);
        }
        return;
      }

      const duration = state.project.animation.duration;
      const fps = state.project.animation.fps;

      if (key === 'ArrowLeft' || key === 'ArrowRight') {
        event.preventDefault();
        const direction = key === 'ArrowLeft' ? -1 : 1;
        const step = event.shiftKey ? 1 : 1 / Math.max(1, fps);
        state.pause();
        state.setTime(Math.max(0, Math.min(duration, state.time + direction * step)));
        return;
      }
      if (key === 'Home') {
        event.preventDefault();
        state.pause();
        state.setTime(0);
        return;
      }
      if (key === 'End') {
        event.preventDefault();
        state.pause();
        state.setTime(duration);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  /* ---------------- Global drag & drop + paste ---------------- */
  useEffect(() => {
    const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes('Files');

    const onDragEnter = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      const state = useStudio.getState();
      if (state.dialog || state.exporting) return;
      dragDepth.current += 1;
      setDragActive(true);
    };

    const onDragOver = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      const state = useStudio.getState();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = state.dialog || state.exporting ? 'none' : 'copy';
      }
    };

    const onDragLeave = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      if (event.relatedTarget === null) dragDepth.current = 0;
      else dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0) setDragActive(false);
    };

    const onDrop = (event: DragEvent) => {
      dragDepth.current = 0;
      setDragActive(false);
      if (!hasFiles(event)) return;
      // Always stop the browser from navigating to the dropped file.
      event.preventDefault();
      const state = useStudio.getState();
      if (state.dialog || state.exporting) return;
      const files = Array.from(event.dataTransfer?.files ?? []);
      if (!files.length) return;

      const projectFile = files.find((file) => PROJECT_RE.test(file.name) || file.type === 'application/json');
      if (projectFile) {
        void (async () => {
          try {
            const loaded = await readProjectFile(projectFile);
            const current = useStudio.getState();
            if (current.dirty && !window.confirm('Hay cambios sin guardar. ¿Abrir el proyecto soltado y descartarlos?')) return;
            current.setProject(loaded);
            current.pushToast(`Proyecto abierto: ${loaded.name}`, 'success');
          } catch (error) {
            useStudio
              .getState()
              .pushToast(error instanceof Error ? error.message : 'No se pudo abrir el proyecto.', 'error');
          }
        })();
        return;
      }

      const imageFile = files.find((file) => /^image\//i.test(file.type) || IMAGE_RE.test(file.name));
      if (imageFile) {
        if (files.length > 1) {
          useStudio.getState().pushToast('Se importa el primer archivo de imagen soltado.', 'info');
        }
        queueImport(imageFile, 'front');
        return;
      }

      useStudio
        .getState()
        .pushToast('Formato no admitido. Suelta una imagen (PNG, JPG, WEBP, SVG) o un proyecto .3dlogo / .json.', 'warning');
    };

    const onPaste = (event: ClipboardEvent) => {
      const state = useStudio.getState();
      if (state.dialog || state.exporting) return;
      if (isFormTarget(event.target)) return;
      const items = Array.from(event.clipboardData?.items ?? []);
      const imageItem = items.find((item) => item.kind === 'file' && item.type.startsWith('image/'));
      if (!imageItem) return;
      const file = imageItem.getAsFile();
      if (!file) return;
      event.preventDefault();
      queueImport(file, 'front');
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
      window.removeEventListener('paste', onPaste);
    };
  }, []);

  const showDragOverlay = dragActive && !dialog && !exporting;

  return (
    <div
      className="flex h-screen h-dvh w-screen min-h-0 flex-col overflow-hidden bg-app text-fg"
      onDragOver={(event: ReactDragEvent<HTMLDivElement>) => event.preventDefault()}
    >
      <TopBar />

      <div className="flex min-h-0 min-w-0 flex-1">
        <LeftPanel />
        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          <Viewport />
          <Timeline />
        </main>
        <RightPanel />
      </div>

      <ImportDialog />
      <ExportDialog />
      <SettingsDialog />
      <ProjectMenu />
      <Toasts />

      {showDragOverlay && (
        <div className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center bg-[rgba(4,5,7,0.72)] p-8 backdrop-blur-[2px]">
          <div className="flex w-full max-w-[520px] flex-col items-center gap-3 rounded-xl border-2 border-dashed border-accent/70 bg-[#101216]/95 px-8 py-10 text-center shadow-2xl">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-accent/40 bg-accent/10 text-accent2">
              <Upload size={22} />
            </div>
            <div className="text-[15px] font-semibold tracking-tight text-fg">Suelta tu archivo para empezar</div>
            <div className="grid w-full gap-2 text-left sm:grid-cols-2">
              <div className="flex items-start gap-2 rounded-md border border-line bg-panel px-3 py-2">
                <FileImage size={14} className="mt-[2px] shrink-0 text-accent2" />
                <div className="text-[10.5px] leading-relaxed text-muted">
                  <span className="block font-semibold text-fg">Imagen 2D</span>
                  PNG, JPG, JPEG, WEBP o SVG → abre el asistente de trazado e importación.
                </div>
              </div>
              <div className="flex items-start gap-2 rounded-md border border-line bg-panel px-3 py-2">
                <FolderOpen size={14} className="mt-[2px] shrink-0 text-accent2" />
                <div className="text-[10.5px] leading-relaxed text-muted">
                  <span className="block font-semibold text-fg">Proyecto</span>
                  .3dlogo o .json → restaura objetos, materiales, animación y cámara.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
