import type {
  AnimationTrack,
  Channel,
  Easing,
  Keyframe,
  Project,
  Vec3,
} from '../types';
import { CHANNEL_LABEL, uid } from '../types';

export function easingValue(easing: Easing, t: number): number {
  const x = Math.min(1, Math.max(0, t));
  switch (easing) {
    case 'linear':
      return x;
    case 'easeIn':
      return x * x * x;
    case 'easeOut':
      return 1 - Math.pow(1 - x, 3);
    case 'easeInOut':
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case 'step':
      return 0;
    case 'backOut': {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }
    case 'bounceOut': {
      const n1 = 7.5625;
      const d1 = 2.75;
      let v = x;
      if (v < 1 / d1) return n1 * v * v;
      if (v < 2 / d1) return n1 * (v -= 1.5 / d1) * v + 0.75;
      if (v < 2.5 / d1) return n1 * (v -= 2.25 / d1) * v + 0.9375;
      return n1 * (v -= 2.625 / d1) * v + 0.984375;
    }
    case 'elasticOut': {
      if (x === 0 || x === 1) return x;
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
    }
    default:
      return x;
  }
}

export const EASING_OPTIONS: { value: Easing; label: string }[] = [
  { value: 'linear', label: 'Lineal' },
  { value: 'easeIn', label: 'Aceleración' },
  { value: 'easeOut', label: 'Desaceleración' },
  { value: 'easeInOut', label: 'Suave (in-out)' },
  { value: 'backOut', label: 'Overshoot' },
  { value: 'bounceOut', label: 'Rebote' },
  { value: 'elasticOut', label: 'Elástico' },
  { value: 'step', label: 'Escalón' },
];

export function sortKeyframes(keyframes: Keyframe[]): Keyframe[] {
  return [...keyframes].sort((a, b) => a.time - b.time);
}

export function evaluateTrack(track: AnimationTrack, time: number): number | null {
  if (track.muted) return null;
  const frames = sortKeyframes(track.keyframes);
  if (frames.length === 0) return null;
  if (time <= frames[0].time) return frames[0].value;
  const last = frames[frames.length - 1];
  if (time >= last.time) return last.value;
  for (let i = 0; i < frames.length - 1; i++) {
    const a = frames[i];
    const b = frames[i + 1];
    if (time >= a.time && time <= b.time) {
      const span = b.time - a.time;
      if (span <= 1e-9) return b.value;
      const u = (time - a.time) / span;
      return a.value + (b.value - a.value) * easingValue(a.easing, u);
    }
  }
  return last.value;
}

export interface PoseOffsets {
  position: Vec3;
  rotation: Vec3;
  scale: number;
  opacity: number;
}

export function evaluateOffsets(project: Project, time: number): PoseOffsets {
  const pos: Vec3 = [0, 0, 0];
  const rot: Vec3 = [0, 0, 0];
  let scale = 1;
  let opacity = 1;
  const seen = new Set<Channel>();
  for (const track of project.animation.tracks) {
    if (seen.has(track.channel)) continue;
    const value = evaluateTrack(track, time);
    if (value === null) continue;
    seen.add(track.channel);
    switch (track.channel) {
      case 'posX':
        pos[0] = value;
        break;
      case 'posY':
        pos[1] = value;
        break;
      case 'posZ':
        pos[2] = value;
        break;
      case 'rotX':
        rot[0] = value;
        break;
      case 'rotY':
        rot[1] = value;
        break;
      case 'rotZ':
        rot[2] = value;
        break;
      case 'scale':
        scale = value;
        break;
      case 'opacity':
        opacity = Math.min(1, Math.max(0, value));
        break;
    }
  }
  return { position: pos, rotation: rot, scale, opacity };
}

/* ------------------------------------------------------------------ */
/* Presets                                                             */
/* ------------------------------------------------------------------ */

export type AnimationCategory = 'entrada' | 'rotacion' | 'movimiento' | 'salida';
export type AnimationDirection = 'left' | 'right' | 'up' | 'down';

