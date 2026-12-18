# 3D Logo Studio

Aplicación web profesional para convertir logotipos 2D (PNG, JPG, JPEG, WEBP o SVG) en logotipos 3D reales con extrusión, bisel, relieve, materiales PBR, dos caras independientes, animación por fotogramas clave y exportación con **transparencia real** (WebM/PNG) o modelos 3D. Todo el procesamiento ocurre en el navegador: ninguna imagen ni proyecto sale de tu equipo.

> Interfaz en español · React 19 + TypeScript + Vite + Three.js (React Three Fiber + Drei) + Tailwind CSS v4 · Motor de contornos en Rust compilado a WebAssembly.

**Demo en producción:** <https://3d-logo-studio-lake.vercel.app> · **Repositorio:** <https://github.com/MorelDa/3d-logo-studio>

---

## Características

### Importación y trazado de contornos
- Importa **PNG, JPG, JPEG, WEBP y SVG** desde el asistente, arrastrando archivos a la ventana o pegando una imagen con `Ctrl+V`.
- Trazado de contornos con **motor Rust/WASM** (`wasm/` → `src/wasm/pkg`) y respaldo automático en JavaScript si el módulo no se cargara.
- Opciones de trazado en tiempo real: umbral alfa, umbral de luminancia, eliminación de fondo plano por color y tolerancia (útil para JPG), limpieza morfológica, simplificación RDP, área mínima e inversión.
- Detección de **huecos e islas** por paridad de contención; coordenadas normalizadas y centradas.
- Edición de formas detectadas: visibilidad, color, eliminación; paleta de colores dominantes.
- Los SVG se cargan con `SVGLoader` conservando colores de relleno; los mapas de bits colorean cada forma con su color dominante.
- Destino del import: **cara delantera** o **diseño trasero** (activa automáticamente el modo de dos caras).

### Geometría 3D real
- Extrusión con profundidad configurable, dirección (`ambas`, `delantera`, `trasera`), escala, separación y grosor de contorno (offset).
- **Bisel** real (`bevelEnabled`, tamaño, grosor, segmentos), redondeo de esquinas (Chaikin), nivel de detalle y suavizado de normales.
- **Relieve procedural** aplicado mediante textura de rugosidad/normal generada en canvas.
- **Dos caras**: placa trasera real independiente con su propio diseño (o la misma imagen orientada para leerse desde detrás), material y color propios.
- **Imagen original en las caras**: la textura del logo se proyecta con UV planares sobre el frente y el dorso; el bisel y los laterales usan materiales PBR independientes (oro, bronce, plata, cromo…), de modo que cambiar el metal no sustituye la imagen.
- Materiales PBR por color de forma o globales: preset + color, metalizado, rugosidad, transmisión, espesor, IOR, clearcoat, reflectividad, emisivo, textura de mapa, wireframe y sombreado plano.

### Vista previa y ambiente
- Escena con entorno de estudio procedural (`Environment` + `Lightformer`, sin HDR externos), luces ajustables (ambiente, principal, de contorno), sombra proyectada real sobre plano inferior y rejilla.
- Fondo transparente (tablero de ajedrez), color sólido o imagen propia.
- Cámara orbital con vistas predefinidas (perspectiva, frontal, trasera, superior, laterales, tres cuartos), zoom, paneo y reinicio.
- Calidad de vista previa ajustable (0,75× / 1× / 1,5× / 2×) para equipos modestos.

### Animación
- **Más de 30 animaciones predefinidas** en cuatro categorías (entrada, rotación, movimiento, salida) con duración, intensidad, retardo, dirección, curva de easing y repeticiones configurables.
- Timeline multipista con edición de fotogramas clave: arrastrar en el tiempo, editar tiempo/valor/easing, añadir/eliminar, silenciar pistas, cambiar duración, FPS, velocidad y bucle.
- Canales disponibles: `posX`, `posY`, `posZ`, `rotX`, `rotY`, `rotZ`, `scale`, `opacity`.
- Reproducción, pausa, parada y avance fotograma a fotograma con atajos de teclado.

### Exportación
| Formato | Detalles |
| --- | --- |
| **Vídeo WebM** | VP9/VP8 con **canal alfa real** (verificado con una sonda) o fondo de color. Tasa de bits configurable. |
| **Vídeo MP4** | H.264 si el navegador soporta `MediaRecorder` con MP4 (siempre opaco). |
| **Imagen PNG / JPG** | Fotograma actual a 720p, 1080p, 1440p, 4K o resolución personalizada. PNG conserva alfa. |
| **Secuencia PNG (.zip)** | Todos los fotogramas a los FPS elegidos (24–60), con alfa real por fotograma. Alternativa fiable cuando el vídeo no conserva transparencia. |
| **Modelo 3D** | GLB y GLTF (geometría, UVs, texturas originales y materiales PBR) u OBJ en ZIP (`.obj` + `.mtl` + texturas PNG). |

