'use client';

/**
 * PlayerCharacterModel.jsx  —  HD procedural humanoid for React Three Fiber
 *
 * Drop-in replacement: same props as before (+ yOffset, gaitSpeed). Front = +Z.
 * Height = 1.75 m, feet at local y = 0 (before yOffset).
 *
 * What changed vs. the old version
 *  - Geometry/materials/textures are built ONCE and shared (old code rebuilt every render
 *    and re-declared components inside render, which remounted every mesh each frame).
 *  - Animation runs in useFrame on joint refs (no React re-render per frame), with damping.
 *  - Real proportions (7.5 heads), lathe-based tapered limbs, sculpted head, eye sockets,
 *    eyelids that blink, ears, nose, lips, brows.
 *  - 3-segment fingers + thumb, nails, watch with face, belt + buckle + loops, trouser
 *    pockets/fly/creases, rolled sleeves, collar, buttons, derby-style shoes.
 *  - Procedural PBR detail: skin pores (bump) + colour variation, fabric weave, wool twill,
 *    leather grain, physical skin (sheen), clear-coated eyes and shoes.
 *
 * For best results the scene needs: <Environment preset="city" /> (or any HDR),
 * ACESFilmic tone mapping, and shadows enabled on the Canvas + your light.
 */
import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

const TAU = Math.PI * 2;
const MU = THREE.MathUtils;

/* ------------------------------------------------------------------ */
/* Procedural textures                                                 */
/* ------------------------------------------------------------------ */
function mulberry(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeTex(size, draw, { srgb = false, repeat = [1, 1] } = {}) {
  // React Three Fiber apps may be server-rendered (for example, by Next.js).
  // A tiny neutral DataTexture prevents `document is not defined` during SSR.
  // The browser bundle creates the full procedural CanvasTexture during hydration.
  if (typeof document === 'undefined') {
    const data = new Uint8Array([128, 128, 128, 255]);
    const texture = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat[0], repeat[1]);
    texture.needsUpdate = true;
    if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');

  if (!context) {
    const data = new Uint8Array([128, 128, 128, 255]);
    const texture = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat[0], repeat[1]);
    texture.needsUpdate = true;
    if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  draw(context, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.anisotropy = 8;
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function noiseFill(ctx, s, seed, base, amp) {
  const r = mulberry(seed);
  const img = ctx.getImageData(0, 0, s, s);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = base + (r() - 0.5) * amp;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

let _A = null;
const _variantCache = new Map();

function assets(
  shirtColor = '#16233a',
  pantsColor = '#b4bbc4',
  skinColorHex = '#d8a98a',
  hairColorHex = '#1b1816',
  glassesType = 'none',
  lanyardColorHex = null,
) {
  if (!_A) {
    // 1. High-frequency skin micro-pore bump & subtle oiliness roughness map
    const skinBump = makeTex(512, (ctx, s) => {
      noiseFill(ctx, s, 11, 128, 20);
      const r = mulberry(12);
      for (let i = 0; i < 4200; i++) {
        ctx.fillStyle = `rgba(38,32,30,${0.12 + r() * 0.22})`;
        ctx.beginPath();
        ctx.arc(r() * s, r() * s, 0.4 + r() * 0.85, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(75,65,60,0.08)';
      ctx.lineWidth = 0.9;
      for (let i = 0; i < 220; i++) {
        const x = r() * s, y = r() * s, a = r() * TAU, l = 4 + r() * 14;
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
      }
    }, { repeat: [6, 6] });

    const skinRough = makeTex(256, (ctx, s) => {
      noiseFill(ctx, s, 15, 138, 22); // ~0.54 natural skin roughness (never glossy plastic)
      const r = mulberry(16);
      for (let i = 0; i < 140; i++) {
        const x = r() * s, y = r() * s, rad = 14 + r() * 34;
        const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, r() < 0.5 ? 'rgba(115,115,115,0.22)' : 'rgba(165,165,165,0.22)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
    });

    // Organic epidermal color map with blood-flow warmth & cool undertones
    const skinColorTex = makeTex(512, (ctx, s) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, s, s);
      const r = mulberry(21);
      for (let i = 0; i < 220; i++) {
        const x = r() * s, y = r() * s, rad = 16 + r() * 56;
        const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
        const tint = r();
        g.addColorStop(0, tint < 0.45 ? 'rgba(220,162,145,0.13)' : tint < 0.8 ? 'rgba(250,234,216,0.12)' : 'rgba(182,165,156,0.08)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      // Ultra-fine capillary/freckle micro-variation
      for (let i = 0; i < 600; i++) {
        ctx.fillStyle = `rgba(170,120,102,${0.03 + r() * 0.05})`;
        ctx.beginPath();
        ctx.arc(r() * s, r() * s, 0.7 + r() * 1.4, 0, TAU);
        ctx.fill();
      }
    }, { srgb: true });

    // Dedicated UV-mapped facial complexion (warm nose/cheeks, soft eye socket AO, light jaw stubble shadow)
    const faceSkinTex = makeTex(512, (ctx, s) => {
      ctx.fillStyle = '#fcf8f5';
      ctx.fillRect(0, 0, s, s);
      const r = mulberry(29);
      for (let i = 0; i < 160; i++) {
        const x = r() * s, y = r() * s, rad = 18 + r() * 48;
        const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, r() < 0.5 ? 'rgba(225,172,154,0.12)' : 'rgba(248,236,222,0.10)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      // Note: SphereGeometry UV places front (+Z, phi=0) at u = 0.25 and back (-Z) at u = 0.75
      const uFront = s * 0.25;
      // Warm blush across cheekbones & nose bridge
      const cheekGlow = (cx, cy, rx, ry, col) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / rx);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
        ctx.restore();
      };
      cheekGlow(uFront - 42, s * 0.48, 36, 22, 'rgba(222,148,136,0.20)');
      cheekGlow(uFront + 42, s * 0.48, 36, 22, 'rgba(222,148,136,0.20)');
      cheekGlow(uFront, s * 0.47, 18, 28, 'rgba(225,158,144,0.16)');
      // Subtle under-eye & orbital AO shading
      cheekGlow(uFront - 32, s * 0.43, 24, 15, 'rgba(135,105,100,0.13)');
      cheekGlow(uFront + 32, s * 0.43, 24, 15, 'rgba(135,105,100,0.13)');
      // Light clean-shaven jawline stubble shadow along lower face (v = 0.62..0.85)
      const jawGrad = ctx.createLinearGradient(0, s * 0.58, 0, s * 0.86);
      jawGrad.addColorStop(0, 'rgba(72,72,80,0)');
      jawGrad.addColorStop(0.5, 'rgba(72,72,80,0.08)');
      jawGrad.addColorStop(1, 'rgba(72,72,80,0)');
      ctx.fillStyle = jawGrad;
      ctx.fillRect(uFront - 72, s * 0.58, 144, s * 0.28);
    }, { srgb: true });

    // 2. Navy cotton shirt poplin weave bump + subtle seam/heather color variation
    const weave = makeTex(256, (ctx, s) => {
      noiseFill(ctx, s, 31, 128, 14);
      const p = 3;
      for (let y = 0; y < s; y += p) for (let x = 0; x < s; x += p) {
        ctx.fillStyle = ((x + y) / p) % 2 === 0 ? 'rgba(255,255,255,0.20)' : 'rgba(0,0,0,0.20)';
        ctx.fillRect(x, y, p, p);
      }
    }, { repeat: [14, 14] });

    const shirtToneTex = makeTex(256, (ctx, s) => {
      ctx.fillStyle = '#f8f9fc';
      ctx.fillRect(0, 0, s, s);
      const r = mulberry(33);
      for (let i = 0; i < 1800; i++) {
        ctx.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(8,14,26,0.045)';
        ctx.fillRect(r() * s, r() * s, 2 + r() * 3, 2);
      }
    }, { srgb: true, repeat: [4, 4] });

    // 3. Tailored light-grey trousers wool-twill bump + subtle fabric slub texture
    const twill = makeTex(256, (ctx, s) => {
      noiseFill(ctx, s, 41, 128, 20);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.4;
      for (let i = -s; i < s * 2; i += 4) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + s, s); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.10)';
      for (let i = -s; i < s * 2; i += 8) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + s, s); ctx.stroke();
      }
    }, { repeat: [10, 10] });

    const pantsToneTex = makeTex(256, (ctx, s) => {
      ctx.fillStyle = '#fafbfc';
      ctx.fillRect(0, 0, s, s);
      const r = mulberry(45);
      for (let i = 0; i < 2400; i++) {
        ctx.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(30,36,44,0.04)';
        ctx.fillRect(r() * s, r() * s, 2, 3);
      }
    }, { srgb: true, repeat: [4, 6] });

    // 4. Full-grain black leather belt & shoe upper grain
    const grain = makeTex(256, (ctx, s) => {
      noiseFill(ctx, s, 51, 128, 28);
      const r = mulberry(52);
      for (let i = 0; i < 1200; i++) {
        ctx.fillStyle = 'rgba(0,0,0,0.24)';
        ctx.beginPath();
        ctx.arc(r() * s, r() * s, 0.7 + r() * 1.3, 0, TAU);
        ctx.fill();
      }
    }, { repeat: [6, 6] });

    // 5. Realistic radial iris texture with limbal ring, collarette & crypt fibers
    const irisTex = makeTex(256, (ctx, s) => {
      const g = ctx.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0.0, '#020203');
      g.addColorStop(0.28, '#040406');
      g.addColorStop(0.36, '#382a20'); // warm hazel inner collarette
      g.addColorStop(0.55, '#465e70'); // natural dark steel-slate iris
      g.addColorStop(0.84, '#2a3c4a');
      g.addColorStop(0.94, '#141e26'); // dark limbal ring
      g.addColorStop(1.0, '#0a0e12');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      const r = mulberry(61);
      for (let i = 0; i < 340; i++) {
        ctx.strokeStyle = r() < 0.5 ? 'rgba(220,210,190,0.14)' : 'rgba(0,0,0,0.18)';
        const x = r() * s;
        ctx.beginPath(); ctx.moveTo(x, s * 0.34); ctx.lineTo(x + (r() - 0.5) * 4, s * 0.94); ctx.stroke();
      }
    }, { srgb: true });

    // 6. Directional hair strand bump + subtle natural strand highlights
    const hairBump = makeTex(256, (ctx, s) => {
      noiseFill(ctx, s, 71, 128, 28);
      const r = mulberry(72);
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 950; i++) {
        const x = r() * s;
        ctx.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.32)';
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + (r() - 0.5) * 10, s);
        ctx.stroke();
      }
    }, { repeat: [5, 5] });

    const hairToneTex = makeTex(256, (ctx, s) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, s, s);
      const r = mulberry(76);
      for (let i = 0; i < 1100; i++) {
        const x = r() * s;
        ctx.strokeStyle = r() < 0.45 ? 'rgba(185,175,165,0.18)' : 'rgba(0,0,0,0.22)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + (r() - 0.5) * 8, s);
        ctx.stroke();
      }
    }, { srgb: true, repeat: [4, 4] });

    const P = (o) => new THREE.MeshPhysicalMaterial(o);
    const S = (o) => new THREE.MeshStandardMaterial(o);

    _A = {
      _tex: { skinBump, skinRough, skinColorTex, faceSkinTex, weave, shirtToneTex, twill, pantsToneTex, hairBump, hairToneTex },
      button: P({ color: '#0a0f18', roughness: 0.24, metalness: 0.1, clearcoat: 0.75 }),
      thread: S({ color: '#1e304f', roughness: 0.85 }),
      leather: P({ color: '#141416', bumpMap: grain, bumpScale: 0.85, roughness: 0.38, metalness: 0.08, clearcoat: 0.25, clearcoatRoughness: 0.45 }),
      strap: S({ color: '#0e0e10', bumpMap: grain, bumpScale: 0.65, roughness: 0.46, side: THREE.DoubleSide }),
      metal: S({ color: '#d0d5dd', metalness: 0.94, roughness: 0.20, envMapIntensity: 1.3 }),
      watchCase: S({ color: '#272a30', metalness: 0.90, roughness: 0.26, envMapIntensity: 1.25 }),
      watchFace: S({ color: '#050608', roughness: 0.32 }),
      watchCrystal: P({ color: '#ffffff', transparent: true, opacity: 0.18, roughness: 0.05, clearcoat: 1, envMapIntensity: 1.5, depthWrite: false }),
      watchMark: S({ color: '#ebedf0', roughness: 0.35 }),
      shoe: P({
        color: '#161619', bumpMap: grain, bumpScale: 0.65, roughness: 0.30,
        metalness: 0.06, clearcoat: 0.55, clearcoatRoughness: 0.32, envMapIntensity: 1.15,
      }),
      shoeCap: P({ color: '#1b1b20', bumpMap: grain, bumpScale: 0.45, roughness: 0.26, clearcoat: 0.65, clearcoatRoughness: 0.28 }),
      shoeCollar: S({ color: '#202126', roughness: 0.78 }),
      sole: S({ color: '#0d0d0f', roughness: 0.82 }),
      sock: S({ color: '#151a24', roughness: 0.88 }),
      dark: S({ color: '#0c0c0e', roughness: 0.52 }),
      brow: S({ color: '#1f1713', roughness: 0.92 }),
      lip: P({ color: '#a86259', roughness: 0.46, clearcoat: 0.16, clearcoatRoughness: 0.55 }),
      mouthLine: S({ color: '#58302c', roughness: 0.82 }),
      nail: P({ color: '#e2b7a4', roughness: 0.32, clearcoat: 0.45 }),
      eyeWhite: P({ color: '#efe9e4', roughness: 0.22, clearcoat: 0.35, clearcoatRoughness: 0.2 }),
      iris: P({ map: irisTex, roughness: 0.26, clearcoat: 0.55 }),
      cornea: P({
        color: '#ffffff', roughness: 0.02, transparent: true, opacity: 0.16,
        clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.8, depthWrite: false,
      }),
    };
  }

  const key = `${shirtColor}|${pantsColor}|${skinColorHex}|${hairColorHex}|${glassesType}|${lanyardColorHex || ''}`;
  if (!_variantCache.has(key)) {
    const { skinBump, skinRough, skinColorTex, faceSkinTex, weave, shirtToneTex, twill, pantsToneTex, hairBump, hairToneTex } = _A._tex;
    const P = (o) => new THREE.MeshPhysicalMaterial(o);
    const S = (o) => new THREE.MeshStandardMaterial(o);
    const baseSkin = new THREE.Color(skinColorHex);
    const baseShirt = new THREE.Color(shirtColor);
    const basePants = new THREE.Color(pantsColor);
    const hairTint = new THREE.Color(hairColorHex);
    const glassesTint = glassesType === 'gold' ? '#d4af37' : glassesType === 'round' ? '#3f3f46' : '#111827';
    _variantCache.set(key, {
      ..._A,
      skin: P({
        color: baseSkin,
        map: skinColorTex, bumpMap: skinBump, bumpScale: 0.85, roughnessMap: skinRough, roughness: 0.58,
        sheen: 0.55, sheenRoughness: 0.55, sheenColor: new THREE.Color('#ff9d88'),
        clearcoat: 0.04, clearcoatRoughness: 0.65,
      }),
      faceSkin: P({
        color: baseSkin,
        map: faceSkinTex, bumpMap: skinBump, bumpScale: 0.85, roughnessMap: skinRough, roughness: 0.56,
        sheen: 0.65, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ff9c86'),
        clearcoat: 0.05, clearcoatRoughness: 0.62,
      }),
      skinDeep: S({ color: baseSkin.clone().multiplyScalar(0.76), roughness: 0.72 }),
      shirt: P({
        color: baseShirt, map: shirtToneTex, bumpMap: weave, bumpScale: 0.85, roughness: 0.82,
        sheen: 0.24, sheenRoughness: 0.78, sheenColor: baseShirt.clone().lerp(new THREE.Color('#ffffff'), 0.16),
      }),
      shirtTrim: P({
        color: baseShirt.clone().lerp(new THREE.Color('#ffffff'), 0.04),
        map: shirtToneTex, bumpMap: weave, bumpScale: 0.88, roughness: 0.76,
        sheen: 0.26, sheenRoughness: 0.75, sheenColor: baseShirt.clone().lerp(new THREE.Color('#ffffff'), 0.16),
        side: THREE.DoubleSide,
      }),
      pants: P({
        color: basePants, map: pantsToneTex, bumpMap: twill, bumpScale: 0.92, roughness: 0.91,
        sheen: 0.08, sheenRoughness: 0.88, sheenColor: basePants.clone().lerp(new THREE.Color('#ffffff'), 0.12),
      }),
      pantsDark: S({ color: basePants.clone().multiplyScalar(0.76), roughness: 0.88 }),
      hair: P({
        color: hairTint,
        map: hairToneTex,
        bumpMap: hairBump,
        bumpScale: 0.65,
        roughness: 0.58,
        sheen: 0.48,
        sheenRoughness: 0.42,
        sheenColor: hairTint.clone().lerp(new THREE.Color('#ffffff'), 0.18),
        clearcoat: 0.08,
        clearcoatRoughness: 0.52,
      }),
      brow: S({ color: hairTint.clone().multiplyScalar(0.82), roughness: 0.90 }),
      beard: S({ color: hairTint.clone().multiplyScalar(0.78), map: hairToneTex, bumpMap: hairBump, bumpScale: 0.55, roughness: 0.82 }),
      glassesFrame: S({
        color: glassesTint,
        metalness: glassesType === 'gold' ? 0.88 : 0.35,
        roughness: glassesType === 'gold' ? 0.22 : 0.38,
      }),
      glassesLens: P({
        color: '#e0f2fe',
        transparent: true,
        opacity: 0.18,
        roughness: 0.06,
        clearcoat: 1.0,
        depthWrite: false,
      }),
      lanyard: S({ color: lanyardColorHex || '#0284c7', roughness: 0.72 }),
      idCard: S({ color: '#f8fafc', roughness: 0.32 }),
    });
  }
  return _variantCache.get(key);
}

