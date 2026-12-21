import type { Project, SourceData, Vec3 } from '../types';
import { createEmptyProject } from './defaults';
import { downloadBlob, sanitizeFilename } from './utils';
import { isValidUvRect } from './uv';

const DB_NAME = '3d-logo-studio';
const STORE = 'autosave';
const KEY = 'current-project';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveAutosave(project: Project): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(JSON.stringify({ project }), KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch (error) {
    console.warn('Autosave failed', error);
  }
}

export async function loadAutosave(): Promise<Project | null> {
  try {
    const db = await openDb();
    const value = await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(KEY);
      req.onsuccess = () => resolve((req.result as string | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!value) return null;
    const parsed = JSON.parse(value);
    return normalizeProject(parsed.project ?? parsed);
  } catch (error) {
    console.warn('Autosave restore failed', error);
    return null;
  }
}

export async function clearAutosave(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    /* ignore */
  }
}

function normalizeSource(source: unknown): SourceData | null {
  if (!source || typeof source !== 'object') return null;
  const s = source as Partial<SourceData>;
  if (!Array.isArray(s.shapes)) return null;
  return {
    name: s.name ?? 'logo',
    kind: s.kind === 'svg' ? 'svg' : 'raster',
    mime: s.mime ?? 'image/png',
    dataUrl: s.dataUrl ?? '',
    width: s.width ?? 512,
    height: s.height ?? 512,
    palette: Array.isArray(s.palette) ? s.palette : [],
    uvRect: isValidUvRect(s.uvRect) ? { ...s.uvRect } : undefined,
    shapes: s.shapes
      .filter((shape) => shape && Array.isArray(shape.contours) && shape.contours.length > 0)
      .map((shape) => ({
        id: shape.id ?? `shape_${Math.random().toString(36).slice(2)}`,
        contours: shape.contours,
        color: shape.color ?? '#c9a35c',
        visible: shape.visible !== false,
        area: shape.area,
      })),
  };
}

function normalizeCamera(candidate: Project['camera'] | undefined, base: Project['camera']): Project['camera'] {
  const next = { ...base, ...(candidate ?? {}) };
  const vec3 = (value: unknown, fallback: Vec3): Vec3 =>
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((entry) => typeof entry === 'number' && Number.isFinite(entry))
      ? [value[0], value[1], value[2]]
      : fallback;
  next.position = vec3(next.position, base.position);
  next.target = vec3(next.target, base.target);
  if (!Number.isFinite(next.fov) || next.fov < 10 || next.fov > 120) next.fov = base.fov;
  return next;
}

export function normalizeProject(input: unknown): Project | null {
  if (!input || typeof input !== 'object') return null;
  const candidate = input as Partial<Project> & Record<string, unknown>;
  if (!candidate.geometry || !candidate.sources) return null;
  const base = createEmptyProject(candidate.name || 'Proyecto');
  return {
    ...base,
    ...candidate,
    version: 1,
    id: candidate.id ?? base.id,
    name: candidate.name ?? base.name,
    createdAt: candidate.createdAt ?? base.createdAt,
    updatedAt: candidate.updatedAt ?? base.updatedAt,
    sources: {
      front: normalizeSource(candidate.sources?.front),
      back: normalizeSource(candidate.sources?.back),
    },
    geometry: { ...base.geometry, ...(candidate.geometry ?? {}) },
    material: { ...base.material, ...(candidate.material ?? {}) },
    twoFace: {
      ...base.twoFace,
      ...(candidate.twoFace ?? {}),
      material: { ...base.twoFace.material, ...(candidate.twoFace?.material ?? {}) },
    },
    text: {
      ...base.text,
      ...(candidate.text ?? {}),
      enabled: candidate.text?.enabled === true,
      customFont:
        candidate.text?.customFont &&
        typeof candidate.text.customFont.dataUrl === 'string' &&
        typeof candidate.text.customFont.name === 'string'
          ? {
              id: candidate.text.customFont.id ?? 'custom-font',
              name: candidate.text.customFont.name,
              dataUrl: candidate.text.customFont.dataUrl,
            }
          : null,
    },
    textMaterials: {
      front: { ...base.textMaterials.front, ...(candidate.textMaterials?.front ?? {}) },
      bevel: { ...base.textMaterials.bevel, ...(candidate.textMaterials?.bevel ?? {}) },
      side: { ...base.textMaterials.side, ...(candidate.textMaterials?.side ?? {}) },
      back: { ...base.textMaterials.back, ...(candidate.textMaterials?.back ?? {}) },
    },
    transform: { ...base.transform, ...(candidate.transform ?? {}) },
    lighting: {
      ...base.lighting,
      ...(candidate.lighting ?? {}),
      background: {
        ...base.lighting.background,
        ...(candidate.lighting?.background ?? {}),
      },
    },
    camera: normalizeCamera(candidate.camera, base.camera),
    visibility: { ...base.visibility, ...(candidate.visibility ?? {}) },
    animation: {
      ...base.animation,
      ...(candidate.animation ?? {}),
      tracks: Array.isArray(candidate.animation?.tracks) ? candidate.animation.tracks : [],
    },
    exportSettings: { ...base.exportSettings, ...(candidate.exportSettings ?? {}) },
  };
}

export function projectToBlob(project: Project): Blob {
  const payload = {
    app: '3d-logo-studio',
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    project,
  };
  return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
}

export function downloadProjectFile(project: Project) {
  downloadBlob(projectToBlob(project), `${sanitizeFilename(project.name)}.3dlogo`);
}

export async function readProjectFile(file: File): Promise<Project> {
  const text = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('El archivo no contiene JSON válido.');
  }
  const candidate = (parsed as { project?: unknown })?.project ?? parsed;
  const project = normalizeProject(candidate);
  if (!project) throw new Error('El archivo no es un proyecto válido de 3D Logo Studio.');
  return project;
}
