export interface TexturePreset {
  id: string;
  name: string;
  description: string;
}

export const TEXTURE_PRESETS: TexturePreset[] = [
  { id: 'marble', name: 'Mármol', description: 'Vetas suaves sobre crema' },
  { id: 'brushed', name: 'Metal cepillado', description: 'Líneas horizontales de acero' },
  { id: 'wood', name: 'Madera', description: 'Veta cálida vertical' },
  { id: 'glitter', name: 'Glitter', description: 'Destellos dorados y rosas' },
  { id: 'holo', name: 'Holográfico', description: 'Degradado iridiscente' },
  { id: 'carbon', name: 'Carbono', description: 'Tejido técnico oscuro' },
  { id: 'stars', name: 'Estrellas', description: 'Noche azul con destellos' },
  { id: 'liquid-gold', name: 'Oro líquido', description: 'Ondas metálicas doradas' },
  { id: 'gold-foil', name: 'Lámina de oro', description: 'Oro arrugado con destellos' },
  { id: 'galaxy', name: 'Galaxia', description: 'Nebulosas violetas y estrellas' },
  { id: 'lava', name: 'Lava', description: 'Grietas incandescentes' },
  { id: 'ocean', name: 'Océano', description: 'Olas turquesa profundas' },
  { id: 'neon-grid', name: 'Rejilla neón', description: 'Synthwave con sol y rejilla' },
  { id: 'leopard', name: 'Leopardo', description: 'Manchas animales sobre oro' },
  { id: 'camo', name: 'Camuflaje', description: 'Manchas militares verdes' },
  { id: 'denim', name: 'Mezclilla', description: 'Tejido vaquero azul' },
  { id: 'snake', name: 'Serpiente', description: 'Escamas verdes brillantes' },
  { id: 'brick', name: 'Ladrillo', description: 'Muro de ladrillo rústico' },
  { id: 'concrete', name: 'Hormigón', description: 'Piedra gris con grietas' },
  { id: 'rust', name: 'Óxido', description: 'Metal oxidado y ocre' },
  { id: 'rainbow', name: 'Arcoíris', description: 'Franjas dulces de colores' },
  { id: 'confetti', name: 'Confeti', description: 'Fiesta de colores sobre noche' },
  { id: 'snow', name: 'Nieve', description: 'Cristales de hielo y escarcha' },
  { id: 'watercolor', name: 'Acuarela', description: 'Manchas suaves sobre papel' },
  { id: 'circuit', name: 'Circuito', description: 'Pistas electrónicas doradas' },
  { id: 'terrazzo', name: 'Terrazo', description: 'Mármol italiano con chispas' },
];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo crear el lienzo para la textura.');
  return [canvas, ctx];
}

function drawMarble(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#f4efe6');
  base.addColorStop(0.5, '#e9e1d3');
  base.addColorStop(1, '#f6f1e8');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 22; i++) {
    const gold = i % 6 === 0;
    ctx.strokeStyle = gold
      ? `rgba(186, 146, 78, ${0.16 + rand() * 0.2})`
      : `rgba(88, 84, 80, ${0.08 + rand() * 0.2})`;
    ctx.lineWidth = 0.8 + rand() * (gold ? 2.4 : 3.2);
    ctx.beginPath();
    let x = -size * 0.1;
    let y = rand() * size;
    ctx.moveTo(x, y);
    const segments = 4 + Math.floor(rand() * 4);
    for (let s = 0; s < segments; s++) {
      const nx = x + (size * 1.2) / segments;
      const ny = y + (rand() - 0.5) * size * 0.34;
      const cx = (x + nx) / 2 + (rand() - 0.5) * size * 0.12;
      const cy = (y + ny) / 2 + (rand() - 0.5) * size * 0.2;
      ctx.quadraticCurveTo(cx, cy, nx, ny);
      x = nx;
      y = ny;
    }
    ctx.stroke();
  }

  for (let i = 0; i < 6; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const g = ctx.createRadialGradient(x, y, 0, x, y, size * 0.28);
    g.addColorStop(0, 'rgba(255,255,255,0.4)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
}

function drawBrushed(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  const base = ctx.createLinearGradient(0, 0, 0, size);
  base.addColorStop(0, '#c8ced7');
  base.addColorStop(0.5, '#9aa3af');
  base.addColorStop(1, '#bcc4ce');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1400; i++) {
    const y = rand() * size;
    const x = rand() * size;
    const len = size * (0.15 + rand() * 0.85);
    const light = rand() > 0.5;
    ctx.strokeStyle = light
      ? `rgba(255,255,255,${0.04 + rand() * 0.16})`
      : `rgba(30,38,50,${0.04 + rand() * 0.14})`;
    ctx.lineWidth = 0.5 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (rand() - 0.5) * 1.2);
    ctx.stroke();
  }
}

