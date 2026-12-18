import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import { Html } from '@react-three/drei';
import {
  FLOOR_HEIGHT,
  NUM_FLOORS,
  CONNECTOR_WEST_X,
  elevatorBridge,
  playerTelemetry,
} from '../utils/worldSimulation';
import { getHostelTextures } from '../utils/hostelTextures';
import { playElevatorBell } from '../utils/hostelAudio';

const SHAFT_MIN_X = 26.25;
const SHAFT_MAX_X = CONNECTOR_WEST_X; // 28.60
const SHAFT_CENTER_X = (SHAFT_MIN_X + SHAFT_MAX_X) / 2; // 27.425
const SHAFT_Z_CENTER = 15.70;
const SHAFT_MIN_Z = 14.55;
const SHAFT_MAX_Z = 16.85;
const DOOR_HALF_W = 0.72; // 1.44m clear doorway opening (Z: 14.98..16.42)
const DOOR_HEIGHT = 2.25;

let _liftMats = null;
function getLiftMaterials() {
  if (_liftMats) return _liftMats;
  const T = getHostelTextures();
  _liftMats = {
    shaftPlasterMat: new THREE.MeshStandardMaterial({
      map: T.corridorWallMap,
      bumpMap: T.plasterBump,
      bumpScale: 0.015,
      roughness: 0.85,
    }),
    steelFrameMat: new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.25,
      metalness: 0.86,
      envMapIntensity: 1.4,
    }),
    steelDoorMat: new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.22,
      metalness: 0.88,
      envMapIntensity: 1.45,
    }),
    cabinWallWoodMat: new THREE.MeshStandardMaterial({
      color: '#785a40',
      roughness: 0.45,
      metalness: 0.12,
    }),
    cabinTrimMat: new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.35,
      metalness: 0.6,
    }),
    cabinFloorMat: new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.48,
      metalness: 0.18,
    }),
    glassShaftMat: new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.32,
      roughness: 0.08,
      metalness: 0.1,
    }),
    ceilingLedMat: new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }),
    panelBodyMat: new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.28,
      metalness: 0.72,
    }),
    btnIdleMat: new THREE.MeshStandardMaterial({
      color: '#334155',
      emissive: '#0f172a',
      roughness: 0.3,
    }),
    btnActiveMat: new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 0.85,
      roughness: 0.2,
    }),
  };
  return _liftMats;
}

const _ledTexCache = new Map();
function getFloorLedMaterial(text, accent = '#fbbf24') {
  const key = `${text}|${accent}`;
  if (_ledTexCache.has(key)) return _ledTexCache.get(key);
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 128, 64);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 124, 60);
    ctx.fillStyle = accent;
    ctx.font = '800 36px ui-monospace, SFMono-Regular, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 64, 34);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  _ledTexCache.set(key, mat);
  return mat;
}

function getButtonPlaqueMat(label, isSelected) {
  return getFloorLedMaterial(label, isSelected ? '#38bdf8' : '#e2e8f0');
}

/**
 * Single Landing Door & Safety Barrier per floor along Connecting Corridor X = 28.60
 */
