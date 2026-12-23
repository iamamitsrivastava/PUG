import React, { Suspense, useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { Environment, Lightformer, Html } from '@react-three/drei';
import * as THREE from 'three';

import { HostelTwoRoomsStructure } from './HostelTwoRoomsStructure';
import { ThirdPersonPlayer } from './ThirdPersonPlayer';
import { InteractiveDoor } from './InteractiveDoor';
import { HostelSingleBed } from './HostelSingleBed';
import { HostelDesk, HostelChair } from './HostelFurniture';
import { BlueMintCupboards, WallStudyShelfUnit } from './HostelStorageUnits';
import { RealTimeMirror } from './RealTimeMirror';
import { HostelCorridorWing, HostelConnectingCorridor } from './HostelCorridorWing';
import { HostelEndStaircase } from './HostelStaircase';
import { HostelElevator } from './HostelElevator';
import { HostelWestLobby, HostelWestStaircase, OutdoorCampusBackdrop } from './HostelWestLobby';
import { AzadCampusExterior } from './AzadCampusExterior';
import { StudentNPCs } from './StudentNPCs';
import { AtmosphereWeatherSystem } from './AtmosphereWeatherSystem';
import {
  roomControlRegistry,
  toggleLightAtPosition,
  NUM_FLOORS,
  FLOOR_HEIGHT,
  WING_A_Z,
  WING_B_Z,
  getFloorRooms,
} from '../utils/worldSimulation';
import { graphicsBridge } from '../utils/graphicsSettings';
import { updateTextureAnisotropy } from '../utils/hostelTextures';

const _camDir = new THREE.Vector3();

/**
 * InteractiveSwitchBoard
 * Wall-mounted electrical switchboard with toggle switches for fans and lights.
 * Shows prompt only when near AND pointing/looking toward the switchboard.
 */
const _swWorldPos = new THREE.Vector3();

function InteractiveSwitchBoard({
  position,
  rotation = [0, 0, 0],
  playerPosRef,
  onToggleFan,
  onToggleLight,
  fanOn,
  lightOn,
}) {
  const [isNear, setIsNear] = useState(false);
  const isNearRef = useRef(false);
  const rootRef = useRef();

  useFrame(({ camera }) => {
    const p = playerPosRef?.current;
    if (!p || !rootRef.current) return;
    rootRef.current.getWorldPosition(_swWorldPos);
    const dx = _swWorldPos.x - p[0];
    const dy = _swWorldPos.y - p[1];
    const dz = _swWorldPos.z - p[2];
    const dist = Math.hypot(dx, dz);

    let nextNear = false;
    if (Math.abs(dy) < 2.2 && dist < 2.0) {
      camera.getWorldDirection(_camDir);
      const horizLen = Math.hypot(_camDir.x, _camDir.z) || 1;
      const dot = (dx * _camDir.x + dz * _camDir.z) / ((dist || 1) * horizLen);
      nextNear = dot > 0.35 || dist < 0.9;
    }

    if (nextNear !== isNearRef.current) {
      isNearRef.current = nextNear;
      setIsNear(nextNear);
    }
  });

  useEffect(() => {
    const handleKey = (e) => {
      if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA') return;
      if (!isNearRef.current) return;
      if (e.code === 'KeyF') {
        if (lightOn && fanOn) {
          onToggleLight();
        } else if (lightOn && !fanOn) {
          onToggleFan();
          onToggleLight();
        } else if (!lightOn && fanOn) {
          onToggleFan();
        } else {
          onToggleLight();
          onToggleFan();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [fanOn, lightOn, onToggleFan, onToggleLight]);

  const mats = useMemo(() => ({
    switchWhiteMat: new THREE.MeshStandardMaterial({ color: '#f0f0f0', roughness: 0.3, metalness: 0.05 }),
    switchOnMat: new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.4 }),
    switchOffMat: new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4 }),
    labelMat: new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.5 }),
    labelTextMat: new THREE.MeshBasicMaterial({ color: '#e5e7eb' }),
  }), []);

  return (
    <group ref={rootRef} position={position} rotation={rotation}>
      <mesh material={mats.switchWhiteMat} castShadow>
        <boxGeometry args={[0.22, 0.32, 0.025]} />
      </mesh>

      <group position={[-0.045, 0.06, 0.015]}>
        <mesh material={mats.labelMat}>
          <boxGeometry args={[0.06, 0.08, 0.008]} />
        </mesh>
        <mesh position={[0, fanOn ? 0.015 : -0.015, 0.006]} material={fanOn ? mats.switchOnMat : mats.switchOffMat}>
          <boxGeometry args={[0.04, 0.025, 0.006]} />
        </mesh>
      </group>

      <group position={[0.045, 0.06, 0.015]}>
        <mesh material={mats.labelMat}>
          <boxGeometry args={[0.06, 0.08, 0.008]} />
        </mesh>
        <mesh position={[0, lightOn ? 0.015 : -0.015, 0.006]} material={lightOn ? mats.switchOnMat : mats.switchOffMat}>
          <boxGeometry args={[0.04, 0.025, 0.006]} />
        </mesh>
      </group>

      <mesh position={[-0.045, -0.02, 0.015]} material={mats.labelTextMat}>
        <planeGeometry args={[0.06, 0.02]} />
      </mesh>
      <mesh position={[0.045, -0.02, 0.015]} material={mats.labelTextMat}>
        <planeGeometry args={[0.06, 0.02]} />
      </mesh>

      <mesh position={[0, -0.1, 0.015]} material={mats.switchWhiteMat}>
        <boxGeometry args={[0.08, 0.06, 0.01]} />
      </mesh>
      <mesh position={[-0.015, -0.1, 0.022]} material={mats.labelMat}>
        <cylinderGeometry args={[0.006, 0.006, 0.006, 8]} />
      </mesh>
      <mesh position={[0.015, -0.1, 0.022]} material={mats.labelMat}>
        <cylinderGeometry args={[0.006, 0.006, 0.006, 8]} />
      </mesh>

      {isNear && (
        <Html position={[0, 0.28, 0]} center distanceFactor={4}>
          <div style={{
            background: 'rgba(0,0,0,0.85)',
            color: '#fff',
            padding: '6px 14px',
            borderRadius: '8px',
            fontSize: '13px',
            fontWeight: '600',
            whiteSpace: 'nowrap',
            border: '1px solid rgba(255,255,255,0.2)',
            backdropFilter: 'blur(8px)',
            textAlign: 'center',
            lineHeight: '1.4'
          }}>
            <span style={{ color: '#fbbf24' }}>[F]</span> Toggle Switches<br />
            <span style={{ fontSize: '10px', opacity: 0.7 }}>
              Fan: {fanOn ? 'ON' : 'OFF'} | Light: {lightOn ? 'ON' : 'OFF'}
            </span>
          </div>
        </Html>
      )}
    </group>
  );
}

