import React, { useMemo, useRef, useState, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import { Html } from '@react-three/drei';
import { getHostelTextures } from '../utils/hostelTextures';
import { HostelSingleBed } from './HostelSingleBed';
import { HostelDesk, HostelChair } from './HostelFurniture';
import { BlueMintCupboards, WallStudyShelfUnit } from './HostelStorageUnits';
import { RealTimeMirror } from './RealTimeMirror';
import { InteractiveDoor } from './InteractiveDoor';
import { roomControlRegistry } from '../utils/worldSimulation';

const _wPos = new THREE.Vector3();
const _camDir = new THREE.Vector3();

let _unitMats = null;
function getUnitMats() {
  if (_unitMats) return _unitMats;
  const T = getHostelTextures();
  _unitMats = {
    floorMaterial: new THREE.MeshStandardMaterial({
      map: T.floorMap,
      bumpMap: T.floorBump,
      bumpScale: 0.015,
      roughness: 0.28,
      metalness: 0.14,
    }),
    ceilingMaterial: new THREE.MeshStandardMaterial({ color: '#eaeaea', bumpMap: T.plasterBump, bumpScale: 0.008, roughness: 0.9 }),
    leftWallMaterial: new THREE.MeshStandardMaterial({ map: T.leftWallMap, bumpMap: T.plasterBump, bumpScale: 0.01, roughness: 0.68 }),
    rightWallMaterial: new THREE.MeshStandardMaterial({ map: T.rightWallMap, bumpMap: T.plasterBump, bumpScale: 0.01, roughness: 0.68 }),
    backWallOlympicMat: new THREE.MeshStandardMaterial({ map: T.backWallOlympicMap, bumpMap: T.plasterBump, bumpScale: 0.01, roughness: 0.58 }),
    plainWallMaterial: new THREE.MeshStandardMaterial({ color: '#e4e7e4', bumpMap: T.plasterBump, bumpScale: 0.008, roughness: 0.72 }),
    turquoiseTrimMaterial: new THREE.MeshStandardMaterial({ color: '#38b6cd', roughness: 0.6 }),
    windowFrameMat: new THREE.MeshStandardMaterial({ color: '#282b30', roughness: 0.35, metalness: 0.6 }),
    glassMat: new THREE.MeshPhysicalMaterial({ color: '#cde4f5', transparent: true, opacity: 0.28, roughness: 0.08 }),
    curtainFabricMat: new THREE.MeshStandardMaterial({ color: '#9e9185', roughness: 0.9 }),
    tubeOnMat: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    tubeOffMat: new THREE.MeshBasicMaterial({ color: '#475569' }),
    fanBronzeMat: new THREE.MeshStandardMaterial({ color: '#3a2a1d', roughness: 0.35, metalness: 0.75 }),
    fanGoldMat: new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.25, metalness: 0.85 }),
    switchWhiteMat: new THREE.MeshStandardMaterial({ color: '#f0f0f0', roughness: 0.3 }),
    switchOnMat: new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.4 }),
    switchOffMat: new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4 }),
    labelMat: new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.5 }),
  };
  return _unitMats;
}

