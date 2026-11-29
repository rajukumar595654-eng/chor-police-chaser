import * as THREE from 'three';

export interface ProceduralTextureSet {
  cityRoad: THREE.CanvasTexture;
  woodenBridge: THREE.CanvasTexture;
  junglePath: THREE.CanvasTexture;
  khandarStone: THREE.CanvasTexture;
  riverWater: THREE.CanvasTexture;
  football: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(maxAnisotropy || 4, 8);

  // 1. City Road (Sunlit warm Indian asphalt + lane dashes + brick curbs)
  const cityCanvas = document.createElement('canvas');
  cityCanvas.width = 512;
  cityCanvas.height = 512;
  const cCtx = cityCanvas.getContext('2d')!;
  cCtx.fillStyle = '#474c57';
  cCtx.fillRect(0, 0, 512, 512);
  // Subtle asphalt grain
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 55 + Math.floor(Math.random() * 45);
    cCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    cCtx.fillRect(x, y, 2, 2);
  }
  // Brick/sandstone sidewalks on left & right edges
  cCtx.fillStyle = '#d97745';
  cCtx.fillRect(0, 0, 44, 512);
  cCtx.fillRect(468, 0, 44, 512);
  // Black & yellow Indian road curb stripes
  for (let y = 0; y < 512; y += 64) {
    cCtx.fillStyle = y % 128 === 0 ? '#facc15' : '#1e293b';
    cCtx.fillRect(44, y, 12, 64);
    cCtx.fillRect(456, y, 12, 64);
  }
  // 3-lane divider dashes (1/3 and 2/3 across road interior)
  cCtx.fillStyle = '#f8fafc';
  for (let y = 16; y < 512; y += 96) {
    cCtx.fillRect(190, y, 10, 52);
    cCtx.fillRect(312, y, 10, 52);
  }
  const cityRoad = finalizeColorTexture(cityCanvas, aniso, 1, 2);

  // 2. Wooden Bridge Planks
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 512;
  woodCanvas.height = 512;
  const wCtx = woodCanvas.getContext('2d')!;
  wCtx.fillStyle = '#7c4a26';
  wCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    const shade = 105 + Math.floor(Math.random() * 34);
    wCtx.fillStyle = `rgb(${shade}, ${Math.floor(shade * 0.62)}, ${Math.floor(shade * 0.34)})`;
    wCtx.fillRect(12, y + 2, 488, 28);
    // Plank gap shadow
    wCtx.fillStyle = '#3b2110';
    wCtx.fillRect(0, y, 512, 3);
    // Wood grain streaks
    wCtx.fillStyle = 'rgba(45, 22, 10, 0.25)';
    for (let g = 0; g < 5; g++) {
      wCtx.fillRect(20 + Math.random() * 320, y + 6 + g * 4, 80 + Math.random() * 120, 2);
    }
    // Iron nail heads at lane rails
    wCtx.fillStyle = '#27272a';
    for (const nx of [40, 185, 327, 472]) {
      wCtx.beginPath();
      wCtx.arc(nx, y + 16, 3.5, 0, Math.PI * 2);
      wCtx.fill();
    }
  }
  // Side wooden beams
  wCtx.fillStyle = '#573116';
  wCtx.fillRect(0, 0, 24, 512);
  wCtx.fillRect(488, 0, 24, 512);
  const woodenBridge = finalizeColorTexture(woodCanvas, aniso, 1, 2);

  // 3. Jungle Earth Trail
  const jungleCanvas = document.createElement('canvas');
  jungleCanvas.width = 512;
  jungleCanvas.height = 512;
  const jCtx = jungleCanvas.getContext('2d')!;
  jCtx.fillStyle = '#9c6b3b';
  jCtx.fillRect(0, 0, 512, 512);
  // Grassy lush edges
  jCtx.fillStyle = '#3f8c36';
  jCtx.fillRect(0, 0, 54, 512);
  jCtx.fillRect(458, 0, 54, 512);
  // Organic grass tufts & dirt variation
  for (let i = 0; i < 2400; i++) {
    const x = 50 + Math.random() * 412;
    const y = Math.random() * 512;
    jCtx.fillStyle = Math.random() > 0.5 ? '#87582e' : '#b37d48';
    jCtx.fillRect(x, y, 5, 4);
  }
  // Subtle wheel/foot tracks for 3 lanes
  jCtx.fillStyle = 'rgba(85, 50, 22, 0.22)';
  jCtx.fillRect(105, 0, 52, 512);
  jCtx.fillRect(230, 0, 52, 512);
  jCtx.fillRect(355, 0, 52, 512);
  const junglePath = finalizeColorTexture(jungleCanvas, aniso, 1, 2);

  // 4. Old Khandar Sandstone Ruins
  const khandarCanvas = document.createElement('canvas');
  khandarCanvas.width = 512;
  khandarCanvas.height = 512;
  const kCtx = khandarCanvas.getContext('2d')!;
  kCtx.fillStyle = '#c29b6c';
  kCtx.fillRect(0, 0, 512, 512);
  // Stone blocks grid
  const rows = 8;
  const cols = 4;
  const bw = 512 / cols;
  const bh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * bw + offset;
      const by = r * bh;
      const tone = 165 + Math.floor(Math.random() * 35);
      kCtx.fillStyle = `rgb(${tone}, ${Math.floor(tone * 0.8)}, ${Math.floor(tone * 0.56)})`;
      kCtx.fillRect(bx + 3, by + 3, bw - 6, bh - 6);
    }
  }
  // Moss patches in cracks
  for (let i = 0; i < 65; i++) {
    kCtx.fillStyle = 'rgba(74, 124, 62, 0.45)';
    kCtx.beginPath();
    kCtx.arc(Math.random() * 512, Math.random() * 512, 4 + Math.random() * 9, 0, Math.PI * 2);
    kCtx.fill();
  }
  const khandarStone = finalizeColorTexture(khandarCanvas, aniso, 1, 2);

  // 5. Sparkling River Water
  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = 256;
  waterCanvas.height = 256;
  const waCtx = waterCanvas.getContext('2d')!;
  const grad = waCtx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#0284c7');
  grad.addColorStop(0.5, '#0ea5e9');
  grad.addColorStop(1, '#0369a1');
  waCtx.fillStyle = grad;
  waCtx.fillRect(0, 0, 256, 256);
  waCtx.fillStyle = 'rgba(224, 242, 254, 0.42)';
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * 230;
    const y = Math.random() * 250;
    waCtx.fillRect(x, y, 18 + Math.random() * 28, 3);
  }
  const riverWater = finalizeColorTexture(waterCanvas, aniso, 4, 4);

  // 6. Football Pentagon Texture
  const fbCanvas = document.createElement('canvas');
  fbCanvas.width = 256;
  fbCanvas.height = 128;
  const fCtx = fbCanvas.getContext('2d')!;
  fCtx.fillStyle = '#f8fafc';
  fCtx.fillRect(0, 0, 256, 128);
  fCtx.fillStyle = '#0f172a';
  for (let gx = 16; gx < 256; gx += 48) {
    for (let gy = 20; gy < 128; gy += 44) {
      fCtx.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
        const px = gx + Math.cos(a) * 11;
        const py = gy + Math.sin(a) * 11;
        if (k === 0) fCtx.moveTo(px, py);
        else fCtx.lineTo(px, py);
      }
      fCtx.closePath();
      fCtx.fill();
    }
  }
  const football = finalizeColorTexture(fbCanvas, aniso, 1, 1);

  // 7. Radial Contact Shadow (transparent alpha)
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const sCtx = shCanvas.getContext('2d')!;
  const rg = sCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  rg.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
  rg.addColorStop(0.6, 'rgba(15, 23, 42, 0.22)');
  rg.addColorStop(1, 'rgba(15, 23, 42, 0)');
  sCtx.fillStyle = rg;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shCanvas);
  contactShadow.needsUpdate = true;

  return {
    cityRoad,
    woodenBridge,
    junglePath,
    khandarStone,
    riverWater,
    football,
    contactShadow,
    dispose: () => {
      cityRoad.dispose();
      woodenBridge.dispose();
      junglePath.dispose();
      khandarStone.dispose();
      riverWater.dispose();
      football.dispose();
      contactShadow.dispose();
    },
  };
}