let _deskBoardMats = null;
function getDeskBoardMats() {
  if (_deskBoardMats) return _deskBoardMats;
  _deskBoardMats = {
    outerPlate: new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.2, metalness: 0.05 }),
    innerPlate: new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.3 }),
    rocker: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 }),
    dotOn: new THREE.MeshBasicMaterial({ color: '#ef4444' }),
    dotOff: new THREE.MeshBasicMaterial({ color: '#94a3b8' }),
    hole: new THREE.MeshBasicMaterial({ color: '#1e293b' }),
    ledOn: new THREE.MeshBasicMaterial({ color: '#22c55e' }),
    ledOff: new THREE.MeshBasicMaterial({ color: '#64748b' }),
  };
  return _deskBoardMats;
}

function DeskPowerSwitchBoard({ position, rotation = [0, 0, 0] }) {
  const [isOn, setIsOn] = useState(true);
  const M = getDeskBoardMats();

  return (
    <group position={position} rotation={rotation}>
      <mesh material={M.outerPlate} castShadow receiveShadow>
        <boxGeometry args={[0.22, 0.11, 0.016]} />
      </mesh>
      <mesh position={[0, 0, 0.009]} material={M.innerPlate}>
        <boxGeometry args={[0.20, 0.09, 0.004]} />
      </mesh>

      {[-0.055, -0.015].map((x, i) => (
        <group key={i} position={[x, 0, 0.012]} onClick={() => setIsOn(p => !p)}>
          <mesh material={M.rocker} castShadow>
            <boxGeometry args={[0.024, 0.045, 0.01]} />
          </mesh>
          <mesh position={[0, isOn ? 0.014 : -0.014, 0.006]} material={isOn ? M.dotOn : M.dotOff}>
            <sphereGeometry args={[0.0025, 8, 8]} />
          </mesh>
        </group>
      ))}

      <group position={[0.05, 0, 0.011]}>
        <mesh material={M.rocker}>
          <boxGeometry args={[0.055, 0.055, 0.005]} />
        </mesh>
        <mesh position={[0, 0.014, 0.003]} material={M.hole}>
          <cylinderGeometry args={[0.004, 0.004, 0.004, 10]} />
        </mesh>
        {[-0.014, 0.014].map((px, idx) => (
          <mesh key={idx} position={[px, -0.01, 0.003]} material={M.hole}>
            <boxGeometry args={[0.004, 0.01, 0.004]} />
          </mesh>
        ))}
      </group>

      <mesh position={[0.088, 0.03, 0.011]} material={isOn ? M.ledOn : M.ledOff}>
        <sphereGeometry args={[0.003, 8, 8]} />
      </mesh>
    </group>
  );
}

