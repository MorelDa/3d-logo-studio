export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const degToRad = (d: number) => (d * Math.PI) / 180;

export const round = (v: number, decimals = 2) => {
  const f = Math.pow(10, decimals);
  return Math.round(v * f) / f;
};

export function formatTime(seconds: number, fps: number): string {
  const s = Math.max(0, seconds);
  const frames = Math.round(s * fps);
  const f = frames % fps;
  const total = Math.floor(frames / fps);
  const sec = total % 60;
  const min = Math.floor(total / 60) % 60;
  const hrs = Math.floor(total / 3600);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hrs)}:${pad(min)}:${pad(sec)}:${pad(f)}`;
}

export function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Unable to read file'));
    reader.readAsDataURL(file);
  });
}

export function sanitizeFilename(name: string): string {
  return (
    name
      .trim()
      .replace(/[^a-z0-9-_]+/gi, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase() || 'logo'
  );
}

export function bytesLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
