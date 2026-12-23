import React, { useMemo, useState, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import { Html } from '@react-three/drei';
import { getHostelTextures, getPlaqueMaterial } from '../utils/hostelTextures';
import { HostelRoomUnit } from './HostelRoomUnit';
import { HostelVendingMachine } from './HostelVendingMachine';
import { doorRegistry, FLOOR_HEIGHT } from '../utils/worldSimulation';
import { graphicsBridge } from '../utils/graphicsSettings';

const _wPos = new THREE.Vector3();
const _camDir = new THREE.Vector3();

// Shared procedural textures & materials for the entire corridor (built once)
let _corridorAssets = null;
function getCorridorAssets() {
  if (_corridorAssets) return _corridorAssets;
  const T = getHostelTextures();

  // Weathered Concrete Parapet & Structural Edge Texture
  const parapetCanvas = document.createElement('canvas');
  parapetCanvas.width = 512;
  parapetCanvas.height = 256;
  const pctx = parapetCanvas.getContext('2d');
  if (pctx) {
    const pg = pctx.createLinearGradient(0, 0, 0, 256);
    pg.addColorStop(0.0, '#c8b39e');
    pg.addColorStop(0.18, '#d4c1ae');
    pg.addColorStop(0.82, '#c5b19d');
    pg.addColorStop(1.0, '#a6917d');
    pctx.fillStyle = pg;
    pctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 3200; i++) {
      pctx.fillStyle = i % 2 === 0 ? 'rgba(55,42,30,0.045)' : 'rgba(255,248,238,0.035)';
      pctx.fillRect((i * 89) % 512, (i * 173) % 256, 3 + (i % 5), 3 + (i % 4));
    }
  }
  const parapetTex = new THREE.CanvasTexture(parapetCanvas);
  parapetTex.wrapS = parapetTex.wrapT = THREE.RepeatWrapping;
  parapetTex.repeat.set(3, 1);
  parapetTex.anisotropy = 16;
  parapetTex.colorSpace = THREE.SRGBColorSpace;

  _corridorAssets = {
    corridorFloorMat: new THREE.MeshStandardMaterial({
      map: T.corridorFloorMap,
      roughnessMap: T.corridorRoughMap,
      bumpMap: T.floorBump,
      bumpScale: 0.012,
      roughness: 0.38,
      metalness: 0.12,
      envMapIntensity: 1.05,
    }),
    corridorWallMat: new THREE.MeshStandardMaterial({
      map: T.corridorWallMap,
      bumpMap: T.plasterBump,
      bumpScale: 0.016,
      roughness: 0.86,
      metalness: 0.02,
      envMapIntensity: 0.65,
    }),
    parapetWallMat: new THREE.MeshStandardMaterial({
      map: parapetTex,
      bumpMap: T.plasterBump,
      bumpScale: 0.018,
      roughness: 0.84,
      metalness: 0.03,
      envMapIntensity: 0.55,
    }),
    balconyRailMat: new THREE.MeshStandardMaterial({
      color: '#cdd4dc',
      roughness: 0.24,
      metalness: 0.86,
      envMapIntensity: 1.35,
    }),
    ceilingPlasterMat: new THREE.MeshStandardMaterial({
      map: T.ceilingMap,
      bumpMap: T.plasterBump,
      bumpScale: 0.008,
      roughness: 0.90,
      metalness: 0.02,
    }),
    concreteBeamMat: new THREE.MeshStandardMaterial({ color: '#ceb39c', roughness: 0.82, metalness: 0.02 }),
    skirtingMat: new THREE.MeshStandardMaterial({ color: '#45494e', roughness: 0.42, metalness: 0.08 }),
    concreteTrimMat: new THREE.MeshStandardMaterial({ color: '#d4c3b4', roughness: 0.84 }),
    doorLeafMat: new THREE.MeshStandardMaterial({ color: '#8e969d', roughness: 0.45, metalness: 0.25 }),
    handleChromeMat: new THREE.MeshStandardMaterial({ color: '#d1d5db', roughness: 0.15, metalness: 0.9 }),
    blackWindowFrameMat: new THREE.MeshStandardMaterial({ color: '#18191c', roughness: 0.35, metalness: 0.4 }),
    glassMat: new THREE.MeshPhysicalMaterial({ color: '#d0e8f5', transparent: true, opacity: 0.28, roughness: 0.08 }),
    curtainMat: new THREE.MeshStandardMaterial({ color: '#dcd5c3', roughness: 0.9 }),
    placardWhiteMat: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 }),
    placardDarkMat: new THREE.MeshBasicMaterial({ color: '#0f172a' }),
    ventDarkMat: new THREE.MeshBasicMaterial({ color: '#1a1d20' }),
    fixtureBodyMat: new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.3 }),
    fixtureGlowMat: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    redMat: new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35, metalness: 0.15 }),
    fireGlassMat: new THREE.MeshPhysicalMaterial({ color: '#e2f3ff', transparent: true, opacity: 0.45, roughness: 0.1 }),
    blackRubberMat: new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.85 }),
    brassMat: new THREE.MeshStandardMaterial({ color: '#ca8a04', roughness: 0.3, metalness: 0.8 }),
    vestibuleWallMat: new THREE.MeshBasicMaterial({ color: '#dcd5cb' }),
    vestibuleFloorMat: new THREE.MeshBasicMaterial({ color: '#8f969e' }),
  };
  return _corridorAssets;
}

/**
 * CorridorRoomBay
 * Complete 4.8m corridor wall bay + doorway + security-grill window + attached Room 112 interior.
 * - Zero gaps between adjacent bays
 * - Door has a real Rapier physics collider when closed; swings cleanly into the room when opened
 * - Prompt only shows when within 2.5m AND pointing/looking toward the door
 */
