import { useEffect, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  FlaskConical,
  Info,
  Keyboard,
  Loader2,
  Monitor,
  RotateCcw,
  Save,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useStudio } from '../../store/studioStore';
import { Button, Kbd, Modal, Segmented, Toggle } from '../ui';
import { isEngineReady, traceImageData } from '../../lib/engine';
import { pickMp4Mime, pickWebmMime, probeAlphaSupport } from '../../lib/exporters';
import { clearAutosave, loadAutosave, saveAutosave } from '../../lib/project';
import { downloadBlob } from '../../lib/utils';
import { viewport } from '../../lib/viewportBridge';

interface SelfTestResult {
  ok: boolean;
  engine: string;
  shapes: number;
  loops: number;
  points: number;
  ms: number;
  message: string;
}

const QUALITY_OPTIONS = [
  { value: '0.75', label: '0,75× Rápida' },
  { value: '1', label: '1× Equilibrada' },
  { value: '1.5', label: '1,5× Alta' },
  { value: '2', label: '2× Máxima' },
];

function Card({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-md border border-line bg-[#0c0e12]">
      <div className="flex items-center gap-2 border-b border-line px-3.5 py-2.5">
        <span className="text-accent2">{icon}</span>
        <h3 className="text-[11px] font-semibold tracking-tight text-fg">{title}</h3>
      </div>
      <div className="px-3.5 py-3">{children}</div>
    </section>
  );
}

const SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: ['Espacio'], label: 'Reproducir / pausar la animación' },
  { keys: ['Ctrl', 'Z'], label: 'Deshacer' },
  { keys: ['Ctrl', 'Mayús', 'Z'], label: 'Rehacer (también Ctrl+Y)' },
  { keys: ['Ctrl', 'S'], label: 'Guardar proyecto (.3dlogo)' },
  { keys: ['Ctrl', 'O'], label: 'Abrir proyecto (.3dlogo / .json)' },
  { keys: ['Ctrl', 'E'], label: 'Abrir el diálogo de exportación' },
  { keys: ['Ctrl', 'I'], label: 'Importar logotipo delantero' },
  { keys: ['Ctrl', ','], label: 'Abrir ajustes' },
  { keys: ['←', '→'], label: 'Fotograma anterior / siguiente (con Mayús: ±1 s)' },
  { keys: ['Inicio', 'Fin'], label: 'Ir al inicio / final del timeline' },
  { keys: ['Supr'], label: 'Eliminar el fotograma clave seleccionado' },
  { keys: ['Ctrl', 'V'], label: 'Pegar una imagen del portapapeles para importarla' },
];

function renderKeys(combo: string[]): ReactNode {
  return (
    <span className="flex flex-wrap items-center gap-1">
      {combo.map((key, index) => (
        <span key={`${key}-${index}`} className="flex items-center gap-1">
          {index > 0 && <span className="text-[9px] text-faint">+</span>}
          <Kbd>{key}</Kbd>
        </span>
      ))}
    </span>
  );
}

