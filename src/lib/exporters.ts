import JSZip from 'jszip';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { useStudio } from '../store/studioStore';
import { viewport } from './viewportBridge';
import { downloadBlob, nextFrame, sanitizeFilename } from './utils';

export class AlphaNotSupportedError extends Error {
  code = 'ALPHA_UNSUPPORTED';
}

export class FormatNotSupportedError extends Error {
  code = 'FORMAT_UNSUPPORTED';
}

export class ExportCancelledError extends Error {
  code = 'EXPORT_CANCELLED';
}

export type ExportProgress = (progress: number, label: string) => void;
export type ShouldCancel = () => boolean;

function timestamp() {
  return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('No se pudo codificar la imagen.'))),
      type,
      quality,
    );
  });
}

function requireViewport() {
  const { gl, scene, camera } = viewport;
  if (!gl || !scene || !camera) throw new Error('El visor 3D todavía no está listo.');
  return { gl, scene, camera };
}

interface PreparedExport {
  restore: () => Promise<void>;
}

async function prepareExport(
  width: number,
  height: number,
  transparent: boolean,
  backgroundColor: string,
): Promise<PreparedExport> {
  const { gl, scene, camera } = requireViewport();
  const store = useStudio.getState();
  store.setExporting(true);
  await new Promise((r) => setTimeout(r, 50));
  await nextFrame();

  const prevSize = gl.getSize(new THREE.Vector2());
  const prevPixelRatio = gl.getPixelRatio();
  const prevAspect = camera.aspect;
  const prevBackground = scene.background;
  const prevClearColor = new THREE.Color();
  const prevClearAlpha = gl.getClearAlpha();
  gl.getClearColor(prevClearColor);

  gl.setPixelRatio(1);
  gl.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  let bgTexture: THREE.Texture | null = null;
  if (transparent) {
    scene.background = null;
    gl.setClearColor(0x000000, 0);
  } else {
    const project = useStudio.getState().project;
    const bg = project.lighting.background;
    if (bg.mode === 'image' && bg.imageDataUrl) {
      try {
        const texture = await new THREE.TextureLoader().loadAsync(bg.imageDataUrl);
        texture.colorSpace = THREE.SRGBColorSpace;
        bgTexture = texture;
        scene.background = texture;
      } catch {
        scene.background = new THREE.Color(backgroundColor);
      }
    } else {
      scene.background = new THREE.Color(backgroundColor);
    }
    gl.setClearColor(new THREE.Color(backgroundColor), 1);
  }
  gl.clear();

  const restore = async () => {
    scene.background = prevBackground;
    gl.setClearColor(prevClearColor, prevClearAlpha);
    gl.setPixelRatio(prevPixelRatio);
    gl.setSize(prevSize.x, prevSize.y, false);
    camera.aspect = prevAspect;
    camera.updateProjectionMatrix();
    bgTexture?.dispose();
    useStudio.getState().setExporting(false);
    await nextFrame();
    viewport.invalidate?.();
  };
  return { restore };
}

function renderFrame(time: number) {
  const { gl, scene, camera } = requireViewport();
  viewport.applyTime?.(time);
  gl.render(scene, camera);
}

export async function exportStillImage(options: {
  format: 'png' | 'jpg';
  width: number;
  height: number;
  transparent: boolean;
  backgroundColor: string;
  time: number;
  quality?: number;
}): Promise<string> {
  const { gl } = requireViewport();
  const project = useStudio.getState().project;
  const prepared = await prepareExport(
    options.width,
    options.height,
    options.format === 'jpg' ? false : options.transparent,
    options.backgroundColor,
  );
  try {
    renderFrame(options.time);
    const blob = await canvasToBlob(
      gl.domElement,
      options.format === 'png' ? 'image/png' : 'image/jpeg',
      options.format === 'jpg' ? 0.94 : undefined,
    );
    const filename = `${sanitizeFilename(project.name)}-${timestamp()}.${options.format}`;
    downloadBlob(blob, filename);
    return filename;
  } finally {
    await prepared.restore();
  }
}