function CorridorRoomBay({
  roomNumber = 'D-101',
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  playerPosRef = null,
  initialOpen = false,
  isActiveFloor = true,
}) {
  const [isOpen, setIsOpen] = useState(initialOpen);
  const isOpenRef = useRef(initialOpen);
  isOpenRef.current = isOpen;
  const [isNear, setIsNear] = useState(false);
  const isNearRef = useRef(false);
  const [interiorMounted, setInteriorMounted] = useState(
    () => Boolean(isActiveFloor && Math.abs(position[0]) <= 10.5 && Math.abs(position[2]) <= 10.5)
  );
  const interiorMountedRef = useRef(interiorMounted);
  const doorSpotRef = useRef();
  const pivotRef = useRef();
  const currentAngle = useRef(initialOpen ? -Math.PI * 0.58 : 0);
  const doorWorldPosRef = useRef(null);

  const A = getCorridorAssets();

  useEffect(() => {
    if (!doorSpotRef.current) return;
    doorSpotRef.current.getWorldPosition(_wPos);
    doorWorldPosRef.current = _wPos.clone();
    const doorId = `door-${roomNumber}`;
    doorRegistry.set(doorId, {
      x: doorWorldPosRef.current.x,
      y: doorWorldPosRef.current.y,
      z: doorWorldPosRef.current.z,
      getIsOpen: () => isOpenRef.current,
      setOpen: (val) => setIsOpen(Boolean(val)),
    });
    return () => {
      doorRegistry.delete(doorId);
    };
  }, [roomNumber]);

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
      if (Math.abs(dy) < 2.2 && dist < 2.5) {
        camera.getWorldDirection(_camDir);
        const horizLen = Math.hypot(_camDir.x, _camDir.z) || 1;
        const dot = (dx * _camDir.x + dz * _camDir.z) / ((dist || 1) * horizLen);
        nextNear = dot > 0.35 || dist < 0.95;
      }

      if (nextNear !== isNearRef.current) {
        isNearRef.current = nextNear;
        setIsNear(nextNear);
      }

      // Lazy stream room interior colliders & furniture only close to the player or if door is open
      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);
      const absDz = Math.abs(dz);
      const range = graphicsBridge.getPreset().interiorDist || 10.5;
      const shouldMount = isActiveFloor && absDy < 2.8 && ((absDx < range && absDz < range + 2.5) || (isOpenRef.current && absDx < range + 4 && absDz < range + 5));
      const shouldKeep = isActiveFloor && absDy < 4.2 && (absDx < range + 4.5 && absDz < range + 6.5);
      if (!interiorMountedRef.current && shouldMount) {
        interiorMountedRef.current = true;
        setInteriorMounted(true);
      } else if (interiorMountedRef.current && !shouldKeep) {
        interiorMountedRef.current = false;
        setInteriorMounted(false);
      }
    }

    // Swing door INTO the room (local -Z direction => negative Y rotation from hinge at x=-0.48)
    const target = isOpen ? -Math.PI * 0.58 : 0;
    if (Math.abs(currentAngle.current - target) > 0.001 && pivotRef.current) {
      currentAngle.current = THREE.MathUtils.lerp(currentAngle.current, target, Math.min(delta * 8, 1));
      pivotRef.current.rotation.y = currentAngle.current;
    }
  });

  useEffect(() => {
    const handleKey = (e) => {
      if (e.code === 'KeyF' && isNearRef.current) {
        setIsOpen((p) => !p);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const wallH = 3.0;

  return (
    <group position={position} rotation={rotation}>
      {/* 1. SOLID CORRIDOR BAY WALL WITH DOORWAY (X: -0.15..+0.85) & WINDOW (X: -1.45..-0.25) CUTOUTS */}
      <RigidBody type="fixed" colliders={false}>
        {/* Left wall section (X: -2.40 to -1.45, width 0.95) */}
        <CuboidCollider args={[0.475, wallH / 2, 0.08]} position={[-1.925, wallH / 2, -0.04]} />
        <mesh position={[-1.925, wallH / 2, -0.04]} material={A.corridorWallMat} receiveShadow>
          <boxGeometry args={[0.95, wallH, 0.14]} />
        </mesh>

        {/* Below window sill (X: -1.45 to -0.25, Y: 0..1.00) */}
        <CuboidCollider args={[0.60, 0.50, 0.08]} position={[-0.85, 0.50, -0.04]} />
        <mesh position={[-0.85, 0.50, -0.04]} material={A.corridorWallMat} receiveShadow>
          <boxGeometry args={[1.20, 1.00, 0.14]} />
        </mesh>

        {/* Above window lintel (X: -1.45 to -0.25, Y: 2.20..3.00) */}
        <CuboidCollider args={[0.60, 0.40, 0.08]} position={[-0.85, 2.60, -0.04]} />
        <mesh position={[-0.85, 2.60, -0.04]} material={A.corridorWallMat} receiveShadow>
          <boxGeometry args={[1.20, 0.80, 0.14]} />
        </mesh>

        {/* Narrow pillar between window & door (X: -0.25 to -0.15, width 0.10) */}
        <CuboidCollider args={[0.05, wallH / 2, 0.08]} position={[-0.20, wallH / 2, -0.04]} />
        <mesh position={[-0.20, wallH / 2, -0.04]} material={A.corridorWallMat} receiveShadow>
          <boxGeometry args={[0.10, wallH, 0.14]} />
        </mesh>

        {/* Above door transom lintel (X: -0.15 to +0.85, Y: 2.20..3.00) */}
        <CuboidCollider args={[0.50, 0.40, 0.08]} position={[0.35, 2.60, -0.04]} />
        <mesh position={[0.35, 2.60, -0.04]} material={A.corridorWallMat} receiveShadow>
          <boxGeometry args={[1.00, 0.80, 0.14]} />
        </mesh>

        {/* Right wall section (X: +0.85 to +2.40, width 1.55) */}
        <CuboidCollider args={[0.775, wallH / 2, 0.08]} position={[1.625, wallH / 2, -0.04]} />
        <mesh position={[1.625, wallH / 2, -0.04]} material={A.corridorWallMat} receiveShadow>
          <boxGeometry args={[1.55, wallH, 0.14]} />
        </mesh>
      </RigidBody>

      {/* 2. ROOM NUMBER PLACARD */}
      <group position={[0.35, 2.62, 0.04]}>
        <mesh material={A.placardWhiteMat} castShadow>
          <boxGeometry args={[0.26, 0.10, 0.015]} />
        </mesh>
        <mesh position={[0, 0, 0.011]} material={getPlaqueMaterial(roomNumber, 'room')}>
          <planeGeometry args={[0.23, 0.075]} />
        </mesh>
      </group>

      {/* 3. DOOR FRAME + TRANSOM + INTERACTIVE SWINGING DOOR */}
      <group ref={doorSpotRef} position={[0.35, 1.10, 0]}>
        {/* Frame jambs & transom rail */}
        <mesh position={[-0.48, 0, 0.02]} material={A.concreteTrimMat}><boxGeometry args={[0.06, 2.20, 0.14]} /></mesh>
        <mesh position={[0.48, 0, 0.02]} material={A.concreteTrimMat}><boxGeometry args={[0.06, 2.20, 0.14]} /></mesh>
        <mesh position={[0, 1.10, 0.02]} material={A.concreteTrimMat}><boxGeometry args={[1.02, 0.06, 0.14]} /></mesh>
        <mesh position={[0, 0.80, 0.02]} material={A.concreteTrimMat}><boxGeometry args={[0.92, 0.05, 0.12]} /></mesh>
        <mesh position={[0, 0.95, 0.02]} material={A.ventDarkMat}>
          <planeGeometry args={[0.90, 0.24]} />
        </mesh>

        {/* Swinging Door Leaf */}
        <group position={[-0.45, -1.10, 0]}>
          <group ref={pivotRef} rotation={[0, initialOpen ? -Math.PI * 0.58 : 0, 0]}>
            <mesh
              position={[0.45, 0.95, 0]}
              material={A.doorLeafMat}
              castShadow
              receiveShadow
              onClick={(e) => { e.stopPropagation(); setIsOpen((p) => !p); }}
            >
              <boxGeometry args={[0.90, 1.88, 0.04]} />
            </mesh>
            <mesh position={[0.82, 0.95, 0.035]} material={A.handleChromeMat}>
              <boxGeometry args={[0.03, 0.14, 0.02]} />
            </mesh>
            <mesh position={[0.79, 0.95, 0.045]} material={A.handleChromeMat}>
              <boxGeometry args={[0.08, 0.02, 0.03]} />
            </mesh>
          </group>

          {/* Door Collider: solid when closed, tucked to side when open */}
          <RigidBody type="fixed" colliders={false} key={isOpen ? 'open' : 'closed'}>
            {!isOpen ? (
              <CuboidCollider args={[0.45, 0.95, 0.03]} position={[0.45, 0.95, 0]} />
            ) : (
              <CuboidCollider args={[0.03, 0.95, 0.45]} position={[0, 0.95, -0.45]} />
            )}
          </RigidBody>
        </group>
      </group>

      {/* 4. BLACK ALUMINUM SLIDING WINDOW WITH SECURITY GRILL & PARTED CURTAINS */}
      <group position={[-0.85, 1.60, 0]}>
        {/* Outer perimeter frame bars */}
        <mesh position={[0, 0.58, 0.02]} material={A.blackWindowFrameMat}><boxGeometry args={[1.22, 0.04, 0.06]} /></mesh>
        <mesh position={[0, -0.58, 0.02]} material={A.blackWindowFrameMat}><boxGeometry args={[1.22, 0.04, 0.06]} /></mesh>
        <mesh position={[-0.59, 0, 0.02]} material={A.blackWindowFrameMat}><boxGeometry args={[0.04, 1.20, 0.06]} /></mesh>
        <mesh position={[0.59, 0, 0.02]} material={A.blackWindowFrameMat}><boxGeometry args={[0.04, 1.20, 0.06]} /></mesh>
        <mesh position={[0, 0, 0.02]} material={A.blackWindowFrameMat}><boxGeometry args={[0.04, 1.15, 0.03]} /></mesh>

        {/* Transparent glass pane */}
        <mesh material={A.glassMat}>
          <boxGeometry args={[1.15, 1.15, 0.01]} />
        </mesh>

        {/* Horizontal security bars */}
        {[-0.45, -0.30, -0.15, 0, 0.15, 0.30, 0.45].map((gy, gi) => (
          <mesh key={gi} position={[0, gy, 0.035]} material={A.concreteTrimMat}>
            <boxGeometry args={[1.16, 0.015, 0.015]} />
          </mesh>
        ))}

        {/* Parted Side Curtains inside the room side */}
        <mesh position={[-0.42, 0, -0.08]} material={A.curtainMat}>
          <boxGeometry args={[0.30, 1.18, 0.04]} />
        </mesh>
        <mesh position={[0.42, 0, -0.08]} material={A.curtainMat}>
          <boxGeometry args={[0.30, 1.18, 0.04]} />
        </mesh>
      </group>

      {/* Prompt ONLY when pointing at door & near */}
      {isNear && (
        <Html position={[0.35, 1.35, 0.2]} center distanceFactor={4}>
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.92)',
              color: '#fff',
              padding: '6px 12px',
              borderRadius: '8px',
              fontSize: '11px',
              fontWeight: '700',
              whiteSpace: 'nowrap',
              border: '1px solid rgba(56, 189, 248, 0.4)',
              cursor: 'pointer',
              userSelect: 'none',
              boxShadow: '0 4px 14px rgba(0,0,0,0.5)',
            }}
            onClick={() => setIsOpen((p) => !p)}
          >
            <span style={{ color: '#38bdf8' }}>[F]</span> {isOpen ? `Close ${roomNumber}` : `Open ${roomNumber}`}
          </div>
        </Html>
      )}

      {/* 5. LAZY-STREAMED TWO-ROOM SUITE INTERIOR (Fallback lit vestibule prevents pitch-black entry gates!) */}
      {interiorMounted ? (
        <HostelRoomUnit roomId={roomNumber} playerPosRef={playerPosRef} isActiveFloor={isActiveFloor} />
      ) : (
        <group>
          <mesh position={[0, 1.50, -3.6]} material={A.vestibuleWallMat}>
            <planeGeometry args={[4.4, 3.0]} />
          </mesh>
          <mesh position={[0, 0.01, -1.8]} rotation={[-Math.PI / 2, 0, 0]} material={A.vestibuleFloorMat}>
            <planeGeometry args={[4.4, 3.6]} />
          </mesh>
          <mesh position={[0, 2.98, -1.8]} rotation={[Math.PI / 2, 0, 0]} material={A.vestibuleWallMat}>
            <planeGeometry args={[4.4, 3.6]} />
          </mesh>
        </group>
      )}
    </group>
  );
}