function drawWood(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  const base = ctx.createLinearGradient(0, 0, size, 0);
  base.addColorStop(0, '#6f4124');
  base.addColorStop(0.45, '#8f5730');
  base.addColorStop(1, '#5f361e');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const dark = rand() > 0.45;
    ctx.strokeStyle = dark
      ? `rgba(45, 22, 8, ${0.1 + rand() * 0.24})`
      : `rgba(214, 152, 88, ${0.06 + rand() * 0.14})`;
    ctx.lineWidth = 1 + rand() * 4;
    ctx.beginPath();
    ctx.moveTo(x, -10);
    let cx = x;
    for (let y = 0; y <= size + 20; y += size / 8) {
      const nx = cx + (rand() - 0.5) * size * 0.07;
      ctx.quadraticCurveTo(cx + (rand() - 0.5) * size * 0.05, y, nx, y + size / 8);
      cx = nx;
    }
    ctx.stroke();
  }

  for (let i = 0; i < 4; i++) {
    const x = rand() * size;
    const y = rand() * size;
    for (let r = 5; r > 0; r--) {
      ctx.strokeStyle = `rgba(42, 20, 7, ${0.12 + r * 0.03})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 7, r * 18, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGlitter(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#1b1226');
  base.addColorStop(0.5, '#2a1730');
  base.addColorStop(1, '#120d1a');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  const colors = ['255, 214, 120', '255, 150, 205', '255, 255, 255', '165, 205, 255'];
  for (let i = 0; i < 1500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const radius = 0.8 + rand() * 2.6;
    const color = colors[Math.floor(rand() * colors.length)];
    ctx.fillStyle = `rgba(${color}, ${0.35 + rand() * 0.65})`;
    ctx.shadowColor = `rgba(${color}, 0.9)`;
    ctx.shadowBlur = 2 + rand() * 7;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
}

function drawHolo(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, '#ffb3d9');
  g.addColorStop(0.18, '#ffe7a3');
  g.addColorStop(0.36, '#a8ffcf');
  g.addColorStop(0.54, '#93d8ff');
  g.addColorStop(0.72, '#c3a8ff');
  g.addColorStop(0.88, '#ff9fc8');
  g.addColorStop(1, '#ffe9a8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 18; i++) {
    const x = rand() * size * 1.6 - size * 0.3;
    ctx.save();
    ctx.translate(x, -size * 0.1);
    ctx.rotate(-Math.PI / 5);
    const streak = ctx.createLinearGradient(0, 0, 0, size * 1.4);
    streak.addColorStop(0, 'rgba(255,255,255,0)');
    streak.addColorStop(0.5, `rgba(255,255,255,${0.12 + rand() * 0.3})`);
    streak.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = streak;
    ctx.fillRect(0, 0, 6 + rand() * 26, size * 1.4);
    ctx.restore();
  }
}

function drawCarbon(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  ctx.fillStyle = '#111419';
  ctx.fillRect(0, 0, size, size);
  const cell = Math.max(12, size / 22);
  for (let y = 0; y < size + cell; y += cell / 2) {
    for (let x = 0; x < size + cell; x += cell) {
      const offset = (Math.round(y / (cell / 2)) % 2) * (cell / 2);
      const light = ((Math.round(x / cell) + Math.round(y / (cell / 2))) % 2) === 0;
      const g = ctx.createLinearGradient(x + offset, y, x + offset + cell, y + cell / 2);
      g.addColorStop(0, light ? `rgba(98,108,122,${0.5 + rand() * 0.2})` : `rgba(30,34,42,${0.7 + rand() * 0.2})`);
      g.addColorStop(1, light ? 'rgba(32,36,44,0.85)' : 'rgba(76,84,96,0.55)');
      ctx.fillStyle = g;
      ctx.fillRect(x + offset + 1, y + 1, cell - 2, cell / 2 - 2);
    }
  }
}

function drawStars(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, '#081226');
  g.addColorStop(0.55, '#12264a');
  g.addColorStop(1, '#0a1730');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 320; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = rand() > 0.94 ? 1.8 + rand() * 2 : 0.4 + rand() * 1.2;
    ctx.fillStyle = rand() > 0.8 ? `rgba(255,224,150,${0.5 + rand() * 0.5})` : `rgba(255,255,255,${0.35 + rand() * 0.65})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (r > 1.9) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - r * 3, y);
      ctx.lineTo(x + r * 3, y);
      ctx.moveTo(x, y - r * 3);
      ctx.lineTo(x, y + r * 3);
      ctx.stroke();
    }
  }
}

function drawLiquidGold(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  ctx.fillStyle = '#1b1207';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 24; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = size * (0.08 + rand() * 0.24);
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.05, x, y, r);
    g.addColorStop(0, 'rgba(255, 246, 196, 0.95)');
    g.addColorStop(0.35, 'rgba(228, 178, 72, 0.85)');
    g.addColorStop(0.75, 'rgba(126, 76, 18, 0.7)');
    g.addColorStop(1, 'rgba(30, 18, 6, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 12; i++) {
    ctx.strokeStyle = `rgba(255, 240, 180, ${0.2 + rand() * 0.35})`;
    ctx.lineWidth = 1 + rand() * 3;
    ctx.beginPath();
    const y = rand() * size;
    ctx.moveTo(-10, y);
    ctx.bezierCurveTo(size * 0.3, y + (rand() - 0.5) * size * 0.2, size * 0.7, y + (rand() - 0.5) * size * 0.2, size + 10, y);
    ctx.stroke();
  }
}