export async function exportPngSequence(options: {
  width: number;
  height: number;
  fps: number;
  transparent: boolean;
  backgroundColor: string;
  onProgress?: ExportProgress;
  shouldCancel?: ShouldCancel;
}): Promise<string> {
  const { gl } = requireViewport();
  const project = useStudio.getState().project;
  const duration = Math.max(0.1, project.animation.duration);
  const frameCount = Math.max(1, Math.round(duration * options.fps));
  const zip = new JSZip();
  const prepared = await prepareExport(
    options.width,
    options.height,
    options.transparent,
    options.backgroundColor,
  );
  try {
    for (let i = 0; i < frameCount; i++) {
      if (options.shouldCancel?.()) throw new ExportCancelledError('Exportación cancelada');
      const time = i / options.fps;
      renderFrame(time);
      const blob = await canvasToBlob(gl.domElement, 'image/png');
      zip.file(`frame_${String(i + 1).padStart(5, '0')}.png`, blob);
      options.onProgress?.((i + 1) / frameCount * 0.88, `Renderizando fotograma ${i + 1} / ${frameCount}`);
      if (i % 3 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    const archive = await zip.generateAsync({ type: 'blob', compression: 'STORE' }, (meta) => {
      options.onProgress?.(0.88 + (meta.percent / 100) * 0.12, 'Comprimiendo secuencia');
    });
    const filename = `${sanitizeFilename(project.name)}-png-${timestamp()}.zip`;
    downloadBlob(archive, filename);
    return filename;
  } finally {
    await prepared.restore();
  }
}

export function pickWebmMime(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime)) ?? null;
}

export function pickMp4Mime(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4'];
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime)) ?? null;
}

let alphaProbe: Promise<boolean> | null = null;

/**
 * Records a tiny transparent clip and decodes it to verify whether the browser's
 * encoder actually preserves the alpha channel. Avoids faking transparency.
 */
export function probeAlphaSupport(): Promise<boolean> {
  if (alphaProbe) return alphaProbe;
  alphaProbe = (async () => {
    const mime = pickWebmMime();
    if (!mime) return false;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 96;
      canvas.height = 96;
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, 96, 96);
      ctx.fillStyle = '#ffcc33';
      ctx.fillRect(28, 28, 40, 40);
      const stream = canvas.captureStream(30);
      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_000_000 });
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      const stopped = new Promise<void>((resolve) => {
        recorder.onstop = () => resolve();
      });
      recorder.start(100);
      await new Promise((r) => setTimeout(r, 400));
      recorder.stop();
      await stopped;
      stream.getTracks().forEach((t) => t.stop());
      if (!chunks.length) return false;
      const blob = new Blob(chunks, { type: mime });
      const url = URL.createObjectURL(blob);
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.src = url;
      await new Promise<void>((resolve, reject) => {
        video.onloadeddata = () => resolve();
        video.onerror = () => reject(new Error('alpha probe decode failed'));
        setTimeout(() => reject(new Error('alpha probe timeout')), 3000);
      });
      await video.play().catch(() => undefined);
      await new Promise((r) => setTimeout(r, 120));
      const check = document.createElement('canvas');
      check.width = 96;
      check.height = 96;
      const checkCtx = check.getContext('2d')!;
      checkCtx.clearRect(0, 0, 96, 96);
      checkCtx.drawImage(video, 0, 0, 96, 96);
      const alpha = checkCtx.getImageData(4, 4, 1, 1).data[3];
      URL.revokeObjectURL(url);
      return alpha < 128;
    } catch {
      return false;
    }
  })();
  return alphaProbe;
}

export async function exportVideo(options: {
  format: 'webm' | 'mp4';
  width: number;
  height: number;
  fps: number;
  transparent: boolean;
  backgroundColor: string;
  quality: number;
  onProgress?: ExportProgress;
  shouldCancel?: ShouldCancel;
}): Promise<string> {
  const { gl } = requireViewport();
  const project = useStudio.getState().project;
  const mime = options.format === 'mp4' ? pickMp4Mime() : pickWebmMime();
  if (!mime) {
    throw new FormatNotSupportedError(
      options.format === 'mp4'
        ? 'MP4 no está disponible en este navegador. Usa WebM o una secuencia PNG.'
        : 'La grabación de vídeo no está disponible en este navegador. Usa una secuencia PNG.',
    );
  }
  if (options.transparent) {
    if (options.format === 'mp4') {
      throw new AlphaNotSupportedError(
        'MP4 con canal alfa no está soportado por MediaRecorder. Exporta WebM con alfa o una secuencia PNG.',
      );
    }
    const alpha = await probeAlphaSupport();
    if (!alpha) {
      throw new AlphaNotSupportedError(
        'Este navegador no conserva el canal alfa al codificar WebM. Exporta la secuencia PNG para mantener transparencia real.',
      );
    }
  }

  const prepared = await prepareExport(
    options.width,
    options.height,
    options.transparent,
    options.backgroundColor,
  );
  const duration = Math.max(0.2, project.animation.duration);
  try {
    const stream = gl.domElement.captureStream(options.fps);
    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(stream, {
      mimeType: mime,
      videoBitsPerSecond: Math.max(1_000_000, options.quality * 1_000_000),
    });
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    const stopped = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });
    recorder.start(200);
    const start = performance.now();
    await new Promise<void>((resolve, reject) => {
      const tick = () => {
        if (options.shouldCancel?.()) {
          reject(new ExportCancelledError('Exportación cancelada'));
          return;
        }
        const elapsed = (performance.now() - start) / 1000;
        const time = Math.min(duration, elapsed);
        renderFrame(time);
        options.onProgress?.(Math.min(0.98, time / duration), `Grabando ${time.toFixed(1)}s / ${duration.toFixed(1)}s`);
        if (elapsed >= duration) {
          resolve();
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await new Promise((r) => setTimeout(r, 220));
    recorder.stop();
    await stopped;
    stream.getTracks().forEach((t) => t.stop());
    const extension = mime.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type: mime });
    if (!blob.size) throw new Error('La grabación no produjo datos.');
    const filename = `${sanitizeFilename(project.name)}-${timestamp()}.${extension}`;
    downloadBlob(blob, filename);
    options.onProgress?.(1, 'Vídeo exportado');
    return filename;
  } finally {
    await prepared.restore();
  }
}

