import React, { useMemo, useRef, useState, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Reflector } from 'three-stdlib';
import { RigidBody, CuboidCollider } from '@react-three/rapier';

let _washAssets = null;
function getWashroomAssets() {
  if (_washAssets) return _washAssets;

  // 1. Grey Marble-Patterned Rectangular Wall Tiles (0.60m x 0.35m grid + lower damp grime)
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 512;
  wallCanvas.height = 512;
  const wctx = wallCanvas.getContext('2d');
  if (wctx) {
    wctx.fillStyle = '#c5c4c0';
    wctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 160; i++) {
      const gx = (i * 137) % 512;
      const gy = (i * 211) % 512;
      const r = 18 + (i % 34);
      const g = wctx.createRadialGradient(gx, gy, 2, gx, gy, r);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(135,132,126,0.16)' : 'rgba(238,236,232,0.16)');
      g.addColorStop(1, 'rgba(190,188,184,0)');
      wctx.fillStyle = g;
      wctx.beginPath();
      wctx.arc(gx, gy, r, 0, Math.PI * 2);
      wctx.fill();
    }
    const dg = wctx.createLinearGradient(0, 380, 0, 512);
    dg.addColorStop(0, 'rgba(72,56,42,0)');
    dg.addColorStop(1, 'rgba(72,56,42,0.22)');
    wctx.fillStyle = dg;
    wctx.fillRect(0, 380, 512, 132);
    wctx.strokeStyle = 'rgba(78,76,72,0.52)';
    wctx.lineWidth = 2;
    for (let x = 0; x <= 512; x += 256) {
      wctx.beginPath(); wctx.moveTo(x, 0); wctx.lineTo(x, 512); wctx.stroke();
    }
    for (let y = 0; y <= 512; y += 85) {
      wctx.beginPath(); wctx.moveTo(0, y); wctx.lineTo(512, y); wctx.stroke();
    }
  }
  const wallTileTex = new THREE.CanvasTexture(wallCanvas);
  wallTileTex.wrapS = wallTileTex.wrapT = THREE.RepeatWrapping;
  wallTileTex.anisotropy = 16;
  wallTileTex.colorSpace = THREE.SRGBColorSpace;

  // 2. Institutional Worn Grey Floor Tiles (0.60m x 0.60m square grid + grout + subtle damp stains)
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 512;
  floorCanvas.height = 512;
  const fctx = floorCanvas.getContext('2d');
  if (fctx) {
    fctx.fillStyle = '#8b8d8f';
    fctx.fillRect(0, 0, 512, 512);
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        fctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
        fctx.fillRect(c * 256, r * 256, 256, 256);
      }
    }
    for (let i = 0; i < 240; i++) {
      fctx.fillStyle = i % 2 === 0 ? 'rgba(42,40,38,0.07)' : 'rgba(210,210,210,0.05)';
      fctx.beginPath();
      fctx.arc((i * 97) % 512, (i * 163) % 512, 6 + (i % 18), 0, Math.PI * 2);
      fctx.fill();
    }
    fctx.strokeStyle = 'rgba(42,44,46,0.68)';
    fctx.lineWidth = 3;
    for (let p = 0; p <= 512; p += 256) {
      fctx.beginPath(); fctx.moveTo(p, 0); fctx.lineTo(p, 512); fctx.stroke();
      fctx.beginPath(); fctx.moveTo(0, p); fctx.lineTo(512, p); fctx.stroke();
    }
  }
  const floorTileTex = new THREE.CanvasTexture(floorCanvas);
  floorTileTex.wrapS = floorTileTex.wrapT = THREE.RepeatWrapping;
  floorTileTex.repeat.set(3.2, 7.0);
  floorTileTex.anisotropy = 16;
  floorTileTex.colorSpace = THREE.SRGBColorSpace;

  // 3. Dark Speckled Black Granite
  const granCanvas = document.createElement('canvas');
  granCanvas.width = 256;
  granCanvas.height = 256;
  const gctx = granCanvas.getContext('2d');
  if (gctx) {
    gctx.fillStyle = '#181a1e';
    gctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) {
      gctx.fillStyle = i % 5 === 0 ? 'rgba(185,192,202,0.16)' : 'rgba(95,102,110,0.12)';
      gctx.fillRect((i * 67) % 256, (i * 131) % 256, 2, 2);
    }
  }
  const granTex = new THREE.CanvasTexture(granCanvas);
  granTex.wrapS = granTex.wrapT = THREE.RepeatWrapping;
  granTex.anisotropy = 16;
  granTex.colorSpace = THREE.SRGBColorSpace;

  // 4. Mirror Reflection Depth Canvas (from North wall facing South: shows Parallel Toilet & Bathroom rows + back louvers!)
  const mirCanvas = document.createElement('canvas');
  mirCanvas.width = 512;
  mirCanvas.height = 192;
  const mctx = mirCanvas.getContext('2d');
  if (mctx) {
    mctx.fillStyle = '#a4a6a3';
    mctx.fillRect(0, 0, 512, 192);
    // Left side reflection: East Toilet Chambers
    mctx.fillStyle = '#24262b';
    for (let cx = 18; cx < 175; cx += 38) {
      mctx.fillRect(cx, 18, 12, 174);
      mctx.fillStyle = '#383a3e';
      mctx.fillRect(cx + 12, 24, 24, 168);
      mctx.fillStyle = '#24262b';
    }
    // Center aisle back wall high louvers & ceiling fluorescent bars
    mctx.fillStyle = '#e6c89c';
    mctx.fillRect(198, 22, 116, 36);
    mctx.fillStyle = '#262321';
    for (let ly = 26; ly < 56; ly += 8) mctx.fillRect(198, ly, 116, 3);
    // Right side reflection: West Bathroom Chambers + warm wood open entrance door on far right
    mctx.fillStyle = '#24262b';
    for (let cx = 330; cx < 460; cx += 38) {
      mctx.fillRect(cx, 18, 12, 174);
      mctx.fillStyle = '#383a3e';
      mctx.fillRect(cx + 12, 24, 24, 168);
      mctx.fillStyle = '#24262b';
    }
    mctx.fillStyle = '#d4aa88';
    mctx.fillRect(468, 20, 34, 172);
    for (let i = 0; i < 65; i++) {
      mctx.fillStyle = 'rgba(35,28,24,0.34)';
      mctx.fillRect((i * 19) % 512, 174 + (i % 16), 4 + (i % 7), 4);
    }
  }
  const mirrorTex = new THREE.CanvasTexture(mirCanvas);
  mirrorTex.colorSpace = THREE.SRGBColorSpace;
  mirrorTex.anisotropy = 16;

  const makeWallMat = (rx, ry) => {
    const t = wallTileTex.clone();
    t.repeat.set(rx, ry);
    t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      map: t,
      roughness: 0.36,
      metalness: 0.05,
      envMapIntensity: 0.72,
    });
  };

  _washAssets = {
    wallTileLongMat: makeWallMat(6.8, 1.0),
    wallTileShortMat: makeWallMat(3.2, 1.0),
    wallTileCubicleMat: makeWallMat(1.1, 1.0),
    floorTileMat: new THREE.MeshStandardMaterial({
      map: floorTileTex,
      roughness: 0.62,
      metalness: 0.04,
      envMapIntensity: 0.55,
    }),
    blackGraniteMat: new THREE.MeshStandardMaterial({
      map: granTex,
      roughness: 0.24,
      metalness: 0.14,
      envMapIntensity: 0.90,
    }),
    upperPlasterMat: new THREE.MeshStandardMaterial({ color: '#dcc4b0', roughness: 0.88, metalness: 0.02 }),
    ceilingMat: new THREE.MeshStandardMaterial({ color: '#deddd9', roughness: 0.90 }),
    ceramicMat: new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.16, metalness: 0.04 }),
    ceramicBowlDarkMat: new THREE.MeshStandardMaterial({ color: '#3b3e42', roughness: 0.35 }),
    chromeMat: new THREE.MeshStandardMaterial({ color: '#dfe4eb', roughness: 0.14, metalness: 0.92 }),
    cpvcPipeMat: new THREE.MeshStandardMaterial({ color: '#c49b52', roughness: 0.42, metalness: 0.08 }),
    pvcBlueGreyMat: new THREE.MeshStandardMaterial({ color: '#2b394a', roughness: 0.36, metalness: 0.14 }),
    drainGreyMat: new THREE.MeshStandardMaterial({ color: '#787e85', roughness: 0.52, metalness: 0.10 }),
    steelFrameMat: new THREE.MeshStandardMaterial({ color: '#adb4bd', roughness: 0.28, metalness: 0.78 }),
    mirrorMat: new THREE.MeshPhysicalMaterial({
      map: mirrorTex,
      color: '#dce4ec',
      roughness: 0.05,
      metalness: 0.86,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.45,
    }),
    cubicleDoorMat: new THREE.MeshStandardMaterial({ color: '#c99776', roughness: 0.62, metalness: 0.04 }),
    louverFrameMat: new THREE.MeshStandardMaterial({ color: '#221d1a', roughness: 0.45, metalness: 0.30 }),
    louverGlowMat: new THREE.MeshBasicMaterial({ color: '#e6c89c' }),
    bucketRedMat: new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.38 }),
    bucketBlueMat: new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.38 }),
    bucketBlackMat: new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.45 }),
    jerrycanMat: new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.40 }),
    clampDarkMat: new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.42, metalness: 0.72 }),
    tubeGlowMat: new THREE.MeshBasicMaterial({ color: '#f8fafc' }),
    fixtureBodyMat: new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.35 }),
  };

  return _washAssets;
}

