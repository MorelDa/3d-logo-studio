import { useStudio } from '../store/studioStore';
import { downloadProjectFile, readProjectFile } from './project';

/** Opens a native file picker without needing a mounted input element. */
export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.position = 'fixed';
    input.style.left = '-9999px';
    document.body.appendChild(input);
    let settled = false;
    const finish = (file: File | null) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(file);
    };
    input.addEventListener('change', () => finish(input.files?.[0] ?? null));
    input.addEventListener('cancel', () => finish(null));
    input.click();
  });
}

export async function openProjectFile(): Promise<void> {
  const file = await pickFile('.3dlogo,.json,application/json');
  if (!file) return;
  const store = useStudio.getState();
  try {
    const project = await readProjectFile(file);
    store.setProject(project);
    store.markSaved();
    store.pushToast(`Proyecto abierto: ${project.name}`, 'success');
  } catch (error) {
    store.pushToast(error instanceof Error ? error.message : 'No se pudo abrir el proyecto.', 'error');
  }
}

export function saveProjectFile(): void {
  const store = useStudio.getState();
  try {
    downloadProjectFile(store.project);
    store.markSaved();
    store.pushToast('Proyecto descargado (.3dlogo)', 'success');
  } catch (error) {
    store.pushToast(error instanceof Error ? error.message : 'No se pudo guardar el proyecto.', 'error');
  }
}