// Overhead Beam with dynamic light culling (zero React state updates)
function CorridorPortalBeam({ x, corridorHeight, corridorWidth, corridorCenterZ, playerPosRef, floorY = 0 }) {
  const lightRef = useRef();
  const A = getCorridorAssets();

  useFrame(() => {
    const p = playerPosRef?.current;
    if (!p || !lightRef.current) return;
    const dx = Math.abs(p[0] - x);
    const sameFloor = Math.abs(p[1] - 0.8 - floorY) < 2.6;
    const inCorridor = sameFloor && Math.abs(p[2] - corridorCenterZ) < 2.8;
    lightRef.current.visible = inCorridor && dx < 12.0;
  });

  return (
    <group position={[x, corridorHeight - 0.22, corridorCenterZ]}>
      <mesh material={A.concreteBeamMat} castShadow>
        <boxGeometry args={[0.35, 0.44, corridorWidth]} />
      </mesh>
      <mesh position={[0, 0.18, 0]} material={A.fixtureBodyMat}>
        <boxGeometry args={[1.4, 0.05, 0.09]} />
      </mesh>
      <mesh position={[0, 0.155, 0]} material={A.fixtureGlowMat}>
        <boxGeometry args={[1.3, 0.02, 0.07]} />
      </mesh>
      <pointLight ref={lightRef} position={[0, -0.05, 0]} intensity={2.15} distance={9.5} color="#fff7ea" visible={false} />
    </group>
  );
}