/* ------------------------------------------------------------------ */
/* Procedural geometry                                                 */
/* ------------------------------------------------------------------ */
function makeProfile(pts) {
  const s = [...pts].sort((a, b) => a[1] - b[1]);
  return (y) => {
    if (y <= s[0][1]) return s[0][0];
    for (let i = 0; i < s.length - 1; i++) {
      if (y <= s[i + 1][1]) {
        const t = (y - s[i][1]) / (s[i + 1][1] - s[i][1]);
        return MU.lerp(s[i][0], s[i + 1][0], t);
      }
    }
    return s[s.length - 1][0];
  };
}

/** Smooth tapered lathe. points = [[radius, y], ...] (any order). */
function makeLathe(points, { seg = 56, n = 48, sx = 1, sz = 1, displace, seamBack = false } = {}) {
  const pts = [...points].sort((a, b) => a[1] - b[1]).map((p) => new THREE.Vector2(p[0], p[1]));
  const sm = new THREE.SplineCurve(pts).getPoints(n);
  const g = new THREE.LatheGeometry(sm, seg);
  const pos = g.attributes.position;
  if (displace) {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const r = Math.hypot(x, z);
      if (r < 1e-5) continue;
      const d = displace(Math.atan2(x, z), y, r);
      pos.setX(i, x + (x / r) * d);
      pos.setZ(i, z + (z / r) * d);
    }
  }
  g.scale(sx, 1, sz);
  g.computeVertexNormals();
  // weld the seam normals
  const L = sm.length;
  const nr = g.attributes.normal;
  for (let j = 0; j < L; j++) {
    const a = j, b = seg * L + j;
    const x = nr.getX(a) + nr.getX(b), y = nr.getY(a) + nr.getY(b), z = nr.getZ(a) + nr.getZ(b);
    const l = Math.hypot(x, y, z) || 1;
    nr.setXYZ(a, x / l, y / l, z / l);
    nr.setXYZ(b, x / l, y / l, z / l);
  }
  if (seamBack) g.rotateY(Math.PI);
  return g;
}

const TORSO_PTS = [
  [0.144, -0.05], [0.142, 0.00], [0.148, 0.08], [0.162, 0.18], [0.174, 0.28],
  [0.180, 0.342], [0.164, 0.386], [0.114, 0.422], [0.060, 0.456],
];
const HIPS_PTS = [
  [0.148, 0.135], [0.151, 0.10], [0.161, 0.04], [0.164, -0.02], [0.150, -0.08], [0.118, -0.125],
];
const TZ = 0.68; // torso depth ratio
const HZ = 0.72; // hips depth ratio
const torsoR = makeProfile(TORSO_PTS);
const hipsR = makeProfile(HIPS_PTS);

