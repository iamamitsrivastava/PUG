import * as THREE from 'three';
import { graphicsBridge } from './graphicsSettings';

let _texCache = null;

function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = Math.min(graphicsBridge.maxGpuAnisotropy || 8, graphicsBridge.getPreset().anisotropy || 8);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function updateTextureAnisotropy(maxAniso) {
  if (!_texCache) return;
  const target = Math.min(maxAniso || 8, graphicsBridge.getPreset().anisotropy || 8);
  Object.values(_texCache).forEach((t) => {
    if (t && t.isTexture) {
      t.anisotropy = target;
      t.needsUpdate = true;
    }
  });
}

/**
 * Synchronous procedural PBR textures for all walls, floors, and graphics.
 * Eliminates async SVG download/filter delays for instant frame-0 startup.
 */
export function getHostelTextures() {
  if (_texCache) return _texCache;

  // 1. Matte Plaster Micro-Bump Map (shared across room & corridor walls)
  const plasterBump = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    const rng = mulberry32(101);
    for (let i = 0; i < 6500; i++) {
      const v = Math.floor(110 + rng() * 36);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 2, 2);
    }
  }, { repeat: [6, 3], srgb: false });

  // 2. Room Floor Vitrified Ceramic Tiles (Color + Bump)
  const floorMap = makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#5a6068'; // Grout base
    ctx.fillRect(0, 0, w, h);

    const tileShades = ['#798088', '#757c84', '#7b828a', '#737981'];
    const rng = mulberry32(202);
    const half = w / 2;
    const pad = 6;

    for (let ty = 0; ty < 2; ty++) {
      for (let tx = 0; tx < 2; tx++) {
        const x0 = tx * half + pad;
        const y0 = ty * half + pad;
        const sz = half - pad * 2;
        ctx.fillStyle = tileShades[ty * 2 + tx];
        ctx.fillRect(x0, y0, sz, sz);

        // Subtle stone veining & mottling
        for (let i = 0; i < 160; i++) {
          ctx.fillStyle = rng() < 0.5 ? 'rgba(90,96,104,0.22)' : 'rgba(155,162,172,0.18)';
          ctx.beginPath();
          ctx.arc(x0 + rng() * sz, y0 + rng() * sz, 1.2 + rng() * 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
        // Soft chamfer highlight on tile edge
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x0 + 1, y0 + 1, sz - 2, sz - 2);
      }
    }
  }, { repeat: [6, 18], srgb: true });

  const floorBump = makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#404040'; // Recessed grout
    ctx.fillRect(0, 0, w, h);
    const half = w / 2;
    const pad = 6;
    const rng = mulberry32(203);
    for (let ty = 0; ty < 2; ty++) {
      for (let tx = 0; tx < 2; tx++) {
        const x0 = tx * half + pad;
        const y0 = ty * half + pad;
        const sz = half - pad * 2;
        ctx.fillStyle = '#d8d8d8';
        ctx.fillRect(x0, y0, sz, sz);
        for (let i = 0; i < 200; i++) {
          ctx.fillStyle = rng() < 0.5 ? 'rgba(190,190,190,0.3)' : 'rgba(235,235,235,0.3)';
          ctx.fillRect(x0 + rng() * sz, y0 + rng() * sz, 3, 3);
        }
      }
    }
  }, { repeat: [6, 18], srgb: false });

  // 3. Left Wall Graphic (University Turquoise Paint + Ambient Occlusion)
  const leftWallMap = makeCanvas(1024, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#35acc2');
    grad.addColorStop(0.12, '#3ebbd1');
    grad.addColorStop(0.88, '#39b4ca');
    grad.addColorStop(1, '#2b8fa2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle plaster variation
    const rng = mulberry32(303);
    for (let i = 0; i < 2200; i++) {
      ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.03)';
      ctx.fillRect(rng() * w, rng() * h, 6, 4);
    }

    // Corner AO shading
    const leftAO = ctx.createLinearGradient(0, 0, 80, 0);
    leftAO.addColorStop(0, 'rgba(0,0,0,0.16)');
    leftAO.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = leftAO;
    ctx.fillRect(0, 0, 80, h);

    // Dark skirting line at bottom
    ctx.fillStyle = '#2d4048';
    ctx.fillRect(0, h - 20, w, 20);
  }, { srgb: true });

  // 4. Right Wall Graphic (Turquoise Paint + "Life is collection of Knowledge")
  const rightWallMap = makeCanvas(1024, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#35acc2');
    grad.addColorStop(0.12, '#3ebbd1');
    grad.addColorStop(0.88, '#39b4ca');
    grad.addColorStop(1, '#2b8fa2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const rng = mulberry32(404);
    for (let i = 0; i < 2200; i++) {
      ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.03)';
      ctx.fillRect(rng() * w, rng() * h, 6, 4);
    }

    ctx.fillStyle = '#2d4048';
    ctx.fillRect(0, h - 20, w, 20);

    // Centered quote directly above the study shelf
    ctx.fillStyle = '#182026';
    ctx.textAlign = 'center';
    ctx.font = '800 32px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('Life is collection of', w / 2, 92);
    ctx.fillText('Knowledge', w / 2, 132);
  }, { srgb: true });

  // 5. Back Partition Wall Graphic (Olympic Rings + Winner Podium Art)
  const backWallOlympicMap = makeCanvas(1024, 512, (ctx, w, h) => {
    ctx.fillStyle = '#e6e7e4';
    ctx.fillRect(0, 0, w, h);

    // Skirting
    ctx.fillStyle = '#474d54';
    ctx.fillRect(0, h - 18, w, 18);

    // Olympic Rings
    ctx.strokeStyle = '#22252a';
    ctx.lineWidth = 7;
    const rings = [
      [-65, 0], [10, 0], [85, 0],
      [-27, 35], [48, 35]
    ];
    rings.forEach(([rx, ry]) => {
      ctx.beginPath();
      ctx.arc(340 + rx, 205 + ry, 35, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Winner Podium
    ctx.save();
    ctx.translate(710, 260);
    ctx.strokeStyle = '#22252a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-130, 125);
    ctx.lineTo(-130, 25);
    ctx.lineTo(-45, 25);
    ctx.lineTo(-45, -40);
    ctx.lineTo(45, -40);
    ctx.lineTo(45, 55);
    ctx.lineTo(130, 55);
    ctx.lineTo(130, 125);
    ctx.stroke();

    // Champion silhouettes
    const drawAthlete = (ax, ay, victoryBoth) => {
      ctx.fillStyle = '#22252a';
      ctx.beginPath();
      ctx.arc(ax, ay - 65, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(ax - 9, ay - 52, 18, 42);
      ctx.strokeStyle = '#22252a';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ax - 5, ay - 10); ctx.lineTo(ax - 7, ay + 6);
      ctx.moveTo(ax + 5, ay - 10); ctx.lineTo(ax + 7, ay + 6);
      ctx.moveTo(ax - 9, ay - 48); ctx.lineTo(ax - 28, victoryBoth ? ay - 88 : ay - 22);
      ctx.moveTo(ax + 9, ay - 48); ctx.lineTo(ax + 28, ay - 88);
      ctx.stroke();
    };
    drawAthlete(0, -48, true);
    drawAthlete(-88, 18, false);
    drawAthlete(88, 48, false);
    ctx.restore();
  }, { srgb: true });

  // 6. Corridor Real Large Grey Stone Tiles (~0.65m square, matching hostel photos)
  const corridorFloorMap = makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#5e6266'; // Subtle stone tile grout line
    ctx.fillRect(0, 0, w, h);
    const tile = 128;
    const rng = mulberry32(505);
    const shades = ['#7d8185', '#767a7e', '#83878a', '#787c80'];
    for (let ty = 0; ty < 4; ty++) {
      for (let tx = 0; tx < 4; tx++) {
        const x = tx * tile;
        const y = ty * tile;
        ctx.fillStyle = shades[(ty * 5 + tx * 3) % shades.length];
        ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
        // Natural cloudy mineral marbling & worn stone dust
        for (let i = 0; i < 36; i++) {
          const rx = x + 10 + rng() * (tile - 20);
          const ry = y + 10 + rng() * (tile - 20);
          const rad = 12 + rng() * 26;
          const g = ctx.createRadialGradient(rx, ry, 0, rx, ry, rad);
          g.addColorStop(0, rng() < 0.5 ? 'rgba(218,218,214,0.055)' : 'rgba(48,50,52,0.055)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
        }
        for (let i = 0; i < 85; i++) {
          ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.032)' : 'rgba(28,30,32,0.042)';
          ctx.fillRect(x + 4 + rng() * (tile - 8), y + 4 + rng() * (tile - 8), 2 + rng() * 2, 2);
        }
      }
    }
  }, { repeat: [20, 1.08], srgb: true });

  const corridorRoughMap = makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#cfcfcf'; // Matte stone joint
    ctx.fillRect(0, 0, w, h);
    const tile = 128;
    const rng = mulberry32(509);
    for (let y = 0; y < h; y += tile) {
      for (let x = 0; x < w; x += tile) {
        ctx.fillStyle = '#5c5c5c'; // Satin-polished worn stone
        ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
        for (let i = 0; i < 55; i++) {
          const g = Math.floor(72 + rng() * 48);
          ctx.fillStyle = `rgb(${g},${g},${g})`;
          ctx.fillRect(x + 5 + rng() * (tile - 10), y + 5 + rng() * (tile - 10), 8, 6);
        }
      }
    }
  }, { repeat: [20, 1.08], srgb: false });

  // 7. Aged Institutional Cream-Beige Plaster Wall (Cloudy lower patina — ZERO vertical stripes!)
  const corridorWallMap = makeCanvas(512, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.00, '#ceb6a1'); // Ceiling junction AO
    grad.addColorStop(0.10, '#e3d0be'); // Warm cream-peach plaster
    grad.addColorStop(0.55, '#dec9b7');
    grad.addColorStop(0.80, '#cfb5a0');
    grad.addColorStop(1.00, '#b99d86'); // Soft aged bottom grime
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    const rng = mulberry32(606);
    // Soft organic radial smudge washes along lower 42% (replaces vertical stripes)
    for (let i = 0; i < 75; i++) {
      const rx = rng() * w;
      const ry = h * (0.58 + rng() * 0.40);
      const rad = 18 + rng() * 44;
      const g = ctx.createRadialGradient(rx, ry, 0, rx, ry, rad);
      g.addColorStop(0, `rgba(92,70,54,${0.035 + rng() * 0.045})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, h * 0.48, w, h * 0.52);
    }
    // Fine natural plaster micro-speckles & occasional paint touch-ups
    for (let i = 0; i < 5500; i++) {
      const yPos = rng() * h;
      const nearBottom = yPos > h * 0.65 ? 1.5 : 1.0;
      ctx.fillStyle = rng() < 0.5 ? `rgba(65,48,36,${0.025 * nearBottom})` : 'rgba(255,248,240,0.025)';
      ctx.fillRect(rng() * w, yPos, 2 + rng() * 3, 2 + rng() * 3);
    }
    for (let i = 0; i < 20; i++) {
      ctx.fillStyle = 'rgba(228,224,218,0.14)';
      ctx.fillRect(rng() * w, h * (0.35 + rng() * 0.52), 4 + rng() * 8, 2 + rng() * 4);
    }
  }, { repeat: [2, 1], srgb: true });

  // 8. Ceiling Matte Aged Off-White Plaster Map
  const ceilingMap = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#dddad3';
    ctx.fillRect(0, 0, w, h);
    const rng = mulberry32(707);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.028)' : 'rgba(255,255,255,0.03)';
      ctx.fillRect(rng() * w, rng() * h, 4, 4);
    }
  }, { repeat: [12, 2], srgb: true });

  _texCache = {
    plasterBump,
    floorMap,
    floorBump,
    leftWallMap,
    rightWallMap,
    backWallOlympicMap,
    corridorFloorMap,
    corridorRoughMap,
    corridorWallMap,
    ceilingMap,
  };
  return _texCache;
}

const _plaqueMatCache = new Map();

/**
 * Occluded 3D CanvasTexture plaque material (replaces wall-bleeding <Html transform> overlays)
 * @param {string} text
 * @param {'room'|'floor'|'digit'} theme
 */
export function getPlaqueMaterial(text, theme = 'room') {
  const key = `${theme}:${text}`;
  if (_plaqueMatCache.has(key)) return _plaqueMatCache.get(key);

  const w = theme === 'digit' ? 128 : 256;
  const h = theme === 'digit' ? 128 : 96;
  const tex = makeCanvas(w, h, (ctx, cw, ch) => {
    if (theme === 'digit') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, cw, ch);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, cw - 8, ch - 8);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 82px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(text), cw / 2, ch / 2 + 3);
    } else if (theme === 'floor') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, cw, ch);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 5;
      ctx.strokeRect(3, 3, cw - 6, ch - 6);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 42px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(text), cw / 2, ch / 2 + 2);
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, cw, ch);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 46px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(text), cw / 2, ch / 2 + 2);
    }
  }, { repeat: [1, 1], srgb: true });

  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;

  const mat = new THREE.MeshBasicMaterial({ map: tex });
  _plaqueMatCache.set(key, mat);
  return mat;
}