function SuiteCeilingFan({ position, activeRef, visibleGroupRef }) {
  const bladesRef = useRef();
  const M = getUnitMats();
  useFrame((_, delta) => {
    if (visibleGroupRef.current && !visibleGroupRef.current.visible) return;
    if (activeRef.current && bladesRef.current) {
      bladesRef.current.rotation.y += delta * 12;
    }
  });
  return (
    <group position={position}>
      <mesh position={[0, 0.24, 0]} material={M.fanBronzeMat}>
        <cylinderGeometry args={[0.016, 0.016, 0.40, 10]} />
      </mesh>
      <mesh material={M.fanBronzeMat}>
        <cylinderGeometry args={[0.14, 0.16, 0.10, 16]} />
      </mesh>
      <group ref={bladesRef}>
        {[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((ang, i) => (
          <group key={i} rotation={[0, ang, 0]}>
            <mesh position={[0.42, 0.01, 0]} rotation={[0.12, 0, 0]} material={M.fanBronzeMat}>
              <boxGeometry args={[0.56, 0.008, 0.13]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

function SuiteSwitchBoard({ position, rotation = [0, 0, 0], playerPosRef, lightOn, fanOn, onToggleLight, onToggleFan }) {
  const [isNear, setIsNear] = useState(false);
  const isNearRef = useRef(false);
  const ref = useRef();
  const worldPosRef = useRef(null);
  const M = getUnitMats();

  useFrame(({ camera }) => {
    const p = playerPosRef?.current;
    if (!p || !ref.current) return;
    if (!worldPosRef.current) {
      ref.current.getWorldPosition(_wPos);
      worldPosRef.current = _wPos.clone();
    }
    const dx = worldPosRef.current.x - p[0];
    const dy = worldPosRef.current.y - p[1];
    const dz = worldPosRef.current.z - p[2];
    const dist = Math.hypot(dx, dz);
    let nextNear = false;
    if (Math.abs(dy) < 2.2 && dist < 2.0) {
      camera.getWorldDirection(_camDir);
      const hl = Math.hypot(_camDir.x, _camDir.z) || 1;
      const dot = (dx * _camDir.x + dz * _camDir.z) / ((dist || 1) * hl);
      nextNear = dot > 0.32 || dist < 0.9;
    }
    if (nextNear !== isNearRef.current) {
      isNearRef.current = nextNear;
      setIsNear(nextNear);
    }
  });

  useEffect(() => {
    const onKey = (e) => {
      if (!isNearRef.current) return;
      if (e.code === 'KeyF') {
        if (lightOn && fanOn) onToggleLight();
        else if (lightOn && !fanOn) { onToggleFan(); onToggleLight(); }
        else if (!lightOn && fanOn) onToggleFan();
        else { onToggleLight(); onToggleFan(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightOn, fanOn, onToggleLight, onToggleFan]);

  return (
    <group ref={ref} position={position} rotation={rotation}>
      <mesh material={M.switchWhiteMat} castShadow>
        <boxGeometry args={[0.22, 0.30, 0.024]} />
      </mesh>
      <group position={[-0.045, 0.05, 0.014]}>
        <mesh material={M.labelMat}><boxGeometry args={[0.06, 0.075, 0.008]} /></mesh>
        <mesh position={[0, fanOn ? 0.014 : -0.014, 0.006]} material={fanOn ? M.switchOnMat : M.switchOffMat}>
          <boxGeometry args={[0.04, 0.024, 0.006]} />
        </mesh>
      </group>
      <group position={[0.045, 0.05, 0.014]}>
        <mesh material={M.labelMat}><boxGeometry args={[0.06, 0.075, 0.008]} /></mesh>
        <mesh position={[0, lightOn ? 0.014 : -0.014, 0.006]} material={lightOn ? M.switchOnMat : M.switchOffMat}>
          <boxGeometry args={[0.04, 0.024, 0.006]} />
        </mesh>
      </group>
      {isNear && (
        <Html position={[0, 0.26, 0]} center distanceFactor={4}>
          <div style={{
            background: 'rgba(0,0,0,0.85)', color: '#fff', padding: '5px 12px', borderRadius: '8px',
            fontSize: '12px', fontWeight: '600', whiteSpace: 'nowrap', border: '1px solid rgba(255,255,255,0.2)',
          }}>
            <span style={{ color: '#fbbf24' }}>[F]</span> Switch (Light: {lightOn ? 'ON' : 'OFF'} | Fan: {fanOn ? 'ON' : 'OFF'})
          </div>
        </Html>
      )}
    </group>
  );
}

/**
 * HostelRoomUnit (Full Two-Room Suite Identical to Room 112 & 114)
 * Placed in bay-local coordinates at [0, 0, 0] inside CorridorRoomBay:
 * - Outer Room: bay Z = 0 to -9.0 (4 beds, 2 mirrors, 4 cupboards, 3.0m study table + 3 chairs, side desk + chair)
 * - Dividing Wall at bay Z = -9.0: Olympic rings & podium wall + white InteractiveDoor at [1.1, 0, -9.0] + switchboards
 * - Inner Room: bay Z = -9.0 to -18.0 (4 beds, 2 mirrors, 2 cupboards, 3.0m study table + 3 chairs, side desk + chair, big back window)
 */
export function HostelRoomUnit({
  roomId = 'D-101',
  playerPosRef = null,
  isActiveFloor = true,
}) {
  const width = 4.5;
  const totalLen = 18.0;
  const height = 3.0;
  const M = useMemo(() => getUnitMats(), []);

  const [outerLightOn, setOuterLightOn] = useState(true);
  const [outerFanOn, setOuterFanOn] = useState(true);
  const [innerLightOn, setInnerLightOn] = useState(true);
  const [innerFanOn, setInnerFanOn] = useState(true);

  const outerLightRefState = useRef(true);
  const outerFanRefState = useRef(true);
  const innerLightRefState = useRef(true);
  const innerFanRefState = useRef(true);
  outerLightRefState.current = outerLightOn;
  outerFanRefState.current = outerFanOn;
  innerLightRefState.current = innerLightOn;
  innerFanRefState.current = innerFanOn;

  const outerAnchorRef = useRef();
  const innerAnchorRef = useRef();
  const outerFurnRef = useRef();
  const innerFurnRef = useRef();
  const outerLightObjRef = useRef();
  const innerLightObjRef = useRef();
  const outerWorldRef = useRef(null);
  const innerWorldRef = useRef(null);

  // Register outer & inner room light/fan controls for both Player ([L]/switchboard) & NPCs
  useEffect(() => {
    if (!outerAnchorRef.current || !innerAnchorRef.current) return;
    outerAnchorRef.current.getWorldPosition(_wPos);
    const ox = _wPos.x;
    const oy = _wPos.y;
    const oz = _wPos.z;
    innerAnchorRef.current.getWorldPosition(_wPos);
    const ix = _wPos.x;
    const iy = _wPos.y;
    const iz = _wPos.z;

    outerWorldRef.current = new THREE.Vector3(ox, oy, oz);
    innerWorldRef.current = new THREE.Vector3(ix, iy, iz);

    const outerKey = `${roomId}-outer`;
    const innerKey = `${roomId}-inner`;

    roomControlRegistry.set(outerKey, {
      x: ox, y: oy, z: oz, halfW: 2.25, halfL: 4.5,
      getLight: () => outerLightRefState.current,
      setLight: (v) => setOuterLightOn(Boolean(v)),
      toggleLight: () => setOuterLightOn((p) => !p),
      getFan: () => outerFanRefState.current,
      setFan: (v) => setOuterFanOn(Boolean(v)),
    });
    roomControlRegistry.set(innerKey, {
      x: ix, y: iy, z: iz, halfW: 2.25, halfL: 4.5,
      getLight: () => innerLightRefState.current,
      setLight: (v) => setInnerLightOn(Boolean(v)),
      toggleLight: () => setInnerLightOn((p) => !p),
      getFan: () => innerFanRefState.current,
      setFan: (v) => setInnerFanOn(Boolean(v)),
    });

    return () => {
      roomControlRegistry.delete(outerKey);
      roomControlRegistry.delete(innerKey);
    };
  }, [roomId]);

  useFrame(() => {
    const p = playerPosRef?.current;
    if (!p) return;

    if (outerWorldRef.current) {
      const sameFloor = Math.abs(p[1] - outerWorldRef.current.y) < 2.6;
      const d2o = (p[0] - outerWorldRef.current.x) ** 2 + (p[2] - outerWorldRef.current.z) ** 2;
      if (outerFurnRef.current) outerFurnRef.current.visible = sameFloor && d2o < 256;
      if (outerLightObjRef.current) outerLightObjRef.current.visible = sameFloor && d2o < 225 && outerLightRefState.current;
    }
    if (innerWorldRef.current) {
      const sameFloor = Math.abs(p[1] - innerWorldRef.current.y) < 2.6;
      const d2i = (p[0] - innerWorldRef.current.x) ** 2 + (p[2] - innerWorldRef.current.z) ** 2;
      if (innerFurnRef.current) innerFurnRef.current.visible = sameFloor && d2i < 256;
      if (innerLightObjRef.current) innerLightObjRef.current.visible = sameFloor && d2i < 196 && innerLightRefState.current;
    }
  });

  return (
    <group>
      {/* Room center anchors for world-coordinate registration */}
      <group ref={outerAnchorRef} position={[0, 0, -4.5]} />
      <group ref={innerAnchorRef} position={[0, 0, -13.5]} />

      {/* 1. TWO-ROOM ARCHITECTURAL SHELL (Z: 0 to -18.0) */}
      <RigidBody type="fixed" colliders={false}>
        {/* Continuous Floor & Ceiling */}
        <CuboidCollider args={[width / 2, 0.05, totalLen / 2]} position={[0, -0.05, -9.0]} />
        <mesh position={[0, -0.05, -9.0]} material={M.floorMaterial} receiveShadow>
          <boxGeometry args={[width, 0.1, totalLen]} />
        </mesh>
        <CuboidCollider args={[width / 2, 0.05, totalLen / 2]} position={[0, height + 0.05, -9.0]} />
        <mesh position={[0, height + 0.05, -9.0]} material={M.ceilingMaterial}>
          <boxGeometry args={[width, 0.1, totalLen]} />
        </mesh>

        {/* Left & Right Walls (Outer Room Z: 0..-9, Inner Room Z: -9..-18) */}
        <CuboidCollider args={[0.08, height / 2, totalLen / 2]} position={[-width / 2 - 0.08, height / 2, -9.0]} />
        <mesh position={[-width / 2, height / 2, -4.5]} rotation={[0, Math.PI / 2, 0]} material={M.leftWallMaterial} receiveShadow>
          <planeGeometry args={[9.0, height]} />
        </mesh>
        <mesh position={[-width / 2, height / 2, -13.5]} rotation={[0, Math.PI / 2, 0]} material={M.leftWallMaterial} receiveShadow>
          <planeGeometry args={[9.0, height]} />
        </mesh>

        <CuboidCollider args={[0.08, height / 2, totalLen / 2]} position={[width / 2 + 0.08, height / 2, -9.0]} />
        <mesh position={[width / 2, height / 2, -4.5]} rotation={[0, -Math.PI / 2, 0]} material={M.rightWallMaterial} receiveShadow>
          <planeGeometry args={[9.0, height]} />
        </mesh>
        <mesh position={[width / 2, height / 2, -13.5]} rotation={[0, -Math.PI / 2, 0]} material={M.rightWallMaterial} receiveShadow>
          <planeGeometry args={[9.0, height]} />
        </mesh>

        {/* Dividing Wall at Z = -9.0 (Portal Opening at X: +0.55 to +1.65, centered X = +1.1) */}
        {/* Left Olympic Art Partition (X: -2.25 to +0.55, width 2.8) */}
        <CuboidCollider args={[1.4, height / 2, 0.08]} position={[-0.85, height / 2, -9.0]} />
        <mesh position={[-0.85, height / 2, -8.98]} material={M.backWallOlympicMat} receiveShadow>
          <planeGeometry args={[2.8, height]} />
        </mesh>
        <mesh position={[-0.85, height / 2, -9.02]} rotation={[0, Math.PI, 0]} material={M.backWallOlympicMat} receiveShadow>
          <planeGeometry args={[2.8, height]} />
        </mesh>

        {/* Right Partition beside Door (X: +1.65 to +2.25, width 0.6) */}
        <CuboidCollider args={[0.3, height / 2, 0.08]} position={[1.95, height / 2, -9.0]} />
        <mesh position={[1.95, height / 2, -8.98]} material={M.plainWallMaterial} receiveShadow>
          <planeGeometry args={[0.6, height]} />
        </mesh>
        <mesh position={[1.95, height / 2, -9.02]} rotation={[0, Math.PI, 0]} material={M.plainWallMaterial} receiveShadow>
          <planeGeometry args={[0.6, height]} />
        </mesh>

        {/* Lintel Above Interior Door (X: +1.1, Y: 2.15 to 3.0) */}
        <CuboidCollider args={[0.55, (height - 2.15) / 2, 0.08]} position={[1.1, 2.15 + (height - 2.15) / 2, -9.0]} />
        <mesh position={[1.1, 2.15 + (height - 2.15) / 2, -9.0]} material={M.plainWallMaterial}>
          <boxGeometry args={[1.1, height - 2.15, 0.12]} />
        </mesh>

        {/* Inner Room Back Window Wall at Z = -18.0 */}
        <CuboidCollider args={[0.8, height / 2, 0.08]} position={[-width / 2 + 0.8, height / 2, -18.0]} />
        <mesh position={[-width / 2 + 0.8, height / 2, -18.0]} material={M.turquoiseTrimMaterial}><boxGeometry args={[1.6, height, 0.14]} /></mesh>
        <CuboidCollider args={[0.8, height / 2, 0.08]} position={[width / 2 - 0.8, height / 2, -18.0]} />
        <mesh position={[width / 2 - 0.8, height / 2, -18.0]} material={M.turquoiseTrimMaterial}><boxGeometry args={[1.6, height, 0.14]} /></mesh>
        <CuboidCollider args={[(width - 3.2) / 2, 0.45, 0.08]} position={[0, 0.45, -18.0]} />
        <mesh position={[0, 0.45, -18.0]} material={M.plainWallMaterial}><boxGeometry args={[width - 3.2, 0.9, 0.14]} /></mesh>
        <CuboidCollider args={[(width - 3.2) / 2, 0.35, 0.08]} position={[0, height - 0.35, -18.0]} />
        <mesh position={[0, height - 0.35, -18.0]} material={M.plainWallMaterial}><boxGeometry args={[width - 3.2, 0.7, 0.14]} /></mesh>
      </RigidBody>

      {/* Inner Back Window Glass & Curtains at Z = -18.0 */}
      <group position={[0, 1.6, -17.94]}>
        <mesh material={M.windowFrameMat}><boxGeometry args={[1.38, 1.48, 0.05]} /></mesh>
        <mesh material={M.glassMat}><boxGeometry args={[1.28, 1.38, 0.02]} /></mesh>
        <mesh position={[-0.5, 0, 0.05]} material={M.curtainFabricMat}><boxGeometry args={[0.35, 1.5, 0.04]} /></mesh>
        <mesh position={[0.5, 0, 0.05]} material={M.curtainFabricMat}><boxGeometry args={[0.35, 1.5, 0.04]} /></mesh>
      </group>

      {/* Interactive White Door on Dividing Wall (Connects Outer & Inner Room) */}
      <InteractiveDoor
        doorId={`door-${roomId}-inner`}
        position={[1.1, 0, -9.0]}
        rotation={[0, 0, 0]}
        playerPosRef={playerPosRef}
        variant="white"
        label="Inner Room"
        swingSign={1}
      />

      {/* Interactive Switchboards on both sides of Dividing Wall */}
      <SuiteSwitchBoard
        position={[0.2, 1.2, -8.92]}
        rotation={[0, 0, 0]}
        playerPosRef={playerPosRef}
        lightOn={outerLightOn}
        fanOn={outerFanOn}
        onToggleLight={() => setOuterLightOn((p) => !p)}
        onToggleFan={() => setOuterFanOn((p) => !p)}
      />
      <SuiteSwitchBoard
        position={[0.2, 1.2, -9.08]}
        rotation={[0, Math.PI, 0]}
        playerPosRef={playerPosRef}
        lightOn={innerLightOn}
        fanOn={innerFanOn}
        onToggleLight={() => setInnerLightOn((p) => !p)}
        onToggleFan={() => setInnerFanOn((p) => !p)}
      />

      {/* Outer Room Light & Tubes */}
      <group position={[-0.8, height - 0.08, -4.5]}>
        <mesh material={M.windowFrameMat}><boxGeometry args={[0.08, 0.04, 3.4]} /></mesh>
        <mesh position={[0, -0.02, 0]} material={outerLightOn ? M.tubeOnMat : M.tubeOffMat}><boxGeometry args={[0.06, 0.015, 3.3]} /></mesh>
      </group>
      <group position={[0.8, height - 0.08, -4.5]}>
        <mesh material={M.windowFrameMat}><boxGeometry args={[0.08, 0.04, 3.4]} /></mesh>
        <mesh position={[0, -0.02, 0]} material={outerLightOn ? M.tubeOnMat : M.tubeOffMat}><boxGeometry args={[0.06, 0.015, 3.3]} /></mesh>
      </group>
      <pointLight ref={outerLightObjRef} position={[0, height - 0.35, -4.5]} intensity={1.9} distance={10} color="#fff8ee" visible={false} />

      {/* Inner Room Light & Tubes */}
      <group position={[-0.8, height - 0.08, -13.5]}>
        <mesh material={M.windowFrameMat}><boxGeometry args={[0.08, 0.04, 3.4]} /></mesh>
        <mesh position={[0, -0.02, 0]} material={innerLightOn ? M.tubeOnMat : M.tubeOffMat}><boxGeometry args={[0.06, 0.015, 3.3]} /></mesh>
      </group>
      <group position={[0.8, height - 0.08, -13.5]}>
        <mesh material={M.windowFrameMat}><boxGeometry args={[0.08, 0.04, 3.4]} /></mesh>
        <mesh position={[0, -0.02, 0]} material={innerLightOn ? M.tubeOnMat : M.tubeOffMat}><boxGeometry args={[0.06, 0.015, 3.3]} /></mesh>
      </group>
      <pointLight ref={innerLightObjRef} position={[0, height - 0.35, -13.5]} intensity={1.9} distance={10} color="#fff8ee" visible={false} />

      {/* 2 & 3. ROOM SUITE FURNITURE (Mounted for active & adjacent floors for crisp 7-floor FPS) */}
      {isActiveFloor && (
        <>
          <group ref={outerFurnRef} visible={false}>
            <SuiteCeilingFan position={[0, height - 0.45, -2.7]} activeRef={outerFanRefState} visibleGroupRef={outerFurnRef} />
            <SuiteCeilingFan position={[0, height - 0.45, -6.1]} activeRef={outerFanRefState} visibleGroupRef={outerFurnRef} />

            <HostelDesk position={[-1.75, 0, -0.8]} rotation={[0, Math.PI / 2, 0]} length={1.1} hasLaptop={true} hasUpperShelf={true} />
            <HostelChair position={[-1.18, 0, -0.8]} rotation={[0, -Math.PI / 2, 0]} color="#e8bb24" />

            <HostelSingleBed position={[-1.15, 0, -1.9]} rotation={[0, Math.PI / 2, 0]} hasPartition={true} partitionSide="right" />
            <HostelSingleBed position={[-1.15, 0, -3.4]} rotation={[0, Math.PI / 2, 0]} hasPartition={false} />
            <HostelSingleBed position={[-1.15, 0, -5.1]} rotation={[0, Math.PI / 2, 0]} hasPartition={true} partitionSide="right" />
            <HostelSingleBed position={[-1.15, 0, -6.6]} rotation={[0, Math.PI / 2, 0]} hasPartition={false} />

            <RealTimeMirror position={[-2.24, 0, -4.25]} rotation={[0, Math.PI / 2, 0]} mirrorWidth={0.58} mirrorHeight={1.45} playerPosRef={playerPosRef} />
            <RealTimeMirror position={[-2.24, 0, -7.65]} rotation={[0, Math.PI / 2, 0]} mirrorWidth={0.58} mirrorHeight={1.45} playerPosRef={playerPosRef} />

            <BlueMintCupboards position={[1.88, 0, -1.4]} rotation={[0, -Math.PI / 2, 0]} width={0.95} height={2.45} depth={0.65} playerPosRef={playerPosRef} />
            <BlueMintCupboards position={[1.88, 0, -2.4]} rotation={[0, -Math.PI / 2, 0]} width={0.95} height={2.45} depth={0.65} playerPosRef={playerPosRef} />

            <HostelDesk position={[1.88, 0, -4.5]} rotation={[0, -Math.PI / 2, 0]} length={3.0} hasLaptop={true} hasUpperShelf={false} />
            <WallStudyShelfUnit position={[2.21, 1.62, -4.5]} rotation={[0, -Math.PI / 2, 0]} width={2.8} />

            <HostelChair position={[1.22, 0, -3.8]} rotation={[0, Math.PI / 2, 0]} color="#e8bb24" />
            <HostelChair position={[1.22, 0, -4.5]} rotation={[0, Math.PI / 2, 0]} color="#70c946" />
            <HostelChair position={[1.22, 0, -5.2]} rotation={[0, Math.PI / 2, 0]} color="#e8bb24" />

            <BlueMintCupboards position={[1.88, 0, -6.6]} rotation={[0, -Math.PI / 2, 0]} width={0.95} height={2.45} depth={0.65} playerPosRef={playerPosRef} />
            <BlueMintCupboards position={[1.88, 0, -7.6]} rotation={[0, -Math.PI / 2, 0]} width={0.95} height={2.45} depth={0.65} playerPosRef={playerPosRef} />
          </group>

          {/* 3. INNER ROOM FURNITURE (bay Z: -9.0 to -18.0, identical to Room 114) */}
          <group ref={innerFurnRef} visible={false}>
            <SuiteCeilingFan position={[0, height - 0.45, -11.7]} activeRef={innerFanRefState} visibleGroupRef={innerFurnRef} />
            <SuiteCeilingFan position={[0, height - 0.45, -15.1]} activeRef={innerFanRefState} visibleGroupRef={innerFurnRef} />

            <HostelDesk position={[-1.75, 0, -10.1]} rotation={[0, Math.PI / 2, 0]} length={1.4} hasLaptop={true} hasUpperShelf={true} />
            <HostelChair position={[-1.18, 0, -10.1]} rotation={[0, -Math.PI / 2, 0]} color="#70c946" />

            <HostelSingleBed position={[-1.15, 0, -11.4]} rotation={[0, Math.PI / 2, 0]} hasPartition={true} partitionSide="right" />
            <HostelSingleBed position={[-1.15, 0, -12.6]} rotation={[0, Math.PI / 2, 0]} hasPartition={false} />
            <HostelSingleBed position={[-1.15, 0, -14.1]} rotation={[0, Math.PI / 2, 0]} hasPartition={true} partitionSide="right" />
            <HostelSingleBed position={[-1.15, 0, -15.3]} rotation={[0, Math.PI / 2, 0]} hasPartition={false} />

            <RealTimeMirror position={[-2.24, 0, -13.35]} rotation={[0, Math.PI / 2, 0]} mirrorWidth={0.58} mirrorHeight={1.45} playerPosRef={playerPosRef} />
            <RealTimeMirror position={[-2.24, 0, -16.25]} rotation={[0, Math.PI / 2, 0]} mirrorWidth={0.58} mirrorHeight={1.45} playerPosRef={playerPosRef} />

            <BlueMintCupboards position={[1.88, 0, -11.3]} rotation={[0, -Math.PI / 2, 0]} width={1.05} height={2.45} depth={0.65} playerPosRef={playerPosRef} />
            <HostelDesk position={[1.88, 0, -13.5]} rotation={[0, -Math.PI / 2, 0]} length={3.0} hasLaptop={true} hasUpperShelf={false} />
            <WallStudyShelfUnit position={[2.21, 1.62, -13.5]} rotation={[0, -Math.PI / 2, 0]} width={2.8} />

            <HostelChair position={[1.22, 0, -12.8]} rotation={[0, Math.PI / 2, 0]} color="#70c946" />
            <HostelChair position={[1.22, 0, -13.5]} rotation={[0, Math.PI / 2, 0]} color="#e8bb24" />
            <HostelChair position={[1.22, 0, -14.2]} rotation={[0, Math.PI / 2, 0]} color="#70c946" />
            <BlueMintCupboards position={[1.88, 0, -15.7]} rotation={[0, -Math.PI / 2, 0]} width={1.05} height={2.45} depth={0.65} playerPosRef={playerPosRef} />
          </group>
        </>
      )}
    </group>
  );
}