/**
 * Embedded White Ceramic Washbasin + Chrome Wall Tap + P-Trap Drain Pipe
 */
function WashbasinUnit({ position = [0, 0, 0], rotation = [0, 0, 0] }) {
  const A = getWashroomAssets();
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.828, 0]} material={A.ceramicMat} castShadow receiveShadow>
        <boxGeometry args={[0.38, 0.032, 0.50]} />
      </mesh>
      <mesh position={[0, 0.74, 0]} material={A.ceramicMat}>
        <cylinderGeometry args={[0.20, 0.10, 0.16, 18]} />
      </mesh>
      <mesh position={[0, 0.832, 0]} material={A.ceramicMat}>
        <boxGeometry args={[0.30, 0.012, 0.42]} />
      </mesh>
      <mesh position={[0.02, 0.839, 0]} material={A.ceramicBowlDarkMat}>
        <cylinderGeometry args={[0.024, 0.024, 0.008, 12]} />
      </mesh>

      <group position={[0.27, 1.02, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} material={A.chromeMat}>
          <cylinderGeometry args={[0.026, 0.026, 0.016, 12]} />
        </mesh>
        <mesh position={[-0.075, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={A.chromeMat} castShadow>
          <cylinderGeometry args={[0.012, 0.014, 0.15, 10]} />
        </mesh>
        <mesh position={[-0.145, -0.025, 0]} material={A.chromeMat}>
          <cylinderGeometry args={[0.010, 0.010, 0.055, 10]} />
        </mesh>
        <mesh position={[-0.06, 0.032, 0]} material={A.chromeMat}>
          <boxGeometry args={[0.045, 0.012, 0.016]} />
        </mesh>
      </group>

      <group position={[0.02, 0.60, 0]}>
        <mesh material={A.drainGreyMat}><cylinderGeometry args={[0.020, 0.020, 0.18, 10]} /></mesh>
        <mesh position={[0.05, -0.09, 0]} rotation={[0, 0, Math.PI / 2]} material={A.drainGreyMat}>
          <cylinderGeometry args={[0.022, 0.022, 0.14, 10]} />
        </mesh>
        <mesh position={[0.17, -0.04, 0]} rotation={[0, 0, Math.PI / 2]} material={A.drainGreyMat}>
          <cylinderGeometry args={[0.022, 0.022, 0.18, 10]} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Wall-Mounted Ceramic Urinal (Standing Pot) + S-Curved Chrome Flush Pipe + Drain Outlet
 */
function WallUrinalUnit({ position = [0, 0, 0], rotation = [0, 0, 0] }) {
  const A = getWashroomAssets();
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.90, 0.08]} material={A.ceramicMat} castShadow receiveShadow>
        <boxGeometry args={[0.32, 0.50, 0.16]} />
      </mesh>
      <mesh position={[0, 0.72, 0.16]} material={A.ceramicMat} castShadow>
        <cylinderGeometry args={[0.15, 0.11, 0.16, 16]} />
      </mesh>
      <mesh position={[0, 0.92, 0.16]} material={A.ceramicMat}>
        <boxGeometry args={[0.24, 0.36, 0.06]} />
      </mesh>
      <mesh position={[-0.145, 0.88, 0.14]} material={A.ceramicMat}>
        <boxGeometry args={[0.032, 0.44, 0.18]} />
      </mesh>
      <mesh position={[0.145, 0.88, 0.14]} material={A.ceramicMat}>
        <boxGeometry args={[0.032, 0.44, 0.18]} />
      </mesh>
      <mesh position={[0, 0.61, 0.16]} material={A.chromeMat}><cylinderGeometry args={[0.025, 0.025, 0.03, 10]} /></mesh>
      <mesh position={[0, 0.53, 0.15]} material={A.drainGreyMat}><cylinderGeometry args={[0.022, 0.022, 0.14, 10]} /></mesh>
      <mesh position={[0, 0.47, 0.08]} rotation={[Math.PI / 2, 0, 0]} material={A.drainGreyMat}>
        <cylinderGeometry args={[0.024, 0.024, 0.15, 10]} />
      </mesh>
      <mesh position={[0, 1.54, 0.03]} rotation={[Math.PI / 2, 0, 0]} material={A.chromeMat}>
        <cylinderGeometry args={[0.022, 0.022, 0.05, 10]} />
      </mesh>
      <mesh position={[0.015, 1.44, 0.07]} rotation={[0.12, 0, -0.22]} material={A.chromeMat}>
        <cylinderGeometry args={[0.009, 0.009, 0.22, 8]} />
      </mesh>
      <mesh position={[-0.015, 1.27, 0.09]} rotation={[0.18, 0, 0.24]} material={A.chromeMat}>
        <cylinderGeometry args={[0.009, 0.009, 0.22, 8]} />
      </mesh>
    </group>
  );
}