- Resoluciones predefinidas 720p / 1080p / 1440p / 4K y personalizadas (64–7680 px), FPS 24/25/30/50/60.
- Progreso, cancelación y avisos claros. Si el navegador no conserva el alfa en WebM o no soporta MP4, la app lo detecta, lo explica y ofrece la secuencia PNG como alternativa; nunca simula transparencia.

### Proyectos
- Guardar / abrir archivos **`.3dlogo`** (JSON con imágenes incrustadas, geometría, materiales, dos caras, iluminación, cámara, animación y ajustes de exportación) y abrir también `.json`.
- **Autoguardado** en IndexedDB (con restauración al recargar) y copia local manual desde Ajustes.
- Nuevo proyecto, duplicar, ejemplo **AURUM Emblem**, deshacer/rehacer (80 pasos), renombrar en la barra superior.
- Ajustes con diagnóstico JSON descargable (navegador, WebGL, motor, códecs, sonda de alfa, resumen del proyecto).

---

## Requisitos

- **Node.js 22+** (probado con Node 24) y npm.
- Navegador moderno con WebGL 2 (Chrome, Edge, Firefox o Safari recientes).
- Solo para **recompilar** el motor WASM: Rust estable con el target `wasm32-unknown-unknown` y `wasm-pack`.

```bash
rustup target add wasm32-unknown-unknown
cargo install wasm-pack
```

---

## Puesta en marcha

```bash
npm install
npm run dev        # servidor de desarrollo en http://localhost:5173
npm run build      # typecheck + build de producción en dist/
npm run preview    # sirve dist/ en http://localhost:4173
npm run typecheck  # tsc -b --pretty false
```

### Motor Rust/WASM

El resultado compilado se versiona en `src/wasm/pkg/` (`logo_engine.js`, `logo_engine_bg.wasm`, `logo_engine.d.ts`). Por eso **`npm run build` y el despliegue en Vercel no necesitan Rust ni wasm-pack**: el `.wasm` se sirve como recurso estático desde `dist/assets/`.

Si modificas `wasm/src/lib.rs`, regenera el paquete antes de compilar:

```bash
npm run build:wasm     # ejecuta scripts/build-wasm.mjs
npm run build:all      # build:wasm + build
node scripts/verify-wasm.mjs   # pruebas de paridad del trazador (cuadrado, donut, etc.)
```

`scripts/build-wasm.mjs` busca `wasm-pack` en este orden: variable `WASM_PACK_BIN`, carpeta local `tools/wasm-pack-*/`, y `PATH`. Tras compilar elimina el `.gitignore` que wasm-pack genera dentro de `pkg/` para que los artefactos puedan versionarse.

### Estructura

```
wasm/                     Crate Rust (wasm-bindgen): máscara, limpieza, trazado, RDP, huecos
src/wasm/pkg/             Salida compilada y versionada del motor
src/lib/
  engine.ts               initEngine + traceImageData (WASM con respaldo JS)
  traceFallback.ts        Trazador JavaScript equivalente
  importer.ts             Decodificación de archivos, SVG, muestreo de colores
  geometry.ts             Extrusión, bisel, contornos, normales, merge, relieve
  materials.ts            Presets de materiales y creación de materiales three.js
  animations.ts           30+ presets, evaluación de curvas y pistas
  exporters.ts            Imagen, secuencia PNG, vídeo con sonda alfa, modelos
  project.ts              Serialización .3dlogo, normalización, autosave IndexedDB
  defaults.ts             Proyecto vacío y ejemplo AURUM Emblem
  presets.ts              Estilos de iluminación, fondos, vistas de cámara
  studioStore.ts          Estado global (Zustand + Immer) con historial
src/components/           TopBar, paneles, Viewport, Timeline, diálogos, escena three
scripts/                  build-wasm.mjs, verify-wasm.mjs
vercel.json               Configuración de despliegue estático
```

### Flujo de datos

1. **Importar** → imagen decodificada a `ImageData` → `traceImageData` (WASM) → formas normalizadas + `uvRect` de la imagen original → `addSource`.
2. **Geometría** → `LogoObject` (Three.js) construye `Shape`/`ExtrudeGeometry` por forma, separa las tapas (UV de imagen) de laterales/bisel (PBR por color), fusiona y aplica materiales; la cara trasera es una placa extruida independiente con la misma textura orientada para verse desde detrás.
3. **Animación** → el timeline escribe `time` en el store; `PlaybackDriver`/`LogoObject` evalúan las pistas y aplican offsets de pose y opacidad.
4. **Exportación** → `prepareExport` redimensiona el renderer, oculta ayudas (rejilla, gizmo, sombra) y renderiza manualmente en cada instante; la grabación WebM/MP4 se hace en tiempo real sobre `canvas.captureStream`.