function buildHead() {
  const g = new THREE.SphereGeometry(1, 112, 84);
  const pos = g.attributes.position;
  const rx = 0.077, ry = 0.105, rz = 0.092;
  const G = (v, c, w) => Math.exp(-(((v - c) / w) ** 2));
  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i), uy = pos.getY(i), uz = pos.getZ(i);
    let x = ux * rx, y = uy * ry, z = uz * rz;
    const front = Math.max(0, uz);
    const frontSmooth = MU.smoothstep(uz, -0.05, 0.35);

    // Anatomical mandible jaw taper + defined gonial angle + occiput cranium back
    const jaw = MU.smoothstep(-uy, 0.08, 0.96);
    const gonionFlare = G(uy, -0.52, 0.16) * G(Math.abs(ux), 0.72, 0.18) * frontSmooth;
    x *= 1 - 0.28 * jaw + 0.045 * gonionFlare;
    z += 0.0075 * jaw * front;
    if (uz < 0) z *= 1.04;

    // Frontal bone + supraorbital brow ridge + subtle glabella
    z += 0.0085 * G(uy, 0.31, 0.11) * (0.4 + 0.6 * G(ux, 0, 0.55)) * front * front;
    // Nasal bridge ridge projecting forward down center
    const bridge = G(ux, 0, 0.11) * MU.smoothstep(uy, -0.30, -0.02) * MU.smoothstep(-uy, -0.26, 0.26);
    z += 0.0065 * bridge * front;

    // Eye sockets, zygomatic cheekbones, temples, & nasolabial crease
    for (const s of [-1, 1]) {
      const eyeY = s > 0 ? 0.15 : 0.138;
      const d = ((ux - s * 0.43) / 0.165) ** 2 + ((uy - eyeY) / 0.145) ** 2;
      z -= 0.0082 * Math.exp(-d) * front;

      // Zygomatic arch / cheekbone prominence
      const cb = G(ux, s * 0.59, 0.24) * G(uy, -0.18, 0.19) * front;
      x += s * 0.0038 * cb;
      z += 0.0052 * cb;

      // Subtle temple hollowing
      const tp = G(ux, s * 0.84, 0.14) * G(uy, 0.26, 0.20);
      x -= s * 0.0036 * tp;

      // Nasolabial soft fold
      const nl = G(ux - s * (0.14 + (-uy - 0.26) * 0.26), 0, 0.055) * G(uy, -0.39, 0.14) * front;
      z -= 0.0018 * nl;
    }

    // Philtrum + sculpted lip volume + labiomental sulcus + natural chin point
    z -= 0.0018 * G(ux, 0, 0.05) * G(uy, -0.45, 0.06) * front;
    z += 0.0028 * G(uy, -0.52, 0.045) * G(ux, 0, 0.19) * front;
    z -= 0.0042 * G(uy, -0.68, 0.055) * G(ux, 0, 0.22) * front;
    z += 0.0072 * G(uy, -0.88, 0.13) * G(ux, 0, 0.27) * front;

    // Subtle organic asymmetry (left/right realism)
    x += 0.0011 * Math.sin(uy * 4.0 + 1.0);
    y += 0.0007 * ux;

    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

function buildHairCap() {
  const g = new THREE.SphereGeometry(1, 88, 66);
  const pos = g.attributes.position;
  const rx = 0.077, ry = 0.105, rz = 0.092;
  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i), uy = pos.getY(i), uz = pos.getZ(i);
    let x = ux * rx, y = uy * ry, z = uz * rz;
    const front = Math.max(0, uz);
    const jaw = MU.smoothstep(-uy, 0.08, 0.96);
    x *= 1 - 0.28 * jaw;
    z += 0.0075 * jaw * front;
    if (uz < 0) z *= 1.04;
    for (const s of [-1, 1]) {
      const tp = Math.exp(-((((ux - s * 0.84) / 0.14) ** 2) + (((uy - 0.26) / 0.20) ** 2)));
      x -= s * 0.0036 * tp;
    }

    // Natural M-contoured hairline across forehead, temporal peaks, ear arch, & tapered nape
    const templePeak = 0.055 * Math.exp(-(((Math.abs(ux) - 0.56) / 0.18) ** 2));
    const frontHairline = 0.43 + 0.08 * (ux * ux) + templePeak - 0.035 * Math.exp(-((ux / 0.24) ** 2));
    const backNapeLine = -0.32;
    const sideLine = 0.15;
    const earCut = 0.12 * Math.exp(-(((uy - 0.02) / 0.18) ** 2) - (((Math.abs(ux) - 0.92) / 0.16) ** 2));
    const sideBlend = MU.smoothstep(Math.abs(ux), 0.48, 0.88);
    const minY = uz > 0.14
      ? frontHairline
      : MU.lerp(backNapeLine, sideLine + earCut, sideBlend * (1 - MU.smoothstep(-uz, 0.18, 0.72)));

    // Longer, feathered fade zone so hair transitions organically without a shelf
    const cov = MU.smoothstep(uy, minY - 0.055, minY + 0.16);
    // Natural left-parted side sweep & crown tuft volume
    const partGroove = -0.0024 * Math.exp(-(((ux + 0.34 - uz * 0.10) / 0.09) ** 2)) * MU.smoothstep(uy, 0.35, 0.92);
    const crownSweep = 0.0145 * Math.exp(-(((uy - 0.66) / 0.26) ** 2) - (((uz - 0.44) / 0.38) ** 2)) * MU.smoothstep(ux, -0.45, 0.35);
    const strandGrooves = 0.0022 * Math.sin((ux + 0.35 * uy) * 26 + uz * 11) + 0.0012 * Math.cos(ux * 42 - uy * 14);
    const thickness = cov > 0.01
      ? cov * (
          0.0042
          + 0.0095 * MU.smoothstep(uy, 0.32, 0.96)
          + crownSweep
          + partGroove
          + strandGrooves
        ) - (1 - cov) * 0.0045
      : -0.0055;

    x += ux * thickness;
    y += uy * thickness;
    z += uz * thickness;
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

/** Shared helper merging tapered QuadraticBezier hair lock tubes into a single BufferGeometry */
function mergeTubeSpecs(specs, { segs = 10, radial = 7, flatRatio = 0.55 } = {}) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let vertOffset = 0;

  for (const sp of specs) {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(...sp.p0),
      new THREE.Vector3(...sp.p1),
      new THREE.Vector3(...sp.p2),
    );
    const tube = new THREE.TubeGeometry(curve, segs, sp.r, radial, false);
    const tp = tube.attributes.position;
    const tn = tube.attributes.normal;
    const tuv = tube.attributes.uv;
    const tmp = new THREE.Vector3();
    for (let i = 0; i < tp.count; i++) {
      const u = tuv.getX(i);
      const v = tuv.getY(i);
      const center = curve.getPointAt(u);
      tmp.fromBufferAttribute(tp, i).sub(center);
      const taper = Math.sin(MU.clamp(u, 0.02, 0.98) * Math.PI);
      const flat = flatRatio + (1 - flatRatio) * Math.abs(Math.sin(v * TAU));
      tmp.multiplyScalar(taper * flat);
      tmp.add(center);
      positions.push(tmp.x, tmp.y, tmp.z);
      normals.push(tn.getX(i), tn.getY(i), tn.getZ(i));
      uvs.push(u, v);
    }
    const ti = tube.index;
    for (let i = 0; i < ti.count; i++) {
      indices.push(ti.getX(i) + vertOffset);
    }
    vertOffset += tp.count;
    tube.dispose();
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** Procedural tapered swept hair locks breaking up the cap silhouette from every angle */
function buildHairStrands() {
  return mergeTubeSpecs([
    { p0: [-0.028, 0.084, 0.056], p1: [0.006, 0.098, 0.068], p2: [0.046, 0.082, 0.058], r: 0.0082 },
    { p0: [-0.014, 0.072, 0.068], p1: [0.018, 0.088, 0.076], p2: [0.054, 0.071, 0.064], r: 0.0074 },
    { p0: [-0.036, 0.096, 0.034], p1: [0.002, 0.112, 0.046], p2: [0.048, 0.096, 0.038], r: 0.0090 },
    { p0: [-0.044, 0.076, 0.048], p1: [-0.028, 0.068, 0.066], p2: [-0.005, 0.058, 0.074], r: 0.0062 },
    { p0: [-0.020, 0.106, 0.012], p1: [0.018, 0.117, 0.016], p2: [0.056, 0.098, 0.008], r: 0.0088 },
    { p0: [-0.032, 0.108, -0.018], p1: [0.008, 0.114, -0.026], p2: [0.048, 0.095, -0.034], r: 0.0085 },
    { p0: [-0.048, 0.088, -0.044], p1: [-0.018, 0.092, -0.068], p2: [0.016, 0.078, -0.078], r: 0.0080 },
    { p0: [0.010, 0.090, -0.060], p1: [0.038, 0.082, -0.068], p2: [0.062, 0.062, -0.056], r: 0.0075 },
    { p0: [-0.056, 0.066, -0.052], p1: [-0.042, 0.042, -0.078], p2: [-0.020, 0.014, -0.088], r: 0.0068 },
    { p0: [-0.010, 0.072, -0.078], p1: [0.005, 0.040, -0.092], p2: [0.014, 0.006, -0.092], r: 0.0072 },
    { p0: [0.040, 0.068, -0.064], p1: [0.044, 0.038, -0.080], p2: [0.036, 0.008, -0.086], r: 0.0068 },
    { p0: [-0.068, 0.056, 0.034], p1: [-0.078, 0.034, 0.018], p2: [-0.078, 0.014, -0.004], r: 0.0060 },
    { p0: [0.068, 0.056, 0.034], p1: [0.078, 0.034, 0.018], p2: [0.078, 0.014, -0.004], r: 0.0060 },
    { p0: [-0.062, 0.072, 0.002], p1: [-0.076, 0.046, -0.020], p2: [-0.074, 0.020, -0.042], r: 0.0064 },
    { p0: [0.062, 0.072, 0.002], p1: [0.076, 0.046, -0.020], p2: [0.074, 0.020, -0.042], r: 0.0064 },
  ]);
}

