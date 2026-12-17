import { create } from 'zustand';
import { produce } from 'immer';
import type {
  Channel,
  DialogName,
  ImportTarget,
  Keyframe,
  LeftTab,
  LogoShape,
  Project,
  SourceData,
} from '../types';
import { CHANNEL_LABEL, uid } from '../types';
import {
  ANIMATION_PRESETS,
  animationEnd,
  buildPresetTracks,
  evaluateTrack,
  getAnimationPreset,
  presetParams,
  type AnimationParams,
  type AnimationPreset,
} from '../lib/animations';
import { createDuplicateProject, createEmptyProject, createSampleProject } from '../lib/defaults';

export type ToastKind = 'info' | 'success' | 'warning' | 'error';

export interface Toast {
  id: string;
  message: string;
  kind: ToastKind;
}

export interface HistoryEntry {
  project: Project;
  label: string;
}

export type EngineStatus = 'loading' | 'ready' | 'fallback';

export interface SelectedKeyframe {
  trackId: string;
  keyframeId: string;
}

interface UpdateOptions {
  record?: boolean;
  coalesce?: boolean;
}

interface StudioState {
  project: Project;
  time: number;
  playing: boolean;
  exporting: boolean;
  dialog: DialogName;
  importTarget: ImportTarget;
  leftTab: LeftTab;
  activeTrackId: string | null;
  selectedKeyframe: SelectedKeyframe | null;
  toasts: Toast[];
  past: HistoryEntry[];
  future: HistoryEntry[];
  lastAction: string;
  lastActionAt: number;
  dirty: boolean;
  savedAt: number | null;
  engineStatus: EngineStatus;
  engineVersion: string;
  previewQuality: number;
  autosave: boolean;

  update: (label: string, recipe: (draft: Project) => void, options?: UpdateOptions) => void;
  undo: () => void;
  redo: () => void;
  setProject: (project: Project, options?: { keepHistory?: boolean }) => void;
  newProject: () => void;
  loadSample: () => void;
  duplicateProject: () => void;
  renameProject: (name: string) => void;
  setTime: (time: number) => void;
  play: () => void;
  pause: () => void;
  stop: () => void;
  togglePlay: () => void;
  setDialog: (dialog: DialogName) => void;
  setImportTarget: (target: ImportTarget) => void;
  setLeftTab: (tab: LeftTab) => void;
  pushToast: (message: string, kind?: ToastKind) => void;
  dismissToast: (id: string) => void;
  setExporting: (exporting: boolean) => void;
  addSource: (target: ImportTarget, source: SourceData) => void;
  removeSource: (target: ImportTarget) => void;
  updateShape: (target: ImportTarget, shapeId: string, patch: Partial<LogoShape>, options?: UpdateOptions) => void;
  deleteShape: (target: ImportTarget, shapeId: string) => void;
  applyAnimationPreset: (presetId: string, params?: Partial<AnimationParams>) => void;
  clearAnimation: () => void;
  addTrack: (channel: Channel) => string | null;
  removeTrack: (trackId: string) => void;
  addKeyframe: (trackId: string, time?: number, value?: number) => void;
  updateKeyframe: (
    trackId: string,
    keyframeId: string,
    patch: Partial<Keyframe>,
    options?: UpdateOptions,
  ) => void;
  removeKeyframe: (trackId: string, keyframeId: string) => void;
  setActiveTrack: (trackId: string | null) => void;
  setSelectedKeyframe: (selected: SelectedKeyframe | null) => void;
  setTrackMuted: (trackId: string, muted: boolean) => void;
  setPreviewQuality: (quality: number) => void;
  setAutosave: (value: boolean) => void;
  markSaved: () => void;
  setEngineStatus: (status: EngineStatus, version?: string) => void;
}

const MAX_HISTORY = 80;