function drawGoldFoil(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#f8dc84');
  base.addColorStop(0.35, '#d9a43a');
  base.addColorStop(0.65, '#f2c65c');
  base.addColorStop(1, '#a66a1e');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 80; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = size * (0.05 + rand() * 0.16);
    const points = 4 + Math.floor(rand() * 3);
    ctx.beginPath();
    for (let p = 0; p < points; p++) {
      const angle = (p / points) * Math.PI * 2 + rand() * 0.5;
      const rr = r * (0.55 + rand() * 0.65);
      const px = x + Math.cos(angle) * rr;
      const py = y + Math.sin(angle) * rr;
      if (p === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle =
      rand() > 0.5
        ? `rgba(255, 244, 190, ${0.07 + rand() * 0.2})`
        : `rgba(110, 64, 14, ${0.06 + rand() * 0.18})`;
    ctx.fill();
  }

  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(-0.65);
  for (let i = 0; i < 26; i++) {
    const x = (rand() - 0.5) * size * 1.6;
    const w = 2 + rand() * 14;
    const g = ctx.createLinearGradient(0, -size, 0, size);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, `rgba(255,252,225,${0.08 + rand() * 0.24})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, -size, w, size * 2);
  }
  ctx.restore();

  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = `rgba(255, 250, 220, ${0.3 + rand() * 0.7})`;
    const r = 0.5 + rand() * 1.6;
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGalaxy(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#06051a');
  base.addColorStop(0.45, '#1a1040');
  base.addColorStop(1, '#071330');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(-0.55);
  const band = ctx.createLinearGradient(0, -size * 0.24, 0, size * 0.24);
  band.addColorStop(0, 'rgba(160,140,255,0)');
  band.addColorStop(0.5, 'rgba(185,165,255,0.24)');
  band.addColorStop(1, 'rgba(160,140,255,0)');
  ctx.fillStyle = band;
  ctx.fillRect(-size, -size * 0.24, size * 2, size * 0.48);
  ctx.restore();

  const nebulaColors = [
    '255, 90, 190',
    '100, 120, 255',
    '70, 225, 255',
    '180, 90, 255',
    '255, 140, 100',
  ];
  for (let i = 0; i < 18; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = size * (0.14 + rand() * 0.3);
    const color = nebulaColors[Math.floor(rand() * nebulaColors.length)];
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${color}, ${0.28 + rand() * 0.3})`);
    g.addColorStop(0.5, `rgba(${color}, 0.1)`);
    g.addColorStop(1, `rgba(${color}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  for (let i = 0; i < 560; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = rand() > 0.95 ? 1.6 + rand() * 1.8 : 0.3 + rand() * 1;
    ctx.fillStyle =
      rand() > 0.85
        ? `rgba(180, 225, 255, ${0.5 + rand() * 0.5})`
        : `rgba(255, 255, 255, ${0.35 + rand() * 0.65})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (r > 1.9) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x - r * 4, y);
      ctx.lineTo(x + r * 4, y);
      ctx.moveTo(x, y - r * 4);
      ctx.lineTo(x, y + r * 4);
      ctx.stroke();
    }
  }
}

function drawLava(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#1c0f0a');
  base.addColorStop(0.5, '#2a1510');
  base.addColorStop(1, '#120907');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 16; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = size * (0.12 + rand() * 0.2);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255, 110, 20, 0.4)');
    g.addColorStop(0.45, 'rgba(180, 45, 5, 0.2)');
    g.addColorStop(1, 'rgba(120, 20, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const strokePath = (
    build: () => void,
    width: number,
    style: string,
    blur: number,
  ) => {
    ctx.save();
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#ff4d00';
    ctx.shadowBlur = blur;
    ctx.beginPath();
    build();
    ctx.stroke();
    ctx.restore();
  };

  for (let i = 0; i < 30; i++) {
    const points: [number, number][] = [];
    let x = rand() * size;
    let y = rand() * size;
    let angle = rand() * Math.PI * 2;
    points.push([x, y]);
    const steps = 4 + Math.floor(rand() * 4);
    for (let s = 0; s < steps; s++) {
      angle += (rand() - 0.5) * 1.5;
      const len = size * (0.04 + rand() * 0.1);
      x += Math.cos(angle) * len;
      y += Math.sin(angle) * len;
      points.push([x, y]);
    }
    const build = () => {
      ctx.moveTo(points[0][0], points[0][1]);
      for (let p = 1; p < points.length; p++) {
        const prev = points[p - 1];
        const cur = points[p];
        ctx.quadraticCurveTo(prev[0], prev[1], (prev[0] + cur[0]) / 2, (prev[1] + cur[1]) / 2);
      }
      const last = points[points.length - 1];
      ctx.lineTo(last[0], last[1]);
    };
    strokePath(build, 8 + rand() * 7, 'rgba(255, 70, 0, 0.22)', 22);
    strokePath(build, 2.6 + rand() * 2, 'rgba(255, 120, 20, 0.85)', 12);
    strokePath(build, 1 + rand() * 1.2, 'rgba(255, 240, 170, 0.95)', 4);
  }
}

