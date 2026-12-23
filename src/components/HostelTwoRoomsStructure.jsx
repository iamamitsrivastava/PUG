import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import { Html } from '@react-three/drei';
import { ROOM_CONFIG } from '../config';
import { InteractiveDoor } from './InteractiveDoor';
import { getHostelTextures, getPlaqueMaterial } from '../utils/hostelTextures';

const CeilingFan = React.memo(function CeilingFan({ position, active = true, fanBronzeMat, fanGoldTrimMat }) {
  const bladesRef = React.useRef();
  useFrame((_, delta) => {
    if (active && bladesRef.current) {
      bladesRef.current.rotation.y += delta * 12;
    }
  });

  return (
    <group position={position}>
      <mesh position={[0, 0.44, 0]} material={fanBronzeMat}>
        <cylinderGeometry args={[0.07, 0.09, 0.06, 16]} />
      </mesh>
      <mesh position={[0, 0.23, 0]} material={fanBronzeMat}>
        <cylinderGeometry args={[0.016, 0.016, 0.42, 16]} />
      </mesh>
      <mesh position={[0, 0, 0]} material={fanBronzeMat}>
        <cylinderGeometry args={[0.16, 0.18, 0.12, 24]} />
      </mesh>
      <mesh position={[0, 0, 0]} material={fanGoldTrimMat}>
        <cylinderGeometry args={[0.183, 0.183, 0.02, 24]} />
      </mesh>
      <mesh position={[0, -0.07, 0]} material={fanBronzeMat}>
        <sphereGeometry args={[0.08, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
      </mesh>
      <group ref={bladesRef}>
        {[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((angle, idx) => (
          <group key={idx} rotation={[0, angle, 0]}>
            <mesh position={[0.14, 0.01, 0]} material={fanGoldTrimMat}>
              <boxGeometry args={[0.08, 0.012, 0.04]} />
            </mesh>
            <mesh position={[0.48, 0.01, 0]} rotation={[0.12, 0, 0]} material={fanBronzeMat}>
              <boxGeometry args={[0.62, 0.008, 0.14]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
});

const AirConditioner = React.memo(function AirConditioner({ position, rotation = [0, 0, 0], acWhiteMat }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh material={acWhiteMat} castShadow>
        <boxGeometry args={[0.28, 0.36, 1.05]} />
      </mesh>
      <mesh position={[-0.145, 0, 0]} material={acWhiteMat}>
        <boxGeometry args={[0.01, 0.34, 1.02]} />
      </mesh>
      <mesh position={[-0.13, -0.12, 0]}>
        <boxGeometry args={[0.04, 0.05, 0.94]} />
        <meshStandardMaterial color="#2d3748" roughness={0.7} />
      </mesh>
      <mesh position={[-0.146, 0.06, 0.28]}>
        <planeGeometry args={[0.08, 0.04]} />
        <meshBasicMaterial color="#38b6cd" />
      </mesh>
    </group>
  );
});

/**
 * HostelTwoRoomsStructure
 * Contains:
 * - Room 112 (Z: -4.5 to +4.5)
 * - Open Doorway Portal (X: 1.4, Z: 4.5, Width: 1.1m, Height: 2.15m)
 * - Room 114 (Z: +4.5 to +13.5)
 * - Interactive Corridor Entrance Door at (X: 0.35, Z: -4.5)
 * - Authentic turquoise walls, Olympic art, ceiling fans, and continuous tiled floor
 */
export function HostelTwoRoomsStructure({
  fanOn112 = true,
  fanOn114 = true,
  lightOn112 = true,
  lightOn114 = true,
  playerPosRef = null,
}) {
  const { length, width, height } = ROOM_CONFIG;

  const T = useMemo(() => getHostelTextures(), []);

  const floorMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    map: T.floorMap,
    bumpMap: T.floorBump,
    bumpScale: 0.015,
    roughness: 0.26,
    metalness: 0.16,
  }), [T]);

  const ceilingMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#eaecea',
    bumpMap: T.plasterBump,
    bumpScale: 0.008,
    roughness: 0.9,
    metalness: 0.02,
  }), [T]);

  const leftWallMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    map: T.leftWallMap,
    bumpMap: T.plasterBump,
    bumpScale: 0.01,
    roughness: 0.65,
    metalness: 0.03,
  }), [T]);

  const rightWallMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    map: T.rightWallMap,
    bumpMap: T.plasterBump,
    bumpScale: 0.01,
    roughness: 0.65,
    metalness: 0.03,
  }), [T]);

  const backWallMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    map: T.backWallOlympicMap,
    bumpMap: T.plasterBump,
    bumpScale: 0.01,
    roughness: 0.55,
    metalness: 0.04,
  }), [T]);

  const turquoiseTrimMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#38b6cd',
    roughness: 0.6,
  }), []);

  const curtainFabricMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#9e9185', // Taupe/greyish brown fabric from reference photo
    roughness: 0.9,
    metalness: 0.02,
  }), []);

  const doorMetalMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#9ca3af', // Grey metallic/painted hostel door from reference photo
    roughness: 0.45,
    metalness: 0.25,
  }), []);

  const luggageBlackMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#1f2937',
    roughness: 0.7,
  }), []);

  const luggageBlueMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#1e3a8a',
    roughness: 0.65,
  }), []);

  const plainWallMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#e4e7e4',
    roughness: 0.65,
  }), []);

  const windowFrameMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#282b30',
    roughness: 0.35,
    metalness: 0.7,
  }), []);

  const glassMaterial = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#e4f3fc',
    transparent: true,
    opacity: 0.28,
    roughness: 0.08,
    metalness: 0.1,
  }), []);

  const acWhiteMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#fafafa',
    roughness: 0.25,
    metalness: 0.08,
  }), []);

  const fanBronzeMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#3a2a1d',
    roughness: 0.35,
    metalness: 0.75,
  }), []);

  const fanGoldTrimMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#d4af37',
    roughness: 0.25,
    metalness: 0.85,
  }), []);

  return (
    <group>
      {/* 1. EXTENDED FLOOR & CEILING (18m total: Z = -4.5 to +13.5) */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[width / 2, 0.05, length]} position={[0, -0.05, 4.5]} />
        <mesh position={[0, -0.05, 4.5]} receiveShadow material={floorMaterial}>
          <boxGeometry args={[width, 0.1, length * 2]} />
        </mesh>
      </RigidBody>

      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[width / 2, 0.05, length]} position={[0, height + 0.05, 4.5]} />
        <mesh position={[0, height + 0.05, 4.5]} material={ceilingMaterial}>
          <boxGeometry args={[width, 0.1, length * 2]} />
        </mesh>
      </RigidBody>

      {/* ============================================================== */}
      {/* ROOM 112 ARCHITECTURE (Z = -4.5 to +4.5)                       */}
      {/* ============================================================== */}

      {/* Left Wall Room 112 (Beds Wall) with AC UNIT MOUNTED IN THE MIDDLE */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.1, height / 2, length / 2]} position={[-width / 2 - 0.1, height / 2, 0]} />
        <mesh position={[-width / 2 + 0.005, height / 2, 0]} rotation={[0, Math.PI / 2, 0]} material={leftWallMaterial} receiveShadow>
          <planeGeometry args={[length, height]} />
        </mesh>

        {/* AC Unit mounted on the Beds Wall (Left Wall) directly in the middle (Z = 0.0) */}
        <AirConditioner 
          position={[-width / 2 + 0.18, height - 0.45, 0.0]} 
          rotation={[0, Math.PI, 0]} 
          acWhiteMat={acWhiteMat}
        />
      </RigidBody>

      {/* Right Wall Room 112 */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.1, height / 2, length / 2]} position={[width / 2 + 0.1, height / 2, 0]} />
        <mesh position={[width / 2 - 0.005, height / 2, 0]} rotation={[0, -Math.PI / 2, 0]} material={rightWallMaterial} receiveShadow>
          <planeGeometry args={[length, height]} />
        </mesh>
      </RigidBody>

      {/* ============================================================== */}
      {/* Photo-Accurate Outer Room Back Wall (Z = -4.5):               */}
      {/* Features:                                                      */}
      {/* 1. Left Section                                               */}
      {/* 2. Panoramic Big Window with Glass, Frames & Gathered Curtains */}
      {/* 3. Door with Glass Transom & Switch (X: 0.35)                  */}
      {/* 4. Right Wall Section                                          */}
      {/* ============================================================== */}
      <group position={[0, 0, -length / 2]}>
        <RigidBody type="fixed" colliders={false}>
          {/* Section 1: Leftmost Wall edge (X: -2.35 to -1.95, width: 0.4m) */}
          <CuboidCollider args={[0.2, height / 2, 0.08]} position={[-2.15, height / 2, 0]} />
          <mesh position={[-2.15, height / 2, 0]} material={plainWallMaterial} receiveShadow>
            <boxGeometry args={[0.4, height, 0.14]} />
          </mesh>

          {/* Section 2: Big Window Area (X: -1.05, width: 1.8m) */}
          {/* Bottom wall beneath window */}
          <CuboidCollider args={[0.9, 0.42, 0.08]} position={[-1.05, 0.42, 0]} />
          <mesh position={[-1.05, 0.42, 0]} material={plainWallMaterial}>
            <boxGeometry args={[1.8, 0.84, 0.14]} />
          </mesh>
          {/* Top lintel above window */}
          <CuboidCollider args={[0.9, 0.28, 0.08]} position={[-1.05, height - 0.28, 0]} />
          <mesh position={[-1.05, height - 0.28, 0]} material={plainWallMaterial}>
            <boxGeometry args={[1.8, 0.56, 0.14]} />
          </mesh>

          {/* Section 3: Wall above Door & Transom (X: 0.35, width: 1.04m) */}
          <CuboidCollider args={[0.52, 0.26, 0.08]} position={[0.35, height - 0.26, 0]} />
          <mesh position={[0.35, height - 0.26, 0]} material={plainWallMaterial}>
            <boxGeometry args={[1.04, 0.52, 0.14]} />
          </mesh>
          {/* Transom barrier collider (Y: 2.15 to 2.68) */}
          <CuboidCollider args={[0.52, 0.265, 0.08]} position={[0.35, 2.415, 0]} />

          {/* Section 4: Right Wall section beside door (X: 0.88 to 2.25, width: 1.37m) */}
          <CuboidCollider args={[0.685, height / 2, 0.08]} position={[1.565, height / 2, 0]} />
          <mesh position={[1.565, height / 2, 0]} material={plainWallMaterial} receiveShadow>
            <boxGeometry args={[1.37, height, 0.14]} />
          </mesh>
        </RigidBody>

        {/* --- Big Window Glass Panes & Metal Frame --- */}
        <mesh position={[-1.05, 1.68, 0]} material={glassMaterial}>
          <planeGeometry args={[1.76, 1.68]} />
        </mesh>
        {/* Outer Frame */}
        <mesh position={[-1.05, 1.68, 0.01]} material={windowFrameMaterial}>
          <boxGeometry args={[1.78, 0.04, 0.03]} />
        </mesh>
        <mesh position={[-1.05, 1.68, 0.01]} material={windowFrameMaterial}>
          <boxGeometry args={[0.04, 1.68, 0.03]} />
        </mesh>
        <mesh position={[-1.94, 1.68, 0.01]} material={windowFrameMaterial}>
          <boxGeometry args={[0.04, 1.68, 0.03]} />
        </mesh>
        <mesh position={[-0.16, 1.68, 0.01]} material={windowFrameMaterial}>
          <boxGeometry args={[0.04, 1.68, 0.03]} />
        </mesh>
        <mesh position={[-1.05, 0.84, 0.01]} material={windowFrameMaterial}>
          <boxGeometry args={[1.78, 0.04, 0.03]} />
        </mesh>
        <mesh position={[-1.05, 2.52, 0.01]} material={windowFrameMaterial}>
          <boxGeometry args={[1.78, 0.04, 0.03]} />
        </mesh>

        {/* Horizontal Security Grill Bars on Corridor-Facing Window */}
        {[1.0, 1.2, 1.4, 1.6, 1.8, 2.0, 2.2, 2.38].map((gy, gi) => (
          <mesh key={gi} position={[-1.05, gy, -0.05]} material={windowFrameMaterial}>
            <boxGeometry args={[1.76, 0.015, 0.015]} />
          </mesh>
        ))}

        {/* Window Sill */}
        <mesh position={[-1.05, 0.84, 0.06]} material={windowFrameMaterial} castShadow>
          <boxGeometry args={[1.86, 0.05, 0.14]} />
        </mesh>

        {/* --- Chrome Curtain Rod & Hanging Rings --- */}
        <mesh position={[-1.05, 2.62, 0.12]} rotation={[0, 0, Math.PI / 2]} material={windowFrameMaterial}>
          <cylinderGeometry args={[0.016, 0.016, 2.05, 16]} />
        </mesh>
        {/* Finials at rod ends */}
        <mesh position={[-2.08, 2.62, 0.12]} material={windowFrameMaterial}>
          <sphereGeometry args={[0.03, 16, 16]} />
        </mesh>
        <mesh position={[-0.02, 2.62, 0.12]} material={windowFrameMaterial}>
          <sphereGeometry args={[0.03, 16, 16]} />
        </mesh>
        {[-0.9, -0.7, -0.5, -0.3, -0.1, 0.1, 0.3, 0.5, 0.7, 0.9].map((rx, idx) => (
          <mesh key={idx} position={[-1.05 + rx * 0.95, 2.62, 0.12]} rotation={[Math.PI / 2, 0, 0]} material={windowFrameMaterial}>
            <torusGeometry args={[0.026, 0.005, 8, 16]} />
          </mesh>
        ))}

        {/* --- Draped Fabric Curtains (Covering window on both sides) --- */}
        {/* Left Curtain Panel */}
        <group position={[-1.72, 1.74, 0.13]}>
          <mesh material={curtainFabricMat} castShadow>
            <boxGeometry args={[0.62, 1.76, 0.09]} />
          </mesh>
          {/* Vertical undulating fabric folds */}
          {[-0.24, -0.12, 0.0, 0.12, 0.24].map((px, i) => (
            <mesh key={i} position={[px, 0, 0.045]} material={curtainFabricMat}>
              <cylinderGeometry args={[0.032, 0.032, 1.76, 12]} />
            </mesh>
          ))}
          {/* Tie-back band */}
          <mesh position={[0, -0.28, 0.05]} material={curtainFabricMat}>
            <boxGeometry args={[0.64, 0.06, 0.1]} />
          </mesh>
        </group>

        {/* Right Curtain Panel */}
        <group position={[-0.38, 1.74, 0.13]}>
          <mesh material={curtainFabricMat} castShadow>
            <boxGeometry args={[0.62, 1.76, 0.09]} />
          </mesh>
          {[-0.24, -0.12, 0.0, 0.12, 0.24].map((px, i) => (
            <mesh key={i} position={[px, 0, 0.045]} material={curtainFabricMat}>
              <cylinderGeometry args={[0.032, 0.032, 1.76, 12]} />
            </mesh>
          ))}
          <mesh position={[0, -0.28, 0.05]} material={curtainFabricMat}>
            <boxGeometry args={[0.64, 0.06, 0.1]} />
          </mesh>
        </group>

        {/* --- Entrance Door with Glass Transom (X = 0.35) --- */}
        {/* Interactive Room D-112 Corridor Door */}
        <InteractiveDoor
          doorId="door-D-112"
          position={[0.35, 0, 0]}
          rotation={[0, 0, 0]}
          playerPosRef={playerPosRef}
          variant="metal"
          label="Room D-112"
          swingSign={1}
        />

        {/* Room Plate / Label (D-112) facing Corridor above Door */}
        <group position={[0.35, 2.82, -0.09]} rotation={[0, Math.PI, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.26, 0.10, 0.015]} />
            <meshStandardMaterial color="#ffffff" roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, 0.011]} material={getPlaqueMaterial('D-112', 'room')}>
            <planeGeometry args={[0.23, 0.075]} />
          </mesh>
        </group>

        {/* Glass Transom Window above Door */}
        <mesh position={[0.35, 2.42, 0.0]} material={glassMaterial}>
          <boxGeometry args={[1.0, 0.48, 0.02]} />
        </mesh>
        <mesh position={[0.35, 2.68, 0.0]} material={windowFrameMaterial}>
          <boxGeometry args={[1.08, 0.04, 0.12]} />
        </mesh>

        {/* Light Switch Board on the Wall next to Door */}
        <mesh position={[-0.08, 1.15, 0.06]}>
          <boxGeometry args={[0.08, 0.1, 0.02]} />
          <meshStandardMaterial color="#ffffff" roughness={0.4} />
        </mesh>
        <mesh position={[-0.08, 1.15, 0.075]}>
          <boxGeometry args={[0.03, 0.04, 0.01]} />
          <meshStandardMaterial color="#d4d4d8" roughness={0.3} />
        </mesh>
      </group>

      {/* Ceiling Fixtures Room 112 */}
      <group>
        <group position={[-1.2, height - 0.08, 0]}>
          <mesh material={windowFrameMaterial}><boxGeometry args={[0.08, 0.04, 3.8]} /></mesh>
          <mesh position={[0, -0.02, 0]}><boxGeometry args={[0.06, 0.015, 3.7]} /><meshBasicMaterial color="#ffffff" /></mesh>
        </group>
        <group position={[1.2, height - 0.08, 0]}>
          <mesh material={windowFrameMaterial}><boxGeometry args={[0.08, 0.04, 3.8]} /></mesh>
          <mesh position={[0, -0.02, 0]}><boxGeometry args={[0.06, 0.015, 3.7]} /><meshBasicMaterial color="#ffffff" /></mesh>
        </group>
        <pointLight position={[0, height - 0.3, 0]} intensity={lightOn112 ? 2.2 : 0.08} distance={10} color="#ffffff" />
        <CeilingFan position={[0, height - 0.5, -1.8]} active={fanOn112} fanBronzeMat={fanBronzeMat} fanGoldTrimMat={fanGoldTrimMat} />
        <CeilingFan position={[0, height - 0.5, 1.6]} active={fanOn112} fanBronzeMat={fanBronzeMat} fanGoldTrimMat={fanGoldTrimMat} />
      </group>

      {/* ============================================================== */}
      {/* 2. DIVIDING WALL AT Z = 4.5 WITH AN OPEN DOOR PORTAL AT X = 1.4 */}
      {/* ============================================================== */}
      <group position={[0, 0, length / 2]}>
        <RigidBody type="fixed" colliders={false}>
          {/* Left Partition Wall (Olympic Rings & Podium Art) */}
          <CuboidCollider args={[1.55, height / 2, 0.08]} position={[-0.7, height / 2, 0]} />
          <mesh position={[-0.7, height / 2, -0.02]} rotation={[0, Math.PI, 0]} material={backWallMaterial} receiveShadow>
            <planeGeometry args={[3.1, height]} />
          </mesh>
          <mesh position={[-0.7, height / 2, 0.02]} material={backWallMaterial} receiveShadow>
            <planeGeometry args={[3.1, height]} />
          </mesh>

          {/* Right Wall Segment */}
          <CuboidCollider args={[0.15, height / 2, 0.08]} position={[2.1, height / 2, 0]} />
          <mesh position={[2.1, height / 2, -0.02]} rotation={[0, Math.PI, 0]} material={plainWallMaterial} receiveShadow>
            <planeGeometry args={[0.3, height]} />
          </mesh>
          <mesh position={[2.1, height / 2, 0.02]} material={plainWallMaterial} receiveShadow>
            <planeGeometry args={[0.3, height]} />
          </mesh>

          {/* Doorway Header Lintel Beam */}
          <CuboidCollider args={[0.55, (height - 2.15) / 2, 0.08]} position={[1.4, 2.15 + (height - 2.15) / 2, 0]} />
          <mesh position={[1.4, 2.15 + (height - 2.15) / 2, 0]} material={plainWallMaterial}>
            <boxGeometry args={[1.1, height - 2.15, 0.12]} />
          </mesh>
        </RigidBody>
      </group>

      {/* ============================================================== */}
      {/* ROOM 114 ARCHITECTURE (Second Room, Z: +4.5 to +13.5)          */}
      {/* ============================================================== */}

      {/* Left Wall Room 114 (Beds Wall) with AC UNIT MOUNTED IN THE MIDDLE */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.1, height / 2, length / 2]} position={[-width / 2 - 0.1, height / 2, 9.0]} />
        <mesh position={[-width / 2 + 0.005, height / 2, 9.0]} rotation={[0, Math.PI / 2, 0]} material={leftWallMaterial} receiveShadow>
          <planeGeometry args={[length, height]} />
        </mesh>

        {/* AC Unit on Left Wall (Beds Wall) in the middle of Room 114 (Z = 9.0) */}
        <AirConditioner 
          position={[-width / 2 + 0.18, height - 0.45, 9.0]} 
          rotation={[0, Math.PI, 0]} 
          acWhiteMat={acWhiteMat}
        />
      </RigidBody>

      {/* Right Wall Room 114 */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.1, height / 2, length / 2]} position={[width / 2 + 0.1, height / 2, 9.0]} />
        <mesh position={[width / 2 - 0.005, height / 2, 9.0]} rotation={[0, -Math.PI / 2, 0]} material={rightWallMaterial} receiveShadow>
          <planeGeometry args={[length, height]} />
        </mesh>
      </RigidBody>

      {/* Window Wall Room 114 (at Z = +13.5) */}
      <group position={[0, 0, length * 1.5]}>
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[0.8, height / 2, 0.1]} position={[-width / 2 + 0.8, height / 2, 0]} />
          <mesh position={[-width / 2 + 0.8, height / 2, 0]} material={turquoiseTrimMaterial}><boxGeometry args={[1.6, height, 0.15]} /></mesh>
          <CuboidCollider args={[0.8, height / 2, 0.1]} position={[width / 2 - 0.8, height / 2, 0]} />
          <mesh position={[width / 2 - 0.8, height / 2, 0]} material={turquoiseTrimMaterial}><boxGeometry args={[1.6, height, 0.15]} /></mesh>
          <CuboidCollider args={[(width - 3.2) / 2, 0.45, 0.1]} position={[0, 0.45, 0]} />
          <mesh position={[0, 0.45, 0]} material={plainWallMaterial}><boxGeometry args={[width - 3.2, 0.9, 0.15]} /></mesh>
          <CuboidCollider args={[(width - 3.2) / 2, 0.35, 0.1]} position={[0, height - 0.35, 0]} />
          <mesh position={[0, height - 0.35, 0]} material={plainWallMaterial}><boxGeometry args={[width - 3.2, 0.7, 0.15]} /></mesh>
        </RigidBody>
        <mesh position={[0, 1.8, 0]} material={glassMaterial}><planeGeometry args={[width - 3.2, 1.8]} /></mesh>
      </group>

      {/* Ceiling Fixtures Room 114 */}
      <group>
        <group position={[-1.2, height - 0.08, 9.0]}>
          <mesh material={windowFrameMaterial}><boxGeometry args={[0.08, 0.04, 3.8]} /></mesh>
          <mesh position={[0, -0.02, 0]}><boxGeometry args={[0.06, 0.015, 3.7]} /><meshBasicMaterial color="#ffffff" /></mesh>
        </group>
        <group position={[1.2, height - 0.08, 9.0]}>
          <mesh material={windowFrameMaterial}><boxGeometry args={[0.08, 0.04, 3.8]} /></mesh>
          <mesh position={[0, -0.02, 0]}><boxGeometry args={[0.06, 0.015, 3.7]} /><meshBasicMaterial color="#ffffff" /></mesh>
        </group>
        <pointLight position={[0, height - 0.3, 9.0]} intensity={lightOn114 ? 2.2 : 0.08} distance={10} color="#ffffff" />
        <CeilingFan position={[0, height - 0.5, 7.2]} active={fanOn114} fanBronzeMat={fanBronzeMat} fanGoldTrimMat={fanGoldTrimMat} />
        <CeilingFan position={[0, height - 0.5, 10.6]} active={fanOn114} fanBronzeMat={fanBronzeMat} fanGoldTrimMat={fanGoldTrimMat} />
      </group>
    </group>
  );
}