function readSetting(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function defaultChannelValue(channel: Channel): number {
  if (channel === 'scale' || channel === 'opacity') return 1;
  return 0;
}

const initialProject = createSampleProject();

export const useStudio = create<StudioState>()((set, get) => ({
  project: initialProject,
  time: 0,
  playing: false,
  exporting: false,
  dialog: null,
  importTarget: 'front',
  leftTab: 'objects',
  activeTrackId: null,
  selectedKeyframe: null,
  toasts: [],
  past: [],
  future: [],
  lastAction: '',
  lastActionAt: 0,
  dirty: false,
  savedAt: null,
  engineStatus: 'loading',
  engineVersion: '',
  previewQuality: Number(readSetting('3dls-quality', '1.5')) || 1.5,
  autosave: readSetting('3dls-autosave', 'true') !== 'false',

  update: (label, recipe, options = {}) => {
    const state = get();
    const { record = true, coalesce = false } = options;
    const nextProject = produce(state.project, (draft) => {
      recipe(draft);
      draft.updatedAt = Date.now();
    });
    if (nextProject === state.project) return;
    const now = Date.now();
    const pushHistory =
      record && (!coalesce || state.lastAction !== label || now - state.lastActionAt > 700);
    set({
      project: nextProject,
      past: pushHistory
        ? [...state.past.slice(-(MAX_HISTORY - 1)), { project: state.project, label }]
        : state.past,
      future: record ? [] : state.future,
      lastAction: label,
      lastActionAt: now,
      dirty: true,
    });
  },

  undo: () => {
    const state = get();
    const entry = state.past[state.past.length - 1];
    if (!entry) return;
    set({
      project: entry.project,
      past: state.past.slice(0, -1),
      future: [{ project: state.project, label: entry.label }, ...state.future].slice(0, MAX_HISTORY),
      lastAction: '',
      lastActionAt: 0,
      dirty: true,
      playing: false,
      time: Math.min(state.time, entry.project.animation.duration),
    });
  },

  redo: () => {
    const state = get();
    const entry = state.future[0];
    if (!entry) return;
    set({
      project: entry.project,
      past: [...state.past, { project: state.project, label: entry.label }].slice(-MAX_HISTORY),
      future: state.future.slice(1),
      lastAction: '',
      lastActionAt: 0,
      dirty: true,
      playing: false,
      time: Math.min(state.time, entry.project.animation.duration),
    });
  },

  setProject: (project, options = {}) => {
    const keepHistory = options.keepHistory ?? false;
    set((state) => ({
      project,
      time: 0,
      playing: false,
      activeTrackId: null,
      selectedKeyframe: null,
      dirty: false,
      savedAt: Date.now(),
      past: keepHistory ? state.past : [],
      future: keepHistory ? state.future : [],
      lastAction: '',
      lastActionAt: 0,
    }));
  },

  newProject: () => {
    const project = createEmptyProject();
    set({
      project,
      time: 0,
      playing: false,
      activeTrackId: null,
      selectedKeyframe: null,
      dirty: true,
      past: [],
      future: [],
      lastAction: '',
      lastActionAt: 0,
      dialog: null,
    });
    get().pushToast('Nuevo proyecto creado', 'success');
  },

  loadSample: () => {
    const project = createSampleProject();
    set({
      project,
      time: 0,
      playing: false,
      activeTrackId: null,
      selectedKeyframe: null,
      dirty: false,
      past: [],
      future: [],
      lastAction: '',
      lastActionAt: 0,
    });
    get().pushToast('Proyecto de ejemplo cargado', 'info');
  },

  duplicateProject: () => {
    const project = createDuplicateProject(get().project);
    set({
      project,
      time: 0,
      playing: false,
      activeTrackId: null,
      selectedKeyframe: null,
      dirty: true,
      past: [],
      future: [],
      lastAction: '',
      lastActionAt: 0,
    });
    get().pushToast('Proyecto duplicado', 'success');
  },

  renameProject: (name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    get().update('project-name', (draft) => {
      draft.name = trimmed;
    }, { coalesce: true });
  },

  setTime: (time) => {
    const { project } = get();
    set({ time: Math.max(0, Math.min(project.animation.duration, time)) });
  },

  play: () => {
    const { time, project } = get();
    const atEnd = time >= project.animation.duration - 0.001;
    set({ playing: true, time: atEnd ? 0 : time });
  },

  pause: () => set({ playing: false }),
  stop: () => set({ playing: false, time: 0 }),
  togglePlay: () => (get().playing ? get().pause() : get().play()),

  setDialog: (dialog) => set({ dialog }),
  setImportTarget: (importTarget) => set({ importTarget }),
  setLeftTab: (leftTab) => set({ leftTab }),

  pushToast: (message, kind = 'info') => {
    const toast: Toast = { id: uid('toast'), message, kind };
    set((state) => ({ toasts: [...state.toasts.slice(-3), toast] }));
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== toast.id) }));
    }, 4200);
  },

  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),

  setExporting: (exporting) => set({ exporting }),

  addSource: (target, source) => {
    get().update(`import-${target}`, (draft) => {
      if (target === 'front') {
        draft.sources.front = source;
      } else {
        draft.sources.back = source;
        draft.twoFace.enabled = true;
        draft.twoFace.useDifferentBack = true;
      }
    });
    get().pushToast(
      target === 'front'
        ? `Logotipo importado: ${source.shapes.length} formas`
        : `Cara trasera importada: ${source.shapes.length} formas`,
      'success',
    );
  },

  removeSource: (target) => {
    get().update(`remove-source-${target}`, (draft) => {
      if (target === 'front') {
        draft.sources.front = null;
      } else {
        draft.sources.back = null;
        draft.twoFace.useDifferentBack = false;
      }
    });
  },

  updateShape: (target, shapeId, patch, options = { record: true, coalesce: true }) => {
    get().update(
      `shape-${target}-${shapeId}`,
      (draft) => {
        const source = target === 'front' ? draft.sources.front : draft.sources.back;
        if (!source) return;
        const shape = source.shapes.find((s) => s.id === shapeId);
        if (shape) Object.assign(shape, patch);
      },
      options,
    );
  },

  deleteShape: (target, shapeId) => {
    get().update(`delete-shape-${target}`, (draft) => {
      const source = target === 'front' ? draft.sources.front : draft.sources.back;
      if (!source) return;
      source.shapes = source.shapes.filter((s) => s.id !== shapeId);
    });
    get().pushToast('Forma eliminada', 'info');
  },

  applyAnimationPreset: (presetId, params) => {
    const preset = getAnimationPreset(presetId);
    if (!preset) return;
    const merged = presetParams(preset, params);
    const { tracks, total } = buildPresetTracks(preset, merged);
    if (!tracks.length) return;
    const channels = new Set(tracks.map((t) => t.channel));
    const state = get();
    const remaining = state.project.animation.tracks.filter((t) => !channels.has(t.channel));
    const nextTracks = [...remaining, ...tracks];
    const duration = Math.max(1, Math.ceil(Math.max(total, animationEnd(nextTracks)) * 10) / 10);
    get().update('apply-animation', (draft) => {
      draft.animation.tracks = nextTracks;
      draft.animation.duration = duration;
    });
    set({
      activeTrackId: tracks[0]?.id ?? null,
      selectedKeyframe: null,
      time: 0,
      playing: true,
    });
    get().pushToast(`${preset.name} aplicada · ${tracks.length} pistas`, 'success');
  },

  clearAnimation: () => {
    get().update('clear-animation', (draft) => {
      draft.animation.tracks = [];
    });
    set({ activeTrackId: null, selectedKeyframe: null, time: 0, playing: false });
    get().pushToast('Animación eliminada', 'info');
  },

  addTrack: (channel) => {
    const state = get();
    const existing = state.project.animation.tracks.find((t) => t.channel === channel);
    if (existing) {
      set({ activeTrackId: existing.id });
      return existing.id;
    }
    const trackId = uid('trk');
    const time = state.time;
    get().update('add-track', (draft) => {
      draft.animation.tracks.push({
        id: trackId,
        channel,
        label: CHANNEL_LABEL[channel],
        muted: false,
        keyframes: [
          {
            id: uid('kf'),
            time,
            value: defaultChannelValue(channel),
            easing: 'easeInOut',
          },
        ],
      });
    });
    set({ activeTrackId: trackId });
    return trackId;
  },

  removeTrack: (trackId) => {
    get().update('remove-track', (draft) => {
      draft.animation.tracks = draft.animation.tracks.filter((t) => t.id !== trackId);
    });
    set((state) => ({
      activeTrackId: state.activeTrackId === trackId ? null : state.activeTrackId,
      selectedKeyframe: state.selectedKeyframe?.trackId === trackId ? null : state.selectedKeyframe,
    }));
  },

  addKeyframe: (trackId, time, value) => {
    const state = get();
    const track = state.project.animation.tracks.find((t) => t.id === trackId);
    if (!track) return;
    const at = Math.max(0, Math.min(state.project.animation.duration, time ?? state.time));
    const existing = track.keyframes.find((k) => Math.abs(k.time - at) < 0.002);
    const resolved = value ?? evaluateTrack(track, at) ?? defaultChannelValue(track.channel);
    const keyframeId = existing?.id ?? uid('kf');
    get().update('add-keyframe', (draft) => {
      const target = draft.animation.tracks.find((t) => t.id === trackId);
      if (!target) return;
      if (existing) {
        const kf = target.keyframes.find((k) => k.id === existing.id);
        if (kf) kf.value = resolved;
      } else {
        target.keyframes.push({ id: keyframeId, time: at, value: resolved, easing: 'easeInOut' });
        target.keyframes.sort((a, b) => a.time - b.time);
      }
    });
    set({ selectedKeyframe: { trackId, keyframeId }, activeTrackId: trackId });
  },

  updateKeyframe: (trackId, keyframeId, patch, options = { record: true, coalesce: true }) => {
    get().update(
      `kf-${trackId}-${keyframeId}`,
      (draft) => {
        const track = draft.animation.tracks.find((t) => t.id === trackId);
        const kf = track?.keyframes.find((k) => k.id === keyframeId);
        if (!kf) return;
        Object.assign(kf, patch);
        if (patch.time !== undefined) {
          kf.time = Math.max(0, Math.min(draft.animation.duration, patch.time));
          track!.keyframes.sort((a, b) => a.time - b.time);
        }
      },
      options,
    );
  },

  removeKeyframe: (trackId, keyframeId) => {
    get().update('remove-keyframe', (draft) => {
      const track = draft.animation.tracks.find((t) => t.id === trackId);
      if (!track) return;
      track.keyframes = track.keyframes.filter((k) => k.id !== keyframeId);
    });
    set({ selectedKeyframe: null });
  },

  setActiveTrack: (activeTrackId) => set({ activeTrackId }),
  setSelectedKeyframe: (selectedKeyframe) => set({ selectedKeyframe }),
  setTrackMuted: (trackId, muted) => {
    get().update('mute-track', (draft) => {
      const track = draft.animation.tracks.find((t) => t.id === trackId);
      if (track) track.muted = muted;
    });
  },

  setPreviewQuality: (quality) => {
    set({ previewQuality: quality });
    try {
      localStorage.setItem('3dls-quality', String(quality));
    } catch {
      /* ignore */
    }
  },

  setAutosave: (value) => {
    set({ autosave: value });
    try {
      localStorage.setItem('3dls-autosave', String(value));
    } catch {
      /* ignore */
    }
  },

  markSaved: () => set({ dirty: false, savedAt: Date.now() }),
  setEngineStatus: (engineStatus, engineVersion) =>
    set({ engineStatus, engineVersion: engineVersion ?? get().engineVersion }),
}));

export function listAnimationPresets(): AnimationPreset[] {
  return ANIMATION_PRESETS;
}