function drawOcean(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  const base = ctx.createLinearGradient(0, 0, 0, size);
  base.addColorStop(0, '#042c4c');
  base.addColorStop(0.5, '#0c6f92');
  base.addColorStop(1, '#032238');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 46; i++) {
    const y = rand() * size;
    const amp = size * (0.015 + rand() * 0.045);
    const alpha = 0.08 + rand() * 0.28;
    const light = rand() > 0.35;
    ctx.strokeStyle = light ? `rgba(185, 242, 255, ${alpha})` : `rgba(2, 28, 48, ${alpha + 0.08})`;
    ctx.lineWidth = 1 + rand() * 3.4;
    ctx.beginPath();
    ctx.moveTo(-10, y);
    for (let x = 0; x <= size + 20; x += size / 6) {
      const ny = y + Math.sin((x / size) * Math.PI * (2 + rand() * 2) + rand() * 6) * amp;
      const cx = x - size / 12;
      ctx.quadraticCurveTo(cx, y + (rand() - 0.5) * amp * 1.2, x, ny);
    }
    ctx.stroke();
  }

  for (let i = 0; i < 180; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = `rgba(220, 250, 255, ${0.12 + rand() * 0.3})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + rand() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawNeonGrid(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  const sky = ctx.createLinearGradient(0, 0, 0, size);
  sky.addColorStop(0, '#080416');
  sky.addColorStop(0.42, '#1d0a3d');
  sky.addColorStop(0.58, '#4a0f63');
  sky.addColorStop(0.6, '#150826');
  sky.addColorStop(1, '#090414');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.2 + rand() * 0.6})`;
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size * 0.52, 0.4 + rand() * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const horizon = size * 0.58;
  const sunX = size / 2;
  const sunY = size * 0.47;
  const sunR = size * 0.19;
  ctx.save();
  ctx.shadowColor = '#ff4fd8';
  ctx.shadowBlur = size * 0.06;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.clip();
  const sun = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
  sun.addColorStop(0, '#fff27a');
  sun.addColorStop(0.45, '#ff9f43');
  sun.addColorStop(1, '#ff2d95');
  ctx.fillStyle = sun;
  ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
  ctx.shadowBlur = 0;
  for (let i = 0; i < 6; i++) {
    const y = sunY + sunR * (0.12 + i * 0.16);
    ctx.fillStyle = '#2a0a48';
    ctx.fillRect(sunX - sunR, y, sunR * 2, 2 + i * 1.6);
  }
  ctx.restore();

  ctx.save();
  ctx.shadowColor = '#00e5ff';
  ctx.shadowBlur = 8;
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.55)';
  ctx.lineWidth = 1.3;
  const vpX = size / 2;
  for (let i = -10; i <= 10; i++) {
    ctx.beginPath();
    ctx.moveTo(vpX, horizon);
    ctx.lineTo(vpX + i * size * 0.19, size);
    ctx.stroke();
  }
  for (let i = 1; i <= 12; i++) {
    const t = i / 12;
    const y = horizon + (size - horizon) * Math.pow(t, 1.9);
    ctx.strokeStyle = `rgba(0, 229, 255, ${0.22 + t * 0.5})`;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = 'rgba(255, 79, 216, 0.55)';
  ctx.fillRect(0, horizon - 1.5, size, 3);
}