function isObjectVisible(object: THREE.Object3D): boolean {
  let current: THREE.Object3D | null = object;
  while (current) {
    if (!current.visible) return false;
    current = current.parent;
  }
  return true;
}

type DrawableTextureImage = HTMLImageElement | HTMLCanvasElement | ImageBitmap;

async function textureToPng(texture: THREE.Texture | null | undefined): Promise<ArrayBuffer | null> {
  const image = texture?.image as DrawableTextureImage | undefined;
  if (!image) return null;
  const width = image instanceof HTMLImageElement ? image.naturalWidth : image.width;
  const height = image instanceof HTMLImageElement ? image.naturalHeight : image.height;
  if (!width || !height) return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, width, height);
  try {
    ctx.drawImage(image, 0, 0, width, height);
  } catch {
    return null;
  }
  const blob = await canvasToBlob(canvas, 'image/png');
  return blob.arrayBuffer();
}

interface ObjTextureFile {
  name: string;
  data: ArrayBuffer;
}

/**
 * OBJ cannot embed materials or textures. This writes a self-contained ZIP
 * with the .obj mesh, a .mtl material library and every referenced PNG.
 */
async function exportObjZip(root: THREE.Object3D, filenameBase: string): Promise<string> {
  root.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && isObjectVisible(mesh)) meshes.push(mesh);
  });
  if (!meshes.length) throw new Error('No hay geometría visible para exportar.');

  const materialNames = new Map<THREE.Material, string>();
  const usedNames = new Set<string>();
  const materialTexture = new Map<THREE.Material, string | null>();
  const textureFiles: ObjTextureFile[] = [];
  const textureCache = new Map<string, string>();

  const materialName = (material: THREE.Material): string => {
    const existing = materialNames.get(material);
    if (existing) return existing;
    const base = (material.name || 'material').replace(/[^A-Za-z0-9_.-]+/g, '_') || 'material';
    let name = base;
    let index = 1;
    while (usedNames.has(name)) name = `${base}_${index++}`;
    usedNames.add(name);
    materialNames.set(material, name);
    return name;
  };

  const allMaterials = new Set<THREE.Material>();
  for (const mesh of meshes) {
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of list) allMaterials.add(material);
  }

  for (const material of allMaterials) {
    const map = (material as THREE.MeshStandardMaterial).map;
    if (!map) continue;
    let name = textureCache.get(map.uuid) ?? null;
    if (!name) {
      const data = await textureToPng(map);
      if (data) {
        name = `texture_${textureFiles.length}.png`;
        textureFiles.push({ name, data });
        textureCache.set(map.uuid, name);
      }
    }
    materialTexture.set(material, name);
  }

  const objLines: string[] = ['# 3D Logo Studio', `mtllib ${filenameBase}.mtl`];
  const mtlLines: string[] = ['# 3D Logo Studio'];
  let vertexOffset = 1;
  let uvOffset = 1;
  let normalOffset = 1;
  let objectIndex = 0;

  for (const mesh of meshes) {
    const geometry = mesh.geometry;
    const position = geometry.getAttribute('position');
    if (!position) continue;
    const normal = geometry.getAttribute('normal');
    const uv = geometry.getAttribute('uv');
    const index = geometry.index;
    const materialList = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const groups = geometry.groups.length
      ? geometry.groups
      : [{ start: 0, count: position.count, materialIndex: 0 }];

    objLines.push(`o mesh_${objectIndex++}`);
    for (let i = 0; i < position.count; i++) {
      const vertex = new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      objLines.push(`v ${vertex.x} ${vertex.y} ${vertex.z}`);
    }
    if (uv) {
      for (let i = 0; i < uv.count; i++) objLines.push(`vt ${uv.getX(i)} ${uv.getY(i)}`);
    }
    if (normal) {
      const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
      for (let i = 0; i < normal.count; i++) {
        const vector = new THREE.Vector3()
          .fromBufferAttribute(normal, i)
          .applyMatrix3(normalMatrix)
          .normalize();
        objLines.push(`vn ${vector.x} ${vector.y} ${vector.z}`);
      }
    }

    const faceRef = (i: number): string => {
      const v = vertexOffset + i;
      if (uv && normal) return `${v}/${uvOffset + i}/${normalOffset + i}`;
      if (uv) return `${v}/${uvOffset + i}`;
      if (normal) return `${v}//${normalOffset + i}`;
      return `${v}`;
    };

    for (const group of groups) {
      const material = materialList[group.materialIndex ?? 0] ?? materialList[0];
      if (!material) continue;
      objLines.push(`usemtl ${materialName(material)}`);
      const start = group.start;
      const end = group.start + group.count;
      if (index) {
        for (let i = start; i < end; i += 3) {
          objLines.push(
            `f ${faceRef(index.getX(i))} ${faceRef(index.getX(i + 1))} ${faceRef(index.getX(i + 2))}`,
          );
        }
      } else {
        for (let i = start; i < end; i += 3) {
          objLines.push(`f ${faceRef(i)} ${faceRef(i + 1)} ${faceRef(i + 2)}`);
        }
      }
    }

    vertexOffset += position.count;
    uvOffset += uv?.count ?? 0;
    normalOffset += normal?.count ?? 0;
  }

  for (const material of allMaterials) {
    const standard = material as THREE.MeshStandardMaterial;
    const color = standard.color ? standard.color.clone() : new THREE.Color(0xffffff);
    color.convertLinearToSRGB();
    const opacity = material.opacity ?? 1;
    const metalness = standard.metalness ?? 0;
    const roughness = standard.roughness ?? 0.5;
    const specular = color.clone().multiplyScalar(Math.max(0.04, metalness));
    mtlLines.push(`newmtl ${materialName(material)}`);
    mtlLines.push(`Kd ${color.r.toFixed(4)} ${color.g.toFixed(4)} ${color.b.toFixed(4)}`);
    mtlLines.push(`Ks ${specular.r.toFixed(4)} ${specular.g.toFixed(4)} ${specular.b.toFixed(4)}`);
    mtlLines.push(`Ns ${Math.max(1, Math.round((1 - roughness) * 1000))}`);
    mtlLines.push(`d ${opacity.toFixed(4)}`);
    if (opacity < 0.999) mtlLines.push(`Tr ${(1 - opacity).toFixed(4)}`);
    mtlLines.push('illum 2');
    const textureName = materialTexture.get(material);
    if (textureName) {
      mtlLines.push(`map_Kd ${textureName}`);
      if (material.transparent) mtlLines.push(`map_d ${textureName}`);
    }
    mtlLines.push('');
  }

  const zip = new JSZip();
  zip.file(`${filenameBase}.obj`, objLines.join('\n'));
  zip.file(`${filenameBase}.mtl`, mtlLines.join('\n'));
  for (const file of textureFiles) zip.file(file.name, file.data);
  const archive = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const filename = `${filenameBase}.zip`;
  downloadBlob(archive, filename);
  return filename;
}

