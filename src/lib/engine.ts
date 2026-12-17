import init, { engine_version, trace_rgba } from '../wasm/pkg/logo_engine.js';
import {
  DEFAULT_TRACE_OPTIONS,
  traceImageDataFallback,
  type TraceOptions,
  type TraceResult,
} from './traceFallback';

let initPromise: Promise<string> | null = null;
let engineReady = false;

export function initEngine(): Promise<string> {
  if (initPromise) return initPromise;
  initPromise = init()
    .then(() => {
      engineReady = true;
      return engine_version();
    })
    .catch((error) => {
      console.warn('[3D Logo Studio] Rust/WASM engine unavailable, using JS fallback.', error);
      initPromise = null;
      engineReady = false;
      throw error;
    });
  return initPromise;
}

export function isEngineReady() {
  return engineReady;
}

export function traceImageData(imageData: ImageData, options: Partial<TraceOptions>): TraceResult {
  const opts: TraceOptions = { ...DEFAULT_TRACE_OPTIONS, ...options };
  if (engineReady) {
    try {
      const result = trace_rgba(new Uint8Array(imageData.data), imageData.width, imageData.height, opts) as TraceResult;
      return { ...result, engine: 'rust-wasm' };
    } catch (error) {
      console.warn('[3D Logo Studio] WASM trace failed, using JS fallback.', error);
    }
  }
  return traceImageDataFallback(imageData, opts);
}

export type { TraceOptions, TraceResult, TraceShape } from './traceFallback';