function drawLeopard(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#e3b972');
  base.addColorStop(0.5, '#cd9a50');
  base.addColorStop(1, '#e6c180');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 18; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = size * (0.12 + rand() * 0.2);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255, 232, 180, 0.28)');
    g.addColorStop(1, 'rgba(255, 232, 180, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const drawRosette = (cx: number, cy: number, r: number) => {
    ctx.save();
    ctx.fillStyle = 'rgba(178, 118, 48, 0.55)';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    const segments = 2 + Math.floor(rand() * 3);
    for (let s = 0; s < segments; s++) {
      const start = rand() * Math.PI * 2;
      const span = 0.7 + rand() * 1.1;
      ctx.strokeStyle = `rgba(48, 26, 10, ${0.78 + rand() * 0.2})`;
      ctx.lineWidth = r * (0.34 + rand() * 0.18);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, r, start, start + span);
      ctx.stroke();
    }
    ctx.restore();
  };

  for (let i = 0; i < 46; i++) {
    const r = size * (0.032 + rand() * 0.042);
    drawRosette(
      -r + rand() * (size + r * 2),
      -r + rand() * (size + r * 2),
      r,
    );
  }
  for (let i = 0; i < 110; i++) {
    ctx.fillStyle = `rgba(48, 26, 10, ${0.55 + rand() * 0.35})`;
    ctx.beginPath();
    ctx.ellipse(
      rand() * size,
      rand() * size,
      1.2 + rand() * 3.4,
      1 + rand() * 2.2,
      rand() * Math.PI,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
}

function drawCamo(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  ctx.fillStyle = '#53623b';
  ctx.fillRect(0, 0, size, size);
  const colors = ['#2c3820', '#6a7a45', '#7c6c47', '#1c2616', '#8b7d56', '#3d4a2c'];

  for (let i = 0; i < 64; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rx = size * (0.05 + rand() * 0.14);
    const ry = size * (0.03 + rand() * 0.09);
    const rotation = rand() * Math.PI;
    const color = colors[Math.floor(rand() * colors.length)];
    const points: [number, number][] = [];
    const count = 8;
    for (let k = 0; k < count; k++) {
      const angle = (k / count) * Math.PI * 2;
      const rr = 0.62 + rand() * 0.55;
      const px = Math.cos(angle) * rx * rr;
      const py = Math.sin(angle) * ry * rr;
      points.push([
        px * Math.cos(rotation) - py * Math.sin(rotation) + cx,
        px * Math.sin(rotation) + py * Math.cos(rotation) + cy,
      ]);
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    const mid = (a: [number, number], b: [number, number]): [number, number] => [
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
    ];
    const start = mid(points[count - 1], points[0]);
    ctx.moveTo(start[0], start[1]);
    for (let k = 0; k < count; k++) {
      const p = points[k];
      const m = mid(p, points[(k + 1) % count]);
      ctx.quadraticCurveTo(p[0], p[1], m[0], m[1]);
    }
    ctx.closePath();
    ctx.fill();
  }
}

function drawDenim(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#1b2f54');
  base.addColorStop(0.5, '#294572');
  base.addColorStop(1, '#182b4c');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(-Math.PI / 4);
  for (let i = -size * 1.4; i < size * 1.4; i += 4) {
    ctx.strokeStyle = (i / 4) % 2 === 0 ? 'rgba(190, 215, 255, 0.09)' : 'rgba(4, 12, 28, 0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(i, -size * 1.4);
    ctx.lineTo(i, size * 1.4);
    ctx.stroke();
  }
  ctx.restore();

  for (let i = 0; i < 7; i++) {
    const x = rand() * size;
    const w = size * (0.08 + rand() * 0.14);
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, 'rgba(160, 195, 240, 0)');
    g.addColorStop(0.5, 'rgba(160, 195, 240, 0.11)');
    g.addColorStop(1, 'rgba(160, 195, 240, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, size);
  }

  for (let i = 0; i < 4200; i++) {
    const light = rand() > 0.5;
    ctx.fillStyle = light
      ? `rgba(210, 228, 255, ${0.04 + rand() * 0.13})`
      : `rgba(4, 10, 24, ${0.05 + rand() * 0.14})`;
    ctx.fillRect(rand() * size, rand() * size, 1 + rand() * 1.6, 1 + rand() * 2.4);
  }
}

function drawSnake(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#0e2a1b');
  base.addColorStop(0.5, '#1a3d27');
  base.addColorStop(1, '#0b2015');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  const columns = 11;
  const w = size / columns;
  const h = w * 0.85;
  for (let row = -1; row < size / (h * 0.72) + 2; row++) {
    for (let col = -1; col <= columns; col++) {
      const cx = col * w + (row % 2 === 0 ? 0 : w / 2);
      const cy = row * h * 0.72;
      const rx = w * 0.56;
      const ry = h * 0.62;
      const tone = rand();
      const g = ctx.createRadialGradient(cx - rx * 0.35, cy - ry * 0.45, rx * 0.08, cx, cy, rx * 1.15);
      g.addColorStop(0, tone > 0.6 ? '#c8d98a' : '#8fb165');
      g.addColorStop(0.45, tone > 0.35 ? '#3f7a4c' : '#2c5c3a');
      g.addColorStop(1, '#08170e');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(4, 16, 9, 0.65)';
      ctx.lineWidth = Math.max(1, w * 0.06);
      ctx.stroke();
      ctx.strokeStyle = `rgba(225, 245, 190, ${0.14 + rand() * 0.16})`;
      ctx.lineWidth = Math.max(0.8, w * 0.04);
      ctx.beginPath();
      ctx.arc(cx, cy, rx * 0.72, Math.PI * 1.05, Math.PI * 1.55);
      ctx.stroke();
    }
  }
}

function drawBrick(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  ctx.fillStyle = '#b7b0a2';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(60,55,48,0.12)';
    ctx.fillRect(rand() * size, rand() * size, 1.4, 1.4);
  }

  const rows = 10;
  const bh = size / rows;
  const bw = size / 4.2;
  const gap = size * 0.012;
  const palette = ['#a4442f', '#b45438', '#8f3a29', '#c06544', '#9c4a33', '#b85d3d'];

  for (let row = 0; row < rows; row++) {
    const offset = (row % 2) * (bw / 2);
    for (let col = -1; col < 6; col++) {
      const x = col * bw + offset + gap / 2;
      const y = row * bh + gap / 2;
      const w = bw - gap;
      const h = bh - gap;
      ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255, 220, 190, 0.14)';
      ctx.fillRect(x, y, w, Math.max(1.5, h * 0.07));
      ctx.fillRect(x, y, Math.max(1.5, w * 0.03), h);
      ctx.fillStyle = 'rgba(30, 12, 6, 0.24)';
      ctx.fillRect(x, y + h - Math.max(1.5, h * 0.08), w, Math.max(1.5, h * 0.08));
      ctx.fillRect(x + w - Math.max(1.5, w * 0.03), y, Math.max(1.5, w * 0.03), h);
      for (let s = 0; s < 10; s++) {
        ctx.fillStyle =
          rand() > 0.5
            ? `rgba(255, 210, 170, ${0.05 + rand() * 0.1})`
            : `rgba(35, 14, 8, ${0.05 + rand() * 0.12})`;
        ctx.fillRect(x + rand() * w, y + rand() * h, 2 + rand() * 6, 1 + rand() * 3);
      }
    }
  }
}

