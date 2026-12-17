import { useMemo, useRef } from 'react';
import {
  Diamond,
  Film,
  Pause,
  Play,
  Plus,
  Repeat,
  SkipBack,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useStudio } from '../store/studioStore';
import { IconButton, NumberInput } from './ui';
import { EASING_OPTIONS, animationEnd } from '../lib/animations';
import { clamp, formatTime } from '../lib/utils';
import type { Easing } from '../types';

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.5, 2];
const FPS_OPTIONS = [12, 24, 25, 30, 50, 60];
const ROW_HEIGHT = 27;
const NICE_STEPS = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120];

function rulerLabel(time: number, step: number): string {
  if (time >= 60) {
    const m = Math.floor(time / 60);
    const s = Math.round(time % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }
  if (step < 1) return `${time.toFixed(step < 0.2 ? 2 : 1)}s`;
  return `${Math.round(time)}s`;
}

export function Timeline() {
  const project = useStudio((state) => state.project);
  const time = useStudio((state) => state.time);
  const playing = useStudio((state) => state.playing);
  const activeTrackId = useStudio((state) => state.activeTrackId);
  const selectedKeyframe = useStudio((state) => state.selectedKeyframe);

  const update = useStudio((state) => state.update);
  const setTime = useStudio((state) => state.setTime);
  const pause = useStudio((state) => state.pause);
  const stop = useStudio((state) => state.stop);
  const togglePlay = useStudio((state) => state.togglePlay);
  const addKeyframe = useStudio((state) => state.addKeyframe);
  const updateKeyframe = useStudio((state) => state.updateKeyframe);
  const removeKeyframe = useStudio((state) => state.removeKeyframe);
  const setActiveTrack = useStudio((state) => state.setActiveTrack);
  const setSelectedKeyframe = useStudio((state) => state.setSelectedKeyframe);
  const removeTrack = useStudio((state) => state.removeTrack);
  const setTrackMuted = useStudio((state) => state.setTrackMuted);
  const applyAnimationPreset = useStudio((state) => state.applyAnimationPreset);
  const setLeftTab = useStudio((state) => state.setLeftTab);

  const areaRef = useRef<HTMLDivElement>(null);
  const scrubbingRef = useRef(false);
  const dragRef = useRef<{ trackId: string; keyframeId: string } | null>(null);

  const { animation } = project;
  const { duration, fps, speed, loop, tracks } = animation;

  const selectedTrack = selectedKeyframe
    ? tracks.find((track) => track.id === selectedKeyframe.trackId)
    : undefined;
  const selectedKf = selectedKeyframe
    ? selectedTrack?.keyframes.find((keyframe) => keyframe.id === selectedKeyframe.keyframeId)
    : undefined;

  const step = useMemo(() => NICE_STEPS.find((candidate) => duration / candidate <= 12) ?? 120, [duration]);
  const ticks = useMemo(() => {
    const list: number[] = [];
    for (let t = 0; t <= duration + 1e-6; t += step) list.push(Math.min(duration, Number(t.toFixed(4))));
    return list;
  }, [duration, step]);

  const percent = (t: number) => (duration > 0 ? clamp(t / duration, 0, 1) * 100 : 0);
  const snap = (t: number) => clamp(Math.round(t * fps) / fps, 0, duration);

  const timeFromX = (clientX: number) => {
    const rect = areaRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    return clamp(((clientX - rect.left) / rect.width) * duration, 0, duration);
  };

  const scrubTo = (clientX: number) => {
    pause();
    setTime(snap(timeFromX(clientX)));
  };

  const startScrub = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    scrubbingRef.current = true;
    scrubTo(event.clientX);
  };

  const moveScrub = (event: ReactPointerEvent<HTMLElement>) => {
    if (scrubbingRef.current) scrubTo(event.clientX);
  };

  const endScrub = (event: ReactPointerEvent<HTMLElement>) => {
    scrubbingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const updateDuration = (value: number) => {
    const next = clamp(Math.round(value * 100) / 100, 0.2, 120);
    update('animation-duration', (draft) => {
      draft.animation.duration = next;
    });
    if (time > next) setTime(next);
  };

  return (
    <section className="flex h-[222px] shrink-0 flex-col border-t border-line bg-panel">
      {/* Toolbar */}
      <div className="flex h-[38px] shrink-0 items-center gap-1.5 border-b border-line px-2.5">
        <IconButton
          size={27}
          title="Detener y volver al inicio"
          icon={<Square size={12} />}
          onClick={stop}
        />
        <button
          type="button"
          title={playing ? 'Pausar (Espacio)' : 'Reproducir (Espacio)'}
          aria-label={playing ? 'Pausar' : 'Reproducir'}
          onClick={togglePlay}
          className="flex h-[27px] w-[31px] items-center justify-center rounded border border-accent/70 bg-accent text-[#17130b] transition-colors hover:bg-accent2"
        >
          {playing ? <Pause size={13} /> : <Play size={13} className="translate-x-[1px]" />}
        </button>
        <IconButton
          size={27}
          title="Ir al inicio"
          icon={<SkipBack size={13} />}
          onClick={() => {
            pause();
            setTime(0);
          }}
        />
        <IconButton
          size={27}
          title={loop ? 'Bucle activado' : 'Bucle desactivado'}
          active={loop}
          icon={<Repeat size={13} />}
          onClick={() =>
            update('animation-loop', (draft) => {
              draft.animation.loop = !draft.animation.loop;
            })
          }
        />

        <div className="mx-1 flex items-baseline gap-1 font-mono text-[11px] tabular-nums">
          <span className="text-accent2">{formatTime(time, fps)}</span>
          <span className="text-faint">/</span>
          <span className="text-muted">{formatTime(duration, fps)}</span>
        </div>

        <div className="mx-1 h-5 w-px bg-line" />

        <div className="flex items-center gap-1">
          <div className="w-[58px]" title="Duración total (segundos)">
            <NumberInput
              value={duration}
              min={0.2}
              max={120}
              step={0.1}
              suffix="s"
              compact
              onChange={updateDuration}
            />
          </div>
          <select
            className="select select-sm !w-[62px]"
            title="Fotogramas por segundo del proyecto"
            value={fps}
            onChange={(event) =>
              update('animation-fps', (draft) => {
                draft.animation.fps = Number(event.target.value);
              })
            }
          >
            {FPS_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option} fps
              </option>
            ))}
          </select>
          <select
            className="select select-sm !w-[56px]"
            title="Velocidad de reproducción"
            value={speed}
            onChange={(event) =>
              update('animation-speed', (draft) => {
                draft.animation.speed = Number(event.target.value);
              })
            }
          >
            {SPEEDS.map((option) => (
              <option key={option} value={option}>
                {option}×
              </option>
            ))}
          </select>
        </div>

        <div className="mx-1 h-5 w-px bg-line" />

        <button
          type="button"
          title="Añadir un fotograma clave en la pista activa"
          disabled={!activeTrackId}
          onClick={() => activeTrackId && addKeyframe(activeTrackId, snap(time))}
          className="btn btn-outline !h-[27px] !px-2 disabled:opacity-40"
        >
          <Diamond size={11} />
          Clave
        </button>
        <button
          type="button"
          title="Ajustar la duración al final de la animación"
          disabled={tracks.length === 0}
          onClick={() => {
            const end = animationEnd(tracks);
            if (end > 0) updateDuration(Math.max(0.2, end + 0.2));
          }}
          className="btn btn-ghost !h-[27px] !px-2 disabled:opacity-40"
        >
          Ajustar
        </button>

        <div className="min-w-0 flex-1" />

        {selectedKf && selectedKeyframe && (
          <div className="flex items-center gap-1 rounded-md border border-accent/35 bg-accent/5 px-1.5 py-0.5">
            <span className="mr-0.5 text-[9px] font-semibold uppercase tracking-wider text-accent2">Clave</span>
            <div className="w-[54px]" title="Tiempo del fotograma clave (s)">
              <NumberInput
                value={selectedKf.time}
                min={0}
                max={duration}
                step={1 / fps}
                suffix="s"
                compact
                onChange={(next) =>
                  updateKeyframe(selectedKeyframe.trackId, selectedKf.id, { time: snap(next) }, { coalesce: true })
                }
              />
            </div>
            <div className="w-[64px]" title="Valor del fotograma clave">
              <NumberInput
                value={selectedKf.value}
                step={0.1}
                compact
                onChange={(next) =>
                  updateKeyframe(selectedKeyframe.trackId, selectedKf.id, { value: next }, { coalesce: true })
                }
              />
            </div>
            <select
              className="select select-sm !w-[92px]"
              title="Curva de salida hacia el siguiente fotograma clave"
              value={selectedKf.easing}
              onChange={(event) =>
                updateKeyframe(selectedKeyframe.trackId, selectedKf.id, {
                  easing: event.target.value as Easing,
                })
              }
            >
              {EASING_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <IconButton
              size={23}
              title="Eliminar fotograma clave"
              icon={<Trash2 size={11} />}
              onClick={() => removeKeyframe(selectedKeyframe.trackId, selectedKf.id)}
            />
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex min-h-0 flex-1">
        {/* Track list */}
        <div className="flex w-[188px] shrink-0 flex-col border-r border-line">
          <div className="flex h-[22px] shrink-0 items-center justify-between border-b border-line px-2.5">
            <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">Pistas</span>
            <span className="font-mono text-[9px] text-faint">{tracks.length}</span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto scroll-thin">
            {tracks.map((track) => {
              const active = track.id === activeTrackId;
              return (
                <div
                  key={track.id}
                  onClick={() => setActiveTrack(track.id)}
                  style={{ height: ROW_HEIGHT }}
                  className={`flex cursor-pointer items-center gap-1.5 border-b border-line/60 px-2 transition-colors ${
                    active ? 'bg-accent/8' : 'hover:bg-panel2'
                  }`}
                >
                  <span
                    className={`h-5 w-[3px] shrink-0 rounded ${
                      track.muted ? 'bg-line-2' : active ? 'bg-accent' : 'bg-line-2'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-[10px] leading-tight ${active ? 'text-accent2' : 'text-fg/90'}`}>
                      {track.label}
                    </p>
                    <p className="font-mono text-[8px] uppercase leading-tight tracking-wide text-faint">
                      {track.channel} · {track.keyframes.length} kf
                    </p>
                  </div>
                  <IconButton
                    size={21}
                    title={track.muted ? 'Reactivar pista' : 'Silenciar pista'}
                    icon={track.muted ? <VolumeX size={11} /> : <Volume2 size={11} />}
                    onClick={() => setTrackMuted(track.id, !track.muted)}
                  />
                  <IconButton
                    size={21}
                    title="Eliminar pista"
                    icon={<Trash2 size={11} />}
                    onClick={() => removeTrack(track.id)}
                  />
                </div>
              );
            })}
            {tracks.length === 0 && (
              <div className="px-3 py-3 text-[10px] leading-relaxed text-faint">
                Sin pistas todavía. Aplica una animación desde la pestaña «Animación» o pulsa el botón de abajo.
              </div>
            )}
          </div>
        </div>

        {/* Ruler + lanes */}
        <div ref={areaRef} className="relative flex min-w-0 flex-1 flex-col select-none">
          {/* Ruler */}
          <div
            className="relative h-[22px] shrink-0 cursor-ew-resize overflow-hidden border-b border-line bg-[#0c0e12]"
            onPointerDown={startScrub}
            onPointerMove={moveScrub}
            onPointerUp={endScrub}
            onPointerCancel={endScrub}
            title="Arrastra para mover el cabezal de reproducción"
          >
            {ticks.map((tick) => (
              <div
                key={tick}
                className="pointer-events-none absolute bottom-0 top-0"
                style={{ left: `${percent(tick)}%` }}
              >
                <span className="absolute bottom-0 left-0 h-[5px] w-px bg-line-2" />
                <span
                  className={`absolute top-[4px] whitespace-nowrap font-mono text-[8.5px] text-faint ${
                    percent(tick) > 94 ? '-translate-x-full pr-1' : 'translate-x-[3px]'
                  }`}
                >
                  {rulerLabel(tick, step)}
                </span>
              </div>
            ))}
          </div>

          {/* Playhead */}
          <div
            className="pointer-events-none absolute bottom-0 top-0 z-20 w-px bg-accent"
            style={{ left: `${percent(time)}%` }}
          >
            <span className="absolute -left-[4.5px] top-0 h-0 w-0 border-l-[5px] border-r-[5px] border-t-[7px] border-l-transparent border-r-transparent border-t-accent" />
          </div>

          {/* Lanes */}
          <div className="relative min-h-0 flex-1 overflow-y-auto scroll-thin">
            {tracks.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2.5 px-4 text-center">
                <Sparkles size={18} className="text-faint" />
                <p className="text-[11px] text-muted">Este proyecto aún no tiene animación.</p>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <button
                    type="button"
                    className="btn btn-accent !h-7"
                    onClick={() => applyAnimationPreset('spin-y')}
                  >
                    <Film size={12} /> Giro 360°
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline !h-7"
                    onClick={() => applyAnimationPreset('zoom-in')}
                  >
                    Zoom de entrada
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost !h-7"
                    onClick={() => setLeftTab('animations')}
                  >
                    Ver 30+ efectos
                  </button>
                </div>
              </div>
            ) : (
              tracks.map((track) => {
                const active = track.id === activeTrackId;
                return (
                  <div
                    key={track.id}
                    style={{
                      height: ROW_HEIGHT,
                      backgroundImage: `linear-gradient(to right, rgba(255,255,255,0.032) 1px, transparent 1px)`,
                      backgroundSize: `${(step / duration) * 100}% 100%`,
                    }}
                    className={`relative cursor-ew-resize border-b border-line/60 ${
                      active ? 'bg-accent/[0.045]' : ''
                    }`}
                    onPointerDown={(event) => {
                      if (event.button !== 0) return;
                      setActiveTrack(track.id);
                      event.currentTarget.setPointerCapture(event.pointerId);
                      scrubbingRef.current = true;
                      scrubTo(event.clientX);
                    }}
                    onPointerMove={moveScrub}
                    onPointerUp={endScrub}
                    onPointerCancel={endScrub}
                    onDoubleClick={(event) => {
                      event.preventDefault();
                      addKeyframe(track.id, snap(timeFromX(event.clientX)));
                    }}
                    title="Clic para mover el tiempo · doble clic para añadir un fotograma clave"
                  >
                    {/* Span segments between keyframes for readability */}
                    {track.keyframes.length > 1 && (
                      <div
                        className="pointer-events-none absolute top-1/2 h-[2px] -translate-y-1/2 rounded bg-accent/25"
                        style={{
                          left: `${percent(track.keyframes[0].time)}%`,
                          width: `${percent(track.keyframes[track.keyframes.length - 1].time) - percent(track.keyframes[0].time)}%`,
                        }}
                      />
                    )}
                    {track.keyframes.map((keyframe) => {
                      const selected =
                        selectedKeyframe?.trackId === track.id && selectedKeyframe.keyframeId === keyframe.id;
                      return (
                        <button
                          key={keyframe.id}
                          type="button"
                          aria-label={`Fotograma clave en ${keyframe.time.toFixed(2)} segundos`}
                          title={`${keyframe.time.toFixed(2)} s · valor ${Number(keyframe.value.toFixed(3))} · ${keyframe.easing}`}
                          className={`kf ${selected ? 'kf-selected' : ''} ${track.muted ? 'opacity-35' : ''}`}
                          style={{ left: `${percent(keyframe.time)}%` }}
                          onPointerDown={(event) => {
                            if (event.button !== 0) return;
                            event.stopPropagation();
                            event.preventDefault();
                            event.currentTarget.setPointerCapture(event.pointerId);
                            pause();
                            setActiveTrack(track.id);
                            setSelectedKeyframe({ trackId: track.id, keyframeId: keyframe.id });
                            setTime(snap(keyframe.time));
                            dragRef.current = { trackId: track.id, keyframeId: keyframe.id };
                          }}
                          onPointerMove={(event) => {
                            const drag = dragRef.current;
                            if (!drag || drag.keyframeId !== keyframe.id) return;
                            const next = snap(timeFromX(event.clientX));
                            updateKeyframe(drag.trackId, drag.keyframeId, { time: next }, { coalesce: true });
                            setTime(next);
                          }}
                          onPointerUp={(event) => {
                            if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                              event.currentTarget.releasePointerCapture(event.pointerId);
                            }
                            dragRef.current = null;
                          }}
                          onPointerCancel={() => {
                            dragRef.current = null;
                          }}
                          onDoubleClick={(event) => event.stopPropagation()}
                          onContextMenu={(event) => {
                            event.preventDefault();
                            removeKeyframe(track.id, keyframe.id);
                          }}
                        />
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