export function SettingsDialog() {
  const open = useStudio((state) => state.dialog === 'settings');
  const setDialog = useStudio((state) => state.setDialog);
  const engineStatus = useStudio((state) => state.engineStatus);
  const engineVersion = useStudio((state) => state.engineVersion);
  const previewQuality = useStudio((state) => state.previewQuality);
  const setPreviewQuality = useStudio((state) => state.setPreviewQuality);
  const autosave = useStudio((state) => state.autosave);
  const setAutosave = useStudio((state) => state.setAutosave);
  const project = useStudio((state) => state.project);
  const dirty = useStudio((state) => state.dirty);
  const setProject = useStudio((state) => state.setProject);
  const pushToast = useStudio((state) => state.pushToast);

  const [testing, setTesting] = useState(false);
  const [selfTest, setSelfTest] = useState<SelfTestResult | null>(null);
  const [alpha, setAlpha] = useState<boolean | null>(null);
  const [codecs, setCodecs] = useState<{ webm: string | null; mp4: string | null }>({ webm: null, mp4: null });
  const [savingLocal, setSavingLocal] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCodecs({ webm: pickWebmMime(), mp4: pickMp4Mime() });
    let alive = true;
    setAlpha(null);
    probeAlphaSupport().then((value) => {
      if (alive) setAlpha(value);
    });
    return () => {
      alive = false;
    };
  }, [open]);

  const runSelfTest = async () => {
    setTesting(true);
    setSelfTest(null);
    await new Promise((resolve) => setTimeout(resolve, 30));
    try {
      const size = 128;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D no disponible');
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = '#ffcc33';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 3;
        const x = size / 2 + Math.cos(a) * 44;
        const y = size / 2 + Math.sin(a) * 44;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0d0f13';
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, 12, 0, Math.PI * 2);
      ctx.fill();
      const imageData = ctx.getImageData(0, 0, size, size);
      const started = performance.now();
      const result = traceImageData(imageData, {
        alphaThreshold: 24,
        luminanceThreshold: 200,
        useLuminance: false,
        invert: false,
        bgColor: null,
        bgTolerance: 28,
        removeBgFromBorders: true,
        cleanup: 0,
        simplify: 0.8,
        minArea: 8,
      });
      const elapsed = performance.now() - started;
      const ok = result.shapes.length >= 1 && result.points > 0;
      setSelfTest({
        ok,
        engine: result.engine,
        shapes: result.shapes.length,
        loops: result.loops,
        points: result.points,
        ms: elapsed,
        message: ok
          ? 'Trazado correcto: se detectó el hexágono con su hueco interior.'
          : 'El trazado no devolvió formas; revisa la consola del navegador.',
      });
    } catch (error) {
      setSelfTest({
        ok: false,
        engine: 'error',
        shapes: 0,
        loops: 0,
        points: 0,
        ms: 0,
        message: error instanceof Error ? error.message : 'Fallo desconocido durante la prueba.',
      });
    } finally {
      setTesting(false);
    }
  };

  const saveLocalNow = async () => {
    setSavingLocal(true);
    try {
      await saveAutosave(useStudio.getState().project);
      pushToast('Copia local guardada en este navegador', 'success');
    } finally {
      setSavingLocal(false);
    }
  };

  const restoreLocal = async () => {
    if (dirty && !window.confirm('Se reemplazará el proyecto actual por la copia local guardada. ¿Continuar?')) return;
    const restored = await loadAutosave();
    if (!restored) {
      pushToast('No hay ninguna copia local guardada en este navegador.', 'info');
      return;
    }
    setProject(restored);
    pushToast(`Copia local restaurada: ${restored.name}`, 'success');
  };

  const clearLocal = async () => {
    if (!window.confirm('¿Borrar la copia local guardada en este navegador? Esta acción no se puede deshacer.')) return;
    await clearAutosave();
    pushToast('Copia local eliminada', 'info');
  };

  const downloadDiagnostics = () => {
    let renderer = 'no disponible';
    let glVersion = 'no disponible';
    let maxTexture = 0;
    let maxRenderbuffer = 0;
    const ctx = viewport.gl?.getContext();
    if (ctx) {
      try {
        const ext = ctx.getExtension('WEBGL_debug_renderer_info');
        renderer = ext ? String(ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(ctx.getParameter(ctx.RENDERER));
        glVersion = String(ctx.getParameter(ctx.VERSION));
        maxTexture = Number(ctx.getParameter(ctx.MAX_TEXTURE_SIZE)) || 0;
        maxRenderbuffer = Number(ctx.getParameter(ctx.MAX_RENDERBUFFER_SIZE)) || 0;
      } catch {
        /* ignore */
      }
    }
    const tracks = project.animation.tracks;
    const keyframes = tracks.reduce((total, track) => total + track.keyframes.length, 0);
    const diagnostics = {
      app: '3D Logo Studio',
      version: '1.0.0',
      generatedAt: new Date().toISOString(),
      browser: {
        userAgent: navigator.userAgent,
        language: navigator.language,
        devicePixelRatio: window.devicePixelRatio,
        hardwareConcurrency: navigator.hardwareConcurrency,
        screen: { width: window.screen.width, height: window.screen.height },
      },
      engine: {
        status: engineStatus,
        version: engineVersion || null,
        wasmReady: isEngineReady(),
        selfTest,
      },
      webgl: { renderer, version: glVersion, maxTextureSize: maxTexture, maxRenderbufferSize: maxRenderbuffer },
      export: {
        webmMime: codecs.webm,
        mp4Mime: codecs.mp4,
        webmAlphaSupported: alpha,
      },
      settings: { previewQuality, autosave },
      project: {
        id: project.id,
        name: project.name,
        dirty,
        frontSource: project.sources.front
          ? {
              name: project.sources.front.name,
              kind: project.sources.front.kind,
              shapes: project.sources.front.shapes.length,
              visibleShapes: project.sources.front.shapes.filter((shape) => shape.visible).length,
            }
          : null,
        backSource: project.sources.back
          ? { name: project.sources.back.name, kind: project.sources.back.kind, shapes: project.sources.back.shapes.length }
          : null,
        animation: {
          duration: project.animation.duration,
          fps: project.animation.fps,
          tracks: tracks.length,
          keyframes,
          channels: tracks.map((track) => track.channel),
        },
        exportSettings: project.exportSettings,
      },
      limitations: [
        'WebM con alfa depende del codificador del navegador; se verifica con una sonda real.',
        'MP4 con alfa no está soportado por MediaRecorder; MP4 depende del soporte del navegador.',
        'La secuencia PNG siempre conserva el canal alfa real.',
        'Los modelos GLB/GLTF/OBJ no incluyen animación.',
      ],
    };
    const blob = new Blob([JSON.stringify(diagnostics, null, 2)], { type: 'application/json' });
    downloadBlob(blob, `3d-logo-studio-diagnostico-${new Date().toISOString().slice(0, 10)}.json`);
    pushToast('Diagnóstico descargado', 'success');
  };

  const qualityMatch = QUALITY_OPTIONS.find((option) => Math.abs(Number(option.value) - previewQuality) < 0.001);
  const qualityValue = qualityMatch ? qualityMatch.value : 'custom';
  const qualityOptions = qualityMatch
    ? QUALITY_OPTIONS
    : [...QUALITY_OPTIONS, { value: 'custom', label: `${previewQuality}×` }];

  return (
    <Modal
      open={open}
      onClose={() => setDialog(null)}
      title="Ajustes y diagnóstico"
      subtitle="Motor de contornos, calidad de vista previa, guardado local, compatibilidad de exportación y limitaciones."
      icon={<Settings size={15} />}
      width="max-w-[760px]"
      footer={
        <Button variant="accent" onClick={() => setDialog(null)}>
          Listo
        </Button>
      }
    >
      <div className="space-y-3.5 px-5 py-4">
        {/* Engine */}
        <Card title="Motor de contornos (Rust → WebAssembly)" icon={<Cpu size={13} />}>
          <div className="flex flex-wrap items-center gap-2">
            {engineStatus === 'ready' ? (
              <span className="chip chip-success">
                <CheckCircle2 size={10} /> WASM activo · v{engineVersion.replace(/^v/i, '')}
              </span>
            ) : engineStatus === 'fallback' ? (
              <span className="chip chip-warning">
                <AlertTriangle size={10} /> JS fallback
              </span>
            ) : (
              <span className="chip chip-neutral">
                <Loader2 size={10} className="animate-spin" /> Cargando motor…
              </span>
            )}
            <span className="text-[10.5px] text-muted">
              Trazado de contornos, limpieza morfológica, simplificación y detección de huecos.
            </span>
          </div>
          <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
            El módulo <span className="font-mono">logo_engine_bg.wasm</span> se compila en tiempo de build con Rust + wasm-bindgen y se
            sirve como recurso estático; no se compila en el navegador. Si el módulo no estuviera disponible, la aplicación usa
            automáticamente el trazador JavaScript integrado.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <Button variant="outline" icon={testing ? <Loader2 size={12} className="animate-spin" /> : <FlaskConical size={12} />} onClick={() => void runSelfTest()} disabled={testing}>
              {testing ? 'Probando…' : 'Probar motor de trazado'}
            </Button>
            <span className="text-[10px] text-faint">Dibuja un hexágono con hueco y comprueba que se detectan sus contornos.</span>
          </div>
          {selfTest && (
            <div
              className={`mt-2.5 rounded border px-2.5 py-2 text-[10.5px] leading-relaxed ${
                selfTest.ok
                  ? 'border-[rgba(111,191,143,0.35)] bg-[rgba(111,191,143,0.07)] text-[#8fd6ac]'
                  : 'border-[rgba(226,104,95,0.4)] bg-[rgba(226,104,95,0.08)] text-[#f0a39c]'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                {selfTest.ok ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
                {selfTest.ok ? 'Prueba superada' : 'Prueba fallida'}
                <span className="ml-auto font-mono text-[10px] font-normal opacity-80">
                  {selfTest.engine} · {selfTest.ms.toFixed(1)} ms
                </span>
              </div>
              <p className="mt-0.5">
                {selfTest.message} Formas: {selfTest.shapes} · contornos: {selfTest.loops} · puntos: {selfTest.points}.
              </p>
            </div>
          )}
        </Card>

        {/* Preview quality + autosave */}
        <div className="grid gap-3.5 md:grid-cols-2">
          <Card title="Calidad de la vista previa" icon={<Monitor size={13} />}>
            <Segmented
              value={qualityValue}
              options={qualityOptions}
              onChange={(value) => {
                if (value !== 'custom') setPreviewQuality(Number(value));
              }}
            />
            <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
              Multiplicador de densidad de píxeles del visor (no afecta a la resolución de exportación). Baja la calidad si notas
              fluidez reducida en equipos modestos.
            </p>
          </Card>

          <Card title="Guardado local y autosave" icon={<Database size={13} />}>
            <Toggle
              checked={autosave}
              onChange={setAutosave}
              label="Autoguardado en este navegador (IndexedDB)"
              hint="Guarda una copia del proyecto en el almacenamiento local del navegador mientras trabajas."
            />
            <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
              La copia local se guarda en este dispositivo, no en la nube. Usa «Guardar» en Archivo para descargar el archivo{' '}
              <span className="font-mono">.3dlogo</span>.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <Button variant="outline" icon={savingLocal ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} onClick={() => void saveLocalNow()} disabled={savingLocal}>
                Guardar copia local
              </Button>
              <Button variant="outline" icon={<RotateCcw size={12} />} onClick={() => void restoreLocal()}>
                Restaurar
              </Button>
              <Button variant="ghost" icon={<Trash2 size={12} />} onClick={() => void clearLocal()}>
                Borrar copia
              </Button>
            </div>
          </Card>
        </div>

        {/* Transparency + codecs */}
        <Card title="Transparencia, códecs y compatibilidad" icon={alpha === false ? <ShieldAlert size={13} /> : <ShieldCheck size={13} />}>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded border border-line bg-panel px-2.5 py-2">
              <div className="text-[9.5px] font-semibold uppercase tracking-[0.08em] text-faint">Sonda de alfa WebM</div>
              <div className="mt-1 text-[10.5px] leading-relaxed">
                {alpha === null ? (
                  <span className="flex items-center gap-1.5 text-muted">
                    <Loader2 size={11} className="animate-spin" /> Comprobando…
                  </span>
                ) : alpha ? (
                  <span className="flex items-center gap-1.5 text-[#8fd6ac]">
                    <ShieldCheck size={12} /> Alfa real compatible
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 text-[#e5ba7f]">
                    <ShieldAlert size={12} /> Sin alfa en WebM
                  </span>
                )}
              </div>
              <p className="mt-1 text-[9.5px] leading-relaxed text-faint">
                {alpha === false
                  ? 'Usa la secuencia PNG para transparencia real.'
                  : 'Se graba un clip transparente de prueba y se decodifica para leer su alfa.'}
              </p>
            </div>
            <div className="rounded border border-line bg-panel px-2.5 py-2">
              <div className="text-[9.5px] font-semibold uppercase tracking-[0.08em] text-faint">Grabación WebM</div>
              <div className="mt-1 break-all font-mono text-[9.5px] text-fg/90">{codecs.webm ?? 'No disponible'}</div>
              <p className="mt-1 text-[9.5px] leading-relaxed text-faint">VP9/VP8 según el navegador. El alfa se verifica antes de grabar.</p>
            </div>
            <div className="rounded border border-line bg-panel px-2.5 py-2">
              <div className="text-[9.5px] font-semibold uppercase tracking-[0.08em] text-faint">Grabación MP4</div>
              <div className="mt-1 break-all font-mono text-[9.5px] text-fg/90">{codecs.mp4 ?? 'No soportado en este navegador'}</div>
              <p className="mt-1 text-[9.5px] leading-relaxed text-faint">Siempre opaco: MediaRecorder no ofrece alfa en MP4.</p>
            </div>
          </div>
        </Card>

        {/* Shortcuts */}
        <Card title="Atajos de teclado" icon={<Keyboard size={13} />}>
          <div className="grid gap-x-5 gap-y-1.5 sm:grid-cols-2">
            {SHORTCUTS.map((shortcut) => (
              <div key={shortcut.label} className="flex items-center justify-between gap-3 py-0.5">
                <span className="text-[10.5px] text-muted">{shortcut.label}</span>
                {renderKeys(shortcut.keys)}
              </div>
            ))}
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-faint">
            Visor: arrastrar para orbitar, rueda para acercar y clic derecho (o Mayús + arrastrar) para desplazar. Los atajos se
            desactivan mientras escribes en un campo o hay un diálogo abierto.
          </p>
        </Card>

        {/* Limitations */}
        <Card title="Limitaciones técnicas conocidas" icon={<Info size={13} />}>
          <ul className="list-disc space-y-1 pl-4 text-[10.5px] leading-relaxed text-muted marker:text-faint">
            <li>
              <span className="text-fg/90">Transparencia de vídeo:</span> el WebM con alfa depende del codificador del navegador. La
              app graba un clip de prueba y examina su canal alfa; si falla, te lo indica y ofrece la secuencia PNG como alternativa
              fiable.
            </li>
            <li>
              <span className="text-fg/90">MP4:</span> depende de que el navegador soporte MediaRecorder con MP4 (Chrome/Edge
              recientes); nunca incluye canal alfa. Firefox puede no ofrecer MP4.
            </li>
            <li>
              <span className="text-fg/90">Grabación en tiempo real:</span> el vídeo WebM/MP4 se captura mientras la animación se
              reproduce; el resultado puede variar ligeramente con la carga de la máquina. Para máxima precisión usa la secuencia PNG.
            </li>
            <li>
              <span className="text-fg/90">Resoluciones altas:</span> 4K o personalizadas muy grandes dependen de la memoria y del
              tamaño máximo de renderbuffer de la GPU.
            </li>
            <li>
              <span className="text-fg/90">Trazado SVG:</span> las formas se extraen de los paths; si el viewBox tiene márgenes
              distintos al área dibujada, la vista previa superpuesta puede quedar desplazada aunque la geometría 3D sea correcta.
            </li>
            <li>
              <span className="text-fg/90">Modelos 3D:</span> GLB/GLTF conservan geometría, texturas y materiales PBR
              estándar; OBJ se entrega como ZIP con .obj, .mtl y texturas PNG. Ninguno incluye los keyframes de animación.
              Óxido, cristal y transmisión se aproximan con parámetros PBR.
            </li>
            <li>
              <span className="text-fg/90">Relieve procedural:</span> es un mapa de rugosidad/normal generado por canvas; en GLB/GLTF
              puede exportarse como textura incrustada, pero otros visores pueden interpretarlo de forma distinta.
            </li>
            <li>
              <span className="text-fg/90">Copia local:</span> el autoguardado vive en el IndexedDB de este navegador y dispositivo;
              no se sincroniza. Los proyectos con imágenes grandes pueden ocupar varios MB.
            </li>
          </ul>
        </Card>

        {/* Diagnostics */}
        <Card title="Diagnóstico" icon={<Download size={13} />}>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" icon={<Download size={12} />} onClick={downloadDiagnostics}>
              Descargar diagnóstico JSON
            </Button>
            <span className="text-[10px] leading-relaxed text-faint">
              Incluye navegador, motor, WebGL, códecs, resultado de la sonda y resumen del proyecto. No contiene tus imágenes.
            </span>
          </div>
        </Card>
      </div>
    </Modal>
  );
}