// Overhead Beam rotated 90 degrees for the Z-axis Connecting Corridor
function ConnectingCorridorBeam({ z, corridorHeight, corridorWidth, corridorCenterX, playerPosRef, floorY = 0 }) {
  const lightRef = useRef();
  const A = getCorridorAssets();

  useFrame(() => {
    const p = playerPosRef?.current;
    if (!p || !lightRef.current) return;
    const dz = Math.abs(p[2] - z);
    const sameFloor = Math.abs(p[1] - 0.8 - floorY) < 2.6;
    const inConn = sameFloor && p[0] > 23.0 && p[0] < 31.5;
    lightRef.current.visible = inConn && dz < 14.5;
  });

  return (
    <group position={[corridorCenterX, corridorHeight - 0.22, z]}>
      <mesh material={A.concreteBeamMat} castShadow>
        <boxGeometry args={[corridorWidth, 0.44, 0.35]} />
      </mesh>
      <mesh position={[0, 0.18, 0]} material={A.fixtureBodyMat}>
        <boxGeometry args={[0.09, 0.05, 1.4]} />
      </mesh>
      <mesh position={[0, 0.155, 0]} material={A.fixtureGlowMat}>
        <boxGeometry args={[0.07, 0.02, 1.3]} />
      </mesh>
      <pointLight ref={lightRef} position={[0, -0.05, 0]} intensity={2.45} distance={11.0} color="#fff7ea" visible={false} />
    </group>
  );
}