/**
 * East-Side Toilet Chamber (Facing West -X into center aisle)
 */
function ToiletChamberUnit({ zCenter, frontX = -27.70 }) {
  const A = getWashroomAssets();
  return (
    <group>
      <mesh position={[frontX + 0.04, 0.012, zCenter]} material={A.blackGraniteMat} receiveShadow>
        <boxGeometry args={[0.12, 0.024, 0.88]} />
      </mesh>
      <mesh position={[frontX + 0.05, 1.00, zCenter - 0.43]} material={A.blackGraniteMat} castShadow receiveShadow>
        <boxGeometry args={[0.12, 2.00, 0.08]} />
      </mesh>
      <mesh position={[frontX + 0.05, 1.00, zCenter + 0.43]} material={A.blackGraniteMat} castShadow receiveShadow>
        <boxGeometry args={[0.12, 2.00, 0.08]} />
      </mesh>
      {/* Open interior door tucked neatly along North wall of cubicle */}
      <mesh position={[frontX + 0.42, 0.96, zCenter - 0.34]} rotation={[0, -0.14, 0]} material={A.cubicleDoorMat} castShadow>
        <boxGeometry args={[0.64, 1.88, 0.032]} />
      </mesh>
      <mesh position={[frontX + 0.66, 0.98, zCenter - 0.30]} material={A.chromeMat}>
        <boxGeometry args={[0.08, 0.025, 0.045]} />
      </mesh>

      {/* Ceramic Commode & Back Wall Flush Cistern */}
      <group position={[-26.86, 0, zCenter + 0.04]}>
        <mesh position={[0, 0.21, 0]} material={A.ceramicMat} castShadow receiveShadow>
          <cylinderGeometry args={[0.16, 0.12, 0.42, 16]} />
        </mesh>
        <mesh position={[-0.08, 0.22, 0]} material={A.ceramicMat} castShadow>
          <cylinderGeometry args={[0.18, 0.14, 0.40, 16]} />
        </mesh>
        <mesh position={[-0.05, 0.425, 0]} material={A.ceramicMat}>
          <cylinderGeometry args={[0.17, 0.17, 0.025, 16]} />
        </mesh>
        <mesh position={[0.22, 0.72, 0]} material={A.ceramicMat} castShadow>
          <boxGeometry args={[0.14, 0.32, 0.34]} />
        </mesh>
        <mesh position={[0.14, 0.49, 0]} material={A.chromeMat}>
          <cylinderGeometry args={[0.015, 0.015, 0.16, 8]} />
        </mesh>
      </group>
      <mesh position={[-26.62, 0.48, zCenter - 0.26]} rotation={[0, 0, Math.PI / 2]} material={A.chromeMat}>
        <cylinderGeometry args={[0.010, 0.012, 0.10, 8]} />
      </mesh>
    </group>
  );
}