export interface AnimationParams {
  duration: number;
  intensity: number;
  delay: number;
  direction: AnimationDirection;
  curve: Easing;
  repeat: number;
}

export interface TrackDraft {
  channel: Channel;
  label: string;
  keyframes: { time: number; value: number; easing: Easing }[];
}

export interface AnimationPreset {
  id: string;
  name: string;
  category: AnimationCategory;
  description: string;
  defaults: Partial<AnimationParams>;
  build: (p: AnimationParams) => TrackDraft[];
}

export const CATEGORY_LABEL: Record<AnimationCategory, string> = {
  entrada: 'Entrada',
  rotacion: 'Rotación',
  movimiento: 'Movimiento',
  salida: 'Salida',
};

export const DEFAULT_ANIMATION_PARAMS: AnimationParams = {
  duration: 1.6,
  intensity: 1,
  delay: 0,
  direction: 'right',
  curve: 'easeInOut',
  repeat: 1,
};

const R = (v: number) => Math.round(v * 1000) / 1000;
const signH = (dir: AnimationDirection) => (dir === 'left' ? -1 : 1);
const signV = (dir: AnimationDirection) => (dir === 'down' ? -1 : 1);

function kf(time: number, value: number, easing: Easing): { time: number; value: number; easing: Easing } {
  return { time: R(Math.max(0, time)), value: R(value), easing };
}

/** Builds keyframes for N cycles, each cycle occupies `duration` seconds after `delay`. */
function cycles(p: AnimationParams, fn: (start: number, cycle: number) => TrackDraft[]): TrackDraft[] {
  const map = new Map<string, TrackDraft>();
  const n = Math.max(1, Math.round(p.repeat));
  for (let c = 0; c < n; c++) {
    const start = p.delay + c * p.duration;
    for (const draft of fn(start, c)) {
      let existing = map.get(draft.channel);
      if (!existing) {
        existing = { ...draft, label: draft.label, keyframes: [] };
        map.set(draft.channel, existing);
      }
      existing.keyframes.push(...draft.keyframes);
    }
  }
  return [...map.values()].map((t) => ({ ...t, keyframes: sortKeyframes(t.keyframes as Keyframe[]) }));
}

function opacityTrack(label: string, frames: { time: number; value: number; easing: Easing }[]): TrackDraft {
  return { channel: 'opacity', label, keyframes: frames };
}

function preset(
  id: string,
  name: string,
  category: AnimationCategory,
  description: string,
  defaults: Partial<AnimationParams>,
  build: (p: AnimationParams) => TrackDraft[],
): AnimationPreset {
  return { id, name, category, description, defaults, build };
}