function buildHairStyleVariant(style) {
  if (style === 'buzz') {
    // Minimal close-cropped micro tufts along hairline
    return mergeTubeSpecs([
      { p0: [-0.035, 0.086, 0.038], p1: [0, 0.098, 0.036], p2: [0.035, 0.086, 0.038], r: 0.0045 },
    ]);
  }
  if (style === 'parted') {
    return mergeTubeSpecs([
      { p0: [-0.032, 0.080, 0.054], p1: [-0.052, 0.072, 0.048], p2: [-0.064, 0.054, 0.030], r: 0.0075 },
      { p0: [-0.024, 0.086, 0.050], p1: [0.016, 0.096, 0.058], p2: [0.056, 0.076, 0.046], r: 0.0085 },
      { p0: [-0.022, 0.098, 0.022], p1: [0.022, 0.106, 0.028], p2: [0.062, 0.086, 0.018], r: 0.0085 },
      { p0: [-0.020, 0.104, -0.012], p1: [0.020, 0.108, -0.016], p2: [0.058, 0.086, -0.026], r: 0.0082 },
      { p0: [-0.042, 0.080, -0.048], p1: [0, 0.084, -0.074], p2: [0.042, 0.074, -0.058], r: 0.0076 },
    ]);
  }
  if (style === 'curly') {
    const curls = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const rad = 0.025 + (i % 3) * 0.018;
      const cx = Math.cos(a) * rad * 0.88;
      const cz = Math.sin(a) * rad - 0.004;
      const cy = 0.088 + 0.024 * (1 - rad / 0.072);
      curls.push({
        p0: [cx - 0.012, cy - 0.004, cz + 0.008],
        p1: [cx, cy + 0.020, cz],
        p2: [cx + 0.012, cy - 0.002, cz - 0.008],
        r: 0.0105,
      });
    }
    return mergeTubeSpecs(curls, { segs: 8, radial: 6, flatRatio: 0.82 });
  }
  if (style === 'spiky') {
    const spikes = [];
    for (let i = 0; i < 13; i++) {
      const rx = ((i % 4) - 1.5) * 0.022;
      const rz = (Math.floor(i / 4) - 1.2) * 0.026 + 0.01;
      const baseY = 0.082 + 0.018 * (1 - Math.abs(rx) * 10);
      spikes.push({
        p0: [rx, baseY, rz],
        p1: [rx * 1.15, baseY + 0.024, rz + 0.010],
        p2: [rx * 1.25, baseY + 0.036, rz + 0.018],
        r: 0.0082,
      });
    }
    return mergeTubeSpecs(spikes, { segs: 7, radial: 6, flatRatio: 0.7 });
  }
  // 'wavy' (longer textured fringe & fuller side/nape)
  return mergeTubeSpecs([
    { p0: [-0.048, 0.074, 0.056], p1: [-0.014, 0.068, 0.078], p2: [0.028, 0.056, 0.076], r: 0.0092 },
    { p0: [-0.018, 0.086, 0.054], p1: [0.022, 0.078, 0.072], p2: [0.058, 0.060, 0.058], r: 0.0088 },
    { p0: [-0.046, 0.098, 0.026], p1: [0, 0.114, 0.034], p2: [0.048, 0.092, 0.024], r: 0.0096 },
    { p0: [-0.048, 0.104, -0.018], p1: [0, 0.114, -0.028], p2: [0.048, 0.090, -0.036], r: 0.0094 },
    { p0: [-0.058, 0.076, -0.046], p1: [-0.034, 0.034, -0.086], p2: [-0.010, -0.004, -0.094], r: 0.0082 },
    { p0: [0.058, 0.076, -0.046], p1: [0.034, 0.034, -0.086], p2: [0.010, -0.004, -0.094], r: 0.0082 },
    { p0: [-0.072, 0.056, 0.030], p1: [-0.082, 0.028, 0.010], p2: [-0.080, 0.002, -0.016], r: 0.0074 },
    { p0: [0.072, 0.056, 0.030], p1: [0.082, 0.028, 0.010], p2: [0.080, 0.002, -0.016], r: 0.0074 },
  ]);
}

function buildSole() {
  const sh = new THREE.Shape();
  sh.moveTo(-0.032, 0.066);
  sh.bezierCurveTo(-0.045, 0.0, -0.050, -0.08, -0.047, -0.145);
  sh.bezierCurveTo(-0.044, -0.195, -0.018, -0.222, 0, -0.222);
  sh.bezierCurveTo(0.018, -0.222, 0.044, -0.195, 0.047, -0.145);
  sh.bezierCurveTo(0.050, -0.08, 0.045, 0.0, 0.032, 0.066);
  sh.bezierCurveTo(0.025, 0.086, -0.025, 0.086, -0.032, 0.066);
  const g = new THREE.ExtrudeGeometry(sh, {
    depth: 0.019, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.0022,
    bevelSegments: 2, curveSegments: 28,
  });
  g.rotateX(-Math.PI / 2); // shape +y -> -z (toe = +z), depth -> up
  g.translate(0, 0.002, 0);
  return g;
}

/** Sculpted single-piece Derby upper shoe last with tapered almond toe & carved ankle throat */
function buildShoeUpper() {
  const g = new THREE.SphereGeometry(1, 36, 26);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i), uy = pos.getY(i), uz = pos.getZ(i);
    // z range: heel -0.066 .. toe +0.220
    const zNorm = (uz + 1) * 0.5; // 0 heel .. 1 toe
    const widthCurve = zNorm < 0.35
      ? MU.lerp(0.034, 0.045, zNorm / 0.35)
      : zNorm < 0.72
        ? 0.045
        : MU.lerp(0.045, 0.022, (zNorm - 0.72) / 0.28);
    // Instep height drops smoothly toward almond toe box
    const topH = zNorm < 0.38
      ? 0.072
      : MU.lerp(0.072, 0.030, Math.pow((zNorm - 0.38) / 0.62, 0.82));
    let x = ux * widthCurve;
    let z = -0.062 + zNorm * 0.280;
    let y = uy > 0 ? 0.020 + uy * (topH - 0.020) : 0.020 + uy * 0.004;
    // Flat bottom resting neatly on sole welt
    if (uy < -0.15) y = 0.017;
    // Carve ankle collar dip & tongue saddle
    if (uy > 0.35 && zNorm > 0.14 && zNorm < 0.52) {
      const collarDip = Math.exp(-(((zNorm - 0.27) / 0.11) ** 2));
      y -= collarDip * 0.016 * uy;
    }
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

let _G = null;
const _memo = new Map();
function memo(key, fn) {
  if (!_memo.has(key)) _memo.set(key, fn());
  return _memo.get(key);
}
const capGeo = (r, l) => memo(`cap${r}_${l}`, () => new THREE.CapsuleGeometry(r, l, 8, 16));
const ringGeo = (R, t) => memo(`ring${R}_${t}`, () => new THREE.TorusGeometry(R, t, 10, 40).rotateX(Math.PI / 2));

