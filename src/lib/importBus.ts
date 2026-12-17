import type { ImportTarget } from '../types';
import { useStudio } from '../store/studioStore';

let pending: { file: File; target: ImportTarget } | null = null;

/**
 * Queues a dropped image so the import dialog can pick it up as soon as it
 * mounts/opens. Used by the app-level drag & drop handler.
 */
export function queueImport(file: File, target: ImportTarget = 'front') {
  pending = { file, target };
  const store = useStudio.getState();
  store.setImportTarget(target);
  store.setDialog('import');
}

export function takePendingImport(): { file: File; target: ImportTarget } | null {
  const current = pending;
  pending = null;
  return current;
}