export const ANIMATION_PRESETS: AnimationPreset[] = [
  // ---------------------------- ENTRADA ----------------------------
  preset('fade-in', 'Fundido de entrada', 'entrada', 'Aparece desde transparente.', { duration: 1.2 }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'opacity',
        label: 'Fundido',
        keyframes: [kf(s, 0, p.curve), kf(s + p.duration, 1, p.curve)],
      },
    ]),
  ),
  preset('zoom-in', 'Zoom de entrada', 'entrada', 'Escala desde el fondo con fundido.', { duration: 1.4, curve: 'easeOut' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'scale',
        label: 'Zoom',
        keyframes: [kf(s, 1 - 0.55 * p.intensity, 'easeOut'), kf(s + p.duration, 1, 'easeOut')],
      },
      opacityTrack('Aparición', [kf(s, 0, 'easeOut'), kf(s + p.duration * 0.45, 1, 'easeOut')]),
    ]),
  ),
  preset('scale-up', 'Escala ascendente', 'entrada', 'Crece con un ligero rebote.', { duration: 1.1, curve: 'backOut' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'scale',
        label: 'Escala',
        keyframes: [kf(s, Math.max(0.05, 1 - 0.7 * p.intensity), p.curve), kf(s + p.duration, 1, p.curve)],
      },
    ]),
  ),
  preset('pop-up', 'Pop Up', 'entrada', 'Aparición elástica con rebote de escala.', { duration: 1.2, curve: 'backOut' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'scale',
        label: 'Pop',
        keyframes: [kf(s, 0.05, 'backOut'), kf(s + p.duration, 1, 'backOut')],
      },
      {
        channel: 'posY',
        label: 'Elevación',
        keyframes: [kf(s, -0.35 * p.intensity * signV(p.direction), 'easeOut'), kf(s + p.duration * 0.7, 0, 'easeOut')],
      },
    ]),
  ),
  preset('bounce-in', 'Rebote', 'entrada', 'Cae y rebota hasta reposar.', { duration: 1.5, curve: 'bounceOut' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'posY',
        label: 'Caída con rebote',
        keyframes: [
          kf(s, (p.direction === 'up' ? -1 : 1) * 1.4 * p.intensity, 'bounceOut'),
          kf(s + p.duration, 0, 'bounceOut'),
        ],
      },
      {
        channel: 'scale',
        label: 'Impacto',
        keyframes: [kf(s, 0.85, 'easeOut'), kf(s + p.duration, 1, 'easeOut')],
      },
      opacityTrack('Aparición', [kf(s, 0.2, 'linear'), kf(s + 0.25, 1, 'linear')]),
    ]),
  ),
  preset('slide-in', 'Entrada lateral', 'entrada', 'Desliza desde un lateral.', { duration: 1.3, curve: 'easeOut', direction: 'left' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'posX',
        label: 'Deslizamiento X',
        keyframes: [kf(s, 2.4 * p.intensity * signH(p.direction), 'easeOut'), kf(s + p.duration, 0, 'easeOut')],
      },
      opacityTrack('Aparición', [kf(s, 0, 'easeOut'), kf(s + p.duration * 0.6, 1, 'easeOut')]),
    ]),
  ),
  preset('rise-in', 'Entrada vertical', 'entrada', 'Sube o baja desde fuera de cuadro.', { duration: 1.3, curve: 'easeOut', direction: 'down' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'posY',
        label: 'Desplazamiento Y',
        keyframes: [kf(s, 1.9 * p.intensity * signV(p.direction), 'easeOut'), kf(s + p.duration, 0, 'easeOut')],
      },
      opacityTrack('Aparición', [kf(s, 0, 'easeOut'), kf(s + p.duration * 0.6, 1, 'easeOut')]),
    ]),
  ),
  preset('depth-in', 'Entrada desde profundidad', 'entrada', 'Llega desde el fondo del visor.', { duration: 1.6, curve: 'easeOut' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'posZ',
        label: 'Profundidad Z',
        keyframes: [kf(s, -3.2 * p.intensity, 'easeOut'), kf(s + p.duration, 0, 'easeOut')],
      },
      {
        channel: 'scale',
        label: 'Escala',
        keyframes: [kf(s, 0.6, 'easeOut'), kf(s + p.duration, 1, 'easeOut')],
      },
      opacityTrack('Aparición', [kf(s, 0, 'easeOut'), kf(s + p.duration * 0.7, 1, 'easeOut')]),
    ]),
  ),
  preset('rotate-in', 'Rotación de entrada', 'entrada', 'Gira sobre su eje mientras aparece.', { duration: 1.5, curve: 'easeOut' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'rotY',
        label: 'Rotación Y',
        keyframes: [kf(s, 180 * p.intensity * signH(p.direction), 'easeOut'), kf(s + p.duration, 0, 'easeOut')],
      },
      opacityTrack('Aparición', [kf(s, 0, 'easeOut'), kf(s + p.duration * 0.65, 1, 'easeOut')]),
    ]),
  ),
  preset('spin-in', 'Giro con aparición', 'entrada', 'Giro completo de 360° con escalado.', { duration: 1.8, curve: 'easeOut' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'rotY',
        label: 'Giro de entrada',
        keyframes: [kf(s, -360 * p.intensity * signH(p.direction), 'easeOut'), kf(s + p.duration, 0, 'easeOut')],
      },
      {
        channel: 'scale',
        label: 'Escala',
        keyframes: [kf(s, 0.35, 'easeOut'), kf(s + p.duration * 0.8, 1, 'easeOut')],
      },
      opacityTrack('Aparición', [kf(s, 0, 'easeOut'), kf(s + p.duration * 0.5, 1, 'easeOut')]),
    ]),
  ),
  preset('explode-in', 'Explosión de piezas', 'entrada', 'Expansión con giro y sobreescala inicial.', { duration: 1.7, curve: 'easeOut' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'scale',
        label: 'Expansión',
        keyframes: [
          kf(s, 1 + 1.6 * p.intensity, 'easeOut'),
          kf(s + p.duration * 0.55, 0.92, 'easeInOut'),
          kf(s + p.duration, 1, 'easeOut'),
        ],
      },
      {
        channel: 'rotZ',
        label: 'Giro Z',
        keyframes: [kf(s, 28 * p.intensity * signH(p.direction), 'easeOut'), kf(s + p.duration, 0, 'easeOut')],
      },
      opacityTrack('Aparición', [kf(s, 0, 'easeOut'), kf(s + p.duration * 0.35, 1, 'easeOut')]),
    ]),
  ),

  // ---------------------------- ROTACIÓN ----------------------------
  preset('spin-y', 'Giro horizontal 360°', 'rotacion', 'Vuelta completa sobre el eje vertical.', { duration: 2, curve: 'linear' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'rotY',
        label: 'Giro horizontal',
        keyframes: [kf(s, 0, p.curve), kf(s + p.duration, 360 * p.intensity * signH(p.direction), p.curve)],
      },
    ]),
  ),
  preset('spin-x', 'Giro vertical 360°', 'rotacion', 'Vuelta completa sobre el eje horizontal.', { duration: 2, curve: 'linear' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'rotX',
        label: 'Giro vertical',
        keyframes: [kf(s, 0, p.curve), kf(s + p.duration, 360 * p.intensity * signV(p.direction), p.curve)],
      },
    ]),
  ),
  preset('continuous-spin', 'Giro continuo', 'rotacion', 'Rotación constante en bucle.', { duration: 3, curve: 'linear', repeat: 2 }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'rotY',
        label: 'Giro continuo',
        keyframes: [kf(s, 0, 'linear'), kf(s + p.duration, 360 * p.intensity * signH(p.direction), 'linear')],
      },
    ]),
  ),
  preset('diagonal-spin', 'Rotación diagonal', 'rotacion', 'Gira sobre dos ejes a la vez.', { duration: 2.4, curve: 'easeInOut' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'rotY',
        label: 'Diagonal Y',
        keyframes: [kf(s, 0, p.curve), kf(s + p.duration, 360 * p.intensity * signH(p.direction), p.curve)],
      },
      {
        channel: 'rotX',
        label: 'Diagonal X',
        keyframes: [kf(s, 0, p.curve), kf(s + p.duration, 360 * p.intensity * signV(p.direction), p.curve)],
      },
    ]),
  ),
  preset('spin-with-pause', 'Rotación con pausa', 'rotacion', 'Vuelta con pausas intermedias.', { duration: 2.6, curve: 'easeInOut' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'rotY',
        label: 'Giro con pausa',
        keyframes: [
          kf(s, 0, 'easeInOut'),
          kf(s + p.duration * 0.26, 120 * p.intensity * signH(p.direction), 'easeInOut'),
          kf(s + p.duration * 0.4, 120 * p.intensity * signH(p.direction), 'easeInOut'),
          kf(s + p.duration * 0.66, 240 * p.intensity * signH(p.direction), 'easeInOut'),
          kf(s + p.duration * 0.8, 240 * p.intensity * signH(p.direction), 'easeInOut'),
          kf(s + p.duration, 360 * p.intensity * signH(p.direction), 'easeInOut'),
        ],
      },
    ]),
  ),
  preset('spin-swing', 'Rotación de ida y vuelta', 'rotacion', 'Oscila entre dos ángulos.', { duration: 2.4, curve: 'easeInOut', repeat: 2 }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'rotY',
        label: 'Vaivén',
        keyframes: [
          kf(s, 0, 'easeInOut'),
          kf(s + p.duration * 0.5, 75 * p.intensity * signH(p.direction), 'easeInOut'),
          kf(s + p.duration, 0, 'easeInOut'),
        ],
      },
    ]),
  ),
  preset('spin-accel', 'Giro con aceleración', 'rotacion', 'Aumenta la velocidad progresivamente.', { duration: 2.2, curve: 'easeIn' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'rotY',
        label: 'Giro acelerado',
        keyframes: [kf(s, 0, 'easeIn'), kf(s + p.duration, 360 * p.intensity * signH(p.direction), 'easeIn')],
      },
    ]),
  ),
  preset('spin-decel', 'Giro con desaceleración', 'rotacion', 'Frena suavemente hasta detenerse.', { duration: 2.4, curve: 'easeOut' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'rotY',
        label: 'Giro desacelerado',
        keyframes: [kf(s, 0, 'easeOut'), kf(s + p.duration, 360 * p.intensity * signH(p.direction), 'easeOut')],
      },
    ]),
  ),

  // ---------------------------- MOVIMIENTO ----------------------------
  preset('bounce-loop', 'Rebote', 'movimiento', 'Saltos rítmicos.', { duration: 1.1, intensity: 0.6, curve: 'bounceOut' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'posY',
        label: 'Rebote',
        keyframes: [
          kf(s, 0, 'easeOut'),
          kf(s + p.duration * 0.36, 0.55 * p.intensity, 'bounceOut'),
          kf(s + p.duration, 0, 'easeIn'),
        ],
      },
      {
        channel: 'scale',
        label: 'Compresión',
        keyframes: [
          kf(s, 1, 'easeOut'),
          kf(s + p.duration * 0.08, 1 - 0.06 * p.intensity, 'easeOut'),
          kf(s + p.duration * 0.42, 1 + 0.05 * p.intensity, 'easeOut'),
          kf(s + p.duration, 1, 'easeInOut'),
        ],
      },
    ]),
  ),
  preset('float', 'Flotación', 'movimiento', 'Ondulación vertical suave y continua.', { duration: 3, intensity: 0.6, curve: 'easeInOut', repeat: 2 }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'posY',
        label: 'Flotación',
        keyframes: [
          kf(s, 0, 'easeInOut'),
          kf(s + p.duration * 0.25, 0.16 * p.intensity, 'easeInOut'),
          kf(s + p.duration * 0.5, 0, 'easeInOut'),
          kf(s + p.duration * 0.75, -0.12 * p.intensity, 'easeInOut'),
          kf(s + p.duration, 0, 'easeInOut'),
        ],
      },
      {
        channel: 'rotZ',
        label: 'Balanceo',
        keyframes: [
          kf(s, 0, 'easeInOut'),
          kf(s + p.duration * 0.25, 2.5 * p.intensity, 'easeInOut'),
          kf(s + p.duration * 0.75, -2.5 * p.intensity, 'easeInOut'),
          kf(s + p.duration, 0, 'easeInOut'),
        ],
      },
    ]),
  ),
  preset('lateral-move', 'Movimiento lateral', 'movimiento', 'Vaivén horizontal.', { duration: 2.4, intensity: 0.7, curve: 'easeInOut', repeat: 2 }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'posX',
        label: 'Vaivén lateral',
        keyframes: [
          kf(s, 0, 'easeInOut'),
          kf(s + p.duration * 0.5, 0.5 * p.intensity * signH(p.direction), 'easeInOut'),
          kf(s + p.duration, 0, 'easeInOut'),
        ],
      },
    ]),
  ),
  preset('vertical-move', 'Movimiento vertical', 'movimiento', 'Desplazamiento arriba y abajo.', { duration: 2.4, intensity: 0.7, curve: 'easeInOut', repeat: 2 }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'posY',
        label: 'Vaivén vertical',
        keyframes: [
          kf(s, 0, 'easeInOut'),
          kf(s + p.duration * 0.5, 0.45 * p.intensity * signV(p.direction === 'down' ? 'down' : 'up'), 'easeInOut'),
          kf(s + p.duration, 0, 'easeInOut'),
        ],
      },
    ]),
  ),
  preset('pulse', 'Pulsación', 'movimiento', 'Latido de escala regular.', { duration: 1, intensity: 0.8, curve: 'easeInOut', repeat: 3 }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'scale',
        label: 'Pulsación',
        keyframes: [
          kf(s, 1, 'easeInOut'),
          kf(s + p.duration * 0.5, 1 + 0.1 * p.intensity, 'easeInOut'),
          kf(s + p.duration, 1, 'easeInOut'),
        ],
      },
    ]),
  ),
  preset('sway', 'Oscilación', 'movimiento', 'Balanceo angular.', { duration: 2, intensity: 0.8, curve: 'easeInOut', repeat: 2 }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'rotZ',
        label: 'Oscilación Z',
        keyframes: [
          kf(s, -6 * p.intensity, 'easeInOut'),
          kf(s + p.duration * 0.5, 6 * p.intensity, 'easeInOut'),
          kf(s + p.duration, -6 * p.intensity, 'easeInOut'),
        ],
      },
    ]),
  ),
  preset('elastic', 'Movimiento elástico', 'movimiento', 'Rebote elástico vertical.', { duration: 1.8, curve: 'elasticOut' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'posY',
        label: 'Elástico Y',
        keyframes: [kf(s, -0.9 * p.intensity, 'elasticOut'), kf(s + p.duration, 0, 'elasticOut')],
      },
    ]),
  ),
  preset('overshoot-in', 'Entrada con overshoot', 'movimiento', 'Llega, se pasa y vuelve a su sitio.', { duration: 1.4, curve: 'backOut' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'posX',
        label: 'Overshoot X',
        keyframes: [kf(s, 2.2 * p.intensity * signH(p.direction), 'backOut'), kf(s + p.duration, 0, 'backOut')],
      },
      {
        channel: 'scale',
        label: 'Overshoot escala',
        keyframes: [kf(s, 0.8, 'backOut'), kf(s + p.duration, 1, 'backOut')],
      },
      opacityTrack('Aparición', [kf(s, 0, 'easeOut'), kf(s + p.duration * 0.4, 1, 'easeOut')]),
    ]),
  ),

  // ---------------------------- SALIDA ----------------------------
  preset('fade-out', 'Fundido de salida', 'salida', 'Se desvanece hasta desaparecer.', { duration: 1.2 }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'opacity',
        label: 'Fundido de salida',
        keyframes: [kf(s, 1, p.curve), kf(s + p.duration, 0, p.curve)],
      },
    ]),
  ),
  preset('zoom-out', 'Zoom de salida', 'salida', 'Se aleja mientras se desvanece.', { duration: 1.4, curve: 'easeIn' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'scale',
        label: 'Alejamiento',
        keyframes: [kf(s, 1, p.curve), kf(s + p.duration, Math.max(0.1, 1 - 0.55 * p.intensity), p.curve)],
      },
      opacityTrack('Fundido', [kf(s + p.duration * 0.35, 1, 'easeIn'), kf(s + p.duration, 0, 'easeIn')]),
    ]),
  ),
  preset('disintegrate', 'Desintegración', 'salida', 'Se expande, gira y se desvanece.', { duration: 1.8, curve: 'easeIn' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'scale',
        label: 'Expansión',
        keyframes: [kf(s, 1, 'easeIn'), kf(s + p.duration * 0.3, 1.04, 'easeIn'), kf(s + p.duration, 0.05, 'easeIn')],
      },
      {
        channel: 'rotZ',
        label: 'Giro',
        keyframes: [kf(s, 0, 'easeIn'), kf(s + p.duration, 18 * p.intensity * signH(p.direction), 'easeIn')],
      },
      {
        channel: 'posY',
        label: 'Deriva',
        keyframes: [kf(s, 0, 'easeIn'), kf(s + p.duration, 0.35 * p.intensity, 'easeIn')],
      },
      opacityTrack('Fundido', [kf(s + p.duration * 0.35, 1, 'easeIn'), kf(s + p.duration, 0, 'easeIn')]),
    ]),
  ),
  preset('spin-out', 'Giro de salida', 'salida', 'Gira, reduce y desaparece.', { duration: 1.6, curve: 'easeIn' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'rotY',
        label: 'Giro de salida',
        keyframes: [kf(s, 0, 'easeIn'), kf(s + p.duration, 200 * p.intensity * signH(p.direction), 'easeIn')],
      },
      {
        channel: 'scale',
        label: 'Reducción',
        keyframes: [kf(s, 1, 'easeIn'), kf(s + p.duration, 0.35, 'easeIn')],
      },
      opacityTrack('Fundido', [kf(s + p.duration * 0.45, 1, 'easeIn'), kf(s + p.duration, 0, 'easeIn')]),
    ]),
  ),
  preset('fall', 'Caída', 'salida', 'Cae fuera de cuadro con rotación.', { duration: 1.3, curve: 'easeIn' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'posY',
        label: 'Caída',
        keyframes: [kf(s, 0, 'easeIn'), kf(s + p.duration, -3.2 * p.intensity, 'easeIn')],
      },
      {
        channel: 'rotZ',
        label: 'Vuelco',
        keyframes: [kf(s, 0, 'easeIn'), kf(s + p.duration, 22 * p.intensity * signH(p.direction), 'easeIn')],
      },
      opacityTrack('Fundido', [kf(s + p.duration * 0.6, 1, 'easeIn'), kf(s + p.duration, 0, 'easeIn')]),
    ]),
  ),
  preset('slide-out', 'Desplazamiento', 'salida', 'Sale deslizándose hacia un lado.', { duration: 1.3, curve: 'easeIn' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'posX',
        label: 'Desplazamiento X',
        keyframes: [kf(s, 0, 'easeIn'), kf(s + p.duration, 3.2 * p.intensity * signH(p.direction), 'easeIn')],
      },
      opacityTrack('Fundido', [kf(s + p.duration * 0.55, 1, 'easeIn'), kf(s + p.duration, 0, 'easeIn')]),
    ]),
  ),
  preset('shrink', 'Reducción progresiva', 'salida', 'Se encoge hasta un punto.', { duration: 1.5, curve: 'easeInOut' }, (p) =>
    cycles(p, (s) => [
      {
        channel: 'scale',
        label: 'Reducción',
        keyframes: [kf(s, 1, p.curve), kf(s + p.duration, 0.02, p.curve)],
      },
      opacityTrack('Fundido', [kf(s + p.duration * 0.6, 1, 'easeInOut'), kf(s + p.duration, 0, 'easeInOut')]),
    ]),
  ),
];