/**
 * Parallel West-Side Bathroom / Shower Chamber (Facing East +X directly opposite the Toilet Chambers!)
 */
function BathroomChamberUnit({ zCenter, frontX = -29.30 }) {
  const A = getWashroomAssets();
  return (
    <group>
      <mesh position={[frontX - 0.04, 0.012, zCenter]} material={A.blackGraniteMat} receiveShadow>
        <boxGeometry args={[0.12, 0.024, 0.88]} />
      </mesh>
      <mesh position={[frontX - 0.05, 1.00, zCenter - 0.43]} material={A.blackGraniteMat} castShadow receiveShadow>
        <boxGeometry args={[0.12, 2.00, 0.08]} />
      </mesh>
      <mesh position={[frontX - 0.05, 1.00, zCenter + 0.43]} material={A.blackGraniteMat} castShadow receiveShadow>
        <boxGeometry args={[0.12, 2.00, 0.08]} />
      </mesh>
      {/* Open interior door tucked neatly along North wall of bathroom */}
      <mesh position={[frontX - 0.42, 0.96, zCenter - 0.34]} rotation={[0, 0.14, 0]} material={A.cubicleDoorMat} castShadow>
        <boxGeometry args={[0.64, 1.88, 0.032]} />
      </mesh>
      <mesh position={[frontX - 0.66, 0.98, zCenter - 0.30]} material={A.chromeMat}>
        <boxGeometry args={[0.08, 0.025, 0.045]} />
      </mesh>

      {/* Chrome Vertical Shower Riser, Overhead Showerhead, Dual Mixing Taps, Soap Shelf & Bucket */}
      <group position={[-30.40, 0, zCenter]}>
        {/* Vertical chrome shower pipe */}
        <mesh position={[0.03, 1.44, 0]} material={A.chromeMat}>
          <cylinderGeometry args={[0.012, 0.012, 1.24, 10]} />
        </mesh>
        {/* Shower arm & circular overhead showerhead */}
        <mesh position={[0.12, 2.06, 0]} rotation={[0, 0, Math.PI / 2]} material={A.chromeMat}>
          <cylinderGeometry args={[0.011, 0.011, 0.20, 8]} />
        </mesh>
        <mesh position={[0.21, 2.02, 0]} rotation={[0, 0, -0.25]} material={A.chromeMat} castShadow>
          <cylinderGeometry args={[0.075, 0.055, 0.025, 14]} />
        </mesh>
        {/* Dual chrome mixing valves + lower bucket tap (Y = 0.78) */}
        <mesh position={[0.05, 0.86, -0.09]} rotation={[0, 0, Math.PI / 2]} material={A.chromeMat}>
          <cylinderGeometry args={[0.020, 0.020, 0.05, 10]} />
        </mesh>
        <mesh position={[0.05, 0.86, 0.09]} rotation={[0, 0, Math.PI / 2]} material={A.chromeMat}>
          <cylinderGeometry args={[0.020, 0.020, 0.05, 10]} />
        </mesh>
        <mesh position={[0.08, 0.76, 0]} rotation={[0, 0, Math.PI / 2]} material={A.chromeMat}>
          <cylinderGeometry args={[0.012, 0.012, 0.12, 8]} />
        </mesh>
        {/* Black granite corner soap shelf */}
        <mesh position={[0.07, 1.18, 0.28]} material={A.blackGraniteMat}>
          <boxGeometry args={[0.12, 0.022, 0.24]} />
        </mesh>
        {/* Red bathing bucket & blue mug tucked cleanly at back corner */}
        <mesh position={[0.18, 0.16, 0.26]} material={A.bucketRedMat} castShadow>
          <cylinderGeometry args={[0.14, 0.10, 0.32, 14]} />
        </mesh>
        <mesh position={[0.18, 0.36, 0.26]} material={A.bucketBlueMat}>
          <cylinderGeometry args={[0.055, 0.045, 0.09, 12]} />
        </mesh>
        {/* Floor drain grate */}
        <mesh position={[0.35, 0.004, 0.24]} material={A.clampDarkMat}>
          <boxGeometry args={[0.12, 0.008, 0.12]} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * HostelWashroom
 * Expanded real-hostel washroom (X: -30.45 .. -26.55 [3.90m wide], Z: -4.40 .. +4.10 [8.50m long]):
 *  - North Wall (Z = -4.40, facing South): 4 embedded Washbasins on 3.20m Black Granite Counter + Long Horizontal Mirror + Buckets/Wiper/Jerrycan/Fire Extinguisher
 *  - East North-Half Wall (X = -26.55, facing West): 3 Ceramic Standing Pots (Urinals) with S-curved chrome flush pipes & floor drains
 *  - South Section (Z = -0.15 .. +4.10): PARALLEL FACING CHAMBERS across a 1.60m central aisle:
 *      -> EAST ROW (X = -27.70 .. -26.55): 4 Enclosed Toilet Chambers
 *      -> WEST ROW (X = -30.45 .. -29.30): 4 Enclosed Bathroom / Shower Chambers
 *  - South Back Wall (Z = +4.10): 3 high horizontal louvered exhaust windows + 3 low chrome bucket taps
 */
export function HostelWashroom({ floorIdx = 0, floorY = 0, wingZOffset = 0, playerPosRef = null }) {
  const A = useMemo(() => getWashroomAssets(), []);
  const lightNorthRef = useRef();
  const lightSouthRef = useRef();
  const [mirrorActive, setMirrorActive] = useState(false);
  const mirrorActiveRef = useRef(false);
  const H = 3.0;

  // HD 1024x512 planar real-time Reflector (mounts only when player is near washroom mirror, zero multi-floor FPS loss)
  const washMirrorReflector = useMemo(() => {
    if (!mirrorActive) return null;
    try {
      const geom = new THREE.PlaneGeometry(2.74, 0.70);
      const reflector = new Reflector(geom, {
        clipBias: 0.002,
        textureWidth: 1024,
        textureHeight: 512,
        color: 0xd0d8de,
        multisample: 4,
      });
      reflector.position.set(0, 0, 0.016);
      return reflector;
    } catch {
      return null;
    }
  }, [mirrorActive]);

  useEffect(() => {
    return () => {
      if (washMirrorReflector) {
        if (washMirrorReflector.geometry) washMirrorReflector.geometry.dispose();
        if (washMirrorReflector.getRenderTarget) washMirrorReflector.getRenderTarget().dispose();
      }
    };
  }, [washMirrorReflector]);

  useFrame(() => {
    const p = playerPosRef?.current;
    if (!p) return;
    const lz = p[2] - wingZOffset;
    const sameFloor = Math.abs(p[1] - floorY - 0.8) < 2.2;
    const nearWash = sameFloor && p[0] < -24.5 && lz > -7.5 && lz < 7.5;
    if (lightNorthRef.current) lightNorthRef.current.visible = nearWash;
    if (lightSouthRef.current) lightSouthRef.current.visible = nearWash;

    const shouldReflect = sameFloor && p[0] >= -31.8 && p[0] <= -26.2 && lz >= -4.45 && lz <= 3.6;
    if (shouldReflect !== mirrorActiveRef.current) {
      mirrorActiveRef.current = shouldReflect;
      setMirrorActive(shouldReflect);
    }
  });

  const chamberCenters = [0.36, 1.34, 2.32, 3.30];
  const dividerZs = [-0.14, 0.85, 1.83, 2.81, 3.79];

  return (
    <group>
      {/* ================= 1. EXPANDED WASHROOM FLOOR, CEILING & WALL COLLIDERS ================= */}
      <RigidBody type="fixed" colliders={false}>
        {/* Continuous Worn Grey Stone Tiled Floor (X: -30.45 .. -26.55 [3.90m], Z: -4.40 .. +4.10 [8.50m]) */}
        <CuboidCollider args={[1.95, 0.05, 4.25]} position={[-28.50, -0.05, -0.15]} />
        <mesh position={[-28.50, -0.05, -0.15]} material={A.floorTileMat} receiveShadow>
          <boxGeometry args={[3.90, 0.10, 8.50]} />
        </mesh>

        {/* Ceiling Slab */}
        <CuboidCollider args={[1.95, 0.05, 4.25]} position={[-28.50, H + 0.05, -0.15]} />
        <mesh position={[-28.50, H + 0.05, -0.15]} material={A.ceilingMat}>
          <boxGeometry args={[3.90, 0.10, 8.50]} />
        </mesh>

        {/* East Interior Tile Wall (X = -26.55, Z: -4.40 .. +4.10 — clear of D-102!) */}
        <CuboidCollider args={[0.06, H / 2, 4.25]} position={[-26.51, H / 2, -0.15]} />
        <mesh position={[-26.56, 1.07, -0.15]} material={A.wallTileLongMat} receiveShadow>
          <boxGeometry args={[0.04, 2.14, 8.50]} />
        </mesh>
        <mesh position={[-26.56, 2.27, -0.15]} material={A.blackGraniteMat}><boxGeometry args={[0.05, 0.26, 8.50]} /></mesh>
        <mesh position={[-26.56, 2.70, -0.15]} material={A.upperPlasterMat}><boxGeometry args={[0.04, 0.60, 8.50]} /></mesh>

        {/* North Washbasin/Mirror Tile Wall Lining (Z = -4.39, X: -30.45 .. -26.55) */}
        <mesh position={[-28.50, 1.07, -4.39]} material={A.wallTileShortMat} receiveShadow>
          <boxGeometry args={[3.90, 2.14, 0.03]} />
        </mesh>
        <mesh position={[-28.50, 2.27, -4.385]} material={A.blackGraniteMat}><boxGeometry args={[3.90, 0.26, 0.04]} /></mesh>
        <mesh position={[-28.50, 2.70, -4.39]} material={A.upperPlasterMat}><boxGeometry args={[3.90, 0.60, 0.03]} /></mesh>

        {/* South Back Wall (Z = +4.10, X: -30.45 .. -26.55 — 3 high louvers + 3 lower taps) */}
        <CuboidCollider args={[1.95, H / 2, 0.08]} position={[-28.50, H / 2, 4.16]} />
        <mesh position={[-28.50, 1.14, 4.09]} material={A.wallTileShortMat} receiveShadow>
          <boxGeometry args={[3.90, 2.28, 0.06]} />
        </mesh>
        <mesh position={[-28.50, 2.94, 4.09]} material={A.upperPlasterMat}><boxGeometry args={[3.90, 0.14, 0.06]} /></mesh>
        <mesh position={[-28.50, 2.58, 4.12]} material={A.upperPlasterMat}><boxGeometry args={[3.90, 0.60, 0.02]} /></mesh>

        {/* West Wall Interior Tile Lining behind Staircase (X = -30.44, Z: +0.20 .. +4.10 — flush with Stair East wall!) */}
        <CuboidCollider args={[0.04, H / 2, 1.95]} position={[-30.45, H / 2, 2.15]} />
        <mesh position={[-30.43, 1.07, 2.15]} material={A.wallTileLongMat} receiveShadow>
          <boxGeometry args={[0.03, 2.14, 3.90]} />
        </mesh>
        <mesh position={[-30.43, 2.27, 2.15]} material={A.blackGraniteMat}><boxGeometry args={[0.04, 0.26, 3.90]} /></mesh>
        <mesh position={[-30.43, 2.70, 2.15]} material={A.upperPlasterMat}><boxGeometry args={[0.03, 0.60, 3.90]} /></mesh>

        {/* West Interior Tile Lining beside Entrance Doorway & West Louver (X = -30.44, Z: -4.40..-3.30 & -2.30..+0.20) */}
        <mesh position={[-30.44, 1.07, -3.85]} material={A.wallTileShortMat}><boxGeometry args={[0.02, 2.14, 1.10]} /></mesh>
        <mesh position={[-30.44, 2.27, -3.85]} material={A.blackGraniteMat}><boxGeometry args={[0.03, 0.26, 1.10]} /></mesh>
        <mesh position={[-30.44, 0.81, -1.05]} material={A.wallTileShortMat}><boxGeometry args={[0.02, 1.62, 2.50]} /></mesh>
        <mesh position={[-30.44, 1.90, -2.00]} material={A.wallTileShortMat}><boxGeometry args={[0.02, 0.56, 0.60]} /></mesh>
        <mesh position={[-30.44, 1.90, -0.20]} material={A.wallTileShortMat}><boxGeometry args={[0.02, 0.56, 0.80]} /></mesh>
        <mesh position={[-30.44, 2.27, -1.05]} material={A.blackGraniteMat}><boxGeometry args={[0.03, 0.26, 2.50]} /></mesh>

        {/* Solid Physics Colliders: North Washbasin Countertop, East Urinals, & Both Parallel Chamber Rows */}
        {/* North Countertop (X: -30.30..-27.10 [3.20m], Z: -4.39..-3.83 [0.56m]) */}
        <CuboidCollider args={[1.60, 0.42, 0.28]} position={[-28.70, 0.42, -4.11]} />
        {/* East Wall 3 Standing Pots (Urinals) */}
        <CuboidCollider args={[0.14, 0.45, 1.15]} position={[-26.69, 0.80, -2.84]} />

        {/* Parallel Chamber Dividers & Jamb Colliders (East Toilets + West Bathrooms) */}
        {dividerZs.map((dz, idx) => (
          <group key={`par-div-col-${idx}`}>
            <CuboidCollider args={[0.58, 1.10, 0.04]} position={[-27.13, 1.10, dz]} />
            <CuboidCollider args={[0.58, 1.10, 0.04]} position={[-29.87, 1.10, dz]} />
          </group>
        ))}
        {chamberCenters.map((cz, idx) => (
          <group key={`par-jamb-col-${idx}`}>
            {/* East Toilet Door Jambs + Back Toilet Collider */}
            <CuboidCollider args={[0.06, 1.00, 0.045]} position={[-27.65, 1.00, cz - 0.43]} />
            <CuboidCollider args={[0.06, 1.00, 0.045]} position={[-27.65, 1.00, cz + 0.43]} />
            <CuboidCollider args={[0.18, 0.25, 0.18]} position={[-26.82, 0.25, cz + 0.04]} />
            {/* West Bathroom Door Jambs + Corner Bucket Collider */}
            <CuboidCollider args={[0.06, 1.00, 0.045]} position={[-29.35, 1.00, cz - 0.43]} />
            <CuboidCollider args={[0.06, 1.00, 0.045]} position={[-29.35, 1.00, cz + 0.43]} />
            <CuboidCollider args={[0.15, 0.20, 0.15]} position={[-30.22, 0.20, cz + 0.26]} />
          </group>
        ))}
      </RigidBody>

      {/* ================= 2. SWAPPED SECTION A (NORTH WALL Z = -4.40): 4 WASHBASINS, COUNTER, MIRROR & PROPS ================= */}
      {/* Long Black Granite Countertop Slab (X = -30.30..-27.10 [3.20m], Z = -4.39..-3.83 [0.56m], Y = 0.79) */}
      <mesh position={[-28.70, 0.79, -4.11]} material={A.blackGraniteMat} castShadow receiveShadow>
        <boxGeometry args={[3.20, 0.055, 0.56]} />
      </mesh>
      {/* Left Leg, Center Divider Leg & Right Leg */}
      <mesh position={[-30.27, 0.39, -4.11]} material={A.blackGraniteMat} castShadow receiveShadow>
        <boxGeometry args={[0.05, 0.78, 0.55]} />
      </mesh>
      <mesh position={[-28.70, 0.39, -4.11]} material={A.blackGraniteMat} castShadow receiveShadow>
        <boxGeometry args={[0.05, 0.78, 0.55]} />
      </mesh>
      <mesh position={[-27.13, 0.39, -4.11]} material={A.blackGraniteMat} castShadow receiveShadow>
        <boxGeometry args={[0.05, 0.78, 0.55]} />
      </mesh>

      {/* 4 Embedded White Ceramic Washbasins + Chrome Taps + P-Trap Drains facing South (+Z) */}
      {[-29.88, -29.10, -28.32, -27.54].map((bx, si) => (
        <WashbasinUnit key={`sink-n-${si}`} position={[bx, 0, -4.11]} rotation={[0, Math.PI / 2, 0]} />
      ))}

      {/* Long Horizontal Brushed-Steel-Framed Mirror on North Wall facing South (X = -30.10..-27.30, Y = 1.18..1.96) */}
      <group position={[-28.70, 1.57, -4.36]}>
        <mesh material={A.steelFrameMat} castShadow><boxGeometry args={[2.82, 0.78, 0.025]} /></mesh>
        {washMirrorReflector ? (
          <primitive object={washMirrorReflector} />
        ) : (
          <mesh position={[0, 0, 0.015]} material={A.mirrorMat}>
            <planeGeometry args={[2.74, 0.70]} />
          </mesh>
        )}
      </group>

      {/* Light Switch Plate right of North Mirror near Urinal corner */}
      <mesh position={[-26.57, 1.32, -4.15]} material={A.ceramicMat}><boxGeometry args={[0.02, 0.10, 0.14]} /></mesh>

      {/* Buckets, Wiper Mop, Plastic Jerrycan & Red Fire Extinguisher tucked neatly under North Counter */}
      <group position={[0, 0, -4.10]}>
        <mesh position={[-30.02, 0.16, 0.02]} material={A.bucketRedMat} castShadow><cylinderGeometry args={[0.15, 0.11, 0.32, 14]} /></mesh>
        <mesh position={[-29.66, 0.15, 0.06]} material={A.bucketBlackMat} castShadow><cylinderGeometry args={[0.14, 0.10, 0.30, 14]} /></mesh>
        <mesh position={[-29.32, 0.16, -0.02]} material={A.bucketRedMat} castShadow><cylinderGeometry args={[0.15, 0.11, 0.32, 14]} /></mesh>
        <mesh position={[-28.96, 0.15, 0.05]} material={A.bucketRedMat} castShadow><cylinderGeometry args={[0.14, 0.10, 0.30, 14]} /></mesh>
        <mesh position={[-29.30, 0.03, 0.22]} rotation={[0.02, -0.45, Math.PI / 2]} material={A.cpvcPipeMat}>
          <cylinderGeometry args={[0.014, 0.014, 1.15, 8]} />
        </mesh>
        <mesh position={[-27.62, 0.21, 0.04]} material={A.jerrycanMat} castShadow><boxGeometry args={[0.26, 0.42, 0.24]} /></mesh>
        <mesh position={[-27.28, 0.23, 0.04]} material={A.bucketRedMat} castShadow><cylinderGeometry args={[0.085, 0.085, 0.46, 14]} /></mesh>
        <mesh position={[-27.28, 0.49, 0.04]} material={A.clampDarkMat}><cylinderGeometry args={[0.025, 0.025, 0.07, 10]} /></mesh>
      </group>

      {/* ================= 3. SWAPPED SECTION B (EAST WALL X = -26.55): 3 STANDING POTS (URINALS) ================= */}
      {[-3.62, -2.84, -2.06].map((uz, ui) => (
        <WallUrinalUnit key={`urinal-e-${ui}`} position={[-26.57, 0, uz]} rotation={[0, -Math.PI / 2, 0]} />
      ))}
      <mesh position={[-26.82, 0.004, -3.76]} material={A.clampDarkMat}><boxGeometry args={[0.14, 0.008, 0.14]} /></mesh>
      <mesh position={[-26.82, 0.004, -1.92]} material={A.clampDarkMat}><boxGeometry args={[0.14, 0.008, 0.14]} /></mesh>

      {/* ================= 4. PARALLEL CHAMBERS FACING EACH OTHER (Z = -0.14 .. +3.79) ================= */}
      {/* EAST ROW: 4 TOILET CHAMBERS (X = -27.70 .. -26.55, facing West -X) */}
      <mesh position={[-27.65, 2.08, 1.825]} material={A.blackGraniteMat} castShadow receiveShadow>
        <boxGeometry args={[0.12, 0.28, 3.98]} />
      </mesh>
      <mesh position={[-27.13, 2.08, -0.14]} material={A.blackGraniteMat} castShadow receiveShadow>
        <boxGeometry args={[1.16, 0.28, 0.08]} />
      </mesh>
      <mesh position={[-27.13, 0.97, -0.14]} material={A.wallTileCubicleMat} castShadow receiveShadow>
        <boxGeometry args={[1.14, 1.94, 0.07]} />
      </mesh>
      {dividerZs.slice(1).map((dz, di) => (
        <mesh key={`east-div-${di}`} position={[-27.13, 1.11, dz]} material={A.blackGraniteMat} castShadow receiveShadow>
          <boxGeometry args={[1.16, 2.22, 0.065]} />
        </mesh>
      ))}
      {chamberCenters.map((cz, ci) => (
        <ToiletChamberUnit key={`toilet-ch-${ci}`} zCenter={cz} frontX={-27.70} />
      ))}

      {/* WEST ROW (PARALLEL & FACING THE TOILETS): 4 BATHROOM / SHOWER CHAMBERS (X = -30.45 .. -29.30, facing East +X) */}
      <mesh position={[-29.35, 2.08, 1.825]} material={A.blackGraniteMat} castShadow receiveShadow>
        <boxGeometry args={[0.12, 0.28, 3.98]} />
      </mesh>
      <mesh position={[-29.87, 2.08, -0.14]} material={A.blackGraniteMat} castShadow receiveShadow>
        <boxGeometry args={[1.16, 0.28, 0.08]} />
      </mesh>
      <mesh position={[-29.87, 0.97, -0.14]} material={A.wallTileCubicleMat} castShadow receiveShadow>
        <boxGeometry args={[1.14, 1.94, 0.07]} />
      </mesh>
      {dividerZs.slice(1).map((dz, di) => (
        <mesh key={`west-div-${di}`} position={[-29.87, 1.11, dz]} material={A.blackGraniteMat} castShadow receiveShadow>
          <boxGeometry args={[1.16, 2.22, 0.065]} />
        </mesh>
      ))}
      {chamberCenters.map((cz, ci) => (
        <BathroomChamberUnit key={`bath-ch-${ci}`} zCenter={cz} frontX={-29.30} />
      ))}

      {/* ================= 5. BACK WALL HIGH LOUVERED WINDOWS & 3 LOWER CHROME BUCKET TAPS (Z = +4.10) ================= */}
      {[-29.55, -28.50, -27.45].map((lx, li) => (
        <group key={`back-louver-${li}`} position={[lx, 2.58, 4.07]}>
          <mesh material={A.louverFrameMat}><boxGeometry args={[0.92, 0.56, 0.08]} /></mesh>
          <mesh position={[0, 0, 0.02]} material={A.louverGlowMat}><boxGeometry args={[0.84, 0.48, 0.02]} /></mesh>
          {[-0.16, -0.08, 0, 0.08, 0.16].map((ly, bi) => (
            <mesh key={bi} position={[0, ly, -0.015]} rotation={[0.40, 0, 0]} material={A.louverFrameMat}>
              <boxGeometry args={[0.84, 0.048, 0.02]} />
            </mesh>
          ))}
        </group>
      ))}
      {[-29.02, -28.50, -27.98].map((tx, ti) => (
        <group key={`back-tap-${ti}`} position={[tx, 0.52, 4.04]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={A.chromeMat}><cylinderGeometry args={[0.020, 0.020, 0.015, 10]} /></mesh>
          <mesh position={[0, 0, -0.055]} rotation={[Math.PI / 2, 0, 0]} material={A.chromeMat}>
            <cylinderGeometry args={[0.010, 0.012, 0.10, 8]} />
          </mesh>
        </group>
      ))}

      {/* ================= 6. EXPOSED PLUMBING: CPVC SUPPLY PIPES & PARALLEL BLUE-GREY PVC MAINS ================= */}
      {/* Double CPVC Water Supply Pipes above North Washbasin/Mirror Wall (Z = -4.34) */}
      {[2.54, 2.63].map((py, pi) => (
        <mesh key={`cpvc-north-${pi}`} position={[-28.50, py, -4.34]} rotation={[0, 0, Math.PI / 2]} material={A.cpvcPipeMat}>
          <cylinderGeometry args={[0.017, 0.017, 3.82, 10]} />
        </mesh>
      ))}
      {[-30.0, -29.0, -28.0, -27.0].map((bx, bi) => (
        <mesh key={`cl-n-${bi}`} position={[bx, 2.585, -4.36]} material={A.clampDarkMat}><boxGeometry args={[0.03, 0.14, 0.05]} /></mesh>
      ))}

      {/* Double CPVC Water Supply Pipes above East Urinal Wall (X = -26.59) */}
      {[2.54, 2.63].map((py, pi) => (
        <mesh key={`cpvc-east-${pi}`} position={[-26.59, py, -0.15]} rotation={[Math.PI / 2, 0, 0]} material={A.cpvcPipeMat}>
          <cylinderGeometry args={[0.017, 0.017, 8.40, 10]} />
        </mesh>
      ))}
      {[-3.9, -2.9, -1.9, -0.9, 0.8, 2.5].map((bz, bi) => (
        <mesh key={`cl-e-${bi}`} position={[-26.58, 2.585, bz]} material={A.clampDarkMat}><boxGeometry args={[0.05, 0.14, 0.03]} /></mesh>
      ))}

      {/* Parallel Dark Blue-Grey Overhead PVC Mains directly above East Toilet Row & West Bathroom Row */}
      <mesh position={[-27.20, 2.48, -0.15]} rotation={[Math.PI / 2, 0, 0]} material={A.pvcBlueGreyMat} castShadow>
        <cylinderGeometry args={[0.082, 0.082, 8.10, 16]} />
      </mesh>
      <mesh position={[-29.80, 2.48, 1.85]} rotation={[Math.PI / 2, 0, 0]} material={A.pvcBlueGreyMat} castShadow>
        <cylinderGeometry args={[0.082, 0.082, 4.30, 16]} />
      </mesh>
      {/* Overhead Cross Branch connecting Bathroom PVC Main & Toilet/Sink Mains */}
      <mesh position={[-28.50, 2.74, -0.25]} rotation={[0, 0, Math.PI / 2]} material={A.pvcBlueGreyMat} castShadow>
        <cylinderGeometry args={[0.080, 0.080, 2.75, 16]} />
      </mesh>
      {[-3.2, -1.6, 0.2, 1.6, 3.0].map((cz, ci) => (
        <group key={`pvc-ring-${ci}`} position={[-27.20, 2.48, cz]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={A.clampDarkMat}>
            <cylinderGeometry args={[0.095, 0.095, 0.08, 14]} />
          </mesh>
          <mesh position={[0, 0.28, 0]} material={A.clampDarkMat}>
            <cylinderGeometry args={[0.008, 0.008, 0.50, 8]} />
          </mesh>
        </group>
      ))}

      {/* ================= 7. CEILING FLUORESCENT TUBE LIGHTS ================= */}
      {[[-28.50, -2.50], [-28.50, 1.25], [-28.50, 3.10]].map(([lx, lz], fi) => (
        <group key={`wash-tube-${fi}`} position={[lx, H - 0.03, lz]}>
          <mesh material={A.fixtureBodyMat}><boxGeometry args={[0.07, 0.04, 1.25]} /></mesh>
          <mesh position={[0, -0.02, 0]} material={A.tubeGlowMat}><boxGeometry args={[0.05, 0.02, 1.18]} /></mesh>
        </group>
      ))}

      <pointLight ref={lightNorthRef} position={[-28.50, 2.65, -2.60]} intensity={3.4} distance={11} color="#f8fbff" visible={false} />
      <pointLight ref={lightSouthRef} position={[-28.50, 2.65, 1.90]} intensity={3.2} distance={11} color="#f8fbff" visible={false} />
    </group>
  );
}