function drawConcrete(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#929598');
  base.addColorStop(0.5, '#777b7e');
  base.addColorStop(1, '#8a8d8f');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 22; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = size * (0.1 + rand() * 0.24);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const light = rand() > 0.5;
    g.addColorStop(0, light ? 'rgba(230,232,233,0.2)' : 'rgba(35,38,42,0.22)');
    g.addColorStop(1, 'rgba(120,122,124,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  for (let i = 0; i < 5600; i++) {
    const light = rand() > 0.5;
    ctx.fillStyle = light
      ? `rgba(240, 242, 244, ${0.06 + rand() * 0.18})`
      : `rgba(20, 22, 26, ${0.06 + rand() * 0.2})`;
    const s = 0.8 + rand() * 2.4;
    ctx.fillRect(rand() * size, rand() * size, s, s);
  }

  for (let i = 0; i < 9; i++) {
    let x = rand() * size;
    let y = rand() * size;
    ctx.strokeStyle = `rgba(28, 30, 34, ${0.22 + rand() * 0.22})`;
    ctx.lineWidth = 0.8 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (rand() - 0.5) * size * 0.18;
      y += (rand() - 0.5) * size * 0.18;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function drawRust(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#7a3b1b');
  base.addColorStop(0.5, '#9c4f22');
  base.addColorStop(1, '#552713');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  const palette = ['58, 26, 10', '201, 106, 36', '224, 138, 58', '110, 47, 18', '150, 90, 42', '42, 66, 62'];
  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = size * (0.03 + rand() * 0.16);
    const color = palette[Math.floor(rand() * palette.length)];
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${color}, ${0.35 + rand() * 0.3})`);
    g.addColorStop(1, `rgba(${color}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  for (let i = 0; i < 1800; i++) {
    const color = palette[Math.floor(rand() * palette.length)];
    ctx.fillStyle = `rgba(${color}, ${0.25 + rand() * 0.45})`;
    const s = 0.8 + rand() * 2.6;
    ctx.fillRect(rand() * size, rand() * size, s, s);
  }

  for (let i = 0; i < 16; i++) {
    const x = rand() * size;
    ctx.strokeStyle = `rgba(50, 22, 8, ${0.1 + rand() * 0.15})`;
    ctx.lineWidth = 1 + rand() * 2.4;
    ctx.beginPath();
    ctx.moveTo(x, rand() * size * 0.4);
    ctx.lineTo(x + (rand() - 0.5) * size * 0.08, size * (0.6 + rand() * 0.4));
    ctx.stroke();
  }
}

function drawRainbow(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  const colors = ['#ff4d6d', '#ff9f43', '#ffe66d', '#7bd389', '#4dabf7', '#845ef7', '#f06595'];
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(-Math.PI / 4);
  const stripe = size / 6.4;
  for (let x = -size * 1.6, i = 0; x < size * 1.6; x += stripe, i++) {
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(x, -size * 1.6, stripe + 1, size * 3.2);
  }
  ctx.restore();

  const gloss = ctx.createLinearGradient(0, 0, 0, size);
  gloss.addColorStop(0, 'rgba(255,255,255,0.34)');
  gloss.addColorStop(0.3, 'rgba(255,255,255,0.05)');
  gloss.addColorStop(0.65, 'rgba(0,0,0,0.06)');
  gloss.addColorStop(1, 'rgba(255,255,255,0.22)');
  ctx.fillStyle = gloss;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(-Math.PI / 4);
  for (let i = 0; i < 14; i++) {
    const x = (rand() - 0.5) * size * 1.6;
    const w = 1 + rand() * 5;
    const g = ctx.createLinearGradient(0, -size, 0, size);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, `rgba(255,255,255,${0.15 + rand() * 0.3})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, -size, w, size * 2);
  }
  ctx.restore();
}

function drawConfetti(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#1b0f44');
  base.addColorStop(0.5, '#3a1a78');
  base.addColorStop(1, '#140a32');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  const colors = ['#ff4d8d', '#ffd23f', '#3ddcff', '#7cff6b', '#ff8a3d', '#b388ff', '#ffffff', '#ff5ad9'];
  for (let i = 0; i < 190; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = size * (0.008 + rand() * 0.018);
    const color = colors[Math.floor(rand() * colors.length)];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * Math.PI);
    ctx.globalAlpha = 0.65 + rand() * 0.35;
    ctx.fillStyle = color;
    const shape = Math.floor(rand() * 3);
    if (shape === 0) {
      ctx.fillRect(-s, -s * 0.45, s * 2, s * 0.9);
    } else if (shape === 1) {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.72, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s, s * 0.8);
      ctx.lineTo(-s, s * 0.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.globalAlpha = 0.8;
  for (let i = 0; i < 26; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = size * (0.03 + rand() * 0.07);
    ctx.strokeStyle = rand() > 0.5 ? '#ffd76a' : '#ff7ad9';
    ctx.lineWidth = 1 + rand() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len * 0.5, y - len * 0.6, x + len, y + len * 0.2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSnow(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#e4f5ff');
  base.addColorStop(0.5, '#a9d8f2');
  base.addColorStop(1, '#eefaff');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 20; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = size * (0.12 + rand() * 0.22);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.5)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const drawFlake = (cx: number, cy: number, radius: number, alpha: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.shadowColor = 'rgba(180, 230, 255, 0.9)';
    ctx.shadowBlur = 6;
    ctx.lineWidth = Math.max(1.2, radius * 0.09);
    ctx.lineCap = 'round';
    for (let b = 0; b < 6; b++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -radius);
      ctx.stroke();
      for (const t of [0.45, 0.72]) {
        const len = radius * 0.28;
        const yy = -radius * t;
        ctx.beginPath();
        ctx.moveTo(0, yy);
        ctx.lineTo(len, yy - len * 0.8);
        ctx.moveTo(0, yy);
        ctx.lineTo(-len, yy - len * 0.8);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  for (let i = 0; i < 12; i++) {
    drawFlake(
      rand() * size,
      rand() * size,
      size * (0.03 + rand() * 0.06),
      0.55 + rand() * 0.4,
    );
  }
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + rand() * 0.6})`;
    ctx.beginPath();
    ctx.arc(rand() * size, rand() * size, 0.6 + rand() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWatercolor(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  ctx.fillStyle = '#fbf8f1';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(120, 110, 95, 0.04)' : 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(rand() * size, rand() * size, 1.2, 1.2);
  }

  const palette = [
    '255, 120, 160',
    '80, 200, 210',
    '255, 214, 90',
    '150, 120, 255',
    '90, 160, 255',
    '255, 150, 90',
    '110, 210, 150',
  ];
  for (let i = 0; i < 22; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = size * (0.12 + rand() * 0.22);
    const color = palette[Math.floor(rand() * palette.length)];
    const g = ctx.createRadialGradient(x - r * 0.2, y - r * 0.15, r * 0.08, x, y, r);
    g.addColorStop(0, `rgba(${color}, 0.5)`);
    g.addColorStop(0.65, `rgba(${color}, 0.24)`);
    g.addColorStop(1, `rgba(${color}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(${color}, 0.2)`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x + (rand() - 0.5) * r * 0.1, y, r * 0.82, rand() * 2, Math.PI + rand() * 2);
    ctx.stroke();
  }
}

function drawCircuit(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#07150f');
  base.addColorStop(0.5, '#0b2118');
  base.addColorStop(1, '#05100b');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  const grid = size / 16;
  const snap = (v: number) => Math.round(v / grid) * grid;
  const colors = ['212, 168, 74', '46, 230, 168', '90, 200, 255'];

  for (let i = 0; i < 44; i++) {
    const color = colors[Math.floor(rand() * colors.length)];
    let x = snap(rand() * size);
    let y = snap(rand() * size);
    const points: [number, number][] = [[x, y]];
    const segments = 3 + Math.floor(rand() * 5);
    let horizontal = rand() > 0.5;
    for (let s = 0; s < segments; s++) {
      const steps = (rand() > 0.5 ? 1 : -1) * (1 + Math.floor(rand() * 4)) * grid;
      if (horizontal) x += steps;
      else y += steps;
      points.push([x, y]);
      horizontal = !horizontal;
      if (rand() > 0.72) {
        const diag = (rand() > 0.5 ? 1 : -1) * grid;
        x += diag;
        y += diag;
        points.push([x, y]);
      }
    }
    ctx.save();
    ctx.strokeStyle = `rgba(${color}, ${0.5 + rand() * 0.3})`;
    ctx.shadowColor = `rgba(${color}, 0.8)`;
    ctx.shadowBlur = 5;
    ctx.lineWidth = 1.3 + rand() * 1.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let p = 1; p < points.length; p++) ctx.lineTo(points[p][0], points[p][1]);
    ctx.stroke();
    const end = points[points.length - 1];
    for (const pt of [points[0], end]) {
      ctx.fillStyle = '#06120d';
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], grid * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  for (let i = 0; i < 90; i++) {
    const x = snap(rand() * size);
    const y = snap(rand() * size);
    ctx.fillStyle = rand() > 0.5 ? 'rgba(212, 168, 74, 0.55)' : 'rgba(46, 230, 168, 0.5)';
    ctx.beginPath();
    ctx.arc(x, y, 1 + rand() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTerrazzo(ctx: CanvasRenderingContext2D, size: number, rand: () => number) {
  ctx.fillStyle = '#f2ede3';
  ctx.fillRect(0, 0, size, size);

  const palette = ['#e86a58', '#2f8f8f', '#27395e', '#e0ad3c', '#e58aa0', '#7f8a8f', '#3f7a5a', '#c65f3c', '#a78bd6'];
  for (let i = 0; i < 130; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const large = rand() > 0.82;
    const r = size * (large ? 0.03 + rand() * 0.035 : 0.01 + rand() * 0.022);
    const color = palette[Math.floor(rand() * palette.length)];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rand() * Math.PI);
    ctx.fillStyle = color;
    if (rand() > 0.45) {
      const sides = 4 + Math.floor(rand() * 3);
      ctx.beginPath();
      for (let s = 0; s < sides; s++) {
        const angle = (s / sides) * Math.PI * 2;
        const rr = r * (0.55 + rand() * 0.65);
        const px = Math.cos(angle) * rr;
        const py = Math.sin(angle) * rr * (0.6 + rand() * 0.5);
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * (0.45 + rand() * 0.4), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
    ctx.globalAlpha = 0.55 + rand() * 0.35;
    const s = 0.8 + rand() * 2.4;
    ctx.fillRect(rand() * size, rand() * size, s, s * (0.6 + rand() * 0.7));
  }
  ctx.globalAlpha = 1;

  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(140, 130, 115, 0.12)' : 'rgba(255, 255, 255, 0.3)';
    ctx.fillRect(rand() * size, rand() * size, 1.2, 1.2);
  }
}

const textureCache = new Map<string, string>();
const textureIdByDataUrl = new Map<string, string>();

/** Returns the preset id that generated a given texture data URL, if any. */
export function getTexturePresetId(dataUrl: string | null | undefined): string | null {
  if (!dataUrl) return null;
  return textureIdByDataUrl.get(dataUrl) ?? null;
}

/** Generates a tileable-looking procedural texture as a data URL. */
export function getTextureDataUrl(id: string, size = 512): string {
  const key = `${id}:${size}`;
  const cached = textureCache.get(key);
  if (cached) return cached;
  const [canvas, ctx] = makeCanvas(size);
  const rand = mulberry32(
    id.split('').reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) | 0, 7) >>> 0,
  );
  switch (id) {
    case 'marble':
      drawMarble(ctx, size, rand);
      break;
    case 'brushed':
      drawBrushed(ctx, size, rand);
      break;
    case 'wood':
      drawWood(ctx, size, rand);
      break;
    case 'glitter':
      drawGlitter(ctx, size, rand);
      break;
    case 'holo':
      drawHolo(ctx, size, rand);
      break;
    case 'carbon':
      drawCarbon(ctx, size, rand);
      break;
    case 'stars':
      drawStars(ctx, size, rand);
      break;
    case 'gold-foil':
      drawGoldFoil(ctx, size, rand);
      break;
    case 'galaxy':
      drawGalaxy(ctx, size, rand);
      break;
    case 'lava':
      drawLava(ctx, size, rand);
      break;
    case 'ocean':
      drawOcean(ctx, size, rand);
      break;
    case 'neon-grid':
      drawNeonGrid(ctx, size, rand);
      break;
    case 'leopard':
      drawLeopard(ctx, size, rand);
      break;
    case 'camo':
      drawCamo(ctx, size, rand);
      break;
    case 'denim':
      drawDenim(ctx, size, rand);
      break;
    case 'snake':
      drawSnake(ctx, size, rand);
      break;
    case 'brick':
      drawBrick(ctx, size, rand);
      break;
    case 'concrete':
      drawConcrete(ctx, size, rand);
      break;
    case 'rust':
      drawRust(ctx, size, rand);
      break;
    case 'rainbow':
      drawRainbow(ctx, size, rand);
      break;
    case 'confetti':
      drawConfetti(ctx, size, rand);
      break;
    case 'snow':
      drawSnow(ctx, size, rand);
      break;
    case 'watercolor':
      drawWatercolor(ctx, size, rand);
      break;
    case 'circuit':
      drawCircuit(ctx, size, rand);
      break;
    case 'terrazzo':
      drawTerrazzo(ctx, size, rand);
      break;
    case 'liquid-gold':
    default:
      drawLiquidGold(ctx, size, rand);
      break;
  }
  const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
  textureCache.set(key, dataUrl);
  textureIdByDataUrl.set(dataUrl, id);
  return dataUrl;
}
