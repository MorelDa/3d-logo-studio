import { useEffect, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  FileImage,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { LogoShape, Point, UvRect } from '../../types';
import { useStudio } from '../../store/studioStore';
import { Button, ColorField, IconButton, Modal, Segmented, Slider, Toggle } from '../ui';
import {
  buildSource,
  decodeFile,
  defaultTraceOptionsFor,
  svgToShapesDetailed,
  traceRaster,
  type DecodedImage,
} from '../../lib/importer';
import { DEFAULT_TRACE_OPTIONS, type TraceOptions } from '../../lib/traceFallback';
import { takePendingImport } from '../../lib/importBus';
import { hexToRgb, rgbToHex } from '../../lib/color';

interface TraceInfo {
  engine: string;
  loops: number;
  points: number;
  ms: number;
}

function drawChecker(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const size = 10;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = '#171b21';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#20252d';
  for (let row = 0; row * size < h; row++) {
    for (let col = 0; col * size < w; col++) {
      if ((row + col) % 2 === 0) ctx.fillRect(x + col * size, y + row * size, size, size);
    }
  }
  ctx.restore();
}

function contoursPath(ctx: CanvasRenderingContext2D, contours: Point[][], toPx: (p: Point) => [number, number]) {
  ctx.beginPath();
  for (const contour of contours) {
    if (contour.length < 2) continue;
    contour.forEach((point, index) => {
      const [px, py] = toPx(point);
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
  }
}

export function ImportDialog() {
  const dialog = useStudio((state) => state.dialog);
  const target = useStudio((state) => state.importTarget);
  const setDialog = useStudio((state) => state.setDialog);
  const setImportTarget = useStudio((state) => state.setImportTarget);
  const addSource = useStudio((state) => state.addSource);
  const open = dialog === 'import';

  const [decoded, setDecoded] = useState<DecodedImage | null>(null);
  const [shapes, setShapes] = useState<LogoShape[]>([]);
  const [palette, setPalette] = useState<string[]>([]);
  const [traceOptions, setTraceOptions] = useState<TraceOptions>(DEFAULT_TRACE_OPTIONS);
  const [traceInfo, setTraceInfo] = useState<TraceInfo | null>(null);
  const [sourceName, setSourceName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [uvRect, setUvRect] = useState<UvRect | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);

  const reset = () => {
    setDecoded(null);
    setShapes([]);
    setPalette([]);
    setUvRect(null);
    setTraceInfo(null);
    setSourceName('');
    setError(null);
    setBusy(false);
    setDragging(false);
  };

  const runRasterTrace = (image: DecodedImage, options: TraceOptions) => {
    setBusy(true);
    try {
      const started = performance.now();
      const result = traceRaster(image.imageData, options);
      const elapsed = performance.now() - started;
      setShapes(result.shapes);
      setPalette(result.palette);
      setUvRect(result.uvRect);
      setTraceInfo({
        engine: result.trace?.engine ?? 'js-fallback',
        loops: result.trace?.loops ?? result.shapes.length,
        points: result.trace?.points ?? 0,
        ms: elapsed,
      });
      if (result.shapes.length === 0) {
        setError('No se detectaron formas con estos ajustes. Baja el umbral, el área mínima o desactiva la eliminación de fondo.');
      } else {
        setError(null);
      }
    } catch (err) {
      setShapes([]);
      setUvRect(null);
      setError(err instanceof Error ? err.message : 'El trazado de contornos ha fallado.');
    } finally {
      setBusy(false);
    }
  };

  const loadFile = async (file: File) => {
    reset();
    setBusy(true);
    try {
      const image = await decodeFile(file, 1024);
      setDecoded(image);
      setSourceName(image.name);
      if (image.kind === 'svg') {
        try {
          const started = performance.now();
          const imported = svgToShapesDetailed(image.svgText ?? '', 18, image.width, image.height);
          const colors = [...new Set(imported.shapes.map((shape) => shape.color))];
          setShapes(imported.shapes);
          setPalette(colors);
          setUvRect(imported.uvRect);
          setTraceInfo({
            engine: 'svg-loader',
            loops: imported.shapes.length,
            points: imported.shapes.reduce(
              (sum, shape) => sum + shape.contours.reduce((acc, contour) => acc + contour.length, 0),
              0,
            ),
            ms: performance.now() - started,
          });
          setError(imported.shapes.length === 0 ? 'El SVG no contiene trazados rellenos.' : null);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'No se pudieron leer los trazados del SVG.');
        } finally {
          setBusy(false);
        }
        return;
      }
      const options: TraceOptions = { ...DEFAULT_TRACE_OPTIONS, ...defaultTraceOptionsFor(image) };
      setTraceOptions(options);
      // Let React paint the preview before the (synchronous) trace runs.
      await new Promise((resolve) => window.setTimeout(resolve, 16));
      runRasterTrace(image, options);
    } catch (err) {
      setDecoded(null);
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo leer el archivo. Usa PNG, JPG, WEBP o SVG.',
      );
      setBusy(false);
    }
  };

  // Open/close lifecycle: pick up queued drops or reset.
  useEffect(() => {
    if (!open) return;
    const pending = takePendingImport();
    if (pending) {
      setImportTarget(pending.target);
      void loadFile(pending.file);
    } else {
      reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Re-trace automatically when raster options change.
  useEffect(() => {
    if (!open || !decoded || decoded.kind !== 'raster') return;
    const timer = window.setTimeout(() => {
      runRasterTrace(decoded, traceOptions);
    }, 280);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, decoded, traceOptions]);

  // Draw preview: decoded pixels + traced contours overlay.
  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const cw = canvas.width;
    const ch = canvas.height;
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = '#0b0d10';
    ctx.fillRect(0, 0, cw, ch);

    if (!decoded) return;
    const { width: W, height: H, imageData } = decoded;
    const off = document.createElement('canvas');
    off.width = W;
    off.height = H;
    const offCtx = off.getContext('2d');
    if (!offCtx) return;
    offCtx.putImageData(imageData, 0, 0);

    const scale = Math.min(cw / W, ch / H) * 0.94;
    const dw = W * scale;
    const dh = H * scale;
    const ox = (cw - dw) / 2;
    const oy = (ch - dh) / 2;
    drawChecker(ctx, ox, oy, dw, dh);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(off, ox, oy, dw, dh);

    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.strokeRect(ox, oy, dw, dh);

    const normScale = Math.max(dw, dh) / 2;
    const toPx = ([x, y]: Point): [number, number] => [
      ox + dw / 2 + x * normScale,
      oy + dh / 2 - y * normScale,
    ];

    for (const shape of shapes) {
      if (!shape.visible) continue;
      contoursPath(ctx, shape.contours, toPx);
      ctx.fillStyle = shape.color;
      ctx.globalAlpha = 0.38;
      ctx.fill('evenodd');
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#f3d59d';
      ctx.lineWidth = 1.1;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }, [decoded, shapes]);

  const close = () => {
    setDialog(null);
    reset();
  };

  const commit = () => {
    if (!decoded || shapes.length === 0) return;
    const source = buildSource(decoded, shapes, palette, uvRect);
    if (sourceName.trim()) source.name = sourceName.trim();
    addSource(target, source);
    close();
  };

  const updateOption = <K extends keyof TraceOptions>(key: K, value: TraceOptions[K]) => {
    setTraceOptions((previous) => ({ ...previous, [key]: value }));
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void loadFile(file);
  };

  const isSvg = decoded?.kind === 'svg';
  const bgColor = traceOptions.bgColor;
  const bgEnabled = !!bgColor && traceOptions.removeBgFromBorders;
  const bgHex = bgColor ? rgbToHex(bgColor[0], bgColor[1], bgColor[2]) : '#ffffff';
  const totalContours = shapes.reduce((sum, shape) => sum + shape.contours.length, 0);
  const totalPoints = shapes.reduce(
    (sum, shape) => sum + shape.contours.reduce((acc, contour) => acc + contour.length, 0),
    0,
  );

  const updateShapeLocal = (shapeId: string, patch: Partial<LogoShape>) => {
    setShapes((previous) => previous.map((shape) => (shape.id === shapeId ? { ...shape, ...patch } : shape)));
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Importar logotipo 2D"
      subtitle="PNG, JPG, WEBP o SVG · el trazado de contornos se ejecuta localmente en tu navegador"
      icon={<Upload size={15} />}
      width="max-w-[980px]"
      footer={
        <>
          {decoded && (
            <Button
              variant="ghost"
              icon={<RefreshCw size={12} />}
              onClick={() => {
                reset();
                window.setTimeout(() => fileRef.current?.click(), 0);
              }}
            >
              Elegir otro archivo
            </Button>
          )}
          <div className="flex-1" />
          <Button variant="outline" onClick={close}>
            Cancelar
          </Button>
          <Button
            variant="accent"
            icon={busy ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
            disabled={!decoded || shapes.length === 0 || busy}
            onClick={commit}
          >
            Importar {shapes.length} forma{shapes.length === 1 ? '' : 's'} en{' '}
            {target === 'front' ? 'el frente' : 'el dorso'}
          </Button>
        </>
      }
    >
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg,.png,.jpg,.jpeg,.webp"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void loadFile(file);
        }}
      />

      <div className="space-y-4 p-4">
        {/* Destination */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-panel2 px-3 py-2">
          <div>
            <p className="text-[11px] font-medium text-fg">Destino del logotipo</p>
            <p className="text-[10px] text-muted">
              {target === 'front'
                ? 'Se usará como diseño principal del objeto 3D.'
                : 'Se activará la cara trasera con este diseño (puedes editarlo después).'}
            </p>
          </div>
          <div className="w-[230px]">
            <Segmented
              value={target}
              onChange={(value) => setImportTarget(value)}
              options={[
                { value: 'front', label: 'Cara frontal' },
                { value: 'back', label: 'Cara trasera' },
              ]}
            />
          </div>
        </div>

        {!decoded ? (
          <div
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`flex min-h-[320px] flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
              dragging ? 'border-accent bg-accent/10' : 'border-line-2 bg-[#0c0e12]'
            }`}
          >
            {busy ? (
              <Loader2 size={30} className="mb-3 animate-spin text-accent" />
            ) : (
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-xl border border-line-2 bg-panel2 text-accent2">
                <FileImage size={25} />
              </div>
            )}
            <p className="text-[13px] font-medium text-fg">
              {busy ? 'Leyendo y decodificando la imagen…' : 'Arrastra aquí tu logotipo'}
            </p>
            <p className="mt-1.5 max-w-[440px] text-[11px] leading-relaxed text-muted">
              Para PNG y WEBP se usa el canal alfa. En JPG o imágenes con fondo plano se detecta y elimina el fondo
              automáticamente. Los SVG se convierten en trazados vectoriales conservando sus colores.
            </p>
            <Button className="mt-4" variant="accent" icon={<ImageIcon size={13} />} onClick={() => fileRef.current?.click()}>
              Seleccionar archivo
            </Button>
            <p className="mt-3 font-mono text-[9.5px] uppercase tracking-wider text-faint">
              Máx. resolución de trazado: 1024 px en el lado mayor
            </p>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
            {/* Preview + shapes */}
            <div className="min-w-0 space-y-3">
              <div className="relative overflow-hidden rounded-lg border border-line bg-[#0b0d10]">
                <canvas
                  ref={previewRef}
                  width={560}
                  height={320}
                  className="block h-auto w-full"
                  aria-label="Vista previa del trazado"
                />
                <div className="absolute left-2 top-2 flex items-center gap-1.5">
                  <span className="chip chip-neutral !bg-black/60">
                    <ImageIcon size={10} />
                    {decoded.width}×{decoded.height}
                  </span>
                  {isSvg && <span className="chip chip-accent !bg-black/60">Vectorial SVG</span>}
                </div>
                {busy && (
                  <div className="absolute right-2 top-2 flex items-center gap-1.5 rounded bg-black/70 px-2 py-1 text-[10px] text-accent2">
                    <Loader2 size={11} className="animate-spin" /> Trazando…
                  </div>
                )}
                <div className="absolute bottom-2 left-2 right-2 flex flex-wrap items-center gap-1.5">
                  {traceInfo && (
                    <>
                      <span className="chip chip-neutral !bg-black/60">
                        {traceInfo.engine === 'rust-wasm'
                          ? 'Rust/WASM'
                          : traceInfo.engine === 'svg-loader'
                            ? 'SVGLoader'
                            : 'JS fallback'}
                      </span>
                      <span className="chip chip-neutral !bg-black/60">{shapes.length} formas</span>
                      <span className="chip chip-neutral !bg-black/60">{totalContours} contornos</span>
                      <span className="chip chip-neutral !bg-black/60">{totalPoints} nodos</span>
                      <span className="chip chip-neutral !bg-black/60">{traceInfo.ms.toFixed(1)} ms</span>
                    </>
                  )}
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-md border border-[rgba(226,104,95,0.4)] bg-[rgba(226,104,95,0.08)] px-2.5 py-2 text-[10.5px] leading-relaxed text-[#f2aaa4]">
                  <AlertTriangle size={13} className="mt-[1px] shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="rounded-lg border border-line bg-panel2">
                <div className="flex items-center justify-between border-b border-line px-2.5 py-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.09em] text-muted">
                    Formas detectadas ({shapes.length})
                  </span>
                  {palette.length > 0 && (
                    <div className="flex items-center gap-1" title="Paleta detectada">
                      {palette.map((color, index) => (
                        <span
                          key={`${color}-${index}`}
                          className="h-3 w-3 rounded-sm border border-black/40"
                          style={{ background: color }}
                        />
                      ))}
                    </div>
                  )}
                </div>
                <div className="max-h-[168px] space-y-0.5 overflow-y-auto scroll-thin p-1.5">
                  {shapes.length === 0 && (
                    <p className="px-1.5 py-2 text-[10.5px] text-faint">Ninguna forma con los ajustes actuales.</p>
                  )}
                  {shapes.map((shape, index) => (
                    <div
                      key={shape.id}
                      className="flex items-center gap-2 rounded border border-transparent px-1.5 py-1 hover:border-line hover:bg-panel"
                    >
                      <div className="relative h-5 w-5 shrink-0 overflow-hidden rounded border border-line-2">
                        <input
                          type="color"
                          aria-label={`Color de forma ${index + 1}`}
                          value={/^#[0-9a-f]{6}$/i.test(shape.color) ? shape.color : '#d9b66b'}
                          onChange={(event) => updateShapeLocal(shape.id, { color: event.target.value })}
                          className="absolute -left-1 -top-1 h-8 w-8 cursor-pointer border-0 bg-transparent p-0"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[10.5px] text-fg/90">Forma {index + 1}</p>
                        <p className="font-mono text-[9px] text-faint">
                          {shape.contours[0]?.length ?? 0} nodos
                          {shape.contours.length > 1 ? ` · ${shape.contours.length - 1} hueco(s)` : ''}
                        </p>
                      </div>
                      <span className="font-mono text-[9px] text-faint">
                        {shape.area !== undefined ? `${Math.round(shape.area)} px²` : ''}
                      </span>
                      <IconButton
                        size={22}
                        title={shape.visible ? 'Ocultar forma' : 'Mostrar forma'}
                        icon={shape.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                        onClick={() => updateShapeLocal(shape.id, { visible: !shape.visible })}
                      />
                      <IconButton
                        size={22}
                        title="Descartar forma"
                        icon={<Trash2 size={12} />}
                        onClick={() => setShapes((previous) => previous.filter((item) => item.id !== shape.id))}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Options */}
            <div className="min-w-0 space-y-3">
              <div className="rounded-lg border border-line bg-panel2 p-3">
                <label className="block">
                  <span className="mb-1 block text-[10px] font-medium text-muted">Nombre del archivo / diseño</span>
                  <input
                    value={sourceName}
                    onChange={(event) => setSourceName(event.target.value)}
                    className="h-7 w-full rounded border border-line bg-[#0b0d10] px-2 text-[10.5px] text-fg outline-none focus:border-accent/55"
                  />
                </label>
                <div className="mt-2.5 flex items-start gap-1.5 text-[9.5px] leading-relaxed text-faint">
                  <FileImage size={11} className="mt-[1px] shrink-0" />
                  <span>
                    {decoded.kind === 'svg'
                      ? 'Los trazados SVG se convierten con Three.js SVGLoader conservando los colores de relleno. Los trazos sin relleno no se importan.'
                      : 'El trazado convierte los píxeles en contornos vectoriales; cada forma puede ocultarse, borrarse o cambiar de color antes de extruir.'}
                  </span>
                </div>
              </div>

              {!isSvg ? (
                <div className="space-y-3 rounded-lg border border-line bg-panel2 p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-muted">Trazado de contornos</p>
                    <Button
                      variant="ghost"
                      className="!h-6 !px-2 !text-[10px]"
                      icon={<RefreshCw size={11} />}
                      onClick={() => decoded && runRasterTrace(decoded, traceOptions)}
                    >
                      Re-trazar
                    </Button>
                  </div>

                  <Toggle
                    checked={traceOptions.useLuminance}
                    onChange={(value) => updateOption('useLuminance', value)}
                    label="Trazar por luminancia (imágenes sin alfa)"
                  />
                  {traceOptions.useLuminance ? (
                    <Slider
                      label="Umbral de luminancia"
                      value={traceOptions.luminanceThreshold}
                      min={0}
                      max={255}
                      step={1}
                      onChange={(value) => updateOption('luminanceThreshold', value)}
                    />
                  ) : (
                    <Slider
                      label="Umbral de alfa"
                      value={traceOptions.alphaThreshold}
                      min={0}
                      max={255}
                      step={1}
                      onChange={(value) => updateOption('alphaThreshold', value)}
                    />
                  )}

                  <div className="divider" />

                  <Toggle
                    checked={bgEnabled}
                    onChange={(value) =>
                      setTraceOptions((previous) => ({
                        ...previous,
                        removeBgFromBorders: value,
                        bgColor: value ? (previous.bgColor ?? [255, 255, 255]) : null,
                      }))
                    }
                    label="Eliminar fondo plano por color"
                  />
                  {bgEnabled && (
                    <>
                      <ColorField
                        label="Color de fondo detectado"
                        value={bgHex}
                        onChange={(hex) => updateOption('bgColor', hexToRgb(hex))}
                      />
                      <Slider
                        label="Tolerancia de color"
                        value={traceOptions.bgTolerance}
                        min={0}
                        max={120}
                        step={1}
                        onChange={(value) => updateOption('bgTolerance', value)}
                      />
                      <p className="text-[9.5px] leading-relaxed text-faint">
                        Se eliminan los píxeles conectados a los bordes cuya diferencia con este color sea menor que la
                        tolerancia.
                      </p>
                    </>
                  )}

                  <div className="divider" />

                  <Slider
                    label="Limpieza morfológica"
                    value={traceOptions.cleanup}
                    min={0}
                    max={6}
                    step={1}
                    hint="Elimina ruido y cierra pequeños huecos antes de trazar."
                    onChange={(value) => updateOption('cleanup', Math.round(value))}
                  />
                  <Slider
                    label="Simplificación de contorno"
                    value={traceOptions.simplify}
                    min={0}
                    max={4}
                    step={0.1}
                    hint="Distancia (px) del algoritmo Ramer–Douglas–Peucker. Más valor = menos nodos."
                    onChange={(value) => updateOption('simplify', value)}
                  />
                  <Slider
                    label="Área mínima"
                    value={traceOptions.minArea}
                    min={0}
                    max={400}
                    step={1}
                    unit=" px²"
                    onChange={(value) => updateOption('minArea', value)}
                  />
                  <Toggle
                    checked={traceOptions.invert}
                    onChange={(value) => updateOption('invert', value)}
                    label="Invertir máscara"
                  />
                </div>
              ) : (
                <div className="space-y-2 rounded-lg border border-line bg-panel2 p-3 text-[10px] leading-relaxed text-muted">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.09em] text-muted">Geometría vectorial</p>
                  <p>
                    Cada trazado relleno del SVG se convierte en una forma con sus huecos. Los colores originales se
                    conservan y se muestrean por forma para el material.
                  </p>
                  <p className="text-faint">
                    Los trazos sin relleno, filtros, máscaras y degradaciones complejas no se reproducen como geometría
                    3D; se recomienda exportar el logotipo con rellenos planos.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