function geos() {
  if (_G) return _G;
  const cosFront = (ang) => 0.4 + 0.6 * Math.cos(ang);
  _G = {
    unit: new THREE.SphereGeometry(1, 40, 28),
    unitBox: new THREE.BoxGeometry(1, 1, 1),
    head: buildHead(),
    hairCap: buildHairCap(),
    hairStrands: buildHairStrands(),
    hairStrandsBuzz: buildHairStyleVariant('buzz'),
    hairStrandsParted: buildHairStyleVariant('parted'),
    hairStrandsCurly: buildHairStyleVariant('curly'),
    hairStrandsSpiky: buildHairStyleVariant('spiky'),
    hairStrandsWavy: buildHairStyleVariant('wavy'),
    glassesRim: new THREE.TorusGeometry(0.016, 0.0016, 8, 22),
    glassesLens: new THREE.CircleGeometry(0.015, 20),
    torso: makeLathe(TORSO_PTS, {
      sz: TZ, seamBack: true,
      displace: (ang, y) => {
        // Because seamBack rotates +Y(PI) after displace, pre-rotation -Z (Math.cos<0) becomes final front (+Z)
        const frontFace = Math.max(0, -Math.cos(ang));
        const backFace = Math.max(0, Math.cos(ang));
        const chestBand = Math.exp(-(((y - 0.26) / 0.10) ** 2));
        const chestRelief = frontFace * chestBand * 0.0045 * (1 - Math.exp(-((Math.sin(ang) / 0.22) ** 2)));
        const spineDip = -backFace * MU.smoothstep(y, 0.04, 0.36) * 0.0065 * Math.exp(-((Math.sin(ang) / 0.18) ** 2));
        const tuckZone = MU.clamp((0.15 - y) / 0.16, 0, 1);
        const drapeFolds = tuckZone * (0.0032 * Math.sin(ang * 5 + y * 24) + 0.0014 * Math.cos(ang * 7 - y * 16));
        return chestRelief + spineDip + drapeFolds;
      },
    }),
    hips: makeLathe(HIPS_PTS, {
      sz: HZ,
      displace: (ang, y) => {
        // Anatomical gluteal curve in back + subtle central seam dip
        const back = Math.max(0, -Math.cos(ang));
        const gluteZone = Math.exp(-(((y + 0.02) / 0.085) ** 2));
        const glutePair = 0.0075 * back * gluteZone * (1 - Math.exp(-((Math.sin(ang) / 0.22) ** 2)));
        const rearSeam = -0.0045 * back * gluteZone * Math.exp(-((Math.sin(ang) / 0.14) ** 2));
        return glutePair + rearSeam;
      },
    }),
    neck: makeLathe([[0.056, -0.05], [0.050, 0.0], [0.047, 0.04], [0.046, 0.075]]),
    collarBand: makeLathe([[0.059, -0.005], [0.062, 0.015], [0.063, 0.036]], { n: 14 }),
    thigh: makeLathe(
      [[0.104, 0], [0.102, -0.06], [0.091, -0.20], [0.074, -0.35], [0.065, -0.43]],
      {
        displace: (ang, y) => {
          // Natural diagonal hip & knee tension drapes (eliminates artificial stacked sine rings)
          const hipTension = MU.clamp((y + 0.16) / 0.16, 0, 1) * 0.0024 * Math.sin(ang * 2 + y * 22);
          const kneeDrape = Math.exp(-(((y + 0.36) / 0.07) ** 2)) * 0.0026 * Math.cos(ang - 0.5) * cosFront(ang);
          return hipTension + kneeDrape;
        },
      },
    ),
    shin: makeLathe(
      [[0.065, 0], [0.061, -0.08], [0.055, -0.20], [0.051, -0.32], [0.055, -0.375]],
      {
        displace: (ang, y) => {
          const upperDrape = MU.clamp((y + 0.14) / 0.14, 0, 1) * 0.0022 * Math.sin(ang * 2 - y * 18) * cosFront(ang);
          const ankleBreak = Math.exp(-(((y + 0.34) / 0.035) ** 2)) * 0.0025 * cosFront(ang);
          return upperDrape + ankleBreak;
        },
      },
    ),
    upperArm: makeLathe(
      [[0.050, 0.004], [0.056, -0.035], [0.055, -0.12], [0.050, -0.21], [0.047, -0.28], [0.046, -0.30]],
      {
        sx: 0.94, sz: 1.04,
        displace: (ang, y) => MU.clamp((-y - 0.21) / 0.09, 0, 1) * 0.0022 * Math.sin(y * 36 + ang * 2),
      },
    ),
    forearm: makeLathe(
      [[0.046, 0.01], [0.048, -0.05], [0.045, -0.12], [0.038, -0.20], [0.033, -0.25], [0.031, -0.265]],
      { sx: 0.90, sz: 1.10 },
    ),
    sleeve: makeLathe([[0.054, 0.02], [0.056, -0.025], [0.053, -0.06]], { n: 12 }),
    belt: new THREE.CylinderGeometry(0.155, 0.155, 0.034, 60),
    strap: new THREE.CylinderGeometry(0.036, 0.036, 0.026, 40, 1, true),
    watchCase: new THREE.CylinderGeometry(0.0185, 0.0185, 0.009, 32),
    circle: new THREE.CircleGeometry(0.0165, 32),
    sockCyl: new THREE.CylinderGeometry(0.032, 0.032, 0.09, 20),
    sole: buildSole(),
    shoeUpper: buildShoeUpper(),
    eyeball: new THREE.SphereGeometry(1, 32, 24).rotateX(Math.PI / 2),
    iris: new THREE.SphereGeometry(1.004, 32, 10, 0, TAU, 0, 0.52).rotateX(Math.PI / 2),
    cornea: new THREE.SphereGeometry(1.03, 32, 24),
    lid: new THREE.SphereGeometry(1, 24, 12, 0, TAU, 0, Math.PI / 2),
    lash: new THREE.TorusGeometry(1, 0.045, 6, 32).rotateX(Math.PI / 2),
    buttonDisc: new THREE.CylinderGeometry(0.007, 0.007, 0.003, 16).rotateX(Math.PI / 2),
  };
  return _G;
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */
const M = ({ g, m, ...r }) => <mesh geometry={g} material={m} castShadow receiveShadow {...r} />;
const E = ({ p = [0, 0, 0], s = [1, 1, 1], rot = [0, 0, 0], m, ...r }) => (
  <mesh geometry={geos().unit} material={m} position={p} scale={s} rotation={rot} castShadow receiveShadow {...r} />
);

/** Thin strip following a lathe front profile (placket, fly...). ys descending. */
function FrontStrip({ prof, zs, ys, w, t, m, x = 0 }) {
  const G = geos();
  return ys.slice(0, -1).map((y0, i) => {
    const y1 = ys[i + 1];
    const z0 = zs * prof(y0) + t / 2 + 0.002;
    const z1 = zs * prof(y1) + t / 2 + 0.002;
    const dy = y0 - y1;
    const ang = Math.atan2(z0 - z1, dy);
    return (
      <M
        key={i} g={G.unitBox} m={m}
        position={[x, (y0 + y1) / 2, (z0 + z1) / 2]}
        rotation={[ang, 0, 0]}
        scale={[w, Math.hypot(dy, z0 - z1) + 0.002, t]}
      />
    );
  });
}

/* ------------------------------------------------------------------ */
/* Hand / fingers                                                      */
/* ------------------------------------------------------------------ */
function Finger({ pos, rot = [0, 0, 0], m, len, r, curl, A }) {
  return (
    <group position={pos} rotation={rot}>
      <group rotation={[0, 0, m * curl[0]]}>
        <M g={capGeo(r, len[0])} m={A.skin} position={[0, -len[0] / 2, 0]} />
        <group position={[0, -len[0], 0]} rotation={[0, 0, m * curl[1]]}>
          <M g={capGeo(r * 0.93, len[1])} m={A.skin} position={[0, -len[1] / 2, 0]} />
          <group position={[0, -len[1], 0]} rotation={[0, 0, m * curl[2]]}>
            <M g={capGeo(r * 0.86, len[2])} m={A.skin} position={[0, -len[2] / 2, 0]} />
            <E
              m={A.nail} p={[-m * r * 0.8, -len[2] * 0.5, 0]}
              s={[0.0012, len[2] * 0.4, r * 0.6]}
            />
          </group>
        </group>
      </group>
    </group>
  );
}
const FINGERS = [
  { z: 0.027, len: [0.038, 0.023, 0.019], r: 0.0088, curl: [0.22, 0.35, 0.25] },
  { z: 0.009, len: [0.042, 0.026, 0.021], r: 0.0092, curl: [0.30, 0.42, 0.30] },
  { z: -0.009, len: [0.039, 0.024, 0.020], r: 0.0086, curl: [0.38, 0.50, 0.32] },
  { z: -0.026, len: [0.031, 0.018, 0.016], r: 0.0076, curl: [0.45, 0.55, 0.35] },
];

/** m = medial direction (+1 => palm faces +x). Wrist is the group origin. */
function Hand({ m, A }) {
  return (
    <group>
      {/* Sculpted palm metacarpal arch + knuckle bridge + thenar & hypothenar pads */}
      <E p={[0, -0.050, 0.002]} s={[0.017, 0.050, 0.038]} m={A.skin} />
      <E p={[0, -0.088, 0.002]} s={[0.014, 0.015, 0.037]} m={A.skin} />
      <E p={[m * 0.006, -0.034, 0.025]} s={[0.016, 0.032, 0.021]} rot={[0.15, 0, m * 0.1]} m={A.skin} />
      <E p={[m * 0.004, -0.052, -0.024]} s={[0.014, 0.038, 0.016]} m={A.skin} />
      {FINGERS.map((f, i) => (
        <React.Fragment key={i}>
          {/* Subtle dorsal knuckle ridge */}
          <E p={[-m * 0.005, -0.095, f.z]} s={[0.007, 0.008, f.r * 0.95]} m={A.skin} />
          <Finger m={m} A={A} pos={[0, -0.096, f.z]} len={f.len} r={f.r} curl={f.curl} />
        </React.Fragment>
      ))}
      <Finger m={m} A={A} pos={[m * 0.009, -0.030, 0.030]} rot={[-0.48, 0, m * 0.30]} len={[0.035, 0.028, 0.003]} r={0.0102} curl={[0.15, 0.30, 0.10]} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Watch                                                               */
/* ------------------------------------------------------------------ */
function Watch({ m, A }) {
  const G = geos();
  const out = -m;
  const marks = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const long = i % 3 === 0;
    marks.push(
      <M
        key={i} g={G.unitBox} m={A.watchMark}
        position={[Math.sin(a) * 0.0135, Math.cos(a) * 0.0135, 0.0004]}
        rotation={[0, 0, -a]}
        scale={[0.0016, long ? 0.006 : 0.0035, 0.0006]}
      />,
    );
  }
  const ha = 0.9, ma = -1.6;
  return (
    <group position={[0, -0.205, 0]}>
      <M g={G.strap} m={A.strap} scale={[0.88, 1, 1.08]} />
      <group position={[out * 0.0365, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <M g={G.watchCase} m={A.watchCase} />
      </group>
      <group position={[out * 0.0422, 0, 0]} rotation={[0, out * Math.PI / 2, 0]}>
        <M g={G.circle} m={A.watchFace} />
        <M g={G.circle} m={A.watchCrystal} position={[0, 0, 0.0016]} scale={1.03} />
        {marks}
        <M
          g={G.unitBox} m={A.watchMark}
          position={[Math.sin(ha) * 0.0045, Math.cos(ha) * 0.0045, 0.0008]}
          rotation={[0, 0, -ha]} scale={[0.002, 0.009, 0.0006]}
        />
        <M
          g={G.unitBox} m={A.watchMark}
          position={[Math.sin(ma) * 0.0065, Math.cos(ma) * 0.0065, 0.001]}
          rotation={[0, 0, -ma]} scale={[0.0014, 0.013, 0.0006]}
        />
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Arm                                                                 */
/* ------------------------------------------------------------------ */
function Arm({ s, shRef, elRef, A }) {
  const G = geos();
  const m = -s; // medial sign
  return (
    <group ref={shRef} position={[s * 0.172, 0.342, 0.002]}>
      {/* Smooth deltoid-to-shoulder blend cap tucked seamlessly into sloped trapezius */}
      <E p={[s * -0.012, -0.014, -0.002]} s={[0.048, 0.046, 0.046]} m={A.shirt} />
      <M g={G.upperArm} m={A.shirt} />
      <M g={ringGeo(0.0475, 0.0035)} m={A.shirt} position={[0, -0.262, 0]} />
      <M g={ringGeo(0.0485, 0.0030)} m={A.shirt} position={[0, -0.282, 0]} />
      <group ref={elRef} position={[0, -0.30, 0]}>
        <E s={[0.049, 0.049, 0.049]} m={A.shirt} />
        <M g={G.forearm} m={A.skin} />
        <M g={G.sleeve} m={A.shirt} />
        <M g={ringGeo(0.0535, 0.011)} m={A.shirt} position={[0, -0.055, 0]} />
        <M g={ringGeo(0.0515, 0.009)} m={A.shirt} position={[0, -0.080, 0]} />
        {s === -1 && <Watch m={m} A={A} />}
        <group position={[0, -0.262, 0]}>
          <Hand m={m} A={A} />
        </group>
      </group>
    </group>
  );
}
/* ------------------------------------------------------------------ */
/* Shoe + Leg                                                          */
/* ------------------------------------------------------------------ */
function Shoe({ A }) {
  const G = geos();
  const vampY = (z) => MU.lerp(0.068, 0.046, MU.clamp((z - 0.025) / 0.11, 0, 1));
  return (
    <group position={[0, -0.09, 0]}>
      {/* Stacked outsole + heel block */}
      <M g={G.sole} m={A.sole} />
      <M g={G.unitBox} m={A.sole} position={[0, 0.007, -0.024]} scale={[0.066, 0.014, 0.068]} />
      {/* Sculpted Derby leather upper + reinforced toe cap + padded collar + quarter panels */}
      <M g={G.shoeUpper} m={A.shoe} />
      <E p={[0, 0.028, 0.168]} s={[0.036, 0.020, 0.048]} m={A.shoeCap} />
      <E p={[0, 0.068, -0.030]} s={[0.036, 0.014, 0.040]} m={A.shoeCollar} />
      <E p={[0, 0.060, 0.042]} s={[0.024, 0.014, 0.036]} rot={[0.38, 0, 0]} m={A.shoeCap} />
      {/* Crisscross waxed laces + metallic eyelets */}
      {[0.034, 0.056, 0.078, 0.100].map((z, idx) => {
        const y = vampY(z);
        return (
          <React.Fragment key={idx}>
            <M g={G.unitBox} m={A.dark} position={[0, y + 0.002, z]} rotation={[0, 0.28, 0]} scale={[0.030, 0.0028, 0.0042]} />
            <M g={G.unitBox} m={A.dark} position={[0, y + 0.002, z]} rotation={[0, -0.28, 0]} scale={[0.030, 0.0028, 0.0042]} />
            <E p={[-0.017, y + 0.001, z]} s={[0.0025, 0.0018, 0.0025]} m={A.metal} />
            <E p={[0.017, y + 0.001, z]} s={[0.0025, 0.0018, 0.0025]} m={A.metal} />
          </React.Fragment>
        );
      })}
    </group>
  );
}

function Leg({ s, hipRef, kneeRef, ankleRef, A }) {
  const G = geos();
  return (
    <group ref={hipRef} position={[s * 0.09, 0, 0]}>
      <M g={G.thigh} m={A.pants} />
      {/* front crease */}
      <M g={G.unitBox} m={A.pantsDark} position={[0, -0.215, 0.0795]} rotation={[0.065, 0, 0]} scale={[0.003, 0.43, 0.002]} />
      <group ref={kneeRef} position={[0, -0.43, 0]}>
        <M g={G.shin} m={A.pants} />
        <M g={G.unitBox} m={A.pantsDark} position={[0, -0.19, 0.0545]} rotation={[0.03, 0, 0]} scale={[0.003, 0.37, 0.002]} />
        <M g={G.sockCyl} m={A.sock} position={[0, -0.36, 0]} />
        <group ref={ankleRef} position={[0, -0.40, 0]}>
          <Shoe A={A} />
        </group>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Head                                                                */
/* ------------------------------------------------------------------ */
function Eye({ s, y, ballRef, lidRef, A }) {
  const G = geos();
  return (
    <group position={[s * 0.034, y, 0.072]}>
      <group ref={ballRef}>
        <M g={G.eyeball} m={A.eyeWhite} scale={0.0125} />
        <M g={G.iris} m={A.iris} scale={0.0125} />
        <M g={G.cornea} m={A.cornea} scale={0.0125} />
      </group>
      <group ref={lidRef} rotation={[-0.5, 0, 0]}>
        <M g={G.lid} m={A.skin} scale={0.0138} />
        <M g={G.lash} m={A.dark} scale={0.0138} />
      </group>
      <group rotation={[Math.PI + 0.45, 0, 0]}>
        <M g={G.lid} m={A.skin} scale={0.0136} />
      </group>
    </group>
  );
}

function Head({ R, A, hairStyle = 'quiff', glasses = 'none', facialHair = 'none' }) {
  const G = geos();
  const strandGeo =
    hairStyle === 'buzz' ? G.hairStrandsBuzz
      : hairStyle === 'parted' ? G.hairStrandsParted
        : hairStyle === 'curly' ? G.hairStrandsCurly
          : hairStyle === 'spiky' ? G.hairStrandsSpiky
            : hairStyle === 'wavy' ? G.hairStrandsWavy
              : G.hairStrands;

  return (
    <group position={[0, 0.095, 0.012]}>
      {/* Realistic UV-mapped facial skin complexion + micro-pores */}
      <M g={G.head} m={A.faceSkin} />

      {/* Layered Hair Cap + Styled Sculpted Hair Locks + Natural Sideburns */}
      <M g={G.hairCap} m={A.hair} />
      <M g={strandGeo} m={A.hair} />
      {hairStyle !== 'buzz' && [-1, 1].map((s) => (
        <React.Fragment key={`sb-${s}`}>
          <E p={[s * 0.075, 0.002, 0.019]} s={[0.0052, 0.024, 0.011]} rot={[0.08, 0, s * 0.05]} m={A.hair} />
          <E p={[s * 0.073, -0.014, 0.017]} s={[0.0036, 0.012, 0.008]} rot={[0.06, 0, s * 0.08]} m={A.hair} />
        </React.Fragment>
      ))}

      {/* Optional Eyeglasses (black rectangular, round dark rim, or gold thin rim) */}
      {glasses !== 'none' && (
        <group position={[0, 0.016, 0.0875]}>
          {/* Nose bridge */}
          <M g={G.unitBox} m={A.glassesFrame} position={[0, 0.002, 0.001]} scale={[0.016, 0.0024, 0.0024]} />
          {[-1, 1].map((s) => (
            <React.Fragment key={`gl-${s}`}>
              {glasses === 'round' ? (
                <>
                  <M g={G.glassesRim} m={A.glassesFrame} position={[s * 0.027, 0, 0]} />
                  <M g={G.glassesLens} m={A.glassesLens} position={[s * 0.027, 0, 0]} />
                </>
              ) : (
                <>
                  <M g={G.unitBox} m={A.glassesFrame} position={[s * 0.027, 0.011, 0]} scale={[0.032, 0.0028, 0.0032]} />
                  <M g={G.unitBox} m={A.glassesFrame} position={[s * 0.027, -0.011, 0]} scale={[0.032, 0.0024, 0.0032]} />
                  <M g={G.unitBox} m={A.glassesFrame} position={[s * 0.012, 0, 0]} scale={[0.0024, 0.023, 0.0032]} />
                  <M g={G.unitBox} m={A.glassesFrame} position={[s * 0.042, 0, 0]} scale={[0.0024, 0.023, 0.0032]} />
                  <M g={G.unitBox} m={A.glassesLens} position={[s * 0.027, 0, -0.001]} scale={[0.028, 0.020, 0.001]} />
                </>
              )}
              {/* Temple arm back toward ear */}
              <M g={G.unitBox} m={A.glassesFrame} position={[s * 0.060, 0.002, -0.044]} rotation={[0.06, -s * 0.24, 0]} scale={[0.0024, 0.0026, 0.092]} />
            </React.Fragment>
          ))}
        </group>
      )}

      {/* Optional Facial Hair (stubble, goatee, or full beard) */}
      {facialHair !== 'none' && (
        <group>
          {/* Moustache */}
          <E p={[-0.009, -0.042, 0.082]} s={[0.012, 0.0034, 0.0052]} rot={[0, 0, 0.14]} m={A.beard} />
          <E p={[0.009, -0.042, 0.082]} s={[0.012, 0.0034, 0.0052]} rot={[0, 0, -0.14]} m={A.beard} />
          {/* Chin beard / goatee */}
          <E p={[0, -0.081, 0.069]} s={[facialHair === 'beard' ? 0.026 : 0.018, facialHair === 'stubble' ? 0.011 : 0.017, 0.015]} rot={[0.18, 0, 0]} m={A.beard} />
          {(facialHair === 'beard' || facialHair === 'stubble') && [-1, 1].map((s) => (
            <React.Fragment key={`bd-${s}`}>
              <E
                p={[s * 0.036, -0.066, 0.048]}
                s={[facialHair === 'beard' ? 0.015 : 0.009, facialHair === 'beard' ? 0.020 : 0.014, 0.024]}
                rot={[0.18, s * 0.45, -s * 0.22]}
                m={A.beard}
              />
              <E
                p={[s * 0.056, -0.040, 0.026]}
                s={[facialHair === 'beard' ? 0.010 : 0.006, 0.024, 0.022]}
                rot={[0.12, s * 0.22, -s * 0.12]}
                m={A.beard}
              />
            </React.Fragment>
          ))}
        </group>
      )}

      <Eye s={-1} y={0.016} ballRef={R.ballL} lidRef={R.lidL} A={A} />
      <Eye s={1} y={0.016} ballRef={R.ballR} lidRef={R.lidR} A={A} />

      {[-1, 1].map((s) => (
        <React.Fragment key={s}>
          {/* 3-segment arched natural eyebrows (inner head, peak arch, tapered tail) */}
          <E p={[s * 0.022, 0.039, 0.083]} s={[0.0075, 0.0032, 0.0042]} rot={[0, -s * 0.14, -s * 0.05]} m={A.brow} />
          <E p={[s * 0.035, 0.041, 0.080]} s={[0.0085, 0.0028, 0.0040]} rot={[0, -s * 0.25, s * 0.08]} m={A.brow} />
          <E p={[s * 0.048, 0.038, 0.074]} s={[0.0070, 0.0021, 0.0034]} rot={[0, -s * 0.42, s * 0.24]} m={A.brow} />
          {/* Subtle upper eyelid crease */}
          <E p={[s * 0.034, 0.025, 0.077]} s={[0.0115, 0.0020, 0.0042]} rot={[0, -s * 0.2, s * 0.06]} m={A.skinDeep} />

          {/* Anatomical ear: outer helix rim, concha hollow, tragus, and earlobe */}
          <E p={[s * 0.080, -0.003, -0.005]} s={[0.0072, 0.027, 0.016]} rot={[0, s * 0.30, 0]} m={A.faceSkin} />
          <E p={[s * 0.0825, -0.002, -0.003]} s={[0.0032, 0.018, 0.009]} rot={[0, s * 0.30, 0]} m={A.skinDeep} />
          <E p={[s * 0.079, -0.006, 0.007]} s={[0.0042, 0.0065, 0.0048]} m={A.faceSkin} />
          <E p={[s * 0.080, -0.029, -0.001]} s={[0.0058, 0.0082, 0.0085]} m={A.faceSkin} />

          {/* Sculpted nasal wings (ala) & shaded nostrils */}
          <E p={[s * 0.0102, -0.0295, 0.0908]} s={[0.0072, 0.0072, 0.0084]} m={A.faceSkin} />
          <E p={[s * 0.0056, -0.0345, 0.0972]} s={[0.0033, 0.0021, 0.003]} m={A.dark} />
          {/* Subtle mouth corner crease */}
          <E p={[s * 0.0175, -0.058, 0.075]} s={[0.003, 0.002, 0.003]} m={A.skinDeep} />
        </React.Fragment>
      ))}

      {/* Sculpted nasal dorsum, supratip & tip */}
      <E p={[0, 0.002, 0.0875]} s={[0.0070, 0.022, 0.0088]} rot={[-0.44, 0, 0]} m={A.faceSkin} />
      <E p={[0, -0.0265, 0.0985]} s={[0.0102, 0.0092, 0.0112]} m={A.faceSkin} />

      {/* Natural Cupid's bow upper lip + fuller lower lip + relaxed subtle confident mouth line */}
      <E p={[0, -0.0510, 0.0780]} s={[0.0180, 0.0042, 0.0074]} m={A.lip} />
      <E p={[-0.005, -0.0500, 0.0785]} s={[0.007, 0.0028, 0.0055]} rot={[0, 0, 0.14]} m={A.lip} />
      <E p={[0.005, -0.0500, 0.0785]} s={[0.007, 0.0028, 0.0055]} rot={[0, 0, -0.14]} m={A.lip} />
      <E p={[0, -0.0630, 0.0772]} s={[0.0160, 0.0056, 0.0078]} m={A.lip} />
      <E p={[0, -0.0572, 0.0796]} s={[0.0162, 0.0011, 0.004]} m={A.mouthLine} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* MAIN COMPONENT                                                      */
/* ------------------------------------------------------------------ */
export function PlayerCharacterModel({
  isMoving = false,
  isRunning = false,
  motionRef = null, // Optional live ref { isMoving, isRunning } for instant zero-frame lag response!
  // eslint-disable-next-line no-unused-vars
  walkCycleTime = 0,
  isSitting = false,
  sitProgress = 0,
  isSleeping = false,
  sleepStage = 0, // 0 none, 1 sitting on edge, 2 lying flat
  yOffset = -0.80,
  gaitSpeed = 1,
  scale = 0.92,
  build = 1.0,
  shirtColor = '#16233a',
  pantsColor = '#b4bbc4',
  skinColor = '#d8a98a',
  hairColor = '#1b1816',
  hairStyle = 'quiff',
  glasses = 'none',
  facialHair = 'none',
  lanyardColor = null,
}) {
  const A = assets(shirtColor, pantsColor, skinColor, hairColor, glasses, lanyardColor);
  const G = geos();

  const P = useRef();
  P.current = { isMoving, isRunning, isSitting, sitProgress, isSleeping, sleepStage, gaitSpeed };

  const ST = useRef({ move: 0, run: 0, sit: 0, lie: 0, crouch: 0, air: 0, climbUp: 0, climbDown: 0, phase: 0, nextBlink: 2, blinkT: -1, wasMoving: false });

  const R = {
    pelvis: useRef(), spine: useRef(), torso: useRef(), neck: useRef(), head: useRef(),
    shL: useRef(), shR: useRef(), elL: useRef(), elR: useRef(),
    hipL: useRef(), hipR: useRef(), knL: useRef(), knR: useRef(), anL: useRef(), anR: useRef(),
    lidL: useRef(), lidR: useRef(), ballL: useRef(), ballR: useRef(),
  };

  useFrame((state, delta) => {
    const p = P.current;
    const S = ST.current;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    const liveMoving = motionRef ? motionRef.current.isMoving : p.isMoving;
    const liveRunning = motionRef ? motionRef.current.isRunning : p.isRunning;
    const liveSitting = (motionRef && motionRef.current.isSitting !== undefined) ? motionRef.current.isSitting : p.isSitting;
    const liveSleeping = (motionRef && motionRef.current.isSleeping !== undefined) ? motionRef.current.isSleeping : p.isSleeping;
    const liveSleepStage = (motionRef && motionRef.current.sleepStage !== undefined) ? motionRef.current.sleepStage : p.sleepStage;
    const liveStairDir = (motionRef && motionRef.current.stairDir !== undefined) ? motionRef.current.stairDir : 0;
    const liveCrouching = Boolean(motionRef && motionRef.current.isCrouching);
    const liveAirborne = Boolean(motionRef && motionRef.current.isAirborne);

    const lying = liveSleeping && liveSleepStage === 2;
    const sitting = (liveSitting || (liveSleeping && liveSleepStage === 1)) && !lying;
    const crouching = liveCrouching && !sitting && !lying;
    const moving = liveMoving && !sitting && !lying;

    // Instant step-off response: when W/A/S/D is pressed, snap initial stride immediately so legs move on frame 1!
    if (moving && !S.wasMoving) {
      S.move = Math.max(S.move, 0.72);
      if (Math.abs(Math.sin(S.phase)) < 0.45) {
        S.phase += 0.65;
      }
    }
    S.wasMoving = moving;

    S.move = MU.damp(S.move, moving ? 1 : 0, moving ? 28 : 12, dt);
    S.run = MU.damp(S.run, moving && liveRunning && !crouching ? 1 : 0, 12, dt);
    S.sit = MU.damp(S.sit, sitting ? (p.sitProgress > 0 ? p.sitProgress : 1) : 0, lying ? 4.2 : 8, dt);
    S.lie = MU.damp(S.lie, lying ? 1 : 0, 3.8, dt);
    S.crouch = MU.damp(S.crouch, crouching ? 1 : 0, 10, dt);
    S.air = MU.damp(S.air, liveAirborne && !sitting && !lying ? 1 : 0, 12, dt);
    S.climbUp = MU.damp(S.climbUp, moving && liveStairDir > 0 ? 1 : 0, 11, dt);
    S.climbDown = MU.damp(S.climbDown, moving && liveStairDir < 0 ? 1 : 0, 11, dt);
    const m = S.move, r = S.run, sit = S.sit, lie = S.lie, cr = S.crouch, air = S.air, cUp = S.climbUp, cDown = S.climbDown;
    const idle = (1 - m) * (1 - lie);

    const stairTempo = 1 + 0.14 * cUp + 0.22 * cDown;
    S.phase += dt * MU.lerp(7.5, 12.8, r) * (1 - 0.24 * cr) * stairTempo * p.gaitSpeed * (moving ? 1 : m) * (1 - 0.65 * air);
    const ph = S.phase;
    const s1 = Math.sin(ph), c1 = Math.cos(ph);

    /* ---- gait (Flat Walk/Run + Realistic Stair Climbing & Descending) ---- */
    const A_ = MU.lerp(0.36, 0.72, r) * m * (1 - 0.15 * cDown);
    const leg = (phase) => {
      const s = Math.sin(phase);
      const c = Math.cos(phase + 0.3);
      const swingMask = Math.pow(Math.max(0, c), 1.15);
      const liftUpMask = Math.pow(Math.max(0, -s * 0.55 + Math.max(0, c) * 0.85), 1.25);

      const baseHip = -s * A_;
      const baseFlex =
        m * (MU.lerp(0.08, 0.32, r) +
          MU.lerp(0.8, 1.45, r) * Math.pow(Math.max(0, c), 1.2));
      const toeoff = m * Math.pow(Math.max(0, -s), 2) * 0.45;

      // Upstairs: high knee drive (-hip & deep knee flexion + ankle dorsiflexion to clear risers)
      const upHipExtra = cUp * (-0.54 * liftUpMask - 0.22 * Math.max(0, -s));
      const upFlexExtra = cUp * (0.98 * liftUpMask + 0.28 * swingMask);
      const upAnkleExtra = cUp * (-0.34 * liftUpMask);

      // Downstairs: controlled knee-lowering onto tread below + bent stance knee
      const downHipExtra = cDown * (0.12 * s * A_ - 0.22 * swingMask);
      const downFlexExtra = cDown * (0.58 * Math.pow(Math.max(0, s * 0.5 + 0.5), 1.1) + 0.34);
      const downAnkleExtra = cDown * (-0.18 * swingMask + 0.16 * Math.max(0, -s));

      const hip = baseHip + upHipExtra + downHipExtra;
      const flex = baseFlex + upFlexExtra + downFlexExtra;
      const ankle = -(hip + flex) * 0.85 + toeoff + upAnkleExtra + downAnkleExtra;
      return { hip, flex, ankle };
    };
    const L = leg(ph);
    const Rg = leg(ph + Math.PI);

    const walkDy = 0.9 * 0.85 * (Math.cos(A_ * s1) - 1);
    const runDy = -0.035 * Math.cos(2 * ph) - 0.02;
    const stairBob = (0.042 * cUp - 0.026 * cDown) * Math.abs(s1) * m;
    const dy = MU.lerp(walkDy, runDy, r) * m + stairBob - 0.38 * sit - 0.12 * lie - 0.29 * cr + 0.06 * air;

    const pelvisYaw = s1 * MU.lerp(0.10, 0.16, r) * m;
    const spineYaw = -s1 * MU.lerp(0.20, 0.30, r) * m;

    const idleWeightShift = Math.sin(t * 0.65) * 0.012 * idle * (1 - cr);
    R.pelvis.current.position.set(
      c1 * 0.015 * m * (1 - 0.5 * r) + idleWeightShift,
      0.92 + dy,
      0,
    );
    R.pelvis.current.rotation.set(
      -0.025 * idle + 0.04 * m + 0.14 * cr,
      pelvisYaw + 0.03 * Math.sin(t * 0.55) * idle,
      c1 * 0.032 * m + idleWeightShift * 1.4,
    );

    const breath = Math.sin(t * (1.8 + r * 3)) * 0.5 + 0.5;
    const spineX = -0.03 * idle + 0.065 * m + r * 0.16 + 0.26 * cr + 0.16 * cUp - 0.08 * cDown + 0.07 * sit;
    R.spine.current.rotation.set(spineX, spineYaw, -c1 * 0.022 * m - idleWeightShift * 0.9);
    const bAmp = 1 + r * 1.5;
    R.torso.current.scale.set(1 + 0.006 * breath * bAmp, 1 + 0.008 * breath * bAmp, 1 + 0.018 * breath * bAmp);

    /* ---- head / neck ---- */
    const gazeY = (Math.sin(t * 0.72) * 0.065 + Math.cos(t * 1.25) * 0.025) * idle;
    const gazeTilt = Math.sin(t * 0.52) * 0.022 * idle;
    const hx = -spineX * 0.65 + 0.035 * idle + Math.sin(t * 1.1) * 0.02 * idle + 0.1 * sit;
    const hy = -(pelvisYaw + spineYaw) * 0.7 + gazeY;
    R.neck.current.rotation.set(hx * 0.42, hy * 0.42, gazeTilt * 0.4);
    R.head.current.rotation.set(hx * 0.58, hy * 0.58, gazeTilt * 0.6);

    /* ---- arms (natural human relaxed carry & elbow curvature) ---- */
    const swing = MU.lerp(0.38, 0.80, r) * m * (1 - 0.35 * cr) * (1 + 0.22 * cUp - 0.18 * cDown);
    const idleArm = Math.sin(t * 1.4) * 0.024 * idle;
    const fwdL = Math.max(0, -s1), fwdR = Math.max(0, s1);
    const elbow = (fwd) => -(0.22 + 0.32 * cr + 0.28 * air + 0.03 * breath * idle + m * (MU.lerp(0.18, 1.12, r) + 0.38 * fwd * (1 + r) + 0.24 * cUp));

    const shX = (v) => v + 0.045 * idle - 0.16 * cr - 0.24 * air + MU.lerp(0, -0.38, sit) - 0.12 * cUp - 0.10 * cDown + 0.15 * lie;
    R.shL.current.rotation.set(shX(s1 * swing + idleArm), 0, -(0.085 + 0.025 * r + 0.04 * cr + 0.12 * air + 0.01 * breath * idle));
    R.shR.current.rotation.set(shX(-s1 * swing - idleArm), 0, 0.085 + 0.025 * r + 0.04 * cr + 0.12 * air + 0.01 * breath * idle);

    const elL = MU.lerp(MU.lerp(elbow(fwdL), -0.95, sit), -0.6, lie);
    const elR = MU.lerp(MU.lerp(elbow(fwdR), -0.95, sit), -0.6, lie);
    R.elL.current.rotation.x = elL;
    R.elR.current.rotation.x = elR;

    /* ---- legs (soft relaxed stance + natural stride + crouch + jump tuck) ---- */
    const apply = (hip, knee, ankle, side, d) => {
      const stanceBias = side * idleWeightShift * 1.2;
      const hx_ = d.hip * (1 - sit) * (1 - 0.35 * air) - 0.025 * idle - 0.78 * cr - 0.42 * air - 1.55 * sit + 0.06 * lie;
      const kx = d.flex * (1 - 0.35 * air) + 1.18 * cr + 0.75 * air + 1.55 * sit + 0.05 * lie + 0.055 * idle;
      hip.current.rotation.set(hx_, 0, side * (0.038 + 0.05 * sit + 0.04 * cr) + stanceBias);
      knee.current.rotation.x = kx;
      ankle.current.rotation.x = d.ankle * (1 - sit) - 0.36 * cr - 0.25 * air - 0.02 * idle;
    };
    apply(R.hipL, R.knL, R.anL, -1, L);
    apply(R.hipR, R.knR, R.anR, 1, Rg);

    /* ---- eyes / blink ---- */
    if (S.blinkT < 0 && t > S.nextBlink) { S.blinkT = 0; S.nextBlink = t + 2.5 + Math.random() * 3.5; }
    let blink = 0;
    if (S.blinkT >= 0) {
      S.blinkT += dt;
      const k = S.blinkT / 0.16;
      blink = k < 0.4 ? k / 0.4 : 1 - (k - 0.4) / 0.6;
      if (k >= 1) { S.blinkT = -1; blink = 0; }
    }
    blink = Math.max(blink, lie);
    const lidX = MU.lerp(-0.5, 1.55, MU.clamp(blink, 0, 1));
    R.lidL.current.rotation.x = lidX;
    R.lidR.current.rotation.x = lidX;
    const ey = Math.sin(t * 0.9) * 0.05 + Math.sin(t * 2.3) * 0.015;
    const ex = Math.sin(t * 0.6 + 1) * 0.03;
    R.ballL.current.rotation.set(ex, ey, 0);
    R.ballR.current.rotation.set(ex, ey, 0);
  });
  return (
    <group
      dispose={null}
      position={[0, yOffset, 0]}
      scale={[scale * build, scale, scale * (0.96 + (build - 1) * 0.65)]}
    >
      {/* ================= PELVIS (hip joint height 0.92 m) ================= */}
      <group ref={R.pelvis} position={[0, 0.92, 0]}>
        <M g={G.hips} m={A.pants} />

        {/* fly, waistband button, front pocket slits, back pocket welts */}
        <FrontStrip prof={hipsR} zs={HZ} ys={[0.125, 0.07, 0.01, -0.04]} w={0.004} t={0.003} m={A.pantsDark} />
        <M g={G.buttonDisc} m={A.metal} position={[0, 0.1295, HZ * hipsR(0.1295) + 0.003]} />
        {[-1, 1].map((s) => (
          <React.Fragment key={s}>
            <M g={G.unitBox} m={A.pantsDark} position={[s * 0.105, 0.065, 0.0905]} rotation={[0, s * 0.55, s * 0.5]} scale={[0.004, 0.10, 0.003]} />
            <M g={G.unitBox} m={A.pantsDark} position={[s * 0.065, 0.01, -0.1135]} rotation={[0, -s * 0.35, 0]} scale={[0.075, 0.012, 0.003]} />
          </React.Fragment>
        ))}

        {/* belt, keeper loop, belt loops, gunmetal frame buckle */}
        <M g={G.belt} m={A.leather} position={[0, 0.105, 0]} scale={[1, 1, HZ]} />
        <M g={G.unitBox} m={A.leather} position={[-0.042, 0.105, 0.114]} rotation={[0, -0.25, 0]} scale={[0.012, 0.039, 0.008]} />
        {[-1.45, -0.5, 0.5, 1.45, Math.PI].map((a) => (
          <M
            key={a} g={G.unitBox} m={A.pants}
            position={[0.1590 * Math.sin(a), 0.108, 0.1590 * HZ * Math.cos(a)]}
            rotation={[0, a, 0]} scale={[0.014, 0.042, 0.006]}
          />
        ))}
        <group position={[0, 0.105, 0.1175]}>
          <M g={G.unitBox} m={A.metal} position={[0, 0.018, 0]} scale={[0.052, 0.005, 0.008]} />
          <M g={G.unitBox} m={A.metal} position={[0, -0.018, 0]} scale={[0.052, 0.005, 0.008]} />
          <M g={G.unitBox} m={A.metal} position={[-0.0235, 0, 0]} scale={[0.005, 0.041, 0.008]} />
          <M g={G.unitBox} m={A.metal} position={[0.0235, 0, 0]} scale={[0.005, 0.041, 0.008]} />
          <M g={G.unitBox} m={A.metal} position={[0.004, 0, 0.001]} scale={[0.004, 0.030, 0.006]} />
        </group>

        {/* ================= SPINE / TORSO ================= */}
        <group ref={R.spine} position={[0, 0.12, 0]}>
          <group ref={R.torso}>
            <M g={G.torso} m={A.shirt} />
            {[-1, 1].map((s) => (
              <E key={s} p={[s * 0.085, 0.265, 0.066]} s={[0.07, 0.05, 0.03]} m={A.shirt} />
            ))}
            {/* Tailored left-chest pocket + upper stitching lip */}
            <M g={G.unitBox} m={A.shirtTrim} position={[0.074, 0.232, 0.110]} rotation={[-0.12, 0.26, 0]} scale={[0.056, 0.066, 0.004]} />
            <M g={G.unitBox} m={A.thread} position={[0.074, 0.264, 0.107]} rotation={[-0.12, 0.26, 0]} scale={[0.056, 0.004, 0.005]} />
            <FrontStrip prof={torsoR} zs={TZ} ys={[0.40, 0.33, 0.25, 0.17, 0.09, 0.01, -0.03]} w={0.028} t={0.0045} m={A.shirtTrim} />
            {[0.02, 0.10, 0.18, 0.26, 0.34].map((y) => (
              <React.Fragment key={y}>
                <E p={[0, y, TZ * torsoR(y) + 0.0072]} s={[0.0046, 0.0046, 0.0024]} m={A.button} />
                <E p={[0, y, TZ * torsoR(y) + 0.0094]} s={[0.0018, 0.0010, 0.0008]} m={A.thread} />
              </React.Fragment>
            ))}
            {/* Optional College Student ID Lanyard & Badge */}
            {lanyardColor && (
              <group>
                <M g={G.unitBox} m={A.lanyard} position={[-0.028, 0.33, 0.098]} rotation={[0.16, 0, -0.18]} scale={[0.011, 0.22, 0.004]} />
                <M g={G.unitBox} m={A.lanyard} position={[0.028, 0.33, 0.098]} rotation={[0.16, 0, 0.18]} scale={[0.011, 0.22, 0.004]} />
                <M g={G.unitBox} m={A.idCard} position={[0, 0.185, 0.120]} rotation={[-0.05, 0, 0]} scale={[0.044, 0.062, 0.003]} />
                <M g={G.unitBox} m={A.lanyard} position={[0, 0.205, 0.122]} rotation={[-0.05, 0, 0]} scale={[0.044, 0.014, 0.0035]} />
              </group>
            )}
          </group>

          {/* neck + collar */}
          <group ref={R.neck} position={[0, 0.44, 0]}>
            <M g={G.neck} m={A.skin} />
            <E p={[0, 0.025, 0.046]} s={[0.008, 0.01, 0.008]} m={A.skin} />
            {[-1, 1].map((s) => (
              <React.Fragment key={s}>
                <E p={[s * 0.028, 0.015, 0.025]} s={[0.012, 0.05, 0.014]} rot={[0, 0, s * 0.3]} m={A.skin} />
                <M g={G.unitBox} m={A.shirtTrim} position={[s * 0.03, 0.0, 0.064]} rotation={[-0.55, 0, s * 0.45]} scale={[0.055, 0.045, 0.004]} />
              </React.Fragment>
            ))}
            <M g={G.collarBand} m={A.shirtTrim} />

            <group ref={R.head} position={[0, 0.065, 0]}>
              <Head R={R} A={A} hairStyle={hairStyle} glasses={glasses} facialHair={facialHair} />
            </group>
          </group>

          <Arm s={-1} shRef={R.shL} elRef={R.elL} A={A} />
          <Arm s={1} shRef={R.shR} elRef={R.elR} A={A} />
        </group>

        {/* ================= LEGS ================= */}
        <Leg s={-1} hipRef={R.hipL} kneeRef={R.knL} ankleRef={R.anL} A={A} />
        <Leg s={1} hipRef={R.hipR} kneeRef={R.knR} ankleRef={R.anR} A={A} />
      </group>
    </group>
  );
}

export default PlayerCharacterModel;