---

## Despliegue en Vercel

El proyecto es una SPA estática (Vite) con `vercel.json` incluido:

- **Framework**: Vite
- **Build command**: `npm run build`
- **Output directory**: `dist`
- Rewrite SPA `/(.*) → /index.html` y caché inmutable para `/assets/*`.

Pasos:

```bash
# Opción A: desde el panel de Vercel → Add New Project → importa el repositorio de GitHub
# Opción B: con la CLI (tras vercel login)
npx vercel        # preview
npx vercel --prod # producción
```

No se necesitan variables de entorno ni funciones serverless. El `.wasm` ya compilado se incluye en `dist/assets/` durante el build.

### Publicación actual

- **URL de producción:** <https://3d-logo-studio-lake.vercel.app> (proyecto Vercel `3d-logo-studio`, conectado a `MorelDa/3d-logo-studio`).
- Cada push a `main` en GitHub vuelve a desplegar automáticamente en producción.
- El proyecto Rust/WASM **no** se compila en Vercel: el artefacto versionado en `src/wasm/pkg/` se empaqueta en `dist/assets/logo_engine_bg-*.wasm`. Para regenerarlo: `npm run build:wasm` (requiere Rust + wasm-pack).

---

## Atajos de teclado

| Atajo | Acción |
| --- | --- |
| `Espacio` | Reproducir / pausar |
| `Ctrl+Z` / `Ctrl+Mayús+Z` / `Ctrl+Y` | Deshacer / rehacer |
| `Ctrl+S` / `Ctrl+O` | Guardar / abrir proyecto `.3dlogo` |
| `Ctrl+E` / `Ctrl+I` | Exportar / importar logotipo delantero |
| `Ctrl+,` | Ajustes y diagnóstico |
| `←` / `→` | Fotograma anterior / siguiente (`Mayús`: ±1 s) |
| `Inicio` / `Fin` | Ir al inicio / final |
| `Supr` | Eliminar el fotograma clave seleccionado |
| `Ctrl+V` | Pegar una imagen del portapapeles para importarla |
| Arrastrar archivo | Imagen → asistente de importación · `.3dlogo`/`.json` → abrir proyecto |

Visor: arrastrar para orbitar, rueda para zoom, clic derecho o `Mayús` + arrastrar para desplazar.

---

## Limitaciones técnicas conocidas

- **Transparencia en vídeo**: el WebM con alfa depende del codificador del navegador. La app graba un clip transparente de prueba, lo decodifica y comprueba el canal alfa antes de exportar; si falla, lo advierte y ofrece la secuencia PNG. **MP4 nunca lleva alfa** con `MediaRecorder`.
- **Soporte MP4**: depende del navegador (Chrome/Edge recientes); Firefox puede no ofrecer `video/mp4` en `MediaRecorder`.
- **Grabación en tiempo real**: WebM/MP4 se capturan mientras la animación corre; la fluidez depende de la máquina. Para máxima precisión usa la secuencia PNG.
- **Resoluciones altas**: 4K y tamaños personalizados grandes dependen de la memoria de GPU y del tamaño máximo de renderbuffer.
- **Secuencias largas**: la secuencia PNG se empaqueta en memoria; muchos fotogramas a 4K consumen RAM y tiempo.
- **Trazado SVG**: las formas provienen de los paths; si el `viewBox` tiene márgenes distintos al área dibujada, la superposición de la vista previa en el asistente puede verse desplazada aunque la geometría 3D sea correcta.
- **Modelos 3D**: GLB/GLTF conservan geometría, UVs, texturas originales y materiales PBR estándar; OBJ se entrega como ZIP con `.obj`, `.mtl` y texturas PNG. No incluyen animación. Transmisión, clearcoat, relieve procedural y emisivos pueden representarse de forma aproximada según el visor de destino.
- **Copia local**: el autoguardado vive en el IndexedDB de ese navegador y dispositivo; no se sincroniza entre equipos. Descarga siempre el `.3dlogo` para conservar o compartir el proyecto.
- **Motor WASM**: si el `.wasm` no se carga (por ejemplo, por una política CSP restrictiva), se usa el trazador JavaScript equivalente y la interfaz lo indica con «JS fallback».

---

## Licencia

MIT.