function ElevatorLandingFloor({
  floorIdx,
  openDoorAmount,
  isCurrentTarget,
  displayFloorText,
  nearFloor,
}) {
  const M = getLiftMaterials();
  const floorY = floorIdx * FLOOR_HEIGHT;
  const isOpen = openDoorAmount > 0.08 && isCurrentTarget;
  const slideOffset = isOpen ? openDoorAmount * 0.68 : 0;

  return (
    <group position={[0, floorY, 0]}>
      {/* Flanking Door Jamb Frames & Transom Header at X = 28.60 */}
      <mesh position={[SHAFT_MAX_X - 0.06, 1.50, SHAFT_MIN_Z + 0.22]} material={M.steelFrameMat} castShadow>
        <boxGeometry args={[0.14, 3.00, 0.44]} />
      </mesh>
      <mesh position={[SHAFT_MAX_X - 0.06, 1.50, SHAFT_MAX_Z - 0.22]} material={M.steelFrameMat} castShadow>
        <boxGeometry args={[0.14, 3.00, 0.44]} />
      </mesh>
      <mesh position={[SHAFT_MAX_X - 0.06, 2.82, SHAFT_Z_CENTER]} material={M.shaftPlasterMat} castShadow>
        <boxGeometry args={[0.16, 1.15, 2.30]} />
      </mesh>
      <mesh position={[SHAFT_MAX_X - 0.02, 2.27, SHAFT_Z_CENTER]} material={M.steelFrameMat}>
        <boxGeometry args={[0.16, 0.08, 1.50]} />
      </mesh>

      {/* Above-Door Digital Floor Indicator Badge */}
      <mesh position={[SHAFT_MAX_X + 0.065, 2.52, SHAFT_Z_CENTER]} rotation={[0, Math.PI / 2, 0]} material={getFloorLedMaterial(displayFloorText)}>
        <planeGeometry args={[0.42, 0.21]} />
      </mesh>

      {/* Corridor Wall Call Keypad on North Jamb */}
      <group
        position={[SHAFT_MAX_X + 0.03, 1.18, SHAFT_MIN_Z + 0.24]}
        onClick={(e) => {
          e.stopPropagation();
          playElevatorBell('press');
          elevatorBridge.callToFloor(floorIdx);
        }}
      >
        <mesh material={M.panelBodyMat}>
          <boxGeometry args={[0.04, 0.26, 0.14]} />
        </mesh>
        <mesh position={[0.024, 0.05, 0]} material={isCurrentTarget ? M.btnActiveMat : M.btnIdleMat}>
          <boxGeometry args={[0.012, 0.05, 0.05]} />
        </mesh>
        <mesh position={[0.024, -0.05, 0]} material={M.btnIdleMat}>
          <boxGeometry args={[0.012, 0.05, 0.05]} />
        </mesh>
      </group>

      {/* Landing Sliding Brushed Steel Double Doors */}
      <mesh position={[SHAFT_MAX_X - 0.04, DOOR_HEIGHT / 2, SHAFT_Z_CENTER - DOOR_HALF_W / 2 - slideOffset]} material={M.steelDoorMat} castShadow>
        <boxGeometry args={[0.045, DOOR_HEIGHT, DOOR_HALF_W]} />
      </mesh>
      <mesh position={[SHAFT_MAX_X - 0.04, DOOR_HEIGHT / 2, SHAFT_Z_CENTER + DOOR_HALF_W / 2 + slideOffset]} material={M.steelDoorMat} castShadow>
        <boxGeometry args={[0.045, DOOR_HEIGHT, DOOR_HALF_W]} />
      </mesh>

      {/* Fixed Jamb Colliders (always present) + Safety Landing Door Collider (solid whenever cabin isn't open here!) */}
      <RigidBody type="fixed" colliders={false} key={`lift-col-${floorIdx}-${isOpen && openDoorAmount > 0.65 ? 'open' : 'shut'}`}>
        <CuboidCollider args={[0.08, 1.50, 0.22]} position={[SHAFT_MAX_X - 0.06, 1.50, SHAFT_MIN_Z + 0.22]} />
        <CuboidCollider args={[0.08, 1.50, 0.22]} position={[SHAFT_MAX_X - 0.06, 1.50, SHAFT_MAX_Z - 0.22]} />
        {!(isOpen && openDoorAmount > 0.65) && (
          <CuboidCollider args={[0.05, DOOR_HEIGHT / 2, DOOR_HALF_W]} position={[SHAFT_MAX_X - 0.04, DOOR_HEIGHT / 2, SHAFT_Z_CENTER]} />
        )}
      </RigidBody>

      {/* Exterior Call Prompt */}
      {nearFloor === floorIdx && !elevatorBridge.isPlayerInside && (
        <Html position={[SHAFT_MAX_X + 0.15, 1.52, SHAFT_Z_CENTER]} center distanceFactor={5}>
          <div
            onClick={() => {
              playElevatorBell('press');
              elevatorBridge.callToFloor(floorIdx);
            }}
            style={{
              background: 'rgba(15, 23, 42, 0.92)',
              color: '#f8fafc',
              padding: '6px 12px',
              borderRadius: '8px',
              fontSize: '11.5px',
              fontWeight: 700,
              border: '1px solid rgba(56, 189, 248, 0.5)',
              whiteSpace: 'nowrap',
              cursor: 'pointer',
              boxShadow: '0 4px 16px rgba(0,0,0,0.45)',
            }}
          >
            <span style={{ color: '#38bdf8' }}>[F]</span>{' '}
            {isCurrentTarget && openDoorAmount > 0.65
              ? 'Enter Lift Cabin'
              : `Call Lift (${displayFloorText})`}
          </div>
        </Html>
      )}
    </group>
  );
}

