import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Download,
  Film,
  Image as ImageIcon,
  Images,
  Info,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Square,
} from 'lucide-react';
import type { ExportSettings } from '../../types';
import { useStudio } from '../../store/studioStore';
import { Button, Modal, NumberInput, Segmented, Slider, Toggle } from '../ui';
import {
  AlphaNotSupportedError,
  ExportCancelledError,
  FormatNotSupportedError,
  exportModel,
  exportPngSequence,
  exportStillImage,
  exportVideo,
  pickMp4Mime,
  pickWebmMime,
  probeAlphaSupport,
} from '../../lib/exporters';

type ExportTab = 'video' | 'image' | 'sequence' | 'model';
type ErrorKind = 'alpha' | 'format' | 'cancelled' | 'generic' | null;

const RES_PRESETS = [
  { id: '720p', label: '720p · HD (1280×720)', width: 1280, height: 720 },
  { id: '1080p', label: '1080p · Full HD (1920×1080)', width: 1920, height: 1080 },
  { id: '1440p', label: '1440p · QHD (2560×1440)', width: 2560, height: 1440 },
  { id: '4k', label: '4K · UHD (3840×2160)', width: 3840, height: 2160 },
  { id: 'custom', label: 'Personalizado…', width: 0, height: 0 },
] as const;

type ResId = (typeof RES_PRESETS)[number]['id'];

const FPS_OPTIONS = [24, 25, 30, 50, 60];

function matchPreset(width: number, height: number): ResId {
  const hit = RES_PRESETS.find((p) => p.width === width && p.height === height);
  return hit ? hit.id : 'custom';
}

function Notice({
  tone = 'neutral',
  icon,
  children,
}: {
  tone?: 'neutral' | 'warning' | 'danger' | 'success' | 'accent';
  icon?: ReactNode;
  children: ReactNode;
}) {
  const tones: Record<string, string> = {
    neutral: 'border-line bg-[#0c0e12] text-muted',
    warning: 'border-[rgba(217,166,92,0.35)] bg-[rgba(217,166,92,0.07)] text-[#e5ba7f]',
    danger: 'border-[rgba(226,104,95,0.4)] bg-[rgba(226,104,95,0.08)] text-[#f0a39c]',
    success: 'border-[rgba(111,191,143,0.35)] bg-[rgba(111,191,143,0.07)] text-[#8fd6ac]',
    accent: 'border-[rgba(201,165,102,0.32)] bg-[rgba(201,165,102,0.07)] text-[#e2c184]',
  };
  return (
    <div className={`flex items-start gap-2 rounded-md border px-3 py-2 text-[10.5px] leading-relaxed ${tones[tone]}`}>
      {icon && <span className="mt-[1px] shrink-0">{icon}</span>}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted">{children}</h3>
  );
}

function ResolutionPicker({
  width,
  height,
  preset,
  onPreset,
  onSize,
}: {
  width: number;
  height: number;
  preset: ResId;
  onPreset: (id: ResId) => void;
  onSize: (width: number, height: number) => void;
}) {
  return (
    <div>
      <SectionTitle>Resolución de salida</SectionTitle>
      <div className="grid grid-cols-2 gap-1.5">
        {RES_PRESETS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onPreset(item.id)}
            className={`flex h-8 items-center justify-between gap-2 rounded-md border px-2.5 text-left text-[10.5px] transition-colors ${
              preset === item.id
                ? 'border-accent/60 bg-accent/10 text-fg'
                : 'border-line bg-[#0c0e12] text-muted hover:border-[#363c47] hover:text-fg'
            }`}
          >
            <span className="truncate">{item.label}</span>
            {preset === item.id && <CheckCircle2 size={12} className="shrink-0 text-accent2" />}
          </button>
        ))}
      </div>
      {preset === 'custom' && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <NumberInput
            label="Anchura (px)"
            value={width}
            min={64}
            max={7680}
            step={2}
            suffix="px"
            onChange={(value) => onSize(Math.round(value), height)}
          />
          <NumberInput
            label="Altura (px)"
            value={height}
            min={64}
            max={7680}
            step={2}
            suffix="px"
            onChange={(value) => onSize(width, Math.round(value))}
          />
        </div>
      )}
      <p className="mt-1.5 text-[10px] leading-relaxed text-faint">
        {width} × {height} px · relación {(width / Math.max(1, height)).toFixed(2)}:1. Resoluciones muy altas dependen de la
        memoria de tu GPU.
      </p>
    </div>
  );
}

