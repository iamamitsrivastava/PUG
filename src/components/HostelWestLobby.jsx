import React, { useMemo, useRef, useState, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import { Html } from '@react-three/drei';
import { getHostelTextures, getPlaqueMaterial } from '../utils/hostelTextures';
import { FLOOR_HEIGHT, NUM_FLOORS, doorRegistry } from '../utils/worldSimulation';
import { HostelWashroom } from './HostelWashroom';

const _wPos = new THREE.Vector3();
const _camDir = new THREE.Vector3();

let _westAssets = null;
function getWestAssets() {
  if (_westAssets) return _westAssets;
  const T = getHostelTextures();

  // Institutional darker worn grey stone/marble tile material (matches Image 2 & 3, matte-satin, zero plastic gloss)
  const makeStoneFloorMat = (rx, ry, tintHex = '#a6acb3', rough = 0.68) => {
    const fTex = T.corridorFloorMap.clone();
    fTex.wrapS = fTex.wrapT = THREE.RepeatWrapping;
    fTex.repeat.set(rx, ry);
    fTex.anisotropy = 16;
    fTex.needsUpdate = true;

    const rTex = T.corridorRoughMap.clone();
    rTex.wrapS = rTex.wrapT = THREE.RepeatWrapping;
    rTex.repeat.set(rx, ry);
    rTex.anisotropy = 16;
    rTex.needsUpdate = true;

    return new THREE.MeshStandardMaterial({
      color: tintHex,
      map: fTex,
      roughnessMap: rTex,
      bumpMap: T.floorBump,
      bumpScale: 0.015,
      roughness: rough,
      metalness: 0.04,
      envMapIntensity: 0.52,
    });
  };

  // Aged dirty plaster wall for main lobby & central partition (subtle lower scuff & organic variation)
  const agedWallCanvas = document.createElement('canvas');
  agedWallCanvas.width = 512;
  agedWallCanvas.height = 512;
  const wctx = agedWallCanvas.getContext('2d');
  if (wctx) {
    const grad = wctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#ead8c5');
    grad.addColorStop(0.55, '#dfd0bd');
    grad.addColorStop(0.84, '#cab7a2');
    grad.addColorStop(1.0, '#b29b85');
    wctx.fillStyle = grad;
    wctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4200; i++) {
      wctx.fillStyle = i % 3 === 0 ? 'rgba(65,45,30,0.035)' : 'rgba(255,248,240,0.03)';
      wctx.fillRect((i * 97) % 512, (i * 193) % 512, 3 + (i % 5), 4 + (i % 6));
    }
    for (let i = 0; i < 38; i++) {
      const x = (i * 61) % 500;
      const h = 40 + (i * 23) % 110;
      const sg = wctx.createLinearGradient(x, 512 - h, x, 512);
      sg.addColorStop(0, 'rgba(60,42,28,0)');
      sg.addColorStop(1, 'rgba(60,42,28,0.16)');
      wctx.fillStyle = sg;
      wctx.fillRect(x, 512 - h, 8 + (i % 14), h);
    }
  }
  const agedWallTex = new THREE.CanvasTexture(agedWallCanvas);
  agedWallTex.wrapS = agedWallTex.wrapT = THREE.RepeatWrapping;
  agedWallTex.repeat.set(2, 1);
  agedWallTex.anisotropy = 16;
  agedWallTex.colorSpace = THREE.SRGBColorSpace;

  // Deep Dark-Brown Shaded Rear Wall texture inside the Large Recessed Bay (Phase 2 & Image 2 exact match!)
  const darkBayCanvas = document.createElement('canvas');
  darkBayCanvas.width = 512;
  darkBayCanvas.height = 512;
  const dctx = darkBayCanvas.getContext('2d');
  if (dctx) {
    const grad = dctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#7c624e');
    grad.addColorStop(0.50, '#6c5240');
    grad.addColorStop(0.85, '#594233');
    grad.addColorStop(1.0, '#463326');
    dctx.fillStyle = grad;
    dctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 3600; i++) {
      dctx.fillStyle = i % 2 === 0 ? 'rgba(20,12,8,0.06)' : 'rgba(180,150,125,0.04)';
      dctx.fillRect((i * 83) % 512, (i * 157) % 512, 3 + (i % 4), 4);
    }
  }
  const darkBayTex = new THREE.CanvasTexture(darkBayCanvas);
  darkBayTex.wrapS = darkBayTex.wrapT = THREE.RepeatWrapping;
  darkBayTex.anisotropy = 16;
  darkBayTex.colorSpace = THREE.SRGBColorSpace;

  // Darker shaded front window apron wall texture matching Image 1
  const apronCanvas = document.createElement('canvas');
  apronCanvas.width = 512;
  apronCanvas.height = 256;
  const actx = apronCanvas.getContext('2d');
  if (actx) {
    const grad = actx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#755b49');
    grad.addColorStop(0.5, '#685040');
    grad.addColorStop(1.0, '#523e31');
    actx.fillStyle = grad;
    actx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 1800; i++) {
      actx.fillStyle = i % 3 === 0 ? 'rgba(30,20,14,0.035)' : 'rgba(215,196,178,0.025)';
      actx.fillRect((i * 89) % 512, (i * 173) % 256, 4 + (i % 6), 4 + (i % 6));
    }
    for (let i = 0; i < 14; i++) {
      const x = (i * 137) % 490;
      const g = actx.createLinearGradient(x, 0, x, 120);
      g.addColorStop(0, 'rgba(60,42,28,0.12)');
      g.addColorStop(1, 'rgba(60,42,28,0)');
      actx.fillStyle = g;
      actx.fillRect(x, 0, 14 + (i % 12), 120);
    }
  }
  const apronTex = new THREE.CanvasTexture(apronCanvas);
  apronTex.wrapS = apronTex.wrapT = THREE.RepeatWrapping;
  apronTex.repeat.set(3, 1);
  apronTex.anisotropy = 16;
  apronTex.colorSpace = THREE.SRGBColorSpace;

  // Concrete step tread texture (slightly worn mid-dark grey)
  const treadCanvas = document.createElement('canvas');
  treadCanvas.width = 256;
  treadCanvas.height = 256;
  const sctx = treadCanvas.getContext('2d');
  if (sctx) {
    sctx.fillStyle = '#585f66';
    sctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3600; i++) {
      sctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.04)';
      sctx.fillRect((i * 73) % 256, (i * 151) % 256, 3, 2);
    }
  }
  const treadTex = new THREE.CanvasTexture(treadCanvas);
  treadTex.wrapS = treadTex.wrapT = THREE.RepeatWrapping;
  treadTex.anisotropy = 16;
  treadTex.colorSpace = THREE.SRGBColorSpace;

  _westAssets = {
    floorMatMain: makeStoneFloorMat(3.55 / 2.60, 15.60 / 2.60, '#a3a9b0', 0.68),
    floorMatRecess: makeStoneFloorMat(4.25 / 2.60, 2.80 / 2.60, '#a3a9b0', 0.68),
    floorMatWash: makeStoneFloorMat(3.90 / 2.60, 8.50 / 2.60, '#969ca3', 0.70),
    floorMatStair: makeStoneFloorMat(3.55 / 2.60, 4.60 / 2.60, '#9ea4ab', 0.68),
    floorMatLanding: makeStoneFloorMat(3.55 / 2.60, 1.80 / 2.60, '#a0a6ad', 0.68),
    wallMat: new THREE.MeshStandardMaterial({
      map: agedWallTex,
      bumpMap: T.plasterBump,
      bumpScale: 0.015,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.50,
    }),
    darkRearWallMat: new THREE.MeshStandardMaterial({
      map: darkBayTex,
      bumpMap: T.plasterBump,
      bumpScale: 0.018,
      roughness: 0.90,
      metalness: 0.01,
      envMapIntensity: 0.35,
    }),
    apronWallMat: new THREE.MeshStandardMaterial({
      map: apronTex,
      bumpMap: T.plasterBump,
      bumpScale: 0.018,
      roughness: 0.88,
      metalness: 0.02,
    }),
    beamMat: new THREE.MeshStandardMaterial({ color: '#d4b89f', roughness: 0.84, metalness: 0.02 }),
    ceilingMat: new THREE.MeshStandardMaterial({
      map: T.ceilingMap,
      bumpMap: T.plasterBump,
      bumpScale: 0.008,
      roughness: 0.92,
      metalness: 0.02,
    }),
    skirtingMat: new THREE.MeshStandardMaterial({ color: '#5c6166', roughness: 0.50, metalness: 0.06 }),
    thresholdMat: new THREE.MeshStandardMaterial({ color: '#b4bac2', roughness: 0.36, metalness: 0.35 }),
    graniteFrameMat: new THREE.MeshStandardMaterial({ color: '#17191c', roughness: 0.34, metalness: 0.16 }),
    darkDoorMat: new THREE.MeshStandardMaterial({ color: '#59372a', roughness: 0.58, metalness: 0.06 }),
    ventLouverMat: new THREE.MeshStandardMaterial({ color: '#181a1d', roughness: 0.45, metalness: 0.35 }),
    metalBarMat: new THREE.MeshStandardMaterial({ color: '#272a2f', roughness: 0.42, metalness: 0.72 }),
    windowFrameMat: new THREE.MeshStandardMaterial({ color: '#202328', roughness: 0.38, metalness: 0.58 }),
    railingMat: new THREE.MeshStandardMaterial({ color: '#d8d0c4', roughness: 0.44, metalness: 0.55 }),
    treadMat: new THREE.MeshStandardMaterial({ map: treadTex, roughness: 0.56, metalness: 0.06 }),
    riserMat: new THREE.MeshStandardMaterial({ color: '#474c53', roughness: 0.76 }),
    nosingMat: new THREE.MeshStandardMaterial({ color: '#3b4046', roughness: 0.42, metalness: 0.12 }),
    soffitMat: new THREE.MeshStandardMaterial({ color: '#dcd7cf', roughness: 0.88 }),
    firePipeRedMat: new THREE.MeshStandardMaterial({ color: '#841b1b', roughness: 0.36, metalness: 0.38 }),
    fireCabinetRedMat: new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.34, metalness: 0.16 }),
    fireGlassMat: new THREE.MeshPhysicalMaterial({ color: '#dbeafe', transparent: true, opacity: 0.38, roughness: 0.12 }),
    hoseCoilMat: new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.82 }),
    blackRubberMat: new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.86 }),
    brassMat: new THREE.MeshStandardMaterial({ color: '#ca8a04', roughness: 0.28, metalness: 0.84 }),
    bracketMat: new THREE.MeshStandardMaterial({ color: '#1f2328', roughness: 0.40, metalness: 0.75 }),
    conduitWhiteMat: new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.40 }),
    fixtureBodyMat: new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35 }),
    tubeGlowMat: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    plaqueWhiteMat: new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 }),
    cctvBlackMat: new THREE.MeshStandardMaterial({ color: '#111317', roughness: 0.25, metalness: 0.45 }),
    skyMat: new THREE.MeshBasicMaterial({ color: '#7db6e8', side: THREE.DoubleSide, fog: false }),
    groundMat: new THREE.MeshBasicMaterial({ color: '#4d7c3f', fog: false }),
    buildingCreamMat: new THREE.MeshBasicMaterial({ color: '#dbd7d0', fog: false }),
    buildingBrickMat: new THREE.MeshBasicMaterial({ color: '#9c968e', fog: false }),
    buildingWindowMat: new THREE.MeshBasicMaterial({ color: '#2b333d', fog: false }),
    foliageMat: new THREE.MeshBasicMaterial({ color: '#3b6d2e', fog: false }),
  };

  return _westAssets;
}

