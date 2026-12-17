import { useEffect, useMemo, useState } from 'react';
import { Film, Plus, Search, Sparkles, Trash2, Volume2, VolumeX } from 'lucide-react';
import type { Channel } from '../../types';
import { CHANNEL_LABEL } from '../../types';
import { useStudio } from '../../store/studioStore';
import { Button, EmptyHint, IconButton, PanelSection, Select, Slider, Toggle } from '../ui';
import {
  ANIMATION_PRESETS,
  CATEGORY_LABEL,
  DEFAULT_ANIMATION_PARAMS,
  EASING_OPTIONS,
  presetParams,
  type AnimationCategory,
  type AnimationDirection,
  type AnimationParams,
} from '../../lib/animations';

const CATEGORIES: AnimationCategory[] = ['entrada', 'rotacion', 'movimiento', 'salida'];
const DIRECTIONS: { value: AnimationDirection; label: string }[] = [
  { value: 'left', label: 'Izq.' },
  { value: 'right', label: 'Der.' },
  { value: 'up', label: 'Arriba' },
  { value: 'down', label: 'Abajo' },
];
const ALL_CHANNELS: Channel[] = ['posX', 'posY', 'posZ', 'rotX', 'rotY', 'rotZ', 'scale', 'opacity'];

export function AnimationsPanel() {
  const project = useStudio((state) => state.project);
  const applyAnimationPreset = useStudio((state) => state.applyAnimationPreset);
  const clearAnimation = useStudio((state) => state.clearAnimation);
  const addTrack = useStudio((state) => state.addTrack);
  const removeTrack = useStudio((state) => state.removeTrack);
  const setTrackMuted = useStudio((state) => state.setTrackMuted);
  const activeTrackId = useStudio((state) => state.activeTrackId);
  const setActiveTrack = useStudio((state) => state.setActiveTrack);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | AnimationCategory>('all');
  const [selectedId, setSelectedId] = useState('spin-y');
  const [params, setParams] = useState<AnimationParams>(() => {
    const preset = ANIMATION_PRESETS.find((item) => item.id === 'spin-y');
    return preset ? presetParams(preset, {}) : DEFAULT_ANIMATION_PARAMS;
  });
  const [newChannel, setNewChannel] = useState<Channel>('scale');

  const selected = ANIMATION_PRESETS.find((item) => item.id === selectedId) ?? ANIMATION_PRESETS[0];

  useEffect(() => {
    setParams(presetParams(selected, {}));
  }, [selected]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return ANIMATION_PRESETS.filter((preset) => {
      if (category !== 'all' && preset.category !== category) return false;
      if (!query) return true;
      return (
        preset.name.toLowerCase().includes(query) ||
        preset.description.toLowerCase().includes(query) ||
        preset.id.includes(query)
      );
    });
  }, [search, category]);

  const tracks = project.animation.tracks;
  const usedChannels = new Set(tracks.map((track) => track.channel));
  const availableChannels = ALL_CHANNELS.filter((channel) => !usedChannels.has(channel));
  const resolvedNewChannel = availableChannels.includes(newChannel) ? newChannel : availableChannels[0];

  const setParam = <K extends keyof AnimationParams>(key: K, value: AnimationParams[K]) => {
    setParams((previous) => ({ ...previous, [key]: value }));
  };

  return (
    <div>
      <PanelSection title="Animaciones predefinidas" icon={<Sparkles size={12} />}>
        <div className="space-y-2.5">
          <div className="relative">
            <Search size={12} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-faint" />
            <input
              className="h-7 w-full rounded border border-line bg-[#0b0d10] pl-7 pr-2 text-[10.5px] text-fg outline-none placeholder:text-faint focus:border-accent/55"
              placeholder="Buscar animación…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={`rounded px-1.5 py-0.5 text-[9.5px] font-medium transition-colors ${
                category === 'all' ? 'bg-accent/15 text-accent2' : 'bg-panel2 text-muted hover:text-fg'
              }`}
            >
              Todas
            </button>
            {CATEGORIES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                className={`rounded px-1.5 py-0.5 text-[9.5px] font-medium transition-colors ${
                  category === item ? 'bg-accent/15 text-accent2' : 'bg-panel2 text-muted hover:text-fg'
                }`}
              >
                {CATEGORY_LABEL[item]}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-1">
            {filtered.map((preset) => {
              const active = preset.id === selected.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.description}
                  onClick={() => setSelectedId(preset.id)}
                  className={`truncate rounded-md border px-2 py-1.5 text-left text-[10px] transition-colors ${
                    active
                      ? 'border-accent/60 bg-accent/10 text-accent2'
                      : 'border-line bg-panel2 text-muted hover:border-line-2 hover:text-fg'
                  }`}
                >
                  {preset.name}
                </button>
              );
            })}
            {filtered.length === 0 && (
              <p className="col-span-2 py-2 text-center text-[10px] text-faint">Sin resultados.</p>
            )}
          </div>
        </div>
      </PanelSection>

      <PanelSection title="Parámetros del efecto" icon={<Film size={12} />}>
        <div className="space-y-3">
          <div className="rounded-md border border-line bg-panel2 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold text-fg">{selected.name}</p>
              <span className="chip chip-accent">{CATEGORY_LABEL[selected.category]}</span>
            </div>
            <p className="mt-1 text-[10px] leading-relaxed text-muted">{selected.description}</p>
          </div>

          <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
            <Slider
              label="Duración"
              value={params.duration}
              min={0.2}
              max={6}
              step={0.1}
              unit=" s"
              onChange={(value) => setParam('duration', value)}
            />
            <Slider
              label="Intensidad"
              value={params.intensity}
              min={0.1}
              max={2}
              step={0.05}
              unit="×"
              onChange={(value) => setParam('intensity', value)}
              defaultValue={1}
            />
            <Slider
              label="Retardo"
              value={params.delay}
              min={0}
              max={3}
              step={0.1}
              unit=" s"
              onChange={(value) => setParam('delay', value)}
              defaultValue={0}
            />
            <Slider
              label="Repeticiones"
              value={params.repeat}
              min={1}
              max={6}
              step={1}
              unit="×"
              onChange={(value) => setParam('repeat', Math.round(value))}
              defaultValue={1}
            />
          </div>

          <div>
            <span className="mb-1 block text-[10.5px] font-medium text-muted">Dirección</span>
            <div className="grid grid-cols-4 gap-1">
              {DIRECTIONS.map((direction) => (
                <button
                  key={direction.value}
                  type="button"
                  onClick={() => setParam('direction', direction.value)}
                  className={`h-6 rounded border text-[9.5px] transition-colors ${
                    params.direction === direction.value
                      ? 'border-accent/60 bg-accent/12 text-accent2'
                      : 'border-line bg-panel2 text-muted hover:text-fg'
                  }`}
                >
                  {direction.label}
                </button>
              ))}
            </div>
          </div>

          <Select
            label="Curva de interpolación del preset"
            value={params.curve}
            onChange={(curve) => setParam('curve', curve)}
            options={EASING_OPTIONS}
          />

          <Button
            variant="accent"
            className="w-full !h-8"
            icon={<Sparkles size={13} />}
            onClick={() => applyAnimationPreset(selected.id, params)}
          >
            Aplicar «{selected.name}»
          </Button>
          <p className="text-[9.5px] leading-relaxed text-faint">
            La duración total del proyecto se ajusta automáticamente. Después puedes editar cada fotograma clave en
            la línea de tiempo.
          </p>
        </div>
      </PanelSection>

      <PanelSection title={`Pistas (${tracks.length})`} icon={<Film size={12} />}>
        <div className="space-y-2">
          {tracks.length === 0 ? (
            <EmptyHint>No hay pistas. Aplica una animación o crea una pista manualmente.</EmptyHint>
          ) : (
            <div className="space-y-0.5">
              {tracks.map((track) => {
                const active = track.id === activeTrackId;
                return (
                  <div
                    key={track.id}
                    onClick={() => setActiveTrack(track.id)}
                    className={`flex cursor-pointer items-center gap-1.5 rounded border px-1.5 py-1 ${
                      active ? 'border-accent/45 bg-accent/8' : 'border-transparent hover:bg-panel2'
                    }`}
                  >
                    <span className="w-14 shrink-0 truncate font-mono text-[8.5px] uppercase tracking-wide text-faint">
                      {track.channel}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[10.5px] text-fg/90">{track.label}</span>
                    <span className="shrink-0 font-mono text-[9px] text-faint">{track.keyframes.length} kf</span>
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
            </div>
          )}

          <div className="divider" />
          <div className="flex items-end gap-1.5">
            <Select
              className="min-w-0 flex-1"
              value={(resolvedNewChannel ?? 'scale') as Channel}
              onChange={(channel) => setNewChannel(channel)}
              options={ALL_CHANNELS.map((channel) => ({
                value: channel,
                label: CHANNEL_LABEL[channel] + (usedChannels.has(channel) ? ' (existente)' : ''),
              }))}
              label="Añadir pista de canal"
            />
            <Button
              variant="outline"
              icon={<Plus size={12} />}
              disabled={!resolvedNewChannel}
              onClick={() => {
                if (resolvedNewChannel) addTrack(resolvedNewChannel);
              }}
            >
              Añadir
            </Button>
          </div>
          {!resolvedNewChannel && (
            <p className="text-[9.5px] text-faint">Todos los canales ya tienen una pista activa.</p>
          )}
        </div>
      </PanelSection>

      <PanelSection title="Bucle" icon={<Film size={12} />} defaultOpen={false}>
        <Toggle
          checked={project.animation.loop}
          onChange={(loop) =>
            useStudio.getState().update('anim-loop', (draft) => {
              draft.animation.loop = loop;
            })
          }
          label="Reproducir en bucle"
        />
      </PanelSection>
    </div>
  );
}