export function ExportDialog() {
  const open = useStudio((state) => state.dialog === 'export');
  const project = useStudio((state) => state.project);
  const exportSettings = project.exportSettings;
  const duration = project.animation.duration;
  const tracksCount = project.animation.tracks.length;
  const textMode = project.text.enabled;
  const hasAnimation = tracksCount > 0;
  const hasContent = !!project.sources.front || textMode;
  const update = useStudio((state) => state.update);
  const setDialog = useStudio((state) => state.setDialog);
  const pushToast = useStudio((state) => state.pushToast);

  const [tab, setTab] = useState<ExportTab>('image');
  const [resPreset, setResPreset] = useState<ResId>(() => matchPreset(exportSettings.width, exportSettings.height));
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ value: number; label: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<ErrorKind>(null);
  const [done, setDone] = useState<string | null>(null);
  const [alphaSupported, setAlphaSupported] = useState<boolean | null>(null);
  const [caps, setCaps] = useState<{ webm: string | null; mp4: string | null }>({ webm: null, mp4: null });
  const cancelRef = useRef(false);

  // Reset transient state every time the dialog opens + probe browser capabilities.
  useEffect(() => {
    if (!open) {
      cancelRef.current = true;
      return;
    }
    cancelRef.current = false;
    const state = useStudio.getState();
    const current = state.project.exportSettings;
    const currentProject = state.project;
    const stillFirst = currentProject.text.enabled || currentProject.animation.tracks.length === 0;
    setTab(stillFirst ? 'image' : 'video');
    if (stillFirst && currentProject.text.enabled && current.imageFormat !== 'png') {
      state.update('export-settings', (draft) => {
        draft.exportSettings.imageFormat = 'png';
      });
    }
    setResPreset(matchPreset(current.width, current.height));
    setBusy(false);
    setProgress(null);
    setError(null);
    setErrorKind(null);
    setDone(null);
    setAlphaSupported(null);
    setCaps({ webm: pickWebmMime(), mp4: pickMp4Mime() });
    let alive = true;
    probeAlphaSupport().then((value) => {
      if (alive) setAlphaSupported(value);
    });
    return () => {
      alive = false;
      cancelRef.current = true;
    };
  }, [open]);

  const patch = (recipe: (draft: ExportSettings) => void) => {
    update('export-settings', (draft) => recipe(draft.exportSettings), { coalesce: true });
  };

  const choosePreset = (id: ResId) => {
    setResPreset(id);
    const preset = RES_PRESETS.find((p) => p.id === id);
    if (preset && preset.width > 0) {
      patch((draft) => {
        draft.width = preset.width;
        draft.height = preset.height;
      });
    }
  };

  const chooseSize = (width: number, height: number) => {
    patch((draft) => {
      draft.width = Math.max(64, Math.min(7680, width));
      draft.height = Math.max(64, Math.min(7680, height));
    });
  };

  const close = () => {
    if (busy) return;
    setDialog(null);
  };

  const cancel = () => {
    cancelRef.current = true;
    setProgress((prev) => (prev ? { ...prev, label: 'Cancelando…' } : prev));
  };

  const run = async (task: () => Promise<string>) => {
    if (busy) return;
    cancelRef.current = false;
    setBusy(true);
    setError(null);
    setErrorKind(null);
    setDone(null);
    setProgress({ value: 0, label: 'Preparando exportación…' });
    useStudio.getState().pause();
    try {
      const filename = await task();
      setProgress({ value: 1, label: 'Completado' });
      setDone(filename);
      pushToast(`Exportado: ${filename}`, 'success');
    } catch (err) {
      setProgress(null);
      if (err instanceof ExportCancelledError) {
        setError('Exportación cancelada. No se descargó ningún archivo.');
        setErrorKind('cancelled');
      } else if (err instanceof AlphaNotSupportedError) {
        setError(err.message);
        setErrorKind('alpha');
        setAlphaSupported(false);
      } else if (err instanceof FormatNotSupportedError) {
        setError(err.message);
        setErrorKind('format');
      } else {
        const message = err instanceof Error ? err.message : 'Error inesperado durante la exportación.';
        setError(message);
        setErrorKind('generic');
        pushToast(message, 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  const progressCb = (value: number, label: string) => setProgress({ value, label });
  const shouldCancel = () => cancelRef.current;

  const exportVideoNow = () => {
    const es = useStudio.getState().project.exportSettings;
    void run(() =>
      exportVideo({
        format: es.videoFormat,
        width: es.width,
        height: es.height,
        fps: es.fps,
        transparent: es.transparent,
        backgroundColor: es.backgroundColor,
        quality: es.quality,
        onProgress: progressCb,
        shouldCancel,
      }),
    );
  };

  const exportImageNow = () => {
    const es = useStudio.getState().project.exportSettings;
    const time = useStudio.getState().time;
    void run(() =>
      exportStillImage({
        format: es.imageFormat,
        width: es.width,
        height: es.height,
        transparent: es.transparent,
        backgroundColor: es.backgroundColor,
        time,
      }),
    );
  };

  const exportSequenceNow = () => {
    const es = useStudio.getState().project.exportSettings;
    void run(() =>
      exportPngSequence({
        width: es.width,
        height: es.height,
        fps: es.fps,
        transparent: es.transparent,
        backgroundColor: es.backgroundColor,
        onProgress: progressCb,
        shouldCancel,
      }),
    );
  };

  const exportModelNow = () => {
    const es = useStudio.getState().project.exportSettings;
    void run(() => exportModel(es.modelFormat));
  };

  const frameCount = Math.max(1, Math.round(duration * exportSettings.fps));
  const transparentActive = exportSettings.transparent && exportSettings.videoFormat === 'webm';
  const showAlphaWarning = exportSettings.videoFormat === 'webm' && alphaSupported === false;
  const showFallback = errorKind === 'alpha' || errorKind === 'format';
  const currentTime = useStudio.getState().time;

  const goSequence = () => {
    setError(null);
    setErrorKind(null);
    setDone(null);
    setTab('sequence');
  };

  const goImage = () => {
    setError(null);
    setErrorKind(null);
    setDone(null);
    setTab('image');
  };

  const tabOptions: { value: ExportTab; label: ReactNode; title?: string }[] = [
    { value: 'image', label: <span className="flex items-center gap-1.5"><ImageIcon size={12} /> Imagen / PNG</span>, title: 'Exportar una imagen PNG o JPG del fotograma actual (no requiere animación)' },
    { value: 'video', label: <span className="flex items-center gap-1.5"><Film size={12} /> Vídeo</span>, title: 'Exportar vídeo WebM/MP4' },
    { value: 'sequence', label: <span className="flex items-center gap-1.5"><Images size={12} /> Secuencia PNG</span>, title: 'Exportar todos los fotogramas en un ZIP' },
    { value: 'model', label: <span className="flex items-center gap-1.5"><Box size={12} /> Modelo 3D</span>, title: 'Exportar GLB, GLTF u OBJ' },
  ];

  const exportButton = (label: string, onClick: () => void, icon: ReactNode = <Download size={12} />) => (
    <Button variant="accent" icon={busy ? <Loader2 size={12} className="animate-spin" /> : icon} onClick={onClick} disabled={busy} className="h-9 w-full">
      {busy ? 'Exportando…' : label}
    </Button>
  );

  return (
    <Modal
      open={open}
      onClose={close}
      title="Exportar"
      subtitle="PNG estático, vídeo con transparencia real, secuencias y modelos 3D. Todo se procesa en tu navegador."
      icon={<Download size={15} />}
      width="max-w-[720px]"
      footer={
        <>
          <span className="mr-auto hidden text-[10.5px] text-faint sm:block">
            Ningún archivo sale de tu equipo.
          </span>
          {busy ? (
            <Button variant="danger" icon={<Square size={11} />} onClick={cancel}>
              Cancelar exportación
            </Button>
          ) : (
            <Button variant="default" onClick={close}>
              Cerrar
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4 px-5 py-4">
        <Segmented value={tab} options={tabOptions} onChange={(value) => { if (!busy) { setTab(value); setDone(null); } }} />

        {!hasContent && (
          <Notice tone="warning" icon={<AlertTriangle size={13} />}>
            No hay ningún logotipo ni texto 3D activo en el proyecto. Activa el modo letras 3D o importa una imagen (PNG,
            JPG, WEBP o SVG) antes de exportar.
          </Notice>
        )}

        {textMode && !hasAnimation && (
          <Notice tone="accent" icon={<ImageIcon size={13} />}>
            <span className="font-semibold">Tus letras 3D están listas para exportar en PNG.</span> No necesitas añadir
            animación ni pistas: se descargará una imagen PNG estática de las letras tal como se ven en el visor.
          </Notice>
        )}

        {error && (
          <div className="rounded-md border border-[rgba(226,104,95,0.42)] bg-[rgba(226,104,95,0.08)] px-3 py-2.5">
            <div className="flex items-start gap-2 text-[11px] leading-relaxed text-[#f0a39c]">
              <AlertTriangle size={13} className="mt-[2px] shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{errorKind === 'alpha' ? 'Transparencia no disponible en vídeo' : errorKind === 'format' ? 'Formato no disponible' : errorKind === 'cancelled' ? 'Exportación cancelada' : 'No se pudo exportar'}</div>
                <p className="mt-0.5 text-[#e8b0aa]">{error}</p>
              </div>
            </div>
            {showFallback && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 pl-5">
                <Button variant="accent" icon={<Images size={12} />} onClick={goSequence}>
                  Exportar secuencia PNG
                </Button>
                <span className="text-[10px] text-faint">Conserva el canal alfa real en cada fotograma (ZIP).</span>
              </div>
            )}
          </div>
        )}

        {done && (
          <Notice tone="success" icon={<CheckCircle2 size={13} />}>
            <span className="font-semibold">Archivo descargado:</span> <span className="break-all font-mono">{done}</span>. Si tu navegador bloqueó la descarga, permite las descargas automáticas para este sitio.
          </Notice>
        )}

        {busy && progress && (
          <div className="rounded-md border border-accent/30 bg-accent/5 px-3 py-2.5">
            <div className="mb-1.5 flex items-center justify-between gap-3 text-[10.5px]">
              <span className="flex min-w-0 items-center gap-1.5 text-fg">
                <Loader2 size={12} className="shrink-0 animate-spin text-accent2" />
                <span className="truncate">{progress.label}</span>
              </span>
              <span className="shrink-0 font-mono tabular-nums text-accent2">{Math.round(progress.value * 100)}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[#1a1e25]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#a8854c] to-[#e8c98f] transition-[width] duration-150 ease-out"
                style={{ width: `${Math.max(2, Math.min(100, progress.value * 100))}%` }}
              />
            </div>
            <p className="mt-1.5 text-[10px] text-faint">
              No cierres ni cambies de pestaña durante la exportación de vídeo: la grabación se hace en tiempo real.
            </p>
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* VIDEO                                                         */}
        {/* ------------------------------------------------------------ */}
        {tab === 'video' && (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-4">
                <div>
                  <SectionTitle>Formato de vídeo</SectionTitle>
                  <Segmented
                    value={exportSettings.videoFormat}
                    options={[
                      { value: 'webm', label: 'WebM · VP9 (alfa)' },
                      { value: 'mp4', label: 'MP4 · H.264', title: 'Depende del soporte de MediaRecorder del navegador' },
                    ]}
                    onChange={(value) => {
                      patch((draft) => {
                        draft.videoFormat = value;
                        if (value === 'mp4') draft.transparent = false;
                      });
                      setDone(null);
                    }}
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <span className={`chip ${caps.webm ? 'chip-success' : 'chip-danger'}`}>
                      WebM: {caps.webm ? 'disponible' : 'no disponible'}
                    </span>
                    <span className={`chip ${caps.mp4 ? 'chip-success' : 'chip-neutral'}`}>
                      MP4: {caps.mp4 ? 'disponible' : 'no soportado'}
                    </span>
                  </div>
                </div>

                <ResolutionPicker
                  width={exportSettings.width}
                  height={exportSettings.height}
                  preset={resPreset}
                  onPreset={choosePreset}
                  onSize={chooseSize}
                />
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <SectionTitle>Fotogramas por segundo</SectionTitle>
                    <div className="relative">
                      <select
                        className="select"
                        value={String(exportSettings.fps)}
                        onChange={(event) => {
                          const fps = Number(event.target.value);
                          patch((draft) => {
                            draft.fps = fps;
                          });
                        }}
                        aria-label="Fotogramas por segundo"
                      >
                        {FPS_OPTIONS.map((fps) => (
                          <option key={fps} value={fps}>
                            {fps} fps
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <SectionTitle>Duración</SectionTitle>
                    <div className="flex h-[27px] items-center rounded border border-line bg-[#0b0d10] px-2 font-mono text-[10.5px] text-fg">
                      {duration.toFixed(2)} s · {Math.round(duration * exportSettings.fps)} fotogramas
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 rounded-md border border-line bg-[#0c0e12] p-3">
                  {exportSettings.videoFormat === 'webm' ? (
                    <Toggle
                      checked={exportSettings.transparent}
                      onChange={(value) => {
                        patch((draft) => {
                          draft.transparent = value;
                        });
                      }}
                      label="Fondo transparente (canal alfa real)"
                      hint="Graba con transparencia si el navegador la conserva; se verifica con una sonda real."
                    />
                  ) : (
                    <p className="text-[10.5px] leading-relaxed text-muted">
                      MP4 se exporta siempre con fondo opaco: MediaRecorder no ofrece canal alfa en MP4.
                    </p>
                  )}

                  {exportSettings.videoFormat === 'webm' && exportSettings.transparent && (
                    <div className="text-[10px] leading-relaxed">
                      {alphaSupported === null ? (
                        <span className="flex items-center gap-1.5 text-muted">
                          <Loader2 size={11} className="animate-spin" /> Comprobando si tu navegador conserva el canal alfa…
                        </span>
                      ) : alphaSupported ? (
                        <span className="flex items-center gap-1.5 text-[#8fd6ac]">
                          <ShieldCheck size={12} /> Sonda superada: este navegador conserva el alfa en WebM.
                        </span>
                      ) : (
                        <span className="flex items-start gap-1.5 text-[#e5ba7f]">
                          <ShieldAlert size={12} className="mt-[1px] shrink-0" /> Este navegador no conserva el alfa en WebM.
                        </span>
                      )}
                    </div>
                  )}

                  {(!exportSettings.transparent || exportSettings.videoFormat === 'mp4') && (
                    <label className="flex items-center justify-between gap-3">
                      <span className="text-[11px] text-fg/90">Color de fondo</span>
                      <span className="flex items-center gap-2">
                        <span className="font-mono text-[10px] uppercase text-faint">{exportSettings.backgroundColor}</span>
                        <span className="relative h-6 w-8 overflow-hidden rounded border border-[#2d323b]">
                          <input
                            type="color"
                            value={/^#[0-9a-f]{6}$/i.test(exportSettings.backgroundColor) ? exportSettings.backgroundColor : '#0d0f13'}
                            onChange={(event) => {
                              patch((draft) => {
                                draft.backgroundColor = event.target.value;
                              });
                            }}
                            className="absolute -left-1 -top-1 h-9 w-11 cursor-pointer border-0 bg-transparent p-0"
                            aria-label="Color de fondo"
                          />
                        </span>
                      </span>
                    </label>
                  )}
                </div>

                <Slider
                  label="Tasa de bits (calidad)"
                  value={exportSettings.quality}
                  min={2}
                  max={40}
                  step={1}
                  unit=" Mbps"
                  onChange={(value) => {
                    patch((draft) => {
                      draft.quality = value;
                    });
                  }}
                  hint="Más Mbps = más calidad y archivos más grandes."
                />
              </div>
            </div>

            {showAlphaWarning && (
              <Notice tone="warning" icon={<ShieldAlert size={13} />}>
                <span className="font-semibold">Transparencia no verificada en este navegador.</span> La sonda de grabación
                detectó que el WebM resultante tendría fondo opaco (sin canal alfa). Para transparencia real exporta una
                secuencia PNG; si desactivas el fondo transparente podrás grabar el vídeo con color de fondo.
                <div className="mt-2">
                  <Button variant="accent" icon={<Images size={12} />} onClick={goSequence}>
                    Exportar secuencia PNG
                  </Button>
                </div>
              </Notice>
            )}

            {tracksCount === 0 && (
              <Notice tone="neutral" icon={<Info size={13} />}>
                <span className="font-semibold">No hay pistas de animación:</span> el vídeo tendrá la pose estática durante{' '}
                {duration.toFixed(1)} s. Si solo quieres una imagen fija, exporta un PNG estático sin añadir animación.
                <div className="mt-2">
                  <Button variant="accent" icon={<ImageIcon size={12} />} onClick={goImage}>
                    Exportar PNG estático
                  </Button>
                </div>
              </Notice>
            )}

            <Notice tone="neutral" icon={<Info size={13} />}>
              El vídeo se graba en tiempo real desde el lienzo WebGL ({exportSettings.width}×{exportSettings.height} a{' '}
              {exportSettings.fps} fps). Mantén esta pestaña visible y activa; al terminar se descargará el archivo{' '}
              <span className="font-mono">{exportSettings.videoFormat === 'mp4' ? '.mp4' : '.webm'}</span>.
            </Notice>

            {exportButton(
              `Exportar vídeo ${exportSettings.videoFormat === 'mp4' ? 'MP4' : 'WebM'}${transparentActive ? ' con alfa' : ''}`,
              exportVideoNow,
              <Film size={12} />,
            )}
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* IMAGE                                                         */}
        {/* ------------------------------------------------------------ */}
        {tab === 'image' && (
          <div className="space-y-4">
            {tracksCount === 0 && (
              <Notice tone="accent" icon={<CheckCircle2 size={13} />}>
                <span className="font-semibold">Sin animación: exportación estática lista.</span> Esta pestaña genera un
                PNG (o JPG) en el instante actual sin necesidad de pistas ni keyframes.
              </Notice>
            )}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-4">
                <div>
                  <SectionTitle>Formato de imagen</SectionTitle>
                  <Segmented
                    value={exportSettings.imageFormat}
                    options={[
                      { value: 'png', label: 'PNG · sin pérdida (alfa)' },
                      { value: 'jpg', label: 'JPG · calidad 94%' },
                    ]}
                    onChange={(value) => {
                      patch((draft) => {
                        draft.imageFormat = value;
                      });
                      setDone(null);
                    }}
                  />
                </div>
                <ResolutionPicker
                  width={exportSettings.width}
                  height={exportSettings.height}
                  preset={resPreset}
                  onPreset={choosePreset}
                  onSize={chooseSize}
                />
              </div>
              <div className="space-y-3">
                <div className="space-y-2.5 rounded-md border border-line bg-[#0c0e12] p-3">
                  {exportSettings.imageFormat === 'png' ? (
                    <Toggle
                      checked={exportSettings.transparent}
                      onChange={(value) => {
                        patch((draft) => {
                          draft.transparent = value;
                        });
                      }}
                      label="Fondo transparente"
                      hint="El PNG conserva el canal alfa real."
                    />
                  ) : (
                    <p className="text-[10.5px] leading-relaxed text-muted">JPG no admite transparencia: se usa el color de fondo.</p>
                  )}
                  {(!exportSettings.transparent || exportSettings.imageFormat === 'jpg') && (
                    <label className="flex items-center justify-between gap-3">
                      <span className="text-[11px] text-fg/90">Color de fondo</span>
                      <span className="flex items-center gap-2">
                        <span className="font-mono text-[10px] uppercase text-faint">{exportSettings.backgroundColor}</span>
                        <span className="relative h-6 w-8 overflow-hidden rounded border border-[#2d323b]">
                          <input
                            type="color"
                            value={/^#[0-9a-f]{6}$/i.test(exportSettings.backgroundColor) ? exportSettings.backgroundColor : '#0d0f13'}
                            onChange={(event) => {
                              patch((draft) => {
                                draft.backgroundColor = event.target.value;
                              });
                            }}
                            className="absolute -left-1 -top-1 h-9 w-11 cursor-pointer border-0 bg-transparent p-0"
                            aria-label="Color de fondo"
                          />
                        </span>
                      </span>
                    </label>
                  )}
                </div>
                <Notice tone="neutral" icon={<Info size={13} />}>
                  {tracksCount === 0
                    ? `Se renderiza la pose actual del objeto (t = ${currentTime.toFixed(2)} s), exactamente como la ves en el visor.`
                    : `Se renderiza el fotograma actual del timeline (t = ${currentTime.toFixed(2)} s). Mueve el cabezal o pausa en el instante que quieras antes de exportar.`}
                </Notice>
              </div>
            </div>
            {exportButton(
              exportSettings.imageFormat === 'png'
                ? `Exportar PNG estático (${exportSettings.width}×${exportSettings.height})`
                : `Exportar imagen JPG (${exportSettings.width}×${exportSettings.height})`,
              exportImageNow,
              <ImageIcon size={12} />,
            )}
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* SEQUENCE                                                      */}
        {/* ------------------------------------------------------------ */}
        {tab === 'sequence' && (
          <div className="space-y-4">
            {showAlphaWarning && (
              <Notice tone="accent" icon={<ShieldCheck size={13} />}>
                Secuencia PNG: la alternativa fiable para transparencia real. Cada fotograma es un PNG con canal alfa
                íntegro, independiente del codificador de vídeo del navegador.
              </Notice>
            )}
            <div className="grid gap-4 md:grid-cols-2">
              <ResolutionPicker
                width={exportSettings.width}
                height={exportSettings.height}
                preset={resPreset}
                onPreset={choosePreset}
                onSize={chooseSize}
              />
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <SectionTitle>Fotogramas por segundo</SectionTitle>
                    <select
                      className="select"
                      value={String(exportSettings.fps)}
                      onChange={(event) => {
                        const fps = Number(event.target.value);
                        patch((draft) => {
                          draft.fps = fps;
                        });
                      }}
                      aria-label="Fotogramas por segundo"
                    >
                      {FPS_OPTIONS.map((fps) => (
                        <option key={fps} value={fps}>
                          {fps} fps
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <SectionTitle>Fotogramas</SectionTitle>
                    <div className="flex h-[27px] items-center rounded border border-line bg-[#0b0d10] px-2 font-mono text-[10.5px] text-fg">
                      {frameCount} PNG · {duration.toFixed(2)} s
                    </div>
                  </div>
                </div>
                <div className="space-y-2.5 rounded-md border border-line bg-[#0c0e12] p-3">
                  <Toggle
                    checked={exportSettings.transparent}
                    onChange={(value) => {
                      patch((draft) => {
                        draft.transparent = value;
                      });
                    }}
                    label="Fondo transparente (alfa real)"
                    hint="Cada PNG se guarda con canal alfa."
                  />
                  {!exportSettings.transparent && (
                    <label className="flex items-center justify-between gap-3">
                      <span className="text-[11px] text-fg/90">Color de fondo</span>
                      <span className="flex items-center gap-2">
                        <span className="font-mono text-[10px] uppercase text-faint">{exportSettings.backgroundColor}</span>
                        <span className="relative h-6 w-8 overflow-hidden rounded border border-[#2d323b]">
                          <input
                            type="color"
                            value={/^#[0-9a-f]{6}$/i.test(exportSettings.backgroundColor) ? exportSettings.backgroundColor : '#0d0f13'}
                            onChange={(event) => {
                              patch((draft) => {
                                draft.backgroundColor = event.target.value;
                              });
                            }}
                            className="absolute -left-1 -top-1 h-9 w-11 cursor-pointer border-0 bg-transparent p-0"
                            aria-label="Color de fondo"
                          />
                        </span>
                      </span>
                    </label>
                  )}
                </div>
              </div>
            </div>
            {frameCount > 600 && (
              <Notice tone="warning" icon={<AlertTriangle size={13} />}>
                Secuencia larga: {frameCount} fotogramas a {exportSettings.width}×{exportSettings.height}. El ZIP se genera en
                memoria y puede tardar varios minutos o consumir bastante RAM. Considera reducir la duración, los fps o la
                resolución.
              </Notice>
            )}
            <Notice tone="neutral" icon={<Info size={13} />}>
              Se renderizan {frameCount} fotogramas ({`frame_00001.png … frame_${String(frameCount).padStart(5, '0')}.png`}) y
              se empaquetan en un único <span className="font-mono">.zip</span> listo para After Effects, Premiere, DaVinci
              Resolve o cualquier editor de vídeo.
            </Notice>
            {exportButton(`Exportar secuencia PNG · ${frameCount} fotogramas (.zip)`, exportSequenceNow, <Images size={12} />)}
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* MODEL                                                         */}
        {/* ------------------------------------------------------------ */}
        {tab === 'model' && (
          <div className="space-y-4">
            <div>
              <SectionTitle>Formato de modelo 3D</SectionTitle>
              <Segmented
                value={exportSettings.modelFormat}
                options={[
                  { value: 'glb', label: 'GLB · binario' },
                  { value: 'gltf', label: 'GLTF · JSON' },
                  { value: 'obj', label: 'OBJ · ZIP' },
                ]}
                onChange={(value) => {
                  patch((draft) => {
                    draft.modelFormat = value;
                  });
                  setDone(null);
                }}
              />
            </div>
            <div className="grid gap-2 md:grid-cols-3">
              {[
                {
                  id: 'glb',
                  title: 'GLB',
                  text: 'Un solo archivo binario con geometría y materiales PBR. Ideal para web (three.js, model-viewer), Blender o visores 3D.',
                },
                {
                  id: 'gltf',
                  title: 'GLTF',
                  text: 'Versión JSON de glTF 2.0. Reutilizable y legible; los buffers y texturas se incrustan como data URI.',
                },
                {
                  id: 'obj',
                  title: 'OBJ',
                  text: 'ZIP con malla .obj, biblioteca .mtl y texturas PNG. Conserva colores y ambas caras; útil para intercambio genérico.',
                },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    patch((draft) => {
                      draft.modelFormat = item.id as ExportSettings['modelFormat'];
                    });
                    setDone(null);
                  }}
                  className={`rounded-md border p-3 text-left transition-colors ${
                    exportSettings.modelFormat === item.id
                      ? 'border-accent/60 bg-accent/10'
                      : 'border-line bg-[#0c0e12] hover:border-[#363c47]'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-fg">{item.title}</span>
                    {exportSettings.modelFormat === item.id && <CheckCircle2 size={12} className="text-accent2" />}
                  </div>
                  <p className="text-[10px] leading-relaxed text-muted">{item.text}</p>
                </button>
              ))}
            </div>
            <Notice tone="neutral" icon={<Info size={13} />}>
              Se exporta el objeto 3D en su pose actual con los ajustes de extrusión, bisel, caras, texturas y
              materiales. Los keyframes y la animación no se incluyen en el modelo.
            </Notice>
            {exportButton(
              exportSettings.modelFormat === 'obj'
                ? 'Exportar modelo .zip (OBJ + MTL + texturas)'
                : `Exportar modelo .${exportSettings.modelFormat}`,
              exportModelNow,
              <Box size={12} />,
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