// Red Fire Protection Station Unit
function FireProtectionStation({ position = [0, 0, 0], rotation = [0, 0, 0] }) {
  const A = getCorridorAssets();

  return (
    <group position={position} rotation={rotation}>
      <mesh position={[-0.45, 2.7, 0.08]} rotation={[0, 0, Math.PI / 2]} material={A.redMat}>
        <cylinderGeometry args={[0.045, 0.045, 1.2, 12]} />
      </mesh>
      <mesh position={[0.15, 2.25, 0.08]} material={A.redMat}>
        <cylinderGeometry args={[0.045, 0.045, 0.9, 12]} />
      </mesh>
      <mesh position={[0.15, 2.7, 0.08]} material={A.redMat}>
        <sphereGeometry args={[0.055, 12, 12]} />
      </mesh>

      <group position={[-0.45, 1.45, 0.16]}>
        <mesh material={A.redMat} castShadow>
          <boxGeometry args={[0.55, 0.72, 0.26]} />
        </mesh>
        <mesh position={[0, 0, 0.135]} material={A.fireGlassMat}>
          <planeGeometry args={[0.42, 0.58]} />
        </mesh>
        <mesh position={[-0.1, -0.05, 0.02]} material={A.redMat}>
          <cylinderGeometry args={[0.065, 0.065, 0.38, 12]} />
        </mesh>
        <mesh position={[-0.1, 0.16, 0.02]} material={A.brassMat}>
          <cylinderGeometry args={[0.02, 0.02, 0.08, 10]} />
        </mesh>
      </group>

      <group position={[0.22, 1.55, 0.18]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={A.redMat} castShadow>
          <cylinderGeometry args={[0.28, 0.28, 0.14, 20]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={A.blackRubberMat}>
          <cylinderGeometry args={[0.25, 0.25, 0.12, 18]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={A.redMat}>
          <cylinderGeometry args={[0.10, 0.10, 0.16, 16]} />
        </mesh>
        <mesh position={[0.12, -0.32, 0]} rotation={[0, 0, 0.15]} material={A.blackRubberMat}>
          <cylinderGeometry args={[0.02, 0.02, 0.45, 10]} />
        </mesh>
        <mesh position={[0.15, -0.56, 0]} material={A.brassMat}>
          <cylinderGeometry args={[0.022, 0.015, 0.12, 10]} />
        </mesh>
      </group>
    </group>
  );
}

const DEFAULT_SOUTH_ROOMS = [
  'D-102', 'D-104', 'D-106', 'D-108', 'D-110', 'D-112', 'D-114', 'D-116', 'D-118', 'D-120', 'D-122'
];
const DEFAULT_NORTH_ROOMS = [
  'D-101', 'D-103', 'D-105', 'D-107', 'D-109', 'D-111', 'D-113', 'D-115', 'D-117', 'D-119', 'D-121'
];

/**
 * HostelCorridorWing
 * Reusable parallel hostel wing with 11 room bays on North side and 11 room bays on South side.
 * Can leave either East or West end open to connect seamlessly to a perpendicular connecting corridor.
 */
export function HostelCorridorWing({
  playerPosRef = null,
  corridorCenterZ = -6.0,
  roomSideRooms = DEFAULT_SOUTH_ROOMS,
  oppositeSideRooms = DEFAULT_NORTH_ROOMS,
  excludeRoom = 'D-112',
  openWestEnd = false,
  openEastEnd = false,
  hasFireStation = true,
  hasMasterThreshold = true,
  floorY = 0,
  isActiveFloor = true,
}) {
  const corridorWidth = 2.8;
  const corridorHeight = 3.0;
  const roomBayLength = 4.8;
  const totalBays = 11;
  const startX = -24.0;
  const wingFloorMaxX = openEastEnd ? 28.6 : 26.4;
  const wingFloorLen = wingFloorMaxX - (-26.4); // 55.0m when connected to shifted Connecting Corridor (28.6)
  const wingFloorCenterX = (-26.4 + wingFloorMaxX) / 2; // +1.10m

  const A = useMemo(() => getCorridorAssets(), []);

  return (
    <group position={[0, floorY, 0]}>
      {/* 1. WALKABLE CORRIDOR FLOOR, CEILING & CLOSED END WALLS */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[wingFloorLen / 2, 0.05, corridorWidth / 2]} position={[wingFloorCenterX, -0.05, corridorCenterZ]} />
        <mesh position={[wingFloorCenterX, -0.05, corridorCenterZ]} material={A.corridorFloorMat} receiveShadow>
          <boxGeometry args={[wingFloorLen, 0.1, corridorWidth]} />
        </mesh>

        {/* Lightwell bridge wall caps (X = 26.40..28.60) sealing Wing A & B junctions cleanly */}
        {openEastEnd && oppositeSideRooms.length > 0 && (
          <>
            <CuboidCollider args={[1.10, corridorHeight / 2, 0.08]} position={[27.50, corridorHeight / 2, corridorCenterZ - corridorWidth / 2 - 0.08]} />
            <mesh position={[27.50, corridorHeight / 2, corridorCenterZ - corridorWidth / 2 - 0.08]} material={A.corridorWallMat} receiveShadow>
              <boxGeometry args={[2.20, corridorHeight, 0.16]} />
            </mesh>
            <CuboidCollider args={[1.10, corridorHeight / 2, 0.08]} position={[27.50, corridorHeight / 2, corridorCenterZ + corridorWidth / 2 + 0.08]} />
            <mesh position={[27.50, corridorHeight / 2, corridorCenterZ + corridorWidth / 2 + 0.08]} material={A.corridorWallMat} receiveShadow>
              <boxGeometry args={[2.20, corridorHeight, 0.16]} />
            </mesh>
          </>
        )}

        {/* Threshold strip connecting Master Room D-112 (Z=-4.5) to Wing A corridor (Z=-4.6) */}
        {hasMasterThreshold && (
          <>
            <CuboidCollider args={[2.4, 0.05, 0.1]} position={[0, -0.05, corridorCenterZ + 1.45]} />
            <mesh position={[0, -0.05, corridorCenterZ + 1.45]} material={A.corridorFloorMat} receiveShadow>
              <boxGeometry args={[4.8, 0.1, 0.2]} />
            </mesh>
          </>
        )}

        <CuboidCollider args={[wingFloorLen / 2, 0.05, corridorWidth / 2]} position={[wingFloorCenterX, corridorHeight + 0.05, corridorCenterZ]} />
        <mesh position={[wingFloorCenterX, corridorHeight + 0.05, corridorCenterZ]} material={A.ceilingPlasterMat}>
          <boxGeometry args={[wingFloorLen, 0.1, corridorWidth]} />
        </mesh>

        {/* Skirting Tiles */}
        <mesh position={[wingFloorCenterX, 0.06, corridorCenterZ + corridorWidth / 2 - 0.02]} material={A.skirtingMat}>
          <boxGeometry args={[wingFloorLen, 0.12, 0.03]} />
        </mesh>
        <mesh position={[wingFloorCenterX, 0.06, corridorCenterZ - corridorWidth / 2 + 0.02]} material={A.skirtingMat}>
          <boxGeometry args={[wingFloorLen, 0.12, 0.03]} />
        </mesh>

        {/* West End Cap Wall (only when West end is closed) */}
        {!openWestEnd && (
          <>
            <CuboidCollider args={[0.1, corridorHeight / 2, corridorWidth / 2]} position={[-26.5, corridorHeight / 2, corridorCenterZ]} />
            <mesh position={[-26.5, corridorHeight / 2, corridorCenterZ]} material={A.corridorWallMat}>
              <boxGeometry args={[0.2, corridorHeight, corridorWidth]} />
            </mesh>
            <mesh position={[-26.39, 1.8, corridorCenterZ]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[1.4, 1.6]} />
              <meshBasicMaterial color="#e0f2fe" />
            </mesh>
          </>
        )}

        {/* East End Cap Wall (only when East end is closed; omitted when connected to perpendicular corridor) */}
        {!openEastEnd && (
          <>
            <CuboidCollider args={[0.1, corridorHeight / 2, corridorWidth / 2]} position={[26.5, corridorHeight / 2, corridorCenterZ]} />
            <mesh position={[26.5, corridorHeight / 2, corridorCenterZ]} material={A.corridorWallMat}>
              <boxGeometry args={[0.2, corridorHeight, corridorWidth]} />
            </mesh>
            <mesh position={[26.39, 1.8, corridorCenterZ]} rotation={[0, -Math.PI / 2, 0]}>
              <planeGeometry args={[1.4, 1.6]} />
              <meshBasicMaterial color="#fffbeb" />
            </mesh>
          </>
        )}

        {/* Side pillar seals flanking Master Room D-112 at X = +/-2.325 */}
        {hasMasterThreshold && (
          <>
            <CuboidCollider args={[0.075, corridorHeight / 2, 0.10]} position={[-2.325, corridorHeight / 2, corridorCenterZ + 1.45]} />
            <mesh position={[-2.325, corridorHeight / 2, corridorCenterZ + 1.45]} material={A.corridorWallMat}>
              <boxGeometry args={[0.15, corridorHeight, 0.20]} />
            </mesh>
            <CuboidCollider args={[0.075, corridorHeight / 2, 0.10]} position={[2.325, corridorHeight / 2, corridorCenterZ + 1.45]} />
            <mesh position={[2.325, corridorHeight / 2, corridorCenterZ + 1.45]} material={A.corridorWallMat}>
              <boxGeometry args={[0.15, corridorHeight, 0.20]} />
            </mesh>
          </>
        )}
      </RigidBody>

      {/* 2. OVERHEAD STRUCTURAL CONCRETE BEAMS */}
      {Array.from({ length: totalBays + 1 }).map((_, i) => {
        const x = startX - roomBayLength / 2 + i * roomBayLength;
        return (
          <CorridorPortalBeam
            key={`beam-${floorY}-${corridorCenterZ}-${i}`}
            x={x}
            corridorHeight={corridorHeight}
            corridorWidth={corridorWidth}
            corridorCenterZ={corridorCenterZ}
            playerPosRef={playerPosRef}
            floorY={floorY}
          />
        );
      })}

      {/* 3. FIRE PROTECTION HOSE REEL STATION */}
      {hasFireStation && (
        <FireProtectionStation position={[-1.4, 0, corridorCenterZ - corridorWidth / 2 + 0.02]} rotation={[0, 0, 0]} />
      )}

      {/* 4. GROUND FLOOR OPEN PILLARED COLONNADE (Zero rooms on Ground Floor — North & South open parapets) */}
      {oppositeSideRooms.length === 0 && roomSideRooms.length === 0 && (
        <RigidBody type="fixed" colliders={false}>
          {[corridorCenterZ - corridorWidth / 2 - 0.09, corridorCenterZ + corridorWidth / 2 + 0.09].map((edgeZ, ei) => (
            <group key={`gf-arcade-${corridorCenterZ}-${ei}`}>
              <CuboidCollider args={[wingFloorLen / 2, 0.58, 0.09]} position={[wingFloorCenterX, 0.58, edgeZ]} />
              <mesh position={[wingFloorCenterX, 0.47, edgeZ]} material={A.parapetWallMat} castShadow receiveShadow>
                <boxGeometry args={[wingFloorLen, 0.94, 0.18]} />
              </mesh>
              <mesh position={[wingFloorCenterX, 0.955, edgeZ]} material={A.concreteTrimMat} receiveShadow>
                <boxGeometry args={[wingFloorLen, 0.04, 0.22]} />
              </mesh>
              <mesh position={[wingFloorCenterX, 1.13, edgeZ]} rotation={[0, 0, Math.PI / 2]} material={A.balconyRailMat} castShadow>
                <cylinderGeometry args={[0.026, 0.026, wingFloorLen, 10]} />
              </mesh>
              {Array.from({ length: totalBays + 1 }).map((_, pi) => {
                const px = startX - roomBayLength / 2 + pi * roomBayLength;
                return (
                  <group key={`gf-pier-${ei}-${pi}`}>
                    <mesh position={[px, corridorHeight / 2, edgeZ]} material={A.corridorWallMat} castShadow receiveShadow>
                      <boxGeometry args={[0.34, corridorHeight, 0.34]} />
                    </mesh>
                  </group>
                );
              })}
            </group>
          ))}
        </RigidBody>
      )}

      {/* 4B. 11 NORTH CORRIDOR BAYS + ROOMS (Floors 1..7 only) */}
      {oppositeSideRooms.map((roomNum, idx) => {
        const x = startX + idx * roomBayLength;
        return (
          <CorridorRoomBay
            key={`north-${roomNum}`}
            roomNumber={roomNum}
            position={[x, 0, corridorCenterZ - corridorWidth / 2]}
            rotation={[0, 0, 0]}
            playerPosRef={playerPosRef}
            initialOpen={idx % 3 === 0}
            isActiveFloor={isActiveFloor}
          />
        );
      })}

      {/* 5. 11 SOUTH CORRIDOR BAYS + ROOMS */}
      {roomSideRooms.map((roomNum, idx) => {
        const x = startX + idx * roomBayLength;
        if (excludeRoom && roomNum === excludeRoom) return null;
        return (
          <CorridorRoomBay
            key={`south-${roomNum}`}
            roomNumber={roomNum}
            position={[x, 0, corridorCenterZ + corridorWidth / 2]}
            rotation={[0, Math.PI, 0]}
            playerPosRef={playerPosRef}
            initialOpen={idx % 3 === 0}
            isActiveFloor={isActiveFloor}
          />
        );
      })}
    </group>
  );
}

/**
 * HostelConnectingCorridor
 * Open-Air Hostel Balcony Corridor joining Wing A (Z: -7.4..-4.6) and Wing B (Z: +36.0..+38.8) along East edge (X: +26.4..+29.2).
 * - Inner West wall (X = 26.4): warm off-white plaster with portals into Wing A & Wing B
 * - Outer East edge (X = 29.2): OPEN-AIR BALCONY facing the nighttime palm campus & illuminated background hostel block,
 *   featuring a weathered beige concrete parapet wall, stainless steel top tubular handrail, concrete pillars & overhead spandrel beam!
 */
export function HostelConnectingCorridor({
  playerPosRef = null,
  wingACenterZ = -6.0,
  wingBCenterZ = 37.4,
  corridorWidth = 2.8,
  corridorHeight = 3.0,
  junctionX = 28.6,
  floorY = 0,
}) {
  const A = useMemo(() => getCorridorAssets(), []);

  const minZ = wingACenterZ - corridorWidth / 2; // -7.4
  const maxZ = wingBCenterZ + corridorWidth / 2; // +38.8
  const totalLenZ = maxZ - minZ; // 46.2m
  const centerZ = (minZ + maxZ) / 2; // +15.7

  const centerX = junctionX + corridorWidth / 2; // +27.8
  const outerEastX = junctionX + corridorWidth; // +29.2

  // Inner West wall ONLY spans between Wing A South edge (Z=-4.6) and Wing B North edge (Z=+36.0)
  const innerStartZ = wingACenterZ + corridorWidth / 2; // -4.6
  const innerEndZ = wingBCenterZ - corridorWidth / 2; // +36.0
  const innerWallLen = innerEndZ - innerStartZ; // 40.6m
  const innerWallCenterZ = (innerStartZ + innerEndZ) / 2; // +15.7

  // Satin-reflective stone tile floor catching night corridor & outdoor campus highlights (Image 1!)
  const connFloorMat = useMemo(() => {
    const tex = A.corridorFloorMat.map.clone();
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1.08, 17.8);
    tex.anisotropy = 16;
    tex.needsUpdate = true;
    const rTex = A.corridorFloorMat.roughnessMap.clone();
    rTex.wrapS = rTex.wrapT = THREE.RepeatWrapping;
    rTex.repeat.set(1.08, 17.8);
    rTex.anisotropy = 16;
    rTex.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughnessMap: rTex,
      bumpMap: A.corridorFloorMat.bumpMap,
      bumpScale: 0.011,
      roughness: 0.34,
      metalness: 0.14,
      envMapIntensity: 1.15,
    });
  }, [A]);

  // Overhead concrete beams & outer balcony columns spaced cleanly along Z
  const beamZs = [-4.6, 0.4, 5.4, 10.4, 15.4, 20.4, 25.4, 30.4, 36.0];
  const pillarZsAll = [-7.30, -4.60, 0.40, 5.40, 10.40, 15.40, 20.40, 25.40, 30.40, 36.00, 38.70];

  // Stanchion posts supporting continuous metallic tubular railing along East balcony (Z = -7.4 .. +38.8)
  const railPostsFull = useMemo(
    () => Array.from({ length: 32 }, (_, i) => minZ + 0.65 + (i * (totalLenZ - 1.3)) / 31),
    [minZ, totalLenZ]
  );

  return (
    <group position={[0, floorY, 0]}>
      <RigidBody type="fixed" colliders={false}>
        {/* Continuous Floor (Y=0 top surface, seamless with Wing A, Wing B, & End Stairwells) */}
        <CuboidCollider args={[corridorWidth / 2, 0.05, totalLenZ / 2]} position={[centerX, -0.05, centerZ]} />
        <mesh position={[centerX, -0.05, centerZ]} material={connFloorMat} receiveShadow>
          <boxGeometry args={[corridorWidth, 0.1, totalLenZ]} />
        </mesh>

        {/* Continuous Concrete Ceiling */}
        <CuboidCollider args={[corridorWidth / 2, 0.05, totalLenZ / 2]} position={[centerX, corridorHeight + 0.05, centerZ]} />
        <mesh position={[centerX, corridorHeight + 0.05, centerZ]} material={A.ceilingPlasterMat}>
          <boxGeometry args={[corridorWidth, 0.1, totalLenZ]} />
        </mesh>

        {/* ================= CONTINUOUS OPEN-AIR BALCONY EAST SIDE (X = 31.4, ZERO stairs in front of Lift!) ================= */}
        {floorY < 0.5 ? (
          <>
            {/* North segment before Ground Porch Exit (Z = -7.4 .. +5.4 -> len 12.8m, center -1.0) */}
            <CuboidCollider args={[0.09, 0.58, 6.40]} position={[outerEastX + 0.09, 0.58, -1.00]} />
            <mesh position={[outerEastX + 0.09, 0.47, -1.00]} material={A.parapetWallMat} castShadow receiveShadow>
              <boxGeometry args={[0.18, 0.94, 12.80]} />
            </mesh>
            <mesh position={[outerEastX + 0.09, 0.955, -1.00]} material={A.concreteTrimMat} receiveShadow>
              <boxGeometry args={[0.22, 0.04, 12.80]} />
            </mesh>
            <mesh position={[outerEastX + 0.09, 1.13, -1.00]} rotation={[Math.PI / 2, 0, 0]} material={A.balconyRailMat} castShadow>
              <cylinderGeometry args={[0.026, 0.026, 12.80, 12]} />
            </mesh>
            {/* South continuous segment after Ground Porch Exit (Z = +10.4 .. +38.8 -> len 28.4m, center 24.6) */}
            <CuboidCollider args={[0.09, 0.58, 14.20]} position={[outerEastX + 0.09, 0.58, 24.60]} />
            <mesh position={[outerEastX + 0.09, 0.47, 24.60]} material={A.parapetWallMat} castShadow receiveShadow>
              <boxGeometry args={[0.18, 0.94, 28.40]} />
            </mesh>
            <mesh position={[outerEastX + 0.09, 0.955, 24.60]} material={A.concreteTrimMat} receiveShadow>
              <boxGeometry args={[0.22, 0.04, 28.40]} />
            </mesh>
            <mesh position={[outerEastX + 0.09, 1.13, 24.60]} rotation={[Math.PI / 2, 0, 0]} material={A.balconyRailMat} castShadow>
              <cylinderGeometry args={[0.026, 0.026, 28.40, 12]} />
            </mesh>
            {/* Ground Floor Campus Exit Steps (Z = 5.4 .. 10.4) */}
            <CuboidCollider args={[0.60, 0.14, 2.35]} position={[outerEastX + 0.60, -0.14, 7.90]} />
            <mesh position={[outerEastX + 0.45, -0.065, 7.90]} material={A.concreteTrimMat} receiveShadow>
              <boxGeometry args={[0.90, 0.13, 4.70]} />
            </mesh>
            <CuboidCollider args={[0.60, 0.10, 2.35]} position={[outerEastX + 1.45, -0.22, 7.90]} />
            <mesh position={[outerEastX + 1.35, -0.195, 7.90]} material={A.concreteTrimMat} receiveShadow>
              <boxGeometry args={[0.90, 0.13, 4.70]} />
            </mesh>
          </>
        ) : (
          <>
            <CuboidCollider args={[0.09, 0.58, totalLenZ / 2]} position={[outerEastX + 0.09, 0.58, centerZ]} />
            <mesh position={[outerEastX + 0.09, 0.47, centerZ]} material={A.parapetWallMat} castShadow receiveShadow>
              <boxGeometry args={[0.18, 0.94, totalLenZ]} />
            </mesh>
            <mesh position={[outerEastX + 0.09, 0.955, centerZ]} material={A.concreteTrimMat} receiveShadow>
              <boxGeometry args={[0.22, 0.04, totalLenZ]} />
            </mesh>
            <mesh position={[outerEastX + 0.09, 1.13, centerZ]} rotation={[Math.PI / 2, 0, 0]} material={A.balconyRailMat} castShadow>
              <cylinderGeometry args={[0.026, 0.026, totalLenZ, 12]} />
            </mesh>
            {railPostsFull.map((pz, i) => (
              <mesh key={`rpf-${i}`} position={[outerEastX + 0.09, 1.045, pz]} material={A.balconyRailMat}>
                <cylinderGeometry args={[0.014, 0.014, 0.17, 8]} />
              </mesh>
            ))}
          </>
        )}
        <mesh position={[outerEastX - 0.012, 0.06, centerZ]} material={A.skirtingMat}>
          <boxGeometry args={[0.025, 0.12, totalLenZ]} />
        </mesh>
        {/* Continuous Longitudinal Concrete Structural Spandrel Beam overhead */}
        <mesh position={[outerEastX + 0.12, 3.04, centerZ]} material={A.concreteBeamMat} castShadow receiveShadow>
          <boxGeometry args={[0.26, 0.72, totalLenZ]} />
        </mesh>

        {/* Concrete Balcony Structural Pillars aligned cleanly to Ceiling Beams */}
        {pillarZsAll.map((pz, i) => (
          <group key={`balc-pil-${i}`}>
            <CuboidCollider args={[0.14, corridorHeight / 2, 0.14]} position={[outerEastX + 0.12, corridorHeight / 2, pz]} />
            <mesh position={[outerEastX + 0.12, corridorHeight / 2, pz]} material={A.corridorWallMat} castShadow receiveShadow>
              <boxGeometry args={[0.28, corridorHeight, 0.28]} />
            </mesh>
          </group>
        ))}

        {/* Inner West Wall (X = 28.6) with Photo-Matched Courtyard Cutout Openings + Central Lift Portal (Z = 14.55..16.85) */}
        {[
          [-4.60, -2.20],
          [3.20, 6.20],
          [12.60, 14.55],
          [16.85, 18.80],
          [25.20, 28.20],
          [33.60, 36.00],
        ].map(([z0, z1], pi) => {
          const len = z1 - z0;
          const cz = (z0 + z1) / 2;
          return (
            <group key={`conn-pier-${pi}`}>
              <CuboidCollider args={[0.08, corridorHeight / 2, len / 2]} position={[junctionX - 0.08, corridorHeight / 2, cz]} />
              <mesh position={[junctionX - 0.08, corridorHeight / 2, cz]} material={A.corridorWallMat} castShadow receiveShadow>
                <boxGeometry args={[0.16, corridorHeight, len]} />
              </mesh>
              <mesh position={[junctionX - 0.08, 3.25, cz]} material={A.corridorWallMat}>
                <boxGeometry args={[0.16, 0.30, len]} />
              </mesh>
              <mesh position={[junctionX + 0.015, 0.06, cz]} material={A.skirtingMat}>
                <boxGeometry args={[0.03, 0.12, len]} />
              </mesh>
            </group>
          );
        })}

        {/* Photo-Matched Wide Wall Cutout Openings (Low weathered parapet 0.96m + grey skirting + horizontal tubular steel rail + top lintel) */}
        {[
          [-2.20, 3.20],
          [6.20, 12.60],
          [18.80, 25.20],
          [28.20, 33.60],
        ].map(([z0, z1], oi) => {
          const len = z1 - z0;
          const cz = (z0 + z1) / 2;
          return (
            <group key={`conn-cutout-${oi}`}>
              {/* Guard collider on parapet opening so player looks freely into lightwell without falling */}
              <CuboidCollider args={[0.09, 0.58, len / 2]} position={[junctionX - 0.09, 0.58, cz]} />
              {/* Weathered beige plastered lower wall */}
              <mesh position={[junctionX - 0.09, 0.47, cz]} material={A.parapetWallMat} castShadow receiveShadow>
                <boxGeometry args={[0.18, 0.94, len]} />
              </mesh>
              {/* Concrete sill cap along bottom edge of cutout */}
              <mesh position={[junctionX - 0.09, 0.955, cz]} material={A.concreteTrimMat} receiveShadow>
                <boxGeometry args={[0.20, 0.035, len]} />
              </mesh>
              {/* Continuous dark grey floor skirting */}
              <mesh position={[junctionX + 0.015, 0.06, cz]} material={A.skirtingMat}>
                <boxGeometry args={[0.03, 0.12, len]} />
              </mesh>
              {/* Horizontal metallic tubular safety rail inside cutout (Y = 1.13m, matching reference photo!) */}
              <mesh position={[junctionX - 0.09, 1.13, cz]} rotation={[Math.PI / 2, 0, 0]} material={A.balconyRailMat} castShadow>
                <cylinderGeometry args={[0.022, 0.022, len, 10]} />
              </mesh>
              {[-len * 0.25, len * 0.25].map((rzOff, rpi) => (
                <mesh key={rpi} position={[junctionX - 0.09, 1.045, cz + rzOff]} material={A.balconyRailMat}>
                  <cylinderGeometry args={[0.013, 0.013, 0.17, 8]} />
                </mesh>
              ))}
              {/* Overhead plaster/concrete cutout lintel header (Y = 2.66..3.40m) */}
              <mesh position={[junctionX - 0.09, 3.03, cz]} material={A.corridorWallMat} castShadow>
                <boxGeometry args={[0.18, 0.74, len]} />
              </mesh>
            </group>
          );
        })}

        {/* Sunlit Courtyard Lightwell Wall Cladding, Vertical Plumbing Pipes & Dark Louvered Vents visible through Cutouts (Upper floors 1..7) */}
        {floorY >= 2.0 && [0.5, 9.4, 22.0, 30.9].map((lz, li) => (
          <group key={`lw-det-${li}`} position={[26.28, 0, lz]}>
            <mesh position={[0, 1.55, 0]} material={A.corridorWallMat} receiveShadow>
              <boxGeometry args={[0.10, 3.10, 4.60]} />
            </mesh>
            {/* Dark Horizontal Louvered Vent Window (from reference photo background!) */}
            <mesh position={[0.06, 1.92, -0.45]} material={A.ventDarkMat}>
              <boxGeometry args={[0.04, 0.48, 1.15]} />
            </mesh>
            {[-0.14, 0.0, 0.14].map((vy, vi) => (
              <mesh key={vi} position={[0.09, 1.92 + vy, -0.45]} material={A.parapetWallMat}>
                <boxGeometry args={[0.03, 0.025, 1.12]} />
              </mesh>
            ))}
            {/* Vertical Beige/Grey PVC Plumbing Riser Stacks + Wall Brackets */}
            {[0.82, 1.04, 1.24].map((pzOff, pi) => (
              <group key={pi}>
                <mesh position={[0.11, 1.55, pzOff]} material={A.concreteBeamMat} castShadow>
                  <cylinderGeometry args={[0.042, 0.042, 3.35, 10]} />
                </mesh>
                <mesh position={[0.07, 1.20, pzOff]} material={A.skirtingMat}>
                  <boxGeometry args={[0.10, 0.03, 0.12]} />
                </mesh>
                <mesh position={[0.07, 2.35, pzOff]} material={A.skirtingMat}>
                  <boxGeometry args={[0.10, 0.03, 0.12]} />
                </mesh>
              </group>
            ))}
          </group>
        ))}

      </RigidBody>

      {/* Realistic "Crazzy" Smart Vending Machine backed flush against North Lift Wall Pier (X = 28.60) facing into corridor */}
      <HostelVendingMachine
        position={[junctionX + 0.34, 0, 13.58]}
        rotation={[0, Math.PI / 2, 0]}
        machineId={`crazzy-conn-f${Math.round(floorY / FLOOR_HEIGHT)}`}
        floorIdx={Math.round(floorY / FLOOR_HEIGHT)}
        playerPosRef={playerPosRef}
        showNoticeBoard={true}
      />

      {/* Overhead Concrete Beams & Ceiling Baton Lights */}
      {beamZs.map((bz, idx) => (
        <ConnectingCorridorBeam
          key={`conn-beam-${floorY}-${idx}`}
          z={bz}
          corridorHeight={corridorHeight}
          corridorWidth={corridorWidth}
          corridorCenterX={centerX}
          playerPosRef={playerPosRef}
          floorY={floorY}
        />
      ))}
    </group>
  );
}