/**
 * Reusable Barred Hostel Window Bay (Solid vertical security bars + metal perimeter frame)
 */
function BarredHostelWindow({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  width = 3.0,
  height = 1.68,
  barSpacing = 0.23,
  hasCCTV = false,
}) {
  const A = getWestAssets();
  const barCount = Math.max(2, Math.floor((width - 0.16) / barSpacing) + 1);

  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, height / 2 - 0.025, 0]} material={A.windowFrameMat}><boxGeometry args={[width, 0.05, 0.09]} /></mesh>
      <mesh position={[0, -height / 2 + 0.025, 0]} material={A.windowFrameMat}><boxGeometry args={[width, 0.05, 0.09]} /></mesh>
      <mesh position={[-width / 2 + 0.025, 0, 0]} material={A.windowFrameMat}><boxGeometry args={[0.05, height, 0.09]} /></mesh>
      <mesh position={[width / 2 - 0.025, 0, 0]} material={A.windowFrameMat}><boxGeometry args={[0.05, height, 0.09]} /></mesh>

      {Array.from({ length: barCount }).map((_, idx) => {
        const bx = -width / 2 + 0.11 + (idx * (width - 0.22)) / Math.max(1, barCount - 1);
        return (
          <mesh key={idx} position={[bx, 0, 0]} material={A.metalBarMat} castShadow>
            <boxGeometry args={[0.022, height - 0.06, 0.022]} />
          </mesh>
        );
      })}

      {hasCCTV && (
        <group position={[0.18, height / 2 - 0.10, 0.06]}>
          <mesh material={A.windowFrameMat}><boxGeometry args={[0.26, 0.14, 0.04]} /></mesh>
          <mesh position={[0, -0.05, 0.04]} material={A.cctvBlackMat}>
            <sphereGeometry args={[0.055, 14, 10]} />
          </mesh>
        </group>
      )}
    </group>
  );
}

/**
 * Room 6 Entrance (North Recessed Courtyard Corner — Image 3!)
 */