export function getAnimationPreset(id: string) {
  return ANIMATION_PRESETS.find((p) => p.id === id);
}

export function presetParams(preset: AnimationPreset, overrides: Partial<AnimationParams> = {}): AnimationParams {
  return { ...DEFAULT_ANIMATION_PARAMS, ...preset.defaults, ...overrides };
}

export function buildPresetTracks(preset: AnimationPreset, params: AnimationParams) {
  const drafts = preset.build(params);
  const repeat = Math.max(1, Math.round(params.repeat));
  const total = params.delay + params.duration * repeat;
  const tracks: AnimationTrack[] = drafts.map((draft) => ({
    id: uid('trk'),
    channel: draft.channel,
    label: draft.label || CHANNEL_LABEL[draft.channel],
    muted: false,
    keyframes: sortKeyframes(
      draft.keyframes.map((k) => ({
        id: uid('kf'),
        time: k.time,
        value: k.value,
        easing: k.easing,
      })),
    ),
  }));
  return { tracks, total };
}

export function trackEnd(track: AnimationTrack): number {
  return track.keyframes.reduce((m, k) => Math.max(m, k.time), 0);
}

export function animationEnd(tracks: AnimationTrack[]): number {
  return tracks.reduce((m, t) => Math.max(m, trackEnd(t)), 0);
}