export async function exportModel(format: 'glb' | 'gltf' | 'obj'): Promise<string> {
  const { logo } = viewport;
  if (!logo) throw new Error('No hay un objeto 3D para exportar.');
  const project = useStudio.getState().project;
  viewport.applyTime?.(useStudio.getState().time);
  const clone = logo.clone(true);
  clone.updateMatrixWorld(true);
  const filenameBase = `${sanitizeFilename(project.name)}-${timestamp()}`;
  if (format === 'obj') {
    return exportObjZip(clone, filenameBase);
  }
  const exporter = new GLTFExporter();
  const result = await exporter.parseAsync(clone, {
    binary: format === 'glb',
    onlyVisible: true,
    includeCustomExtensions: false,
  });
  let blob: Blob;
  let filename: string;
  if (format === 'glb' && result instanceof ArrayBuffer) {
    blob = new Blob([result], { type: 'model/gltf-binary' });
    filename = `${filenameBase}.glb`;
  } else {
    blob = new Blob([JSON.stringify(result, null, 2)], { type: 'model/gltf+json' });
    filename = `${filenameBase}.gltf`;
  }
  downloadBlob(blob, filename);
  return filename;
}

export function supportsVideo() {
  return typeof MediaRecorder !== 'undefined' && !!pickWebmMime();
}