/**
 * HostelElevator
 * Real 8-Floor (G + 1..7) Walk-In Elevator in the exact middle of the East Connecting Wall (X = 26.25..28.60, Z = 14.55..16.85):
 * - Shaft overlooks the courtyard through a vertical glass strip
 * - Kinematic cabin carries the player smoothly across all 8 levels
 * - Supports pressing 0/G or 1..7 keys OR clicking numbered buttons inside the cabin
 */
export function HostelElevator({ playerPosRef = null }) {
  const M = useMemo(() => getLiftMaterials(), []);
  const cabinBodyRef = useRef();
  const cabinDoorLRef = useRef();
  const cabinDoorRRef = useRef();

  const [doorOpenAmount, setDoorOpenAmount] = useState(0);
  const [parkedFloor, setParkedFloor] = useState(1);
  const [ledFloor, setLedFloor] = useState(1);
  const [nearOutsideFloor, setNearOutsideFloor] = useState(null);
  const [isInsideUI, setIsInsideUI] = useState(false);

  const doorBucketRef = useRef(0);
  const idleTimerRef = useRef(0);
  const nearOutsideRef = useRef(null);
  const isInsideRef = useRef(false);
  const parkedFloorRef = useRef(1);
  const ledFloorRef = useRef(1);

  const totalH = NUM_FLOORS * FLOOR_HEIGHT; // 27.20m
  const depthX = SHAFT_MAX_X - SHAFT_MIN_X; // 2.35m
  const widthZ = SHAFT_MAX_Z - SHAFT_MIN_Z; // 2.30m

  const floorLabels = useMemo(
    () => Array.from({ length: NUM_FLOORS }, (_, idx) => (idx === 0 ? 'G' : String(idx))),
    []
  );

  // Exterior [F] Call Lift / Interior [F] Toggle Clickable Pad
  useEffect(() => {
    const onKeyDown = (e) => {
      if (
        playerTelemetry.isChatOpen ||
        playerTelemetry.isVendingOpen ||
        playerTelemetry.isCampusMapOpen ||
        e.target?.tagName === 'INPUT' ||
        e.target?.tagName === 'TEXTAREA'
      ) {
        return;
      }

      if (e.code === 'KeyF') {
        if (elevatorBridge.isPlayerInside) {
          e.preventDefault();
          elevatorBridge.setPanelOpen(!elevatorBridge.panelOpen);
          return;
        }
        if (elevatorBridge.nearOutsideFloor !== null) {
          e.preventDefault();
          playElevatorBell('press');
          elevatorBridge.callToFloor(elevatorBridge.nearOutsideFloor);
          return;
        }
      }

      // Direct Floor Selection Hotkeys when standing inside the Lift cabin: G/0 or 1..7!
      if (elevatorBridge.isPlayerInside) {
        let pick = null;
        if (e.code === 'Digit0' || e.code === 'Numpad0' || e.code === 'KeyG') pick = 0;
        else if (/^Digit[1-7]$/.test(e.code)) pick = Number(e.code.replace('Digit', ''));
        else if (/^Numpad[1-7]$/.test(e.code)) pick = Number(e.code.replace('Numpad', ''));
        if (pick !== null) {
          e.preventDefault();
          playElevatorBell('press');
          elevatorBridge.requestFloor(pick);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const eb = elevatorBridge;

    // 1. Proximity Detection (outside call zone vs inside lift cabin)
    const p = playerPosRef?.current;
    if (p) {
      const px = p[0];
      const py = p[1];
      const pz = p[2];
      const fIdx = Math.max(0, Math.min(NUM_FLOORS - 1, Math.floor(Math.max(0, py - 0.2) / FLOOR_HEIGHT)));
      const outsideNear =
        px >= SHAFT_MAX_X - 0.15 &&
        px <= SHAFT_MAX_X + 2.30 &&
        pz >= SHAFT_MIN_Z - 0.25 &&
        pz <= SHAFT_MAX_Z + 0.25 &&
        Math.abs((py - 0.80) - fIdx * FLOOR_HEIGHT) < 1.3;

      const nextOutFloor = outsideNear ? fIdx : null;
      if (nextOutFloor !== nearOutsideRef.current) {
        nearOutsideRef.current = nextOutFloor;
        setNearOutsideFloor(nextOutFloor);
      }
      eb.setNearOutsideFloor(nextOutFloor);

      const inside =
        px >= SHAFT_MIN_X + 0.08 &&
        px <= SHAFT_MAX_X - 0.05 &&
        pz >= SHAFT_MIN_Z + 0.06 &&
        pz <= SHAFT_MAX_Z - 0.06 &&
        Math.abs((py - 0.80) - eb.cabinY) < 0.90;

      if (inside !== isInsideRef.current) {
        isInsideRef.current = inside;
        setIsInsideUI(inside);
      }
      eb.setPlayerInside(inside);
    }

    // 2. Elevator Door & Cabin Motion State Machine
    const targetY = eb.targetFloor * FLOOR_HEIGHT;
    if (eb.phase === 'closing') {
      eb.doorProgress = Math.max(0, eb.doorProgress - dt * 2.1);
      if (eb.doorProgress <= 0.005) {
        eb.doorProgress = 0;
        if (Math.abs(eb.cabinY - targetY) < 0.02) {
          eb.cabinY = targetY;
          eb.phase = 'opening';
          playElevatorBell('arrive');
        } else {
          eb.phase = 'moving';
        }
        eb.emit();
      }
    } else if (eb.phase === 'moving') {
      const diff = targetY - eb.cabinY;
      const dist = Math.abs(diff);
      if (dist <= 0.015) {
        eb.cabinY = targetY;
        eb.currentFloor = eb.targetFloor;
        eb.phase = 'opening';
        playElevatorBell('arrive');
        eb.emit();
      } else {
        // Smooth ease-in-out vertical travel speed (max 4.4 m/s)
        const speed = THREE.MathUtils.clamp(dist * 3.8, 0.85, 4.4);
        eb.cabinY += Math.sign(diff) * Math.min(dist, speed * dt);
        const liveFloor = Math.max(0, Math.min(NUM_FLOORS - 1, Math.round(eb.cabinY / FLOOR_HEIGHT)));
        if (liveFloor !== eb.currentFloor) {
          eb.currentFloor = liveFloor;
          if (liveFloor !== ledFloorRef.current) {
            ledFloorRef.current = liveFloor;
            setLedFloor(liveFloor);
          }
          eb.emit();
        }
      }
    } else if (eb.phase === 'opening') {
      eb.doorProgress = Math.min(1, eb.doorProgress + dt * 2.0);
      if (eb.doorProgress >= 0.995) {
        eb.doorProgress = 1;
        eb.phase = 'idle';
        idleTimerRef.current = 0;
        eb.emit();
      }
    } else if (eb.phase === 'idle') {
      // Gently auto-close empty doors after 8s so shaft stays tidy
      if (eb.doorProgress > 0.95 && !eb.isPlayerInside) {
        idleTimerRef.current += dt;
        if (idleTimerRef.current > 8.0) {
          eb.phase = 'closing';
          idleTimerRef.current = 0;
        }
      } else {
        idleTimerRef.current = 0;
      }
    }

    // 3. Apply Kinematic Transform + Sliding Cabin Doors
    if (cabinBodyRef.current) {
      cabinBodyRef.current.setNextKinematicTranslation({ x: 0, y: eb.cabinY, z: 0 });
    }
    const slide = eb.doorProgress * 0.68;
    if (cabinDoorLRef.current) {
      cabinDoorLRef.current.position.z = SHAFT_Z_CENTER - DOOR_HALF_W / 2 - slide;
    }
    if (cabinDoorRRef.current) {
      cabinDoorRRef.current.position.z = SHAFT_Z_CENTER + DOOR_HALF_W / 2 + slide;
    }

    const quantized = Math.round(eb.doorProgress * 20) / 20;
    if (quantized !== doorBucketRef.current) {
      doorBucketRef.current = quantized;
      setDoorOpenAmount(quantized);
    }
    const liveParked = Math.max(0, Math.min(NUM_FLOORS - 1, Math.round(eb.cabinY / FLOOR_HEIGHT)));
    if (liveParked !== parkedFloorRef.current) {
      parkedFloorRef.current = liveParked;
      setParkedFloor(liveParked);
    }
    if (liveParked !== ledFloorRef.current) {
      ledFloorRef.current = liveParked;
      setLedFloor(liveParked);
    }
  });

  const ledText = floorLabels[ledFloor] || '1';
  const cabinSealedForSafety = doorOpenAmount < 0.55;

  return (
    <group>
      {/* 1. FIXED 8-FLOOR VERTICAL ELEVATOR SHAFT ENCLOSURE */}
      <RigidBody type="fixed" colliders={false}>
        {/* Shaft Pit Floor & Roof Cap */}
        <CuboidCollider args={[depthX / 2, 0.08, widthZ / 2]} position={[SHAFT_CENTER_X, -0.08, SHAFT_Z_CENTER]} />
        <mesh position={[SHAFT_CENTER_X, -0.08, SHAFT_Z_CENTER]} material={M.cabinFloorMat}>
          <boxGeometry args={[depthX, 0.16, widthZ]} />
        </mesh>
        <CuboidCollider args={[depthX / 2 + 0.08, 0.12, widthZ / 2 + 0.08]} position={[SHAFT_CENTER_X, totalH + 0.12, SHAFT_Z_CENTER]} />
        <mesh position={[SHAFT_CENTER_X, totalH + 0.12, SHAFT_Z_CENTER]} material={M.shaftPlasterMat}>
          <boxGeometry args={[depthX + 0.16, 0.24, widthZ + 0.16]} />
        </mesh>

        {/* North & South Shaft Enclosure Walls */}
        <CuboidCollider args={[depthX / 2, totalH / 2, 0.06]} position={[SHAFT_CENTER_X, totalH / 2, SHAFT_MIN_Z + 0.04]} />
        <mesh position={[SHAFT_CENTER_X, totalH / 2, SHAFT_MIN_Z + 0.04]} material={M.shaftPlasterMat} castShadow receiveShadow>
          <boxGeometry args={[depthX, totalH, 0.10]} />
        </mesh>
        <CuboidCollider args={[depthX / 2, totalH / 2, 0.06]} position={[SHAFT_CENTER_X, totalH / 2, SHAFT_MAX_Z - 0.04]} />
        <mesh position={[SHAFT_CENTER_X, totalH / 2, SHAFT_MAX_Z - 0.04]} material={M.shaftPlasterMat} castShadow receiveShadow>
          <boxGeometry args={[depthX, totalH, 0.10]} />
        </mesh>

        {/* West Courtyard Back Wall with Glass Observation Strip overlooking Courtyard */}
        <CuboidCollider args={[0.07, totalH / 2, widthZ / 2]} position={[SHAFT_MIN_X + 0.05, totalH / 2, SHAFT_Z_CENTER]} />
        <mesh position={[SHAFT_MIN_X + 0.05, totalH / 2, SHAFT_MIN_Z + 0.35]} material={M.shaftPlasterMat} castShadow>
          <boxGeometry args={[0.12, totalH, 0.70]} />
        </mesh>
        <mesh position={[SHAFT_MIN_X + 0.05, totalH / 2, SHAFT_MAX_Z - 0.35]} material={M.shaftPlasterMat} castShadow>
          <boxGeometry args={[0.12, totalH, 0.70]} />
        </mesh>
        <mesh position={[SHAFT_MIN_X + 0.05, totalH / 2, SHAFT_Z_CENTER]} material={M.glassShaftMat}>
          <boxGeometry args={[0.04, totalH - 0.2, 0.90]} />
        </mesh>
      </RigidBody>

      {/* 2. ALL 8 FLOOR LANDING PORTALS, DOORS & CALL KEYPADS */}
      {Array.from({ length: NUM_FLOORS }).map((_, fIdx) => (
        <ElevatorLandingFloor
          key={`lift-landing-${fIdx}`}
          floorIdx={fIdx}
          openDoorAmount={doorOpenAmount}
          isCurrentTarget={parkedFloor === fIdx && Math.abs(elevatorBridge.cabinY - fIdx * FLOOR_HEIGHT) < 0.12}
          displayFloorText={ledText}
          nearFloor={nearOutsideFloor}
        />
      ))}

      {/* 3. KINEMATIC WALK-IN ELEVATOR CABIN (Smoothly rides across G..7) */}
      <RigidBody
        ref={cabinBodyRef}
        type="kinematicPosition"
        colliders={false}
        position={[0, FLOOR_HEIGHT, 0]}
      >
        {/* Cabin Solid Floor Platform (flush at local Y=0 with each corridor floor) */}
        <CuboidCollider args={[1.12, 0.06, 1.05]} position={[SHAFT_CENTER_X, -0.06, SHAFT_Z_CENTER]} />
        <mesh position={[SHAFT_CENTER_X, -0.03, SHAFT_Z_CENTER]} material={M.cabinFloorMat} receiveShadow>
          <boxGeometry args={[2.22, 0.06, 2.08]} />
        </mesh>

        {/* Cabin Interior Back Wall, Side Panels & Overhead Ceiling */}
        <CuboidCollider args={[0.04, 1.25, 1.05]} position={[SHAFT_MIN_X + 0.14, 1.25, SHAFT_Z_CENTER]} />
        <mesh position={[SHAFT_MIN_X + 0.14, 1.25, SHAFT_Z_CENTER]} material={M.glassShaftMat}>
          <boxGeometry args={[0.04, 2.40, 0.92]} />
        </mesh>
        <mesh position={[SHAFT_MIN_X + 0.14, 1.25, SHAFT_MIN_Z + 0.34]} material={M.cabinWallWoodMat}>
          <boxGeometry args={[0.06, 2.45, 0.44]} />
        </mesh>
        <mesh position={[SHAFT_MIN_X + 0.14, 1.25, SHAFT_MAX_Z - 0.34]} material={M.cabinWallWoodMat}>
          <boxGeometry args={[0.06, 2.45, 0.44]} />
        </mesh>

        {/* Side Cabin Walls + Chrome Handrails */}
        <mesh position={[SHAFT_CENTER_X, 1.25, SHAFT_MIN_Z + 0.13]} material={M.cabinWallWoodMat}>
          <boxGeometry args={[2.16, 2.45, 0.05]} />
        </mesh>
        <mesh position={[SHAFT_CENTER_X, 1.25, SHAFT_MAX_Z - 0.13]} material={M.cabinWallWoodMat}>
          <boxGeometry args={[2.16, 2.45, 0.05]} />
        </mesh>
        <mesh position={[SHAFT_CENTER_X - 0.05, 0.96, SHAFT_MIN_Z + 0.19]} rotation={[0, 0, Math.PI / 2]} material={M.steelFrameMat}>
          <cylinderGeometry args={[0.018, 0.018, 1.75, 10]} />
        </mesh>
        <mesh position={[SHAFT_CENTER_X - 0.05, 0.96, SHAFT_MAX_Z - 0.19]} rotation={[0, 0, Math.PI / 2]} material={M.steelFrameMat}>
          <cylinderGeometry args={[0.018, 0.018, 1.75, 10]} />
        </mesh>

        {/* Cabin Ceiling + Warm Bright LED Light Panel */}
        <CuboidCollider args={[1.12, 0.05, 1.05]} position={[SHAFT_CENTER_X, 2.50, SHAFT_Z_CENTER]} />
        <mesh position={[SHAFT_CENTER_X, 2.48, SHAFT_Z_CENTER]} material={M.cabinTrimMat}>
          <boxGeometry args={[2.22, 0.06, 2.08]} />
        </mesh>
        <mesh position={[SHAFT_CENTER_X, 2.445, SHAFT_Z_CENTER]} material={M.ceilingLedMat}>
          <planeGeometry args={[1.45, 1.20]} />
        </mesh>
        {(isInsideUI || nearOutsideFloor !== null) && (
          <pointLight position={[SHAFT_CENTER_X, 2.25, SHAFT_Z_CENTER]} intensity={2.2} distance={6.5} color="#fff7ed" />
        )}

        {/* Cabin Sliding Double Doors (X = 28.48) */}
        <mesh ref={cabinDoorLRef} position={[SHAFT_MAX_X - 0.12, DOOR_HEIGHT / 2, SHAFT_Z_CENTER - DOOR_HALF_W / 2]} material={M.steelDoorMat}>
          <boxGeometry args={[0.04, DOOR_HEIGHT, DOOR_HALF_W]} />
        </mesh>
        <mesh ref={cabinDoorRRef} position={[SHAFT_MAX_X - 0.12, DOOR_HEIGHT / 2, SHAFT_Z_CENTER + DOOR_HALF_W / 2]} material={M.steelDoorMat}>
          <boxGeometry args={[0.04, DOOR_HEIGHT, DOOR_HALF_W]} />
        </mesh>

        {/* Cabin Front Door Safety Collider while Doors Shut or Moving */}
        {cabinSealedForSafety && (
          <CuboidCollider args={[0.04, DOOR_HEIGHT / 2, DOOR_HALF_W]} position={[SHAFT_MAX_X - 0.12, DOOR_HEIGHT / 2, SHAFT_Z_CENTER]} />
        )}

        {/* 3D Interior Numbered Floor Button Matrix (North Wall: G, 1..7) */}
        <group position={[SHAFT_MAX_X - 0.42, 1.32, SHAFT_MIN_Z + 0.17]}>
          <mesh material={M.panelBodyMat}>
            <boxGeometry args={[0.34, 0.56, 0.03]} />
          </mesh>
          <mesh position={[0, 0.21, 0.018]} material={getFloorLedMaterial(ledText, '#38bdf8')}>
            <planeGeometry args={[0.16, 0.08]} />
          </mesh>
          {floorLabels.map((lbl, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const bx = (col - 0.5) * 0.11;
            const by = 0.09 - row * 0.095;
            const isSel = elevatorBridge.targetFloor === idx;
            return (
              <group
                key={`cab-btn-${idx}`}
                position={[bx, by, 0.02]}
                onClick={(e) => {
                  e.stopPropagation();
                  playElevatorBell('press');
                  elevatorBridge.requestFloor(idx);
                }}
              >
                <mesh material={getButtonPlaqueMat(lbl, isSel)}>
                  <planeGeometry args={[0.08, 0.065]} />
                </mesh>
              </group>
            );
          })}
        </group>
      </RigidBody>
    </group>
  );
}