function RoomSixEntrance({ position = [0, 0, 0], rotation = [0, 0, 0], roomNumber = '6' }) {
  const A = getWestAssets();
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[-0.48, 1.07, 0.02]} material={A.graniteFrameMat}><boxGeometry args={[0.09, 2.14, 0.20]} /></mesh>
      <mesh position={[0.48, 1.07, 0.02]} material={A.graniteFrameMat}><boxGeometry args={[0.09, 2.14, 0.20]} /></mesh>
      <mesh position={[0, 2.11, 0.02]} material={A.graniteFrameMat}><boxGeometry args={[1.05, 0.09, 0.20]} /></mesh>
      <mesh position={[0, 1.04, -0.02]} material={A.darkDoorMat} castShadow receiveShadow>
        <boxGeometry args={[0.88, 2.04, 0.05]} />
      </mesh>
      <mesh position={[0.34, 1.02, 0.015]} material={A.brassMat}><boxGeometry args={[0.10, 0.025, 0.04]} /></mesh>
      {[0.45, 1.05, 1.65].map((hy, j) => (
        <mesh key={j} position={[-0.42, hy, 0.01]} material={A.metalBarMat}><boxGeometry args={[0.02, 0.09, 0.02]} /></mesh>
      ))}
      <mesh position={[0, 2.34, 0.04]} material={getPlaqueMaterial(roomNumber, 'digit')}>
        <planeGeometry args={[0.16, 0.16]} />
      </mesh>
      {/* Dual dark horizontal louver vents toward North courtyard window (Image 3!) */}
      {[-1.10, -1.60].map((vx, vi) => (
        <group key={vi} position={[vx, 1.90, 0.02]}>
          <mesh material={A.graniteFrameMat}><boxGeometry args={[0.42, 0.42, 0.08]} /></mesh>
          <mesh position={[0, 0, -0.02]} material={A.cctvBlackMat}><boxGeometry args={[0.36, 0.36, 0.02]} /></mesh>
          {[-0.10, 0, 0.10].map((ly, li) => (
            <mesh key={li} position={[0, ly, 0.02]} rotation={[0.42, 0, 0]} material={A.ventLouverMat}>
              <boxGeometry args={[0.36, 0.045, 0.02]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/**
 * Interactive Washroom Entrance Door beside the Staircase (Image 2 + User spec: "that door side of stears is washroom, it must be close to corridor")
 * - Opens cleanly inward (into empty washroom bay) when looking at it and pressing F or clicking
 * - Includes black granite frame, dark brown door leaf, number plaque '7', electrical switch plate, and horizontal black louvered vent beside it!
 */
function WashroomStairSideEntrance({ doorId, position = [0, 0, 0], playerPosRef = null, floorIdx = 0 }) {
  const A = getWestAssets();
  const [isOpen, setIsOpen] = useState(false);
  const isOpenRef = useRef(false);
  isOpenRef.current = isOpen;
  const [isNear, setIsNear] = useState(false);
  const isNearRef = useRef(false);
  const pivotRef = useRef();
  const doorSpotRef = useRef();
  const doorWorldPosRef = useRef(null);
  const currentAngle = useRef(0);

  useEffect(() => {
    if (!doorSpotRef.current) return;
    doorSpotRef.current.getWorldPosition(_wPos);
    doorWorldPosRef.current = _wPos.clone();
    doorRegistry.set(doorId, {
      x: doorWorldPosRef.current.x,
      y: doorWorldPosRef.current.y,
      z: doorWorldPosRef.current.z,
      getIsOpen: () => isOpenRef.current,
      setOpen: (val) => setIsOpen(Boolean(val)),
    });
    return () => doorRegistry.delete(doorId);
  }, [doorId]);

  useFrame(({ camera }, delta) => {
    const p = playerPosRef?.current;
    if (p && doorSpotRef.current) {
      if (!doorWorldPosRef.current) {
        doorSpotRef.current.getWorldPosition(_wPos);
        doorWorldPosRef.current = _wPos.clone();
      }
      const dx = doorWorldPosRef.current.x - p[0];
      const dy = doorWorldPosRef.current.y - p[1];
      const dz = doorWorldPosRef.current.z - p[2];
      const dist = Math.hypot(dx, dz);

      let nextNear = false;
      if (Math.abs(dy) < 2.2 && dist < 2.6) {
        camera.getWorldDirection(_camDir);
        const horizLen = Math.hypot(_camDir.x, _camDir.z) || 1;
        const dot = (dx * _camDir.x + dz * _camDir.z) / ((dist || 1) * horizLen);
        nextNear = dot > 0.35 || dist < 0.95;
      }
      if (nextNear !== isNearRef.current) {
        isNearRef.current = nextNear;
        setIsNear(nextNear);
      }
    }

    const target = isOpen ? -Math.PI * 0.56 : 0;
    if (Math.abs(currentAngle.current - target) > 0.001 && pivotRef.current) {
      currentAngle.current = THREE.MathUtils.lerp(currentAngle.current, target, Math.min(delta * 8, 1));
      pivotRef.current.rotation.y = currentAngle.current;
    }
  });

  useEffect(() => {
    const handleKey = (e) => {
      if (e.code === 'KeyF' && isNearRef.current) {
        setIsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const doorPlaque = floorIdx === 0 ? '7' : `F${floorIdx}-7`;

  return (
    <group position={position}>
      {/* Black granite doorframe (Z centered at 0, facing -X into main lobby) */}
      <mesh position={[0, 1.07, -0.50]} material={A.graniteFrameMat}><boxGeometry args={[0.20, 2.14, 0.09]} /></mesh>
      <mesh position={[0, 1.07, 0.50]} material={A.graniteFrameMat}><boxGeometry args={[0.20, 2.14, 0.09]} /></mesh>
      <mesh position={[0, 2.11, 0]} material={A.graniteFrameMat}><boxGeometry args={[0.20, 0.09, 1.09]} /></mesh>

      {/* Square Plaque above Washroom Door matching Image 2 ('7') */}
      <mesh position={[-0.108, 2.34, 0]} rotation={[0, -Math.PI / 2, 0]} material={getPlaqueMaterial(doorPlaque, 'digit')}>
        <planeGeometry args={[0.16, 0.16]} />
      </mesh>

      {/* Swinging Dark Brown Washroom Door */}
      <group ref={doorSpotRef} position={[0, 1.04, 0]}>
        <group position={[0, -1.04, 0.45]}>
          <group ref={pivotRef}>
            <mesh
              position={[0.02, 1.03, -0.45]}
              material={A.darkDoorMat}
              castShadow
              receiveShadow
              onClick={(e) => { e.stopPropagation(); setIsOpen((p) => !p); }}
            >
              <boxGeometry args={[0.05, 2.04, 0.90]} />
            </mesh>
            {/* Warm light-brown WPC interior door face & steel slide latch matching Photo 4 + Mirror */}
            <mesh position={[0.048, 1.03, -0.45]} onClick={(e) => { e.stopPropagation(); setIsOpen((p) => !p); }}>
              <boxGeometry args={[0.008, 2.02, 0.88]} />
              <meshStandardMaterial color="#c99776" roughness={0.60} />
            </mesh>
            <mesh position={[0.06, 1.06, -0.78]} material={A.railingMat}><boxGeometry args={[0.02, 0.03, 0.14]} /></mesh>
            <mesh position={[-0.025, 1.02, -0.80]} material={A.brassMat}><boxGeometry args={[0.04, 0.03, 0.10]} /></mesh>
            {[0.45, 1.05, 1.65].map((hy, j) => (
              <mesh key={j} position={[-0.025, hy, -0.02]} material={A.metalBarMat}><boxGeometry args={[0.02, 0.09, 0.02]} /></mesh>
            ))}
          </group>

          <RigidBody type="fixed" colliders={false} key={isOpen ? 'w-open' : 'w-closed'}>
            {!isOpen ? (
              <CuboidCollider args={[0.04, 1.03, 0.45]} position={[0, 1.03, -0.45]} />
            ) : (
              <CuboidCollider args={[0.45, 1.03, 0.04]} position={[0.45, 1.03, -0.02]} />
            )}
          </RigidBody>
        </group>
      </group>

      {isNear && (
        <Html position={[-0.25, 1.45, 0]} center distanceFactor={4}>
          <div style={{
            background: 'rgba(15, 23, 42, 0.92)',
            color: '#fff',
            padding: '5px 10px',
            borderRadius: '6px',
            fontSize: '12px',
            fontWeight: 600,
            whiteSpace: 'nowrap',
            border: '1px solid rgba(56,189,248,0.45)',
          }}>
            Press [F] {isOpen ? 'Close' : 'Open'} Washroom
          </div>
        </Html>
      )}
    </group>
  );
}

/**
 * Fire-Safety Assembly mounted flush on the straight Wing A North Entrance Wall (Z = -7.40)
 * and turning 90° around the corner (X = -30.75, Z = -7.40) along the East Lobby wall past Room 6
 */
function CornerFireSafetyAssembly() {
  const A = getWestAssets();
  return (
    <group>
      {/* 1. Red Fire-Hose Cabinet flush on North Wing A wall (Z = -7.40, facing South +Z into straight corridor) */}
      <group position={[-29.82, 1.48, -7.31]}>
        <mesh material={A.fireCabinetRedMat} castShadow><boxGeometry args={[0.58, 0.72, 0.18]} /></mesh>
        <mesh position={[-0.12, 0, 0.095]} material={A.fireGlassMat}><boxGeometry args={[0.19, 0.52, 0.015]} /></mesh>
        <mesh position={[0.12, 0, 0.095]} material={A.fireGlassMat}><boxGeometry args={[0.19, 0.52, 0.015]} /></mesh>
        <mesh position={[-0.12, -0.04, 0.05]} rotation={[Math.PI / 2, 0, 0]} material={A.hoseCoilMat}>
          <cylinderGeometry args={[0.09, 0.09, 0.06, 14]} />
        </mesh>
        <mesh position={[0.12, -0.04, 0.05]} rotation={[Math.PI / 2, 0, 0]} material={A.hoseCoilMat}>
          <cylinderGeometry args={[0.09, 0.09, 0.06, 14]} />
        </mesh>
        <mesh position={[0, 0.29, 0.095]} material={A.brassMat}><boxGeometry args={[0.08, 0.05, 0.012]} /></mesh>
      </group>

      {/* 2. Red Circular Fire-Hose Reel + Black Rubber Hose & Vertical Drop Valve (Z = -7.28, X = -28.92) */}
      <group position={[-28.92, 1.62, -7.28]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={A.fireCabinetRedMat} castShadow>
          <cylinderGeometry args={[0.29, 0.29, 0.16, 24]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={A.blackRubberMat}>
          <cylinderGeometry args={[0.26, 0.26, 0.13, 20]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={A.fireCabinetRedMat}>
          <cylinderGeometry args={[0.10, 0.10, 0.19, 16]} />
        </mesh>
        <mesh position={[0.42, -0.34, 0]} material={A.firePipeRedMat}><cylinderGeometry args={[0.032, 0.032, 0.56, 10]} /></mesh>
        <mesh position={[0.42, -0.62, 0.04]} material={A.brassMat}><cylinderGeometry args={[0.018, 0.014, 0.16, 10]} /></mesh>
        <mesh position={[0.18, -0.25, 0.02]} rotation={[0, 0, -0.45]} material={A.blackRubberMat}>
          <cylinderGeometry args={[0.016, 0.016, 0.42, 8]} />
        </mesh>
      </group>

      {/* 3. Continuous Overhead Dark-Red Pipe: Vertical drop -> Horizontal along Z=-7.28 -> 90° Bend -> North past Room 6 */}
      <mesh position={[-28.28, 2.04, -7.28]} material={A.firePipeRedMat} castShadow>
        <cylinderGeometry args={[0.045, 0.045, 0.88, 12]} />
      </mesh>
      <mesh position={[-28.28, 2.48, -7.28]} material={A.firePipeRedMat}>
        <sphereGeometry args={[0.056, 12, 12]} />
      </mesh>
      <mesh position={[-29.515, 2.48, -7.28]} rotation={[0, 0, Math.PI / 2]} material={A.firePipeRedMat} castShadow>
        <cylinderGeometry args={[0.050, 0.050, 2.47, 12]} />
      </mesh>
      <mesh position={[-30.75, 2.48, -7.28]} material={A.firePipeRedMat}>
        <sphereGeometry args={[0.058, 12, 12]} />
      </mesh>
      <mesh position={[-30.75, 2.48, -11.30]} rotation={[Math.PI / 2, 0, 0]} material={A.firePipeRedMat} castShadow>
        <cylinderGeometry args={[0.050, 0.050, 8.04, 12]} />
      </mesh>

      {/* Black Iron Wall Mounting Brackets */}
      {[-28.58, -29.48, -30.30].map((bx, bi) => (
        <mesh key={`brH-${bi}`} position={[bx, 2.52, -7.35]} material={A.bracketMat}>
          <boxGeometry args={[0.04, 0.14, 0.16]} />
        </mesh>
      ))}
      {[-8.60, -10.80, -13.40].map((bz, bi) => (
        <mesh key={`brN-${bi}`} position={[-30.68, 2.52, bz]} material={A.bracketMat}>
          <boxGeometry args={[0.14, 0.14, 0.04]} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Outdoor Campus Buildings, Greenery & Daylight Sky Backdrop visible outside barred windows
 */
export function OutdoorCampusBackdrop() {
  const A = getWestAssets();
  return (
    <group>
      <mesh position={[-76, 15, -4]} rotation={[0, Math.PI / 2, 0]} material={A.skyMat}>
        <planeGeometry args={[120, 68]} />
      </mesh>
      <mesh position={[-40, 15, -44]} material={A.skyMat}>
        <planeGeometry args={[86, 68]} />
      </mesh>
      <mesh position={[-40, 15, 36]} material={A.skyMat}>
        <planeGeometry args={[86, 68]} />
      </mesh>

      <mesh position={[-54, -0.3, -4]} rotation={[-Math.PI / 2, 0, 0]} material={A.groundMat}>
        <planeGeometry args={[48, 86]} />
      </mesh>

      <group position={[-54, 10, -8]}>
        <mesh material={A.buildingCreamMat}><boxGeometry args={[8, 20, 18]} /></mesh>
        {[2, 5, 8, 11, 14, 17].map((wy, i) => (
          <mesh key={i} position={[4.05, wy - 10, 0]} material={A.buildingWindowMat}>
            <boxGeometry args={[0.12, 1.4, 15.5]} />
          </mesh>
        ))}
      </group>

      <group position={[-58, 5, 4]}>
        <mesh material={A.buildingBrickMat}><boxGeometry args={[7, 10, 9]} /></mesh>
      </group>

      <group position={[-33, 11, -30]}>
        <mesh material={A.buildingCreamMat}><boxGeometry args={[24, 22, 6]} /></mesh>
        {[3, 6, 9, 12, 15, 18].map((wy, i) => (
          <mesh key={i} position={[0, wy - 11, 3.05]} material={A.buildingWindowMat}>
            <boxGeometry args={[20, 1.6, 0.12]} />
          </mesh>
        ))}
      </group>

      {[[-43, 1.8, -1], [-45, 2.2, -13], [-42, 2.0, 7], [-46, 2.4, -20]].map(([tx, ty, tz], ti) => (
        <mesh key={ti} position={[tx, ty, tz]} material={A.foliageMat}>
          <dodecahedronGeometry args={[2.3, 0]} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * HostelWestStaircase
 * Continuous 7-floor Concrete Switchback Staircase aligned flush with the Washroom & Central Partition wall (Image 2!):
 * - Footprint: X = -34.20 .. -29.80 (4.40m wide, flush against East wall X = -29.80!), Z = +0.20 .. +4.80
 * - Left Lane (UP, X = -30.78, width 1.88m): rises +Z from Z=+0.20 to Landing Z=+3.00..+4.80
 * - Center Railing: X = -31.76
 * - Right Lane (DOWN / Next Flight, X = -32.74, width 1.82m): returns -Z with barred outer window ledge + buckets/mop on Floor 1
 */
export function HostelWestStaircase({ wingZOffset = 0, playerPosRef = null }) {
  const A = useMemo(() => getWestAssets(), []);
  const totalHeight = NUM_FLOORS * FLOOR_HEIGHT; // 23.80m
  const stepsPerFlight = 10;
  const halfH = FLOOR_HEIGHT / 2; // 1.70m
  const treadD = 0.28;
  const riserH = halfH / stepsPerFlight; // 0.17m
  const upLaneX = -31.50;
  const downLaneX = -33.24;
  const upLaneW = 1.66;
  const downLaneW = 1.66;
  const startZ = 0.20;
  const landStartZ = 3.00;
  const landEndZ = 4.80;
  const westWallX = -34.20;
  const eastWallX = -30.65;
  const railX = -32.36;
  const rampRun = 2.88;
  const rampLen = Math.hypot(rampRun, halfH);
  const rampAngle = Math.atan2(halfH, rampRun);
  const cosT = Math.cos(rampAngle);
  const sinT = Math.sin(rampAngle);
  const ht = 0.08;

  return (
    <group position={[0, 0, wingZOffset]}>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[(eastWallX - westWallX) / 2, 0.08, (landEndZ - startZ) / 2]} position={[(eastWallX + westWallX) / 2, -0.08, (landEndZ + startZ) / 2]} />
        <mesh position={[(eastWallX + westWallX) / 2, -0.08, (landEndZ + startZ) / 2]} material={A.floorMatStair} receiveShadow>
          <boxGeometry args={[eastWallX - westWallX, 0.16, landEndZ - startZ]} />
        </mesh>

        <CuboidCollider args={[(eastWallX - westWallX) / 2 + 0.1, 0.10, (landEndZ - startZ) / 2 + 0.1]} position={[(eastWallX + westWallX) / 2, totalHeight + 0.10, (landEndZ + startZ) / 2]} />
        <mesh position={[(eastWallX + westWallX) / 2, totalHeight + 0.10, (landEndZ + startZ) / 2]} material={A.beamMat}>
          <boxGeometry args={[eastWallX - westWallX + 0.2, 0.20, landEndZ - startZ + 0.2]} />
        </mesh>

        {/* Continuous flush East enclosure wall at X = -29.80 */}
        <CuboidCollider args={[0.10, totalHeight / 2, (landEndZ - startZ) / 2]} position={[eastWallX + 0.10, totalHeight / 2, (landEndZ + startZ) / 2]} />
        <mesh position={[eastWallX + 0.10, totalHeight / 2, (landEndZ + startZ) / 2]} material={A.wallMat} receiveShadow>
          <boxGeometry args={[0.20, totalHeight, landEndZ - startZ]} />
        </mesh>

        {/* South back landing wall collider (X: -34.20 .. -29.80, Z = +4.80) */}
        <CuboidCollider args={[(eastWallX - westWallX + 0.4) / 2, totalHeight / 2, 0.10]} position={[(eastWallX + westWallX) / 2, totalHeight / 2, landEndZ + 0.10]} />
      </RigidBody>

      {Array.from({ length: NUM_FLOORS }).map((_, floorIdx) => {
        const floorY = floorIdx * FLOOR_HEIGHT;
        const isLast = floorIdx === NUM_FLOORS - 1;
        return (
          <group key={`wstair-lvl-${floorIdx}`}>
            {/* South Stairwell Back Wall + Wide Barred Opening */}
            <mesh position={[(eastWallX + westWallX) / 2, floorY + 0.50, landEndZ + 0.10]} material={A.apronWallMat}>
              <boxGeometry args={[eastWallX - westWallX + 0.4, 1.0, 0.20]} />
            </mesh>
            <mesh position={[(eastWallX + westWallX) / 2, floorY + 3.05, landEndZ + 0.10]} material={A.wallMat}>
              <boxGeometry args={[eastWallX - westWallX + 0.4, 0.70, 0.20]} />
            </mesh>
            <BarredHostelWindow position={[(eastWallX + westWallX) / 2, floorY + 1.85, landEndZ + 0.05]} width={3.40} height={1.70} barSpacing={0.22} />

            {/* Right Outer Barred Window Opening beside Staircase (Phase 5 + Image 2 right side!) */}
            <RigidBody type="fixed" colliders={false}>
              <CuboidCollider args={[0.10, FLOOR_HEIGHT / 2, (landEndZ - startZ) / 2]} position={[westWallX - 0.10, floorY + FLOOR_HEIGHT / 2, (landEndZ + startZ) / 2]} />
            </RigidBody>
            <mesh position={[westWallX - 0.10, floorY + 0.52, (landEndZ + startZ) / 2]} material={A.apronWallMat}>
              <boxGeometry args={[0.20, 1.04, landEndZ - startZ]} />
            </mesh>
            <mesh position={[westWallX - 0.10, floorY + 3.08, (landEndZ + startZ) / 2]} material={A.wallMat}>
              <boxGeometry args={[0.20, 0.64, landEndZ - startZ]} />
            </mesh>
            <BarredHostelWindow
              position={[westWallX - 0.04, floorY + 1.90, (landEndZ + startZ) / 2]}
              rotation={[0, Math.PI / 2, 0]}
              width={4.40}
              height={1.72}
              barSpacing={0.22}
            />

            {/* Overhead Beam right at Stair Start (Z = +0.20) matching Image 2 */}
            <mesh position={[(eastWallX + westWallX) / 2, floorY + 2.78, startZ]} material={A.beamMat} castShadow>
              <boxGeometry args={[eastWallX - westWallX, 0.44, 0.30]} />
            </mesh>

            {floorIdx === 0 && (
              <RigidBody type="fixed" colliders={false}>
                <CuboidCollider args={[0.82, 0.50, 0.05]} position={[downLaneX, floorY + 0.50, startZ + 0.05]} />
                <mesh position={[downLaneX, floorY + 0.92, startZ + 0.05]} material={A.railingMat}>
                  <boxGeometry args={[1.64, 0.04, 0.06]} />
                </mesh>
              </RigidBody>
            )}

            {isLast && (
              <RigidBody type="fixed" colliders={false}>
                <CuboidCollider args={[0.83, 0.50, 0.05]} position={[upLaneX, floorY + 0.50, startZ + 0.05]} />
                <mesh position={[upLaneX, floorY + 0.92, startZ + 0.05]} material={A.railingMat}>
                  <boxGeometry args={[1.66, 0.04, 0.06]} />
                </mesh>
              </RigidBody>
            )}

            {/* Two Red Buckets & Mop resting on Floor 1 right-corner near Barred Window (Image 2 right foreground!) */}
            {floorIdx === 0 && (
              <group position={[westWallX + 0.40, floorY, startZ + 0.55]}>
                <mesh position={[0, 0.16, 0]} material={A.fireCabinetRedMat} castShadow>
                  <cylinderGeometry args={[0.15, 0.11, 0.32, 16]} />
                </mesh>
                <mesh position={[0.32, 0.15, -0.16]} material={A.fireCabinetRedMat} castShadow>
                  <cylinderGeometry args={[0.14, 0.10, 0.30, 16]} />
                </mesh>
                <mesh position={[0.16, 0.68, 0.02]} rotation={[0.12, 0, 0.45]} material={A.darkDoorMat} castShadow>
                  <cylinderGeometry args={[0.015, 0.015, 1.42, 8]} />
                </mesh>
              </group>
            )}

            {!isLast && (
              <group>
                {/* Flight 1 (UP +Z along East Wall) */}
                {Array.from({ length: stepsPerFlight }).map((_, si) => {
                  const sz = startZ + si * treadD + treadD / 2;
                  const topY = floorY + (si + 1) * riserH;
                  return (
                    <group key={`wf1-${si}`}>
                      <mesh position={[upLaneX, topY - riserH / 2, sz]} material={A.riserMat} castShadow receiveShadow>
                        <boxGeometry args={[upLaneW, riserH, treadD + 0.01]} />
                      </mesh>
                      <mesh position={[upLaneX, topY - 0.014, sz - 0.008]} material={A.treadMat} receiveShadow>
                        <boxGeometry args={[upLaneW, 0.028, treadD + 0.02]} />
                      </mesh>
                      <mesh position={[upLaneX, topY - 0.012, sz - treadD / 2 - 0.006]} material={A.nosingMat}>
                        <boxGeometry args={[upLaneW, 0.032, 0.024]} />
                      </mesh>
                      <mesh position={[eastWallX - 0.015, topY + 0.045, sz]} material={A.skirtingMat}>
                        <boxGeometry args={[0.025, 0.11, treadD + 0.02]} />
                      </mesh>
                    </group>
                  );
                })}

                <mesh position={[upLaneX, floorY + halfH / 2 - 0.11 * cosT, (startZ + landStartZ) / 2 + 0.11 * sinT]} rotation={[-rampAngle, 0, 0]} material={A.soffitMat} receiveShadow>
                  <boxGeometry args={[upLaneW, 0.22, 3.30]} />
                </mesh>

                {/* Metal Center Handrail & Vertical Balusters */}
                <group position={[railX, floorY + halfH / 2, (startZ + landStartZ) / 2]} rotation={[-rampAngle, 0, 0]}>
                  <mesh position={[0, 0.92, 0]} material={A.railingMat} castShadow>
                    <boxGeometry args={[0.06, 0.035, 3.25]} />
                  </mesh>
                  {[0.28, 0.50, 0.72].map((ry, ri) => (
                    <mesh key={ri} position={[0, ry, 0]} material={A.railingMat}>
                      <boxGeometry args={[0.022, 0.022, 3.25]} />
                    </mesh>
                  ))}
                </group>
                {[0, 0.33, 0.66, 1].map((f, pi) => (
                  <mesh key={pi} position={[railX, floorY + f * halfH + 0.46, startZ + f * 2.80]} material={A.railingMat}>
                    <boxGeometry args={[0.045, 0.92, 0.045]} />
                  </mesh>
                ))}

                {/* Intermediate Landing */}
                <mesh position={[(eastWallX + westWallX) / 2, floorY + halfH - 0.08, (landStartZ + landEndZ) / 2]} material={A.floorMatLanding} receiveShadow>
                  <boxGeometry args={[eastWallX - westWallX, 0.16, landEndZ - landStartZ]} />
                </mesh>
                <mesh position={[(eastWallX + westWallX) / 2, floorY + halfH - 0.165, (landStartZ + landEndZ) / 2]} material={A.soffitMat}>
                  <boxGeometry args={[eastWallX - westWallX, 0.02, landEndZ - landStartZ]} />
                </mesh>

                {/* Flight 2 (UP -Z returning to next floor landing) */}
                {Array.from({ length: stepsPerFlight }).map((_, si) => {
                  const sz = landStartZ - si * treadD - treadD / 2;
                  const topY = floorY + halfH + (si + 1) * riserH;
                  return (
                    <group key={`wf2-${si}`}>
                      <mesh position={[downLaneX, topY - riserH / 2, sz]} material={A.riserMat} castShadow receiveShadow>
                        <boxGeometry args={[downLaneW, riserH, treadD + 0.01]} />
                      </mesh>
                      <mesh position={[downLaneX, topY - 0.014, sz + 0.008]} material={A.treadMat} receiveShadow>
                        <boxGeometry args={[downLaneW, 0.028, treadD + 0.02]} />
                      </mesh>
                      <mesh position={[downLaneX, topY - 0.012, sz + treadD / 2 + 0.006]} material={A.nosingMat}>
                        <boxGeometry args={[downLaneW, 0.032, 0.024]} />
                      </mesh>
                    </group>
                  );
                })}

                <mesh position={[downLaneX, floorY + halfH + halfH / 2 - 0.11 * cosT, (startZ + landStartZ) / 2 - 0.11 * sinT]} rotation={[rampAngle, 0, 0]} material={A.soffitMat} receiveShadow>
                  <boxGeometry args={[downLaneW + 0.04, 0.22, 3.30]} />
                </mesh>

                {/* Smooth Slope Colliders + Center Rail Divider */}
                <RigidBody type="fixed" colliders={false}>
                  <CuboidCollider
                    args={[upLaneW / 2, ht, rampLen / 2]}
                    position={[upLaneX, floorY + halfH / 2 - ht * cosT, 1.52 + ht * sinT]}
                    rotation={[-rampAngle, 0, 0]}
                  />
                  <CuboidCollider
                    args={[(eastWallX - westWallX) / 2, 0.08, (landEndZ - landStartZ) / 2]}
                    position={[(eastWallX + westWallX) / 2, floorY + halfH - 0.08, (landStartZ + landEndZ) / 2]}
                  />
                  <CuboidCollider
                    args={[downLaneW / 2, ht, rampLen / 2]}
                    position={[downLaneX, floorY + halfH + halfH / 2 - ht * cosT, 1.60 - ht * sinT]}
                    rotation={[rampAngle, 0, 0]}
                  />
                  <CuboidCollider args={[0.06, FLOOR_HEIGHT / 2, 1.45]} position={[railX, floorY + FLOOR_HEIGHT / 2, 1.65]} />
                </RigidBody>
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
}

/**
 * HostelWestLobby
 * Architecturally accurate recreation of the Real Hostel Lobby, Left Recessed Open Bay, Central Partition + Washroom, & Staircase:
 * - Main Lobby: X = -34.20 .. -29.80, Z = -15.40 .. +0.20 (matching Image 1 & 2 floor width)
 * - Left Recessed Open Bay (Z = -9.40 .. -4.60, X = -29.80 .. -26.40):
 *     Shows large dark brown rear wall (X = -28.00), light beige right wall (Z = -4.60), darker floor + threshold strip,
 *     heavy overhead beam, red fire cabinet + circular hose reel + 90° red pipe at the left-upper corner (Images 2 & 3).
 *     Screens out Wing A corridor doors from the lobby-facing view while connecting seamlessly via an unobstructed 1.65m x 1.52m L-turn into Wing A!
 * - Central Wall Partition + Washroom beside Stairs (flush X = -29.80, Z = -4.60 .. +0.20):
 *     Aged plaster partition with electrical conduit + red call box -> Interactive Washroom Door ('7', empty walkable interior behind it)
 *     -> white light switch -> Horizontal Black Louvered Vent Window -> Concrete Staircase at Z = +0.20 .. +4.80!
 */
export function HostelWestLobby({ floorY = 0, floorIdx = 0, wingTag = 'A', wingZOffset = 0, playerPosRef = null }) {
  const A = useMemo(() => getWestAssets(), []);
  const lightMainRef = useRef();
  const lightSouthRef = useRef();
  const lightNorthRef = useRef();
  const H = 3.0;

  useFrame(() => {
    const p = playerPosRef?.current;
    if (!p) return;
    const lz = p[2] - wingZOffset;
    const nearLobby = Math.abs(p[1] - floorY) < 2.6 && p[0] < -22.5 && lz > -18.0 && lz < 10.0;
    if (lightMainRef.current) lightMainRef.current.visible = nearLobby;
    if (lightSouthRef.current) lightSouthRef.current.visible = nearLobby && lz > -7.0;
    if (lightNorthRef.current) lightNorthRef.current.visible = nearLobby && lz < -4.0;
  });

  return (
    <group position={[0, floorY, wingZOffset]}>
      {/* ================= 1. WALKABLE STONE FLOORS & OFF-WHITE CEILINGS ================= */}
      <RigidBody type="fixed" colliders={false}>
        {/* Main Lobby Slab (X: -34.20 .. -30.65, Z: -15.40 .. +0.20 -> 3.55m x 15.60m) */}
        <CuboidCollider args={[1.775, 0.05, 7.80]} position={[-32.425, -0.05, -7.60]} />
        <mesh position={[-32.425, -0.05, -7.60]} material={A.floorMatMain} receiveShadow>
          <boxGeometry args={[3.55, 0.10, 15.60]} />
        </mesh>

        {/* Straight Rectangular Box-Channel Corridor Connector to Wing A (X: -30.65 .. -26.40, Z: -7.40 .. -4.60 — seamless tiles!) */}
        <CuboidCollider args={[2.125, 0.05, 1.40]} position={[-28.525, -0.05, -6.00]} />
        <mesh position={[-28.525, -0.05, -6.00]} material={A.floorMatRecess} receiveShadow>
          <boxGeometry args={[4.25, 0.10, 2.80]} />
        </mesh>

        {/* Ceilings (Main Lobby + Continuous Wing A Corridor Channel) */}
        <CuboidCollider args={[1.775, 0.05, 7.80]} position={[-32.425, H + 0.05, -7.60]} />
        <mesh position={[-32.425, H + 0.05, -7.60]} material={A.ceilingMat}><boxGeometry args={[3.55, 0.10, 15.60]} /></mesh>
        <CuboidCollider args={[2.125, 0.05, 1.40]} position={[-28.525, H + 0.05, -6.00]} />
        <mesh position={[-28.525, H + 0.05, -6.00]} material={A.ceilingMat}><boxGeometry args={[4.25, 0.10, 2.80]} /></mesh>

        {/* ================= 2. WEST OUTER BARRED WINDOW WALL (X = -34.20 — IMAGES 1 & 2!) ================= */}
        <CuboidCollider args={[0.10, 0.525, 7.80]} position={[-34.30, 0.525, -7.60]} />
        <mesh position={[-34.30, 0.525, -7.60]} material={A.apronWallMat} receiveShadow><boxGeometry args={[0.20, 1.05, 15.60]} /></mesh>
        <CuboidCollider args={[0.10, 0.325, 7.80]} position={[-34.30, 3.075, -7.60]} />
        <mesh position={[-34.30, 3.075, -7.60]} material={A.wallMat}><boxGeometry args={[0.20, 0.65, 15.60]} /></mesh>

        {/* Solid Structural Column separating Small Vertical Window & Big Horizontal Window (Z: -2.95..-1.65) */}
        <CuboidCollider args={[0.22, H / 2, 0.65]} position={[-34.18, H / 2, -2.30]} />
        <mesh position={[-34.18, H / 2, -2.30]} material={A.apronWallMat} castShadow receiveShadow>
          <boxGeometry args={[0.44, H, 1.30]} />
        </mesh>
        <CuboidCollider args={[0.10, 0.85, 2.875]} position={[-34.30, 1.90, -12.525]} />
        <mesh position={[-34.30, 1.90, -12.525]} material={A.apronWallMat}><boxGeometry args={[0.20, 1.70, 5.75]} /></mesh>
        {/* Window invisible colliders */}
        <CuboidCollider args={[0.06, 0.85, 3.35]} position={[-34.26, 1.90, -6.30]} />
        <CuboidCollider args={[0.06, 0.85, 0.925]} position={[-34.26, 1.90, -0.725]} />

        {/* ================= 3. STRAIGHT RECTANGULAR WING A CHANNEL (Z: -7.40 .. -4.60 — FLUSH WITH D-101 & D-102!) ================= */}
        {/* Straight North Corridor Wall (Z = -7.40, X: -30.65 .. -26.40 — Fire Cabinet & Hose Reel mount flat here!) */}
        <CuboidCollider args={[2.125, H / 2, 0.10]} position={[-28.525, H / 2, -7.50]} />
        <mesh position={[-28.525, H / 2, -7.50]} material={A.wallMat} castShadow receiveShadow>
          <boxGeometry args={[4.25, H, 0.20]} />
        </mesh>
        <mesh position={[-28.525, 0.06, -7.385]} material={A.skirtingMat}><boxGeometry args={[4.25, 0.12, 0.03]} /></mesh>

        {/* Straight South Corridor Wall (Z = -4.60, X: -30.65 .. -26.40 — flush with D-102!) */}
        <CuboidCollider args={[2.125, H / 2, 0.10]} position={[-28.525, H / 2, -4.50]} />
        <mesh position={[-28.525, H / 2, -4.50]} material={A.wallMat} castShadow receiveShadow>
          <boxGeometry args={[4.25, H, 0.20]} />
        </mesh>
        <mesh position={[-28.525, 0.06, -4.615]} material={A.skirtingMat}><boxGeometry args={[4.25, 0.12, 0.03]} /></mesh>

        {/* ================= 4. CENTRAL PARTITION + WASHROOM DOOR + LOUVERED VENT (FLUSH AT X = -30.65, Z = -4.60 .. +0.20!) ================= */}
        {/* Solid Front Partition Face (Z: -4.60 .. -3.30) */}
        <CuboidCollider args={[0.10, H / 2, 0.65]} position={[-30.55, H / 2, -3.95]} />
        <mesh position={[-30.55, H / 2, -3.95]} material={A.wallMat} castShadow receiveShadow>
          <boxGeometry args={[0.20, H, 1.30]} />
        </mesh>

        {/* Header above Washroom Doorway (Z: -3.30 .. -2.30, Y: 2.15 .. 3.00) */}
        <CuboidCollider args={[0.10, 0.425, 0.50]} position={[-30.55, 2.575, -2.80]} />
        <mesh position={[-30.55, 2.575, -2.80]} material={A.wallMat}>
          <boxGeometry args={[0.20, 0.85, 1.00]} />
        </mesh>

        {/* Middle Strip + Louvered Window Wall up to Staircase (Z: -2.30 .. +0.20) */}
        <CuboidCollider args={[0.10, H / 2, 0.30]} position={[-30.55, H / 2, -2.00]} />
        <mesh position={[-30.55, H / 2, -2.00]} material={A.wallMat} receiveShadow><boxGeometry args={[0.20, H, 0.60]} /></mesh>

        {/* Below Louvered Window (Z: -1.70 .. -0.60, Y: 0 .. 1.62) */}
        <CuboidCollider args={[0.10, 0.81, 0.55]} position={[-30.55, 0.81, -1.15]} />
        <mesh position={[-30.55, 0.81, -1.15]} material={A.wallMat} receiveShadow><boxGeometry args={[0.20, 1.62, 1.10]} /></mesh>
        {/* Above Louvered Window (Z: -1.70 .. -0.60, Y: 2.22 .. 3.00) */}
        <CuboidCollider args={[0.10, 0.39, 0.55]} position={[-30.55, 2.61, -1.15]} />
        <mesh position={[-30.55, 2.61, -1.15]} material={A.wallMat}><boxGeometry args={[0.20, 0.78, 1.10]} /></mesh>

        {/* Strip beside Staircase edge (Z: -0.60 .. +0.20) */}
        <CuboidCollider args={[0.10, H / 2, 0.40]} position={[-30.55, H / 2, -0.20]} />
        <mesh position={[-30.55, H / 2, -0.20]} material={A.wallMat} receiveShadow><boxGeometry args={[0.20, H, 0.80]} /></mesh>

        {/* Continuous Lower Skirting along Central Partition & Stair Approach */}
        <mesh position={[-30.665, 0.06, -3.95]} material={A.skirtingMat}><boxGeometry args={[0.03, 0.12, 1.30]} /></mesh>
        <mesh position={[-30.665, 0.06, -1.05]} material={A.skirtingMat}><boxGeometry args={[0.03, 0.12, 2.50]} /></mesh>

        {/* ================= 5. STRAIGHT EAST LOBBY WALL (ROOM 6 -> WING A CORNER: X = -30.65, Z: -15.40 .. -7.40) ================= */}
        <CuboidCollider args={[0.10, H / 2, 4.00]} position={[-30.55, H / 2, -11.40]} />
        <mesh position={[-30.55, H / 2, -11.40]} material={A.wallMat} castShadow receiveShadow>
          <boxGeometry args={[0.20, H, 8.00]} />
        </mesh>
        <mesh position={[-30.665, 0.06, -11.40]} material={A.skirtingMat}><boxGeometry args={[0.03, 0.12, 8.00]} /></mesh>

        <CuboidCollider args={[1.775, 0.525, 0.10]} position={[-32.425, 0.525, -15.50]} />
        <mesh position={[-32.425, 0.525, -15.50]} material={A.apronWallMat} receiveShadow><boxGeometry args={[3.55, 1.05, 0.20]} /></mesh>
        <CuboidCollider args={[1.775, 0.325, 0.10]} position={[-32.425, 3.075, -15.50]} />
        <mesh position={[-32.425, 3.075, -15.50]} material={A.wallMat}><boxGeometry args={[3.55, 0.65, 0.20]} /></mesh>
        <CuboidCollider args={[1.775, 0.85, 0.06]} position={[-32.425, 1.90, -15.45]} />
      </RigidBody>

      {/* ================= BARRED WINDOWS (WEST & NORTH COURTYARD) ================= */}
      <BarredHostelWindow position={[-34.22, 1.90, -6.30]} rotation={[0, Math.PI / 2, 0]} width={6.60} height={1.70} barSpacing={0.23} hasCCTV={true} />
      <BarredHostelWindow position={[-34.22, 1.90, -0.725]} rotation={[0, Math.PI / 2, 0]} width={1.80} height={1.70} barSpacing={0.21} />
      <BarredHostelWindow position={[-32.425, 1.90, -15.42]} rotation={[0, 0, 0]} width={3.40} height={1.70} barSpacing={0.23} />

      {/* ================= STRUCTURAL CEILING BEAMS (ALIGNED TO STRAIGHT CORRIDOR GRID) ================= */}
      {/* Longitudinal Header Beam along X = -30.65 (Z = -7.40 .. +0.20) */}
      <mesh position={[-30.65, H - 0.24, -3.60]} material={A.beamMat} castShadow>
        <boxGeometry args={[0.28, 0.48, 7.60]} />
      </mesh>
      {/* Transverse Beam 1 across Lobby right at Washroom / Partition edge (Z = -3.30) */}
      <mesh position={[-32.425, H - 0.22, -3.30]} material={A.beamMat} castShadow>
        <boxGeometry args={[3.55, 0.44, 0.34]} />
      </mesh>
      {/* Transverse Beam 2 aligned flush with Wing A North edge (Z = -7.40) */}
      <mesh position={[-32.425, H - 0.22, -7.40]} material={A.beamMat} castShadow>
        <boxGeometry args={[3.55, 0.44, 0.34]} />
      </mesh>
      {/* Transverse Beam 3 toward North Courtyard Window (Z = -13.60) */}
      <mesh position={[-32.425, H - 0.22, -13.60]} material={A.beamMat} castShadow>
        <boxGeometry args={[3.55, 0.44, 0.34]} />
      </mesh>

      {/* ================= HORIZONTAL BLACK LOUVERED EXHAUST VENT BESIDE WASHROOM DOOR (IMAGE 2!) ================= */}
      <group position={[-30.63, 1.92, -1.15]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh material={A.graniteFrameMat}><boxGeometry args={[1.08, 0.58, 0.16]} /></mesh>
        <mesh position={[0, 0, -0.02]} material={A.cctvBlackMat}><boxGeometry args={[1.00, 0.50, 0.04]} /></mesh>
        {[-0.17, -0.085, 0, 0.085, 0.17].map((ly, li) => (
          <mesh key={li} position={[0, ly, 0.05]} rotation={[0.42, 0, 0]} material={A.ventLouverMat} castShadow>
            <boxGeometry args={[0.98, 0.055, 0.022]} />
          </mesh>
        ))}
      </group>

      {/* ================= ELECTRICAL CONDUIT, FIRE CALL BOX & SWITCH PLATE (IMAGE 2!) ================= */}
      <group position={[-30.67, 0, -3.58]}>
        {/* Red fire alarm call point */}
        <mesh position={[0, 1.48, 0]} material={A.fireCabinetRedMat} castShadow><boxGeometry args={[0.045, 0.11, 0.11]} /></mesh>
        {/* Vertical white electrical conduit */}
        <mesh position={[0, 2.02, 0]} material={A.conduitWhiteMat}><cylinderGeometry args={[0.011, 0.011, 1.00, 8]} /></mesh>
        {/* Horizontal white electrical conduit turning onto corner toward Open Bay */}
        <mesh position={[0, 2.52, -0.45]} rotation={[Math.PI / 2, 0, 0]} material={A.conduitWhiteMat}>
          <cylinderGeometry args={[0.011, 0.011, 0.90, 8]} />
        </mesh>
      </group>
      {/* White light switch plate between Washroom Door and Louvered Window */}
      <mesh position={[-30.66, 1.32, -2.02]} material={A.plaqueWhiteMat}><boxGeometry args={[0.02, 0.14, 0.11]} /></mesh>

      {/* ================= INTERACTIVE WASHROOM DOOR (CLOSE TO CORRIDOR & STAIRS!) & ROOM 6 ================= */}
      <WashroomStairSideEntrance
        doorId={`door-west-washroom-${wingTag}-f${floorIdx}`}
        position={[-30.63, 0, -2.80]}
        playerPosRef={playerPosRef}
        floorIdx={floorIdx}
      />

      <RoomSixEntrance
        position={[-30.65, 0, -12.80]}
        rotation={[0, -Math.PI / 2, 0]}
        roomNumber={floorIdx === 0 ? '6' : `F${floorIdx}-6`}
      />

      {/* ================= REAL HOSTEL WASHROOM (4 SINKS, 3 URINALS, 4 PARALLEL TOILET + BATHROOM CHAMBERS!) ================= */}
      <HostelWashroom floorIdx={floorIdx} floorY={floorY} wingZOffset={wingZOffset} playerPosRef={playerPosRef} />

      {/* ================= RED FIRE-SAFETY CABINET, HOSE REEL & CONTINUOUS 90° PIPE ================= */}
      <CornerFireSafetyAssembly />

      {/* ================= INSTITUTIONAL CEILING TUBE LIGHTS & NATURAL WINDOW LIGHTING ================= */}
      <group position={[-32.425, H - 0.03, -6.2]}>
        <mesh material={A.fixtureBodyMat}><boxGeometry args={[0.08, 0.04, 1.35]} /></mesh>
        <mesh position={[0, -0.02, 0]} material={A.tubeGlowMat}><boxGeometry args={[0.06, 0.02, 1.28]} /></mesh>
      </group>
      <group position={[-32.425, H - 0.03, -12.6]}>
        <mesh material={A.fixtureBodyMat}><boxGeometry args={[1.35, 0.04, 0.08]} /></mesh>
        <mesh position={[0, -0.02, 0]} material={A.tubeGlowMat}><boxGeometry args={[1.28, 0.02, 0.06]} /></mesh>
      </group>

      <pointLight ref={lightMainRef} position={[-32.4, 2.25, -5.8]} intensity={3.1} distance={14} color="#fff7eb" visible={false} />
      <pointLight ref={lightSouthRef} position={[-31.6, 2.40, -1.0]} intensity={2.3} distance={11} color="#fff5e6" visible={false} />
      <pointLight ref={lightNorthRef} position={[-31.6, 2.40, -11.5]} intensity={2.2} distance={11} color="#fff5e6" visible={false} />
    </group>
  );
}
