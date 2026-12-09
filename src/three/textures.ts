import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createWoodParquetTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#C99B6B';
  ctx.fillRect(0, 0, 512, 512);

  const plankW = 64;
  const plankH = 128;
  const tones = ['#CFA172', '#C59563', '#D4A879', '#BD8D5B', '#CC9D6D'];

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 8; col++) {
      const idx = (row * 5 + col * 3) % tones.length;
      const offsetY = (col % 2) * (plankH / 2);
      const x = col * plankW;
      const y = (row * plankH + offsetY) % 512;

      ctx.fillStyle = tones[idx];
      ctx.fillRect(x + 1, y + 1, plankW - 2, plankH - 2);

      // Subtle wood grain lines
      ctx.strokeStyle = 'rgba(110, 72, 38, 0.14)';
      ctx.lineWidth = 1;
      for (let g = 0; g < 6; g++) {
        const gx = x + 6 + g * 9;
        ctx.beginPath();
        ctx.moveTo(gx, y + 2);
        ctx.bezierCurveTo(gx + 2, y + plankH * 0.33, gx - 2, y + plankH * 0.66, gx, y + plankH - 2);
        ctx.stroke();
      }

      // Plank seam
      ctx.strokeStyle = 'rgba(92, 58, 28, 0.25)';
      ctx.strokeRect(x + 0.5, y + 0.5, plankW - 1, plankH - 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createGeometricRugTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#E6DFD3';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle woven noise
  ctx.fillStyle = 'rgba(160, 148, 132, 0.08)';
  for (let y = 0; y < 512; y += 4) {
    ctx.fillRect(0, y, 512, 1);
  }

  // Diamond lattice pattern matching reference rug
  ctx.strokeStyle = '#B7AA98';
  ctx.lineWidth = 5;
  const step = 64;
  for (let y = -step; y <= 512 + step; y += step) {
    for (let x = -step; x <= 512 + step; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, y - step / 2);
      ctx.lineTo(x + step / 2, y);
      ctx.lineTo(x, y + step / 2);
      ctx.lineTo(x - step / 2, y);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = '#CFC5B6';
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Border frame
  ctx.strokeStyle = '#A89B89';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 488, 488);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPurifierGrilleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 256);
  ctx.fillStyle = '#F2F0EC';
  ctx.fillRect(0, 0, 1024, 256);

  // 360-degree fine perforated intake holes
  ctx.fillStyle = '#3B3936';
  const cols = 72;
  const rows = 14;
  const dx = 1024 / cols;
  const dy = 220 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = (c + (r % 2 === 0 ? 0.5 : 0)) * dx;
      const cy = 18 + r * dy;
      ctx.beginPath();
      ctx.arc(cx, cy, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPurifierFrontTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);
  ctx.fillStyle = '#F4F2EE';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#9C968E';
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('xiaomi', 256, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWallArtTexture(variant: 'sun' | 'horizon', maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 320);
  ctx.fillStyle = '#F7F3EC';
  ctx.fillRect(0, 0, 256, 320);

  if (variant === 'sun') {
    // Minimalist desert arch + warm sun
    ctx.fillStyle = '#E8C59B';
    ctx.beginPath();
    ctx.arc(128, 124, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#C98A5B';
    ctx.beginPath();
    ctx.moveTo(28, 270);
    ctx.quadraticCurveTo(96, 156, 174, 270);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#A86D44';
    ctx.beginPath();
    ctx.moveTo(100, 270);
    ctx.quadraticCurveTo(170, 188, 228, 270);
    ctx.closePath();
    ctx.fill();
  } else {
    // Soft coastal pastel blocks
    ctx.fillStyle = '#D7E2DF';
    ctx.fillRect(28, 32, 200, 140);
    ctx.fillStyle = '#E4C39C';
    ctx.fillRect(28, 172, 200, 110);
    ctx.fillStyle = '#F5EFE6';
    ctx.beginPath();
    ctx.arc(160, 110, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createOutdoorGardenTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#DCEEF7');
  grad.addColorStop(0.55, '#EDF5E8');
  grad.addColorStop(1, '#B8D4A3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Soft sunlit tree foliage blobs
  const blobs = [
    { x: 90, y: 310, r: 95, c: '#A3C58B' },
    { x: 240, y: 290, r: 120, c: '#95BA7D' },
    { x: 400, y: 320, r: 105, c: '#AECB92' },
    { x: 170, y: 360, r: 90, c: '#8AB071' },
    { x: 330, y: 375, r: 85, c: '#86AC6D' },
  ];
  for (const b of blobs) {
    ctx.fillStyle = b.c;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sun glow
  const sun = ctx.createRadialGradient(380, 110, 10, 380, 110, 130);
  sun.addColorStop(0, 'rgba(255, 250, 224, 0.9)');
  sun.addColorStop(1, 'rgba(255, 250, 224, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0, 'rgba(28, 22, 16, 0.42)');
  grad.addColorStop(0.55, 'rgba(28, 22, 16, 0.16)');
  grad.addColorStop(1, 'rgba(28, 22, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
