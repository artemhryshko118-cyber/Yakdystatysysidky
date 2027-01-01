import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX > 1 || repeatY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export interface TexturePack {
  parquet: THREE.CanvasTexture;
  hallWood: THREE.CanvasTexture;
  kitchenTile: THREE.CanvasTexture;
  bathTile: THREE.CanvasTexture;
  livingWall: THREE.CanvasTexture;
  hallWall: THREE.CanvasTexture;
  kitchenWall: THREE.CanvasTexture;
  bathWall: THREE.CanvasTexture;
  rug: THREE.CanvasTexture;
  wallCarpet: THREE.CanvasTexture;
  tablecloth: THREE.CanvasTexture;
  scarf: THREE.CanvasTexture;
  apron: THREE.CanvasTexture;
  walnut: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  clockFace: THREE.CanvasTexture;
  tvShow: THREE.CanvasTexture;
  tvStatic: THREE.CanvasTexture;
  dispose: () => void;
}

export function createTexturePack(maxAnisotropy: number): TexturePack {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const all: THREE.Texture[] = [];
  const reg = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };

  // Warm oak parquet planks
  const [pqC, pqCtx] = makeCanvas(512, 512);
  pqCtx.fillStyle = '#9c6c41';
  pqCtx.fillRect(0, 0, 512, 512);
  const plankH = 64;
  const tones = ['#a97648', '#98663b', '#b27f50', '#8f5f36', '#a16e42'];
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * 128;
    for (let col = -1; col < 3; col++) {
      const x = col * 256 + offset;
      const y = row * plankH;
      pqCtx.fillStyle = tones[(row * 3 + col + 4) % tones.length];
      pqCtx.fillRect(x, y, 254, plankH - 2);
      // Wood grain streaks
      pqCtx.strokeStyle = 'rgba(65, 38, 16, 0.16)';
      pqCtx.lineWidth = 1.5;
      for (let g = 0; g < 6; g++) {
        pqCtx.beginPath();
        const gy = y + 8 + g * 9;
        pqCtx.moveTo(x, gy);
        pqCtx.bezierCurveTo(x + 80, gy + (g % 2 ? 4 : -4), x + 170, gy - 2, x + 254, gy);
        pqCtx.stroke();
      }
      pqCtx.strokeStyle = 'rgba(42, 24, 10, 0.45)';
      pqCtx.lineWidth = 2;
      pqCtx.strokeRect(x, y, 254, plankH - 2);
    }
  }
  const parquet = reg(finalizeTexture(pqC, aniso, 2.2, 1.4));

  // Darker hallway wood
  const [hwC, hwCtx] = makeCanvas(512, 512);
  hwCtx.fillStyle = '#734f34';
  hwCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 8; row++) {
    const off = (row % 2) * 90;
    for (let col = -1; col < 4; col++) {
      const x = col * 190 + off;
      const y = row * 64;
      hwCtx.fillStyle = ['#7b563a', '#6b4930', '#845d3f'][(row + col + 3) % 3];
      hwCtx.fillRect(x, y, 188, 62);
      hwCtx.strokeStyle = 'rgba(30, 16, 8, 0.45)';
      hwCtx.strokeRect(x, y, 188, 62);
    }
  }
  const hallWood = reg(finalizeTexture(hwC, aniso, 2, 1.2));

  // Kitchen checkerboard tile
  const [ktC, ktCtx] = makeCanvas(512, 512);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      ktCtx.fillStyle = (r + c) % 2 === 0 ? '#f0e7d4' : '#4a6b63';
      ktCtx.fillRect(c * 64, r * 64, 64, 64);
      ktCtx.strokeStyle = 'rgba(20, 20, 20, 0.16)';
      ktCtx.lineWidth = 2;
      ktCtx.strokeRect(c * 64, r * 64, 64, 64);
    }
  }
  const kitchenTile = reg(finalizeTexture(ktC, aniso, 2, 1.3));

  // Bathroom mint ceramic floor tile
  const [btC, btCtx] = makeCanvas(512, 512);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      btCtx.fillStyle = (r + c) % 2 === 0 ? '#c8e5e8' : '#a8d1d8';
      btCtx.fillRect(c * 64, r * 64, 64, 64);
      btCtx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      btCtx.lineWidth = 2.5;
      btCtx.strokeRect(c * 64 + 1, r * 64 + 1, 62, 62);
    }
  }
  const bathTile = reg(finalizeTexture(btC, aniso, 2, 1.3));

  // Living room vintage cream floral wallpaper
  const [lwC, lwCtx] = makeCanvas(512, 512);
  lwCtx.fillStyle = '#ead9ba';
  lwCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16; i++) {
    lwCtx.fillStyle = i % 2 === 0 ? 'rgba(182, 148, 92, 0.14)' : 'rgba(255, 255, 255, 0.12)';
    lwCtx.fillRect(i * 32, 0, 16, 512);
  }
  for (let y = 32; y < 512; y += 64) {
    for (let x = 32; x < 512; x += 64) {
      const ox = x + ((y / 64) % 2 === 0 ? 0 : 32);
      lwCtx.fillStyle = 'rgba(154, 114, 68, 0.28)';
      lwCtx.beginPath();
      lwCtx.arc(ox % 512, y, 7, 0, Math.PI * 2);
      lwCtx.fill();
      lwCtx.fillStyle = 'rgba(110, 130, 82, 0.28)';
      lwCtx.beginPath();
      lwCtx.ellipse((ox + 9) % 512, y + 6, 6, 3, 0.5, 0, Math.PI * 2);
      lwCtx.fill();
    }
  }
  const livingWall = reg(finalizeTexture(lwC, aniso, 2.2, 1.1));

  // Hallway striped warm ochre wallpaper
  const [hlC, hlCtx] = makeCanvas(512, 512);
  hlCtx.fillStyle = '#d9bf97';
  hlCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16; i++) {
    hlCtx.fillStyle = i % 2 === 0 ? 'rgba(130, 92, 52, 0.16)' : 'rgba(255, 245, 224, 0.14)';
    hlCtx.fillRect(i * 32, 0, 16, 512);
  }
  // Subtle wainscoting base band
  hlCtx.fillStyle = '#8b6342';
  hlCtx.fillRect(0, 390, 512, 122);
  hlCtx.fillStyle = '#68472e';
  hlCtx.fillRect(0, 384, 512, 10);
  const hallWall = reg(finalizeTexture(hlC, aniso, 2.4, 1));

  // Kitchen wall (cream upper + glazed sage tile lower backsplash)
  const [kwC, kwCtx] = makeCanvas(512, 512);
  kwCtx.fillStyle = '#f2e6cf';
  kwCtx.fillRect(0, 0, 512, 512);
  // Subtle plaster warm pattern
  kwCtx.fillStyle = 'rgba(214, 186, 132, 0.16)';
  for (let i = 0; i < 8; i++) {
    kwCtx.fillRect(0, i * 32, 512, 2);
  }
  // Lower ceramic tile band
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 12; c++) {
      kwCtx.fillStyle = (r + c) % 2 === 0 ? '#d8e8dc' : '#bdd8c6';
      kwCtx.fillRect(c * 43, 280 + r * 39, 41, 37);
    }
  }
  kwCtx.fillStyle = '#5f8572';
  kwCtx.fillRect(0, 272, 512, 10);
  const kitchenWall = reg(finalizeTexture(kwC, aniso, 2.2, 1));

  // Bathroom wall tile
  const [bwC, bwCtx] = makeCanvas(512, 512);
  bwCtx.fillStyle = '#dff2f2';
  bwCtx.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 12; r++) {
    for (let c = 0; c < 12; c++) {
      bwCtx.fillStyle = r < 7 ? (r % 2 === c % 2 ? '#e6f5f5' : '#d4ecec') : (r === 7 ? '#5fa5b5' : '#9ad0da');
      bwCtx.fillRect(c * 43, r * 43, 41, 41);
    }
  }
  const bathWall = reg(finalizeTexture(bwC, aniso, 2.2, 1));

  // Ornate rug generator
  const drawRug = (ctx: CanvasRenderingContext2D, main: string, border: string, accent: string) => {
    ctx.fillStyle = border;
    ctx.fillRect(0, 0, 512, 320);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 10;
    ctx.strokeRect(20, 20, 472, 280);
    ctx.fillStyle = main;
    ctx.fillRect(46, 46, 420, 228);
    ctx.strokeStyle = '#f2d08b';
    ctx.lineWidth = 4;
    ctx.strokeRect(58, 58, 396, 204);
    // Center medallion
    ctx.fillStyle = border;
    ctx.beginPath();
    ctx.moveTo(256, 86);
    ctx.lineTo(356, 160);
    ctx.lineTo(256, 234);
    ctx.lineTo(156, 160);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(256, 114);
    ctx.lineTo(318, 160);
    ctx.lineTo(256, 206);
    ctx.lineTo(194, 160);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#253352';
    ctx.beginPath();
    ctx.arc(256, 160, 20, 0, Math.PI * 2);
    ctx.fill();
    // Corner motifs
    const corners = [
      [96, 96],
      [416, 96],
      [96, 224],
      [416, 224],
    ];
    for (const [cx, cy] of corners) {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(cx, cy, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  const [rgC, rgCtx] = makeCanvas(512, 320);
  drawRug(rgCtx, '#8c2824', '#4d1b1d', '#d9a441');
  const rug = reg(finalizeTexture(rgC, aniso));

  const [wcC, wcCtx] = makeCanvas(512, 320);
  drawRug(wcCtx, '#7c211d', '#242e4c', '#e6b85c');
  const wallCarpet = reg(finalizeTexture(wcC, aniso));

  // Red/white checkered tablecloth
  const [tcC, tcCtx] = makeCanvas(256, 256);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      tcCtx.fillStyle =
        r % 2 === 0 && c % 2 === 0
          ? '#fff6e8'
          : r % 2 === 1 && c % 2 === 1
          ? '#b8322c'
          : '#de6f65';
      tcCtx.fillRect(c * 32, r * 32, 32, 32);
    }
  }
  const tablecloth = reg(finalizeTexture(tcC, aniso, 1.5, 1.5));

  // Grandma floral headscarf
  const [scC, scCtx] = makeCanvas(256, 256);
  scCtx.fillStyle = '#c23b4e';
  scCtx.fillRect(0, 0, 256, 256);
  for (let y = 24; y < 256; y += 52) {
    for (let x = 24; x < 256; x += 52) {
      scCtx.fillStyle = '#fde68a';
      scCtx.beginPath();
      scCtx.arc(x, y, 8, 0, Math.PI * 2);
      scCtx.fill();
      scCtx.fillStyle = '#fff8ee';
      scCtx.beginPath();
      scCtx.arc(x - 10, y + 6, 4.5, 0, Math.PI * 2);
      scCtx.arc(x + 10, y - 6, 4.5, 0, Math.PI * 2);
      scCtx.fill();
      scCtx.fillStyle = '#68b074';
      scCtx.beginPath();
      scCtx.ellipse(x + 8, y + 10, 6, 3, 0.5, 0, Math.PI * 2);
      scCtx.fill();
    }
  }
  const scarf = reg(finalizeTexture(scC, aniso));

  // Grandma floral apron
  const [apC, apCtx] = makeCanvas(256, 256);
  apCtx.fillStyle = '#f5ede0';
  apCtx.fillRect(0, 0, 256, 256);
  apCtx.strokeStyle = '#3f6f8e';
  apCtx.lineWidth = 6;
  apCtx.strokeRect(10, 10, 236, 236);
  for (let y = 40; y < 240; y += 48) {
    for (let x = 40; x < 240; x += 48) {
      apCtx.fillStyle = '#d9534f';
      apCtx.beginPath();
      apCtx.arc(x, y, 7, 0, Math.PI * 2);
      apCtx.fill();
      apCtx.fillStyle = '#4e9162';
      apCtx.beginPath();
      apCtx.arc(x + 8, y + 8, 4, 0, Math.PI * 2);
      apCtx.fill();
    }
  }
  const apron = reg(finalizeTexture(apC, aniso));

  // Rich walnut frame wood
  const [wnC, wnCtx] = makeCanvas(256, 256);
  wnCtx.fillStyle = '#3b2416';
  wnCtx.fillRect(0, 0, 256, 256);
  wnCtx.strokeStyle = 'rgba(20, 10, 4, 0.35)';
  wnCtx.lineWidth = 3;
  for (let y = 0; y < 256; y += 12) {
    wnCtx.beginPath();
    wnCtx.moveTo(0, y);
    wnCtx.bezierCurveTo(80, y + 4, 170, y - 4, 256, y);
    wnCtx.stroke();
  }
  const walnut = reg(finalizeTexture(wnC, aniso));

  // Soft radial contact shadow
  const [shC, shCtx] = makeCanvas(128, 128);
  const grad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 58);
  grad.addColorStop(0, 'rgba(18, 10, 5, 0.52)');
  grad.addColorStop(0.55, 'rgba(18, 10, 5, 0.22)');
  grad.addColorStop(1, 'rgba(18, 10, 5, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = reg(finalizeTexture(shC, aniso));

  // Vintage wall clock face
  const [clC, clCtx] = makeCanvas(256, 256);
  clCtx.fillStyle = '#fff9ec';
  clCtx.beginPath();
  clCtx.arc(128, 128, 120, 0, Math.PI * 2);
  clCtx.fill();
  clCtx.strokeStyle = '#4a311e';
  clCtx.lineWidth = 10;
  clCtx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    clCtx.strokeStyle = '#2c1e12';
    clCtx.lineWidth = i % 3 === 0 ? 7 : 3;
    clCtx.beginPath();
    clCtx.moveTo(128 + Math.sin(a) * 86, 128 - Math.cos(a) * 86);
    clCtx.lineTo(128 + Math.sin(a) * 102, 128 - Math.cos(a) * 102);
    clCtx.stroke();
  }
  clCtx.strokeStyle = '#1f1610';
  clCtx.lineWidth = 7;
  clCtx.beginPath();
  clCtx.moveTo(128, 128);
  clCtx.lineTo(128, 68);
  clCtx.stroke();
  clCtx.lineWidth = 5;
  clCtx.beginPath();
  clCtx.moveTo(128, 128);
  clCtx.lineTo(176, 144);
  clCtx.stroke();
  const clockFace = reg(finalizeTexture(clC, aniso));

  // TV screen sunny soap opera
  const [tvC, tvCtx] = makeCanvas(256, 192);
  const sky = tvCtx.createLinearGradient(0, 0, 0, 192);
  sky.addColorStop(0, '#5fb8f5');
  sky.addColorStop(0.65, '#c7e8ff');
  sky.addColorStop(0.65, '#59a653');
  sky.addColorStop(1, '#397335');
  tvCtx.fillStyle = sky;
  tvCtx.fillRect(0, 0, 256, 192);
  tvCtx.fillStyle = '#ffd54f';
  tvCtx.beginPath();
  tvCtx.arc(204, 44, 22, 0, Math.PI * 2);
  tvCtx.fill();
  tvCtx.fillStyle = '#f5d0a9';
  tvCtx.beginPath();
  tvCtx.arc(110, 88, 22, 0, Math.PI * 2);
  tvCtx.fill();
  tvCtx.fillStyle = '#e05263';
  tvCtx.fillRect(88, 110, 44, 52);
  tvCtx.fillStyle = 'rgba(255,255,255,0.2)';
  tvCtx.fillRect(0, 0, 256, 16);
  tvCtx.fillStyle = 'rgba(0,0,0,0.28)';
  tvCtx.fillRect(10, 160, 130, 20);
  tvCtx.fillStyle = '#ffffff';
  tvCtx.font = 'bold 12px sans-serif';
  tvCtx.fillText('СЕРІАЛ «СОНЦЕ»', 16, 174);
  const tvShow = reg(finalizeTexture(tvC, aniso));

  // TV static snow (when antenna is bent!)
  const [stC, stCtx] = makeCanvas(128, 96);
  for (let y = 0; y < 96; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const v = Math.floor(Math.random() * 255);
      stCtx.fillStyle = `rgb(${v},${v},${v})`;
      stCtx.fillRect(x, y, 2, 2);
    }
  }
  const tvStatic = reg(finalizeTexture(stC, aniso));

  return {
    parquet,
    hallWood,
    kitchenTile,
    bathTile,
    livingWall,
    hallWall,
    kitchenWall,
    bathWall,
    rug,
    wallCarpet,
    tablecloth,
    scarf,
    apron,
    walnut,
    contactShadow,
    clockFace,
    tvShow,
    tvStatic,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