/**
 * HostelExperience
 * - Uses playerPosRef (zero 60fps full-scene React re-renders!)
 * - Zero external network Environment using procedural Lightformers
 * - Balanced lighting and shadow configuration for silky-smooth 60fps gameplay
 */
export function HostelExperience({ onFloorChange = null }) {
  const playerPosRef = useRef([0, FLOOR_HEIGHT + 0.85, 0]);
  const [activeFloorIdx, setActiveFloorIdx] = useState(1);
  const [adjFloorReady, setAdjFloorReady] = useState(false);
  const [gfxState, setGfxState] = useState(() => ({
    presetId: graphicsBridge.presetId,
    targetDpr: graphicsBridge.getTargetDpr(),
    preset: graphicsBridge.getPreset(),
  }));

  useEffect(() => {
    return graphicsBridge.subscribe((snap) => {
      setGfxState({
        presetId: snap.presetId,
        targetDpr: snap.targetDpr,
        preset: graphicsBridge.getPreset(),
      });
      updateTextureAnisotropy(graphicsBridge.maxGpuAnisotropy);
    });
  }, []);

  // Stagger-load adjacent floor after initial Floor 1 boot so frame-0 startup is instant
  useEffect(() => {
    const id = setTimeout(() => setAdjFloorReady(true), 450);
    return () => clearTimeout(id);
  }, []);

  const handleFloorChange = useCallback((floorIdx) => {
    setActiveFloorIdx(floorIdx);
    onFloorChange?.(floorIdx);
  }, [onFloorChange]);

  const floorConfigs = useMemo(
    () => Array.from({ length: NUM_FLOORS }, (_, idx) => ({
      floorIdx: idx,
      floorY: idx * FLOOR_HEIGHT,
      ...getFloorRooms(idx),
    })),
    []
  );

  const [fan112On, setFan112On] = useState(true);
  const [light112On, setLight112On] = useState(true);
  const [fan114On, setFan114On] = useState(true);
  const [light114On, setLight114On] = useState(true);

  const light112Ref = useRef(true);
  const fan112Ref = useRef(true);
  const light114Ref = useRef(true);
  const fan114Ref = useRef(true);
  light112Ref.current = light112On;
  fan112Ref.current = fan112On;
  light114Ref.current = light114On;
  fan114Ref.current = fan114On;

  useEffect(() => {
    roomControlRegistry.set('room-112', {
      x: 0, y: FLOOR_HEIGHT, z: 0, halfW: 2.25, halfL: 4.5,
      getLight: () => light112Ref.current,
      setLight: (v) => setLight112On(Boolean(v)),
      toggleLight: () => setLight112On((p) => !p),
      getFan: () => fan112Ref.current,
      setFan: (v) => setFan112On(Boolean(v)),
    });
    roomControlRegistry.set('room-114', {
      x: 0, y: FLOOR_HEIGHT, z: 9.0, halfW: 2.25, halfL: 4.5,
      getLight: () => light114Ref.current,
      setLight: (v) => setLight114On(Boolean(v)),
      toggleLight: () => setLight114On((p) => !p),
      getFan: () => fan114Ref.current,
      setFan: (v) => setFan114On(Boolean(v)),
    });
    return () => {
      roomControlRegistry.delete('room-112');
      roomControlRegistry.delete('room-114');
    };
  }, []);

  return (
    <Canvas
      shadows={gfxState.preset.shadows}
      camera={{ position: [0, FLOOR_HEIGHT + 1.8, 1.0], fov: 60, near: 0.12, far: 360 }}
      dpr={gfxState.targetDpr}
      gl={{
        antialias: gfxState.presetId !== 'low',
        alpha: false,
        powerPreference: 'high-performance',
        precision: 'highp',
        depth: true
      }}
      onCreated={({ gl }) => {
        gl.shadowMap.enabled = gfxState.preset.shadows;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.12;
        graphicsBridge.setGpuInfo(gl);
        updateTextureAnisotropy(gl.capabilities?.getMaxAnisotropy?.() || 8);
      }}
      style={{ width: '100%', height: '100%' }}
    >
      {/* Local Procedural IBL Environment (Crisp reflections on wet roads, concrete, glass & skin) */}
      <Environment resolution={gfxState.preset.envRes || 256} frames={1}>
        <Lightformer form="rect" intensity={2.4} position={[0, 8, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[22, 22, 1]} color="#f0f7ff" />
        <Lightformer form="rect" intensity={2.0} position={[48, 8, 16]} rotation={[0, -Math.PI / 2, 0]} scale={[26, 8, 1]} color="#fff7eb" />
        <Lightformer form="rect" intensity={1.6} position={[-12, 4, -6]} rotation={[0, Math.PI / 2, 0]} scale={[18, 6, 1]} color="#e0f2fe" />
        <Lightformer form="rect" intensity={0.85} position={[0, -5, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[20, 20, 1]} color="#576a4a" />
      </Environment>

      {/* Real-Time Clock Sky Dome, 3D Drifting Clouds, Dynamic Weather Rain & Texel-Snapped Shadows */}
      <AtmosphereWeatherSystem playerPosRef={playerPosRef} qualityPreset={gfxState.preset} />

      <Suspense fallback={null}>
        <Physics gravity={[0, -9.81, 0]}>
          {/* 1. Master Room 112 & 114 Architecture (1st Floor, Y = FLOOR_HEIGHT — unloads above Floor 2) */}
          {activeFloorIdx <= 2 && (
            <group position={[0, FLOOR_HEIGHT, 0]}>
              <HostelTwoRoomsStructure
                fanOn112={fan112On}
                fanOn114={fan114On}
                lightOn112={light112On}
                lightOn114={light114On}
                playerPosRef={playerPosRef}
              />
            </group>
          )}

          {/* 2. LAZY-STREAMED 8-LEVEL HOSTEL SHELLS (Ground Floor + Floors 1..7) */}
          {floorConfigs.map(({ floorIdx, floorY, wingANorth, wingASouth, wingBNorth, wingBSouth }) => {
            const distFloors = Math.abs(floorIdx - activeFloorIdx);
            const shouldMountFloor = floorIdx === activeFloorIdx || (adjFloorReady && distFloors <= 1);
            if (!shouldMountFloor) return null;

            const isFloor1 = floorIdx === 1;
            const isActiveFloor = distFloors <= 1;
            return (
              <group key={`hostel-floor-${floorIdx + 1}`}>
                {/* Wing A (Corridor Z=-6.0, 22 Two-Room Suites, BOTH Ends Open: West->Real Lobby & East->Connecting Corridor) */}
                <HostelCorridorWing
                  playerPosRef={playerPosRef}
                  corridorCenterZ={WING_A_Z}
                  roomSideRooms={wingASouth}
                  oppositeSideRooms={wingANorth}
                  excludeRoom={isFloor1 ? 'D-112' : null}
                  openWestEnd={true}
                  openEastEnd={true}
                  hasFireStation={true}
                  hasMasterThreshold={isFloor1}
                  floorY={floorY}
                  isActiveFloor={isActiveFloor}
                />

                {/* Connected West End Real Hostel Lobby + Washroom on BOTH Parallel Wings (A & B)! */}
                <HostelWestLobby
                  floorY={floorY}
                  floorIdx={floorIdx}
                  wingTag="A"
                  wingZOffset={0}
                  playerPosRef={playerPosRef}
                />
                <HostelWestLobby
                  floorY={floorY}
                  floorIdx={floorIdx}
                  wingTag="B"
                  wingZOffset={WING_B_Z - WING_A_Z}
                  playerPosRef={playerPosRef}
                />

                {/* Wing B (Corridor Z=+37.4, 22 Two-Room Suites, Open West Washroom Lobby & East Connecting Balcony) */}
                <HostelCorridorWing
                  playerPosRef={playerPosRef}
                  corridorCenterZ={WING_B_Z}
                  roomSideRooms={wingBSouth}
                  oppositeSideRooms={wingBNorth}
                  excludeRoom={null}
                  openWestEnd={true}
                  openEastEnd={true}
                  hasFireStation={false}
                  hasMasterThreshold={false}
                  floorY={floorY}
                  isActiveFloor={isActiveFloor}
                />

                {/* Connecting Corridor joining Wing A & B on East End (Portal at Z=14.2..17.2 opens into Staircase; middle X=28.6 opens into Lift) */}
                <HostelConnectingCorridor
                  playerPosRef={playerPosRef}
                  wingACenterZ={WING_A_Z}
                  wingBCenterZ={WING_B_Z}
                  corridorWidth={2.8}
                  corridorHeight={3.0}
                  junctionX={28.6}
                  floorY={floorY}
                />
              </group>
            );
          })}

          {/* 2D. Continuous 8-Level Concrete Staircases, Walk-In 8-Floor Elevator & AZAD Campus */}
          <OutdoorCampusBackdrop />
          <AzadCampusExterior />
          <HostelElevator playerPosRef={playerPosRef} />
          <HostelWestStaircase wingZOffset={0} playerPosRef={playerPosRef} />
          <HostelWestStaircase wingZOffset={WING_B_Z - WING_A_Z} playerPosRef={playerPosRef} />
          <HostelEndStaircase position={[30.00, 0, -7.40]} facing="north" playerPosRef={playerPosRef} />
          <HostelEndStaircase position={[30.00, 0, 38.80]} facing="south" playerPosRef={playerPosRef} />

          {/* 3. Interactive Door & Room 112/114 Interior Furniture (1st Floor, Y = FLOOR_HEIGHT) */}
          {activeFloorIdx <= 2 && (
            <group position={[0, FLOOR_HEIGHT, 0]}>
              <InteractiveDoor
                doorId="door-D-112-inner"
                position={[1.4, 0, 4.5]}
                playerPosRef={playerPosRef}
                variant="white"
                label="Room 114"
                swingSign={-1}
              />

              {/* 4. Real-Time HD Mirrors (Aligned in gaps between beds) */}
              <RealTimeMirror position={[-2.24, 0, -0.45]} rotation={[0, Math.PI / 2, 0]} mirrorWidth={0.58} mirrorHeight={1.45} playerPosRef={playerPosRef} />
              <RealTimeMirror position={[-2.24, 0, 2.85]} rotation={[0, Math.PI / 2, 0]} mirrorWidth={0.58} mirrorHeight={1.45} playerPosRef={playerPosRef} />
              <RealTimeMirror position={[-2.24, 0, 8.85]} rotation={[0, Math.PI / 2, 0]} mirrorWidth={0.58} mirrorHeight={1.45} playerPosRef={playerPosRef} />
              <RealTimeMirror position={[-2.24, 0, 11.75]} rotation={[0, Math.PI / 2, 0]} mirrorWidth={0.58} mirrorHeight={1.45} playerPosRef={playerPosRef} />

              {/* Interactive Switchboards */}
              <InteractiveSwitchBoard
                position={[0.4, 1.2, 4.42]}
                rotation={[0, Math.PI, 0]}
                playerPosRef={playerPosRef}
                onToggleFan={() => setFan112On(p => !p)}
                onToggleLight={() => setLight112On(p => !p)}
                fanOn={fan112On}
                lightOn={light112On}
              />
              <InteractiveSwitchBoard
                position={[0.4, 1.2, 4.58]}
                rotation={[0, 0, 0]}
                playerPosRef={playerPosRef}
                onToggleFan={() => setFan114On(p => !p)}
                onToggleLight={() => setLight114On(p => !p)}
                fanOn={fan114On}
                lightOn={light114On}
              />

              {/* ROOM 112 FURNITURE */}
              <HostelDesk position={[-1.75, 0, -3.9]} rotation={[0, Math.PI / 2, 0]} length={1.1} hasLaptop={true} hasUpperShelf={true} />
              <HostelChair position={[-1.18, 0, -3.9]} rotation={[0, -Math.PI / 2, 0]} color="#e8bb24" />
              <DeskPowerSwitchBoard position={[-2.24, 0.88, -3.9]} rotation={[0, Math.PI / 2, 0]} />

              <BlueMintCupboards position={[1.88, 0, -3.1]} rotation={[0, -Math.PI / 2, 0]} width={0.95} height={2.45} depth={0.65} playerPosRef={playerPosRef} />
              <BlueMintCupboards position={[1.88, 0, -2.1]} rotation={[0, -Math.PI / 2, 0]} width={0.95} height={2.45} depth={0.65} playerPosRef={playerPosRef} />

              <HostelDesk position={[1.88, 0, 0.0]} rotation={[0, -Math.PI / 2, 0]} length={3.0} hasLaptop={true} hasUpperShelf={false} />
              <WallStudyShelfUnit position={[2.21, 1.62, 0.0]} rotation={[0, -Math.PI / 2, 0]} width={2.8} />

              <DeskPowerSwitchBoard position={[2.24, 0.88, -1.35]} rotation={[0, -Math.PI / 2, 0]} />
              <DeskPowerSwitchBoard position={[2.24, 0.88, 0.0]} rotation={[0, -Math.PI / 2, 0]} />
              <DeskPowerSwitchBoard position={[2.24, 0.88, 1.35]} rotation={[0, -Math.PI / 2, 0]} />

              <HostelChair position={[1.22, 0, -0.7]} rotation={[0, Math.PI / 2, 0]} color="#e8bb24" />
              <HostelChair position={[1.22, 0, 0.0]} rotation={[0, Math.PI / 2, 0]} color="#70c946" />
              <HostelChair position={[1.22, 0, 0.7]} rotation={[0, Math.PI / 2, 0]} color="#e8bb24" />

              <BlueMintCupboards position={[1.88, 0, 2.1]} rotation={[0, -Math.PI / 2, 0]} width={0.95} height={2.45} depth={0.65} playerPosRef={playerPosRef} />
              <BlueMintCupboards position={[1.88, 0, 3.1]} rotation={[0, -Math.PI / 2, 0]} width={0.95} height={2.45} depth={0.65} playerPosRef={playerPosRef} />

              {/* ROOM 114 FURNITURE (Flush against Right Wall at X=1.88) */}
              <BlueMintCupboards position={[1.88, 0, 7.0]} rotation={[0, -Math.PI / 2, 0]} width={1.05} height={2.45} depth={0.65} playerPosRef={playerPosRef} />
              <HostelDesk position={[1.88, 0, 9.0]} rotation={[0, -Math.PI / 2, 0]} length={3.0} hasLaptop={true} hasUpperShelf={false} />
              <WallStudyShelfUnit position={[2.21, 1.62, 9.0]} rotation={[0, -Math.PI / 2, 0]} width={2.8} />

              <DeskPowerSwitchBoard position={[2.24, 0.88, 7.65]} rotation={[0, -Math.PI / 2, 0]} />
              <DeskPowerSwitchBoard position={[2.24, 0.88, 9.0]} rotation={[0, -Math.PI / 2, 0]} />
              <DeskPowerSwitchBoard position={[2.24, 0.88, 10.35]} rotation={[0, -Math.PI / 2, 0]} />

              <HostelChair position={[1.22, 0, 8.3]} rotation={[0, Math.PI / 2, 0]} color="#70c946" />
              <HostelChair position={[1.22, 0, 9.0]} rotation={[0, Math.PI / 2, 0]} color="#e8bb24" />
              <HostelChair position={[1.22, 0, 9.7]} rotation={[0, Math.PI / 2, 0]} color="#70c946" />
              <BlueMintCupboards position={[1.88, 0, 11.0]} rotation={[0, -Math.PI / 2, 0]} width={1.05} height={2.45} depth={0.65} playerPosRef={playerPosRef} />

              {/* LEFT WALL BEDS (Room 112 & Room 114) */}
              <HostelSingleBed position={[-1.15, 0, -2.8]} rotation={[0, Math.PI / 2, 0]} hasPartition={true} partitionSide="left" />
              <HostelSingleBed position={[-1.15, 0, -1.3]} rotation={[0, Math.PI / 2, 0]} hasPartition={false} />
              <HostelSingleBed position={[-1.15, 0, 0.4]} rotation={[0, Math.PI / 2, 0]} hasPartition={true} partitionSide="left" />
              <HostelSingleBed position={[-1.15, 0, 1.9]} rotation={[0, Math.PI / 2, 0]} hasPartition={false} />

              <HostelDesk position={[-1.75, 0, 5.6]} rotation={[0, Math.PI / 2, 0]} length={1.5} hasLaptop={true} hasUpperShelf={true} />
              <HostelChair position={[-1.18, 0, 5.6]} rotation={[0, -Math.PI / 2, 0]} color="#70c946" />
              <DeskPowerSwitchBoard position={[-2.24, 0.88, 5.6]} rotation={[0, Math.PI / 2, 0]} />
              <HostelSingleBed position={[-1.15, 0, 6.9]} rotation={[0, Math.PI / 2, 0]} hasPartition={true} partitionSide="left" />
              <HostelSingleBed position={[-1.15, 0, 8.1]} rotation={[0, Math.PI / 2, 0]} hasPartition={false} />
              <HostelSingleBed position={[-1.15, 0, 9.6]} rotation={[0, Math.PI / 2, 0]} hasPartition={true} partitionSide="left" />
              <HostelSingleBed position={[-1.15, 0, 10.8]} rotation={[0, Math.PI / 2, 0]} hasPartition={false} />
            </group>
          )}

          {/* 4. Wandering Student NPCs (Lazy-filtered to active & adjacent floors) */}
          <StudentNPCs playerPosRef={playerPosRef} activeFloorIdx={activeFloorIdx} />

          {/* 5. Player Controller */}
          <ThirdPersonPlayer
            spawnPosition={[0, FLOOR_HEIGHT + 0.85, 0]}
            playerPosRef={playerPosRef}
            onFloorChange={handleFloorChange}
            onToggleLight={() => {
              toggleLightAtPosition(
                playerPosRef.current[0],
                playerPosRef.current[1],
                playerPosRef.current[2]
              );
            }}
          />
        </Physics>
      </Suspense>
    </Canvas>
  );
}
