import React, { useRef, useState, useEffect, useCallback } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { RigidBody, CapsuleCollider, useRapier } from '@react-three/rapier';
import { Html } from '@react-three/drei';
import { PlayerCharacterModel } from './PlayerCharacterModel';
import {
  CHAIRS,
  BEDS,
  FLOOR_HEIGHT,
  NUM_FLOORS,
  setChairPullOffset,
  tryClaimFurniture,
  releaseFurniture,
  playerTelemetry,
  elevatorBridge,
  mobileControls,
  isTouchOrCompactViewport,
} from '../utils/worldSimulation';
import { playFootstepSound, playLandSound } from '../utils/hostelAudio';

const PLAYER_ACTOR_ID = 'player';

const smoothstep = (t) => t * t * (3 - 2 * t);

function shortestAngleLerp(from, to, t) {
  let diff = to - from;
  while (diff < -Math.PI) diff += Math.PI * 2;
  while (diff > Math.PI) diff -= Math.PI * 2;
  return from + diff * t;
}

/**
 * ThirdPersonPlayer
 * - Zero-jitter sitting & sleeping via Rapier collider.setEnabled(false) + gravity 0 while seated/sleeping
 * - Realistic Chair sequence: Pull chair back -> Step in & Sit down -> Tuck chair in (and reverse on Stand Up)
 * - Realistic Bed sequence: Step to edge -> Sit on edge -> Lie back onto pillow (and smooth reverse on Wake Up)
 */
export function ThirdPersonPlayer({
  spawnPosition = [0, 0.85, 0],
  playerPosRef = null,
  onToggleLight,
  onFloorChange = null,
}) {
  const rigidBodyRef = useRef();
  const colliderRef = useRef();
  const characterGroupRef = useRef();
  const lastFloorIdxRef = useRef(0);
  const stairGravityDisabledRef = useRef(false);
  const { camera, gl } = useThree();
  const { world, rapier } = useRapier();
  const desiredCamDistRef = useRef(2.30);
  const armDistRef = useRef(2.30);
  const stepDistRef = useRef(0);
  const wasAirborneRef = useRef(false);
  const touchLookRef = useRef({ id: null, lastX: 0, lastY: 0, pinchDist: null });
  const mouseDragRef = useRef({ active: false, lastX: 0, lastY: 0, moved: false });
  const crouchRef = useRef(false);

  const keys = useRef({
    forward: false,
    backward: false,
    left: false,
    right: false,
    shift: false,
    jump: false,
    crouch: false,
  });

  const motionRef = useRef({
    isMoving: false,
    isRunning: false,
    isSitting: false,
    isSleeping: false,
    isCrouching: false,
    isAirborne: false,
    sleepStage: 0,
    stairDir: 0,
  });

  const [isSittingUI, setIsSittingUI] = useState(false);
  const [isSleepingUI, setIsSleepingUI] = useState(false);
  const [sleepStageUI, setSleepStageUI] = useState(0);
  const [nearChair, setNearChair] = useState(null);
  const [nearBed, setNearBed] = useState(null);

  const nearChairRef = useRef(null);
  const nearBedRef = useRef(null);

  // Chair State Machine:
  // 'none' -> 'pulling_out' -> 'sitting_down' -> 'tucking_in' -> 'seated' -> 'pushing_back' -> 'standing_up' -> 'none'
  const chairState = useRef({
    phase: 'none',
    t: 0,
    chair: null,
    originPos: new THREE.Vector3(),
    originYaw: 0,
  });

  // Sleep State Machine:
  // 'none' -> 'stepping_to_edge' -> 'sitting_edge' -> 'lying_down' -> 'sleeping' -> 'sitting_up' -> 'standing_up' -> 'none'
  const sleepState = useRef({
    phase: 'none',
    t: 0,
    bed: null,
    originPos: new THREE.Vector3(),
    originYaw: 0,
    autoStandAfterSitUp: false,
  });

  // pitch: positive = look UP toward sky/clouds/rooftop; negative = look DOWN from overhead
  const mouse = useRef({ yaw: 0, pitch: -0.16 });
  const currentCameraPos = useRef(new THREE.Vector3(0, 2.0, 2.4));
  const currentLookAt = useRef(new THREE.Vector3(0, 1.2, 0));

  const _moveVec = useRef(new THREE.Vector3());
  const _yAxis = useRef(new THREE.Vector3(0, 1, 0));
  const _camTarget = useRef(new THREE.Vector3());
  const _lookTarget = useRef(new THREE.Vector3());

  const setPhysicsLocked = (locked) => {
    if (colliderRef.current) {
      colliderRef.current.setEnabled(!locked);
    }
    if (rigidBodyRef.current) {
      rigidBodyRef.current.setGravityScale(locked ? 0 : 1.0, true);
      rigidBodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }
  };

  // Trigger chair sit / stand
  const toggleSit = useCallback((targetChair) => {
    const cs = chairState.current;
    if (cs.phase === 'none') {
      const chair = targetChair || nearChairRef.current;
      if (!chair || !rigidBodyRef.current) return;
      if (!tryClaimFurniture(chair.id, PLAYER_ACTOR_ID)) return;
      const cur = rigidBodyRef.current.translation();
      cs.originPos.set(cur.x, cur.y, cur.z);
      cs.originYaw = characterGroupRef.current ? characterGroupRef.current.rotation.y : chair.yaw;
      cs.chair = chair;
      cs.t = 0;
      cs.phase = 'pulling_out';

      setChairPullOffset(chair.seatPos[0], chair.seatPos[1], chair.seatPos[2], 0);

      setPhysicsLocked(true);
      motionRef.current.isMoving = false;
      motionRef.current.isRunning = false;
      setIsSittingUI(true);
    } else if (cs.phase === 'seated' || cs.phase === 'tucking_in' || cs.phase === 'sitting_down') {
      cs.t = 0;
      cs.phase = 'pushing_back';
    }
  }, []);

  // Trigger smooth one-step bed sleep / wake (walk to edge -> sit legs out -> smoothly recline onto mattress)
  const toggleSleep = useCallback((targetBed) => {
    const ss = sleepState.current;
    if (ss.phase === 'none') {
      const bed = targetBed || nearBedRef.current;
      if (!bed || !rigidBodyRef.current) return;
      if (!tryClaimFurniture(bed.id, PLAYER_ACTOR_ID)) return;
      const cur = rigidBodyRef.current.translation();
      ss.originPos.set(cur.x, cur.y, cur.z);
      ss.originYaw = characterGroupRef.current ? characterGroupRef.current.rotation.y : 0;
      ss.bed = bed;
      ss.t = 0;
      ss.autoStandAfterSitUp = true;
      ss.phase = 'stepping_to_edge';

      setPhysicsLocked(true);
      motionRef.current.isMoving = false;
      motionRef.current.isRunning = false;
      motionRef.current.isSleeping = true;
      motionRef.current.sleepStage = 1;
      setIsSleepingUI(true);
      setSleepStageUI(1);
    } else if (ss.phase === 'stepping_to_edge' || ss.phase === 'sitting_edge') {
      // Early cancel cleanly steps off the bed edge
      ss.t = 0;
      ss.phase = 'standing_up';
      motionRef.current.isSleeping = false;
      motionRef.current.sleepStage = 0;
      setSleepStageUI(0);
    } else if (ss.phase === 'sleeping' || ss.phase === 'lying_down') {
      // Smooth one-step reverse: sit up with legs out over edge -> stand up onto floor
      ss.t = ss.phase === 'lying_down' ? 1 - ss.t : 0;
      ss.autoStandAfterSitUp = true;
      ss.phase = 'sitting_up';
      motionRef.current.isSleeping = true;
      motionRef.current.sleepStage = 1;
      setSleepStageUI(1);
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (
        playerTelemetry.isChatOpen ||
        playerTelemetry.isVendingOpen ||
        playerTelemetry.isCampusMapOpen ||
        e.target?.tagName === 'INPUT' ||
        e.target?.tagName === 'TEXTAREA'
      ) {
        return;
      }

      const cs = chairState.current;
      const ss = sleepState.current;

      if (cs.phase !== 'none') {
        if (
          e.code === 'KeyW' || e.code === 'KeyS' ||
          e.code === 'KeyA' || e.code === 'KeyD' ||
          e.code === 'Space' || e.code === 'KeyE'
        ) {
          toggleSit();
        }
        return;
      }

      if (ss.phase !== 'none') {
        if (
          e.code === 'KeyX' ||
          e.code === 'KeyW' || e.code === 'KeyS' ||
          e.code === 'KeyA' || e.code === 'KeyD' ||
          e.code === 'Space'
        ) {
          toggleSleep();
        }
        return;
      }

      switch (e.code) {
        case 'KeyL':
          if (onToggleLight) onToggleLight();
          break;
        case 'KeyX':
          if (nearBedRef.current) toggleSleep(nearBedRef.current);
          break;
        case 'KeyW':
        case 'ArrowUp':
          keys.current.forward = true;
          motionRef.current.isMoving = true;
          break;
        case 'KeyS':
        case 'ArrowDown':
          keys.current.backward = true;
          motionRef.current.isMoving = true;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          keys.current.left = true;
          motionRef.current.isMoving = true;
          break;
        case 'KeyD':
        case 'ArrowRight':
          keys.current.right = true;
          motionRef.current.isMoving = true;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          keys.current.shift = true;
          motionRef.current.isRunning = true;
          break;
        case 'KeyE':
          if (nearChairRef.current) toggleSit(nearChairRef.current);
          break;
        case 'KeyV':
        case 'ControlLeft':
        case 'ControlRight':
          if (!e.repeat) {
            crouchRef.current = !crouchRef.current;
            mobileControls.crouchToggle = crouchRef.current;
            mobileControls._emit();
          }
          break;
        case 'Space':
          if (!keys.current.jump && rigidBodyRef.current) {
            const linvel = rigidBodyRef.current.linvel();
            if (Math.abs(linvel.y) < 0.25) {
              rigidBodyRef.current.setLinvel({ x: linvel.x, y: 4.6, z: linvel.z }, true);
            }
          }
          keys.current.jump = true;
          break;
        default:
          break;
      }
    };

    const handleKeyUp = (e) => {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          keys.current.forward = false;
          break;
        case 'KeyS':
        case 'ArrowDown':
          keys.current.backward = false;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          keys.current.left = false;
          break;
        case 'KeyD':
        case 'ArrowRight':
          keys.current.right = false;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          keys.current.shift = false;
          break;
        case 'Space':
          keys.current.jump = false;
          break;
        default:
          break;
      }
    };

    const handleMouseDown = (e) => {
      if (playerTelemetry.isChatOpen || playerTelemetry.isVendingOpen || playerTelemetry.isCampusMapOpen || elevatorBridge.panelOpen) return;
      if (e.button === 0 || e.button === 2) {
        mouseDragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY, moved: false };
      }
    };

    const handleMouseUp = () => {
      mouseDragRef.current.active = false;
    };

    const handleMouseMove = (e) => {
      if (playerTelemetry.isChatOpen || playerTelemetry.isVendingOpen || playerTelemetry.isCampusMapOpen || elevatorBridge.panelOpen) return;
      const sensitivity = 0.0024;
      if (document.pointerLockElement === gl.domElement) {
        mouse.current.yaw -= e.movementX * sensitivity;
        mouse.current.pitch = Math.max(-1.08, Math.min(1.08, mouse.current.pitch - e.movementY * sensitivity));
      } else if (mouseDragRef.current.active) {
        const dx = e.clientX - mouseDragRef.current.lastX;
        const dy = e.clientY - mouseDragRef.current.lastY;
        if (Math.abs(dx) + Math.abs(dy) > 2) mouseDragRef.current.moved = true;
        mouseDragRef.current.lastX = e.clientX;
        mouseDragRef.current.lastY = e.clientY;
        mouse.current.yaw -= dx * 0.0042;
        mouse.current.pitch = Math.max(-1.08, Math.min(1.08, mouse.current.pitch - dy * 0.0038));
      }
    };

    const handleWheel = (e) => {
      if (playerTelemetry.isChatOpen || playerTelemetry.isVendingOpen || playerTelemetry.isCampusMapOpen || elevatorBridge.panelOpen) return;
      desiredCamDistRef.current = THREE.MathUtils.clamp(desiredCamDistRef.current + e.deltaY * 0.0018, 1.30, 4.60);
    };

    const handleClick = () => {
      if (playerTelemetry.isChatOpen || playerTelemetry.isVendingOpen || playerTelemetry.isCampusMapOpen || elevatorBridge.panelOpen) return;
      if (mouseDragRef.current.moved) {
        mouseDragRef.current.moved = false;
        return;
      }
      if (isTouchOrCompactViewport() || mobileControls.touchModeEnabled === true) return;
      if (document.pointerLockElement !== gl.domElement && typeof gl.domElement.requestPointerLock === 'function') {
        try {
          gl.domElement.requestPointerLock();
        } catch (_) {}
      }
    };

    const getPinchDistance = (touches) => {
      if (touches.length < 2) return null;
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.hypot(dx, dy);
    };

    const handleTouchStart = (e) => {
      if (playerTelemetry.isChatOpen || playerTelemetry.isVendingOpen || playerTelemetry.isCampusMapOpen || elevatorBridge.panelOpen) return;
      if (e.target !== gl.domElement) return;
      if (e.cancelable) e.preventDefault();
      const tl = touchLookRef.current;
      if (e.touches.length >= 2) {
        tl.id = null;
        tl.pinchDist = getPinchDistance(e.touches);
        return;
      }
      if (tl.id === null && e.changedTouches.length > 0) {
        const t = e.changedTouches[0];
        tl.id = t.identifier;
        tl.lastX = t.clientX;
        tl.lastY = t.clientY;
        tl.pinchDist = null;
      }
    };

    const handleTouchMove = (e) => {
      if (playerTelemetry.isChatOpen || playerTelemetry.isVendingOpen || playerTelemetry.isCampusMapOpen || elevatorBridge.panelOpen) return;
      const tl = touchLookRef.current;
      if (e.touches.length >= 2) {
        const d = getPinchDistance(e.touches);
        if (d !== null && tl.pinchDist !== null) {
          const deltaD = d - tl.pinchDist;
          desiredCamDistRef.current = THREE.MathUtils.clamp(desiredCamDistRef.current - deltaD * 0.008, 1.45, 3.85);
        }
        tl.pinchDist = d;
        if (e.cancelable) e.preventDefault();
        return;
      }
      if (tl.id !== null) {
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === tl.id) {
            const dx = t.clientX - tl.lastX;
            const dy = t.clientY - tl.lastY;
            tl.lastX = t.clientX;
            tl.lastY = t.clientY;
            mouse.current.yaw -= dx * 0.0052;
            mouse.current.pitch = Math.max(-1.08, Math.min(1.08, mouse.current.pitch - dy * 0.0046));
            if (e.cancelable) e.preventDefault();
            break;
          }
        }
      }
    };

    const handleTouchEnd = (e) => {
      const tl = touchLookRef.current;
      if (e.touches.length < 2) {
        tl.pinchDist = null;
      }
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === tl.id) {
          tl.id = null;
        }
      }
      if (tl.id === null && e.touches.length === 1) {
        tl.id = e.touches[0].identifier;
        tl.lastX = e.touches[0].clientX;
        tl.lastY = e.touches[0].clientY;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    gl.domElement.addEventListener('mousedown', handleMouseDown);
    gl.domElement.addEventListener('wheel', handleWheel, { passive: true });
    gl.domElement.addEventListener('click', handleClick);
    gl.domElement.addEventListener('touchstart', handleTouchStart, { passive: false });
    gl.domElement.addEventListener('touchmove', handleTouchMove, { passive: false });
    gl.domElement.addEventListener('touchend', handleTouchEnd, { passive: true });
    gl.domElement.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      gl.domElement.removeEventListener('mousedown', handleMouseDown);
      gl.domElement.removeEventListener('wheel', handleWheel);
      gl.domElement.removeEventListener('click', handleClick);
      gl.domElement.removeEventListener('touchstart', handleTouchStart);
      gl.domElement.removeEventListener('touchmove', handleTouchMove);
      gl.domElement.removeEventListener('touchend', handleTouchEnd);
      gl.domElement.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [gl, onToggleLight, toggleSit, toggleSleep]);

  useFrame((_, delta) => {
    if (!rigidBodyRef.current) return;
    const dt = Math.min(delta, 0.05);

    const currentPos = rigidBodyRef.current.translation();
    const linvel = rigidBodyRef.current.linvel();

    if (playerPosRef) {
      playerPosRef.current[0] = currentPos.x;
      playerPosRef.current[1] = currentPos.y;
      playerPosRef.current[2] = currentPos.z;
    }

    const detectedFloorIdx = Math.max(
      0,
      Math.min(NUM_FLOORS - 1, Math.floor(Math.max(0, currentPos.y - 0.2) / FLOOR_HEIGHT))
    );
    if (detectedFloorIdx !== lastFloorIdxRef.current) {
      lastFloorIdxRef.current = detectedFloorIdx;
      onFloorChange?.(detectedFloorIdx);
    }

    playerTelemetry.x = currentPos.x;
    playerTelemetry.y = currentPos.y;
    playerTelemetry.z = currentPos.z;
    playerTelemetry.yaw = mouse.current.yaw;
    playerTelemetry.floorIdx = detectedFloorIdx;

    const uiPaused = playerTelemetry.isChatOpen || playerTelemetry.isVendingOpen || playerTelemetry.isCampusMapOpen;
    if (uiPaused) {
      keys.current.forward = false;
      keys.current.backward = false;
      keys.current.left = false;
      keys.current.right = false;
      keys.current.shift = false;
      keys.current.jump = false;
    }

    const cs = chairState.current;
    const ss = sleepState.current;
    const isLocked = cs.phase !== 'none' || ss.phase !== 'none' || uiPaused;

    mobileControls.setContextFlags({
      nearChair: Boolean(nearChairRef.current),
      isSitting: cs.phase !== 'none',
      nearBed: Boolean(nearBedRef.current),
      isSleeping: ss.phase !== 'none',
    });

    // Stand up or wake up cleanly when moving/tapping jump on mobile joystick
    if (!uiPaused && cs.phase !== 'none' && (mobileControls.joyMag > 0.55 || mobileControls.jumpQueued)) {
      mobileControls.jumpQueued = false;
      if (cs.phase === 'seated' || cs.phase === 'tucking_in' || cs.phase === 'sitting_down') {
        toggleSit();
      }
    }
    if (!uiPaused && ss.phase !== 'none' && (mobileControls.joyMag > 0.55 || mobileControls.jumpQueued)) {
      mobileControls.jumpQueued = false;
      if (ss.phase === 'sleeping' || ss.phase === 'lying_down' || ss.phase === 'stepping_to_edge' || ss.phase === 'sitting_edge') {
        toggleSleep();
      }
    }

    const lookDirX = -Math.sin(mouse.current.yaw);
    const lookDirZ = -Math.cos(mouse.current.yaw);

    // 1. Proximity + pointing checks (only when free-roaming)
    if (!isLocked) {
      let closestChair = null;
      let minChairDist = 1.9;
      for (let i = 0; i < CHAIRS.length; i++) {
        const chair = CHAIRS[i];
        const dx = chair.seatPos[0] - currentPos.x;
        const dy = chair.seatPos[1] - (currentPos.y - 0.36);
        const dz = chair.seatPos[2] - currentPos.z;
        if (Math.abs(dy) > 1.8 || Math.abs(dx) > 2.0 || Math.abs(dz) > 2.0) continue;
        const d = Math.hypot(dx, dz);
        if (d < minChairDist) {
          const dot = (dx * lookDirX + dz * lookDirZ) / (d || 1);
          if (dot > 0.30 || d < 0.80) {
            minChairDist = d;
            closestChair = chair;
          }
        }
      }
      if ((closestChair?.id || null) !== (nearChairRef.current?.id || null)) {
        nearChairRef.current = closestChair;
        setNearChair(closestChair);
      }

      let closestBed = null;
      let minBedDist = 1.9;
      for (let i = 0; i < BEDS.length; i++) {
        const bed = BEDS[i];
        const dx = bed.sleepPos[0] - currentPos.x;
        const dy = bed.sleepPos[1] - (currentPos.y - 0.30);
        const dz = bed.sleepPos[2] - currentPos.z;
        if (Math.abs(dy) > 1.8 || Math.abs(dx) > 2.0 || Math.abs(dz) > 2.0) continue;
        const d = Math.hypot(dx, dz);
        if (d < minBedDist) {
          const dot = (dx * lookDirX + dz * lookDirZ) / (d || 1);
          if (dot > 0.25 || d < 0.95) {
            minBedDist = d;
            closestBed = bed;
          }
        }
      }
      if ((closestBed?.id || null) !== (nearBedRef.current?.id || null)) {
        nearBedRef.current = closestBed;
        setNearBed(closestBed);
      }
    }

    // 2. Smooth Chair Pull-Back & Sitting State Machine (ZERO physics jitter!)
    if (cs.phase !== 'none' && cs.chair) {
      const chair = cs.chair;
      const chairFloorY = (chair.seatPos[1] || 0.44) - 0.44;
      const fwdX = Math.sin(chair.yaw);
      const fwdZ = Math.cos(chair.yaw);
      rigidBodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true);

      if (cs.phase === 'pulling_out') {
        cs.t = Math.min(1, cs.t + dt * 2.8);
        const k = smoothstep(cs.t);
        setChairPullOffset(chair.seatPos[0], chair.seatPos[1], chair.seatPos[2], k * 0.34);

        const readyX = chair.seatPos[0] - fwdX * 0.42;
        const readyZ = chair.seatPos[2] - fwdZ * 0.42;
        const px = THREE.MathUtils.lerp(cs.originPos.x, readyX, k);
        const py = THREE.MathUtils.lerp(cs.originPos.y, chairFloorY + 0.80, k);
        const pz = THREE.MathUtils.lerp(cs.originPos.z, readyZ, k);
        rigidBodyRef.current.setTranslation({ x: px, y: py, z: pz }, true);

        if (characterGroupRef.current) {
          characterGroupRef.current.rotation.order = 'YXZ';
          characterGroupRef.current.rotation.set(0, shortestAngleLerp(cs.originYaw, chair.yaw, k), 0);
        }

        if (cs.t >= 1) {
          cs.t = 0;
          cs.phase = 'sitting_down';
          motionRef.current.isSitting = true;
        }
      } else if (cs.phase === 'sitting_down') {
        cs.t = Math.min(1, cs.t + dt * 2.6);
        const k = smoothstep(cs.t);
        setChairPullOffset(chair.seatPos[0], chair.seatPos[1], chair.seatPos[2], 0.34);

        const px = chair.seatPos[0] - fwdX * THREE.MathUtils.lerp(0.42, 0.34, k);
        const py = chairFloorY + THREE.MathUtils.lerp(0.80, 0.86, k);
        const pz = chair.seatPos[2] - fwdZ * THREE.MathUtils.lerp(0.42, 0.34, k);
        rigidBodyRef.current.setTranslation({ x: px, y: py, z: pz }, true);

        if (characterGroupRef.current) {
          characterGroupRef.current.rotation.order = 'YXZ';
          characterGroupRef.current.rotation.set(0, chair.yaw, 0);
        }

        if (cs.t >= 1) {
          cs.t = 0;
          cs.phase = 'tucking_in';
        }
      } else if (cs.phase === 'tucking_in') {
        cs.t = Math.min(1, cs.t + dt * 3.2);
        const k = smoothstep(cs.t);
        const pull = THREE.MathUtils.lerp(0.34, 0.10, k);
        setChairPullOffset(chair.seatPos[0], chair.seatPos[1], chair.seatPos[2], pull);

        rigidBodyRef.current.setTranslation({
          x: chair.seatPos[0] - fwdX * pull,
          y: chairFloorY + 0.86,
          z: chair.seatPos[2] - fwdZ * pull,
        }, true);

        if (cs.t >= 1) {
          cs.phase = 'seated';
        }
      } else if (cs.phase === 'seated') {
        setChairPullOffset(chair.seatPos[0], chair.seatPos[1], chair.seatPos[2], 0.10);
        rigidBodyRef.current.setTranslation({
          x: chair.seatPos[0] - fwdX * 0.10,
          y: chairFloorY + 0.86,
          z: chair.seatPos[2] - fwdZ * 0.10,
        }, true);
      } else if (cs.phase === 'pushing_back') {
        cs.t = Math.min(1, cs.t + dt * 3.4);
        const k = smoothstep(cs.t);
        const pull = THREE.MathUtils.lerp(0.10, 0.34, k);
        setChairPullOffset(chair.seatPos[0], chair.seatPos[1], chair.seatPos[2], pull);

        rigidBodyRef.current.setTranslation({
          x: chair.seatPos[0] - fwdX * pull,
          y: chairFloorY + 0.86,
          z: chair.seatPos[2] - fwdZ * pull,
        }, true);

        if (cs.t >= 1) {
          cs.t = 0;
          cs.phase = 'standing_up';
          motionRef.current.isSitting = false;
        }
      } else if (cs.phase === 'standing_up') {
        cs.t = Math.min(1, cs.t + dt * 2.6);
        const k = smoothstep(cs.t);
        setChairPullOffset(chair.seatPos[0], chair.seatPos[1], chair.seatPos[2], THREE.MathUtils.lerp(0.34, 0.0, k));

        const distBack = THREE.MathUtils.lerp(0.34, 0.56, k);
        const py = chairFloorY + THREE.MathUtils.lerp(0.86, 0.80, k);
        rigidBodyRef.current.setTranslation({
          x: chair.seatPos[0] - fwdX * distBack,
          y: py,
          z: chair.seatPos[2] - fwdZ * distBack,
        }, true);

        if (cs.t >= 1) {
          releaseFurniture(chair.id, PLAYER_ACTOR_ID);
          setChairPullOffset(chair.seatPos[0], chair.seatPos[1], chair.seatPos[2], 0);
          cs.phase = 'none';
          cs.chair = null;
          setPhysicsLocked(false);
          setIsSittingUI(false);
        }
      }
    }

    // 3. Smooth One-Step Bed Sitting (Legs Out) -> Sleeping & Clean Reverse Wake-Up
    if (ss.phase !== 'none' && ss.bed) {
      const bed = ss.bed;
      const bedFloorY = (bed.sleepPos[1] || 0.62) - 0.62;
      const bedYaw = bed.aisleDir > 0 ? Math.PI / 2 : -Math.PI / 2;
      const edgeX = bed.sleepPos[0] + bed.aisleDir * 0.50;
      const lieX = bed.sleepPos[0] - bed.aisleDir * 0.08;
      const aisleX = bed.sleepPos[0] + bed.aisleDir * 0.92;
      const sitY = bedFloorY + 0.88;
      const lieY = bedFloorY + 0.65;
      rigidBodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true);

      if (ss.phase === 'stepping_to_edge') {
        ss.t = Math.min(1, ss.t + dt * 2.5);
        const k = smoothstep(ss.t);

        const px = THREE.MathUtils.lerp(ss.originPos.x, edgeX, k);
        const py = THREE.MathUtils.lerp(ss.originPos.y, sitY, k);
        const pz = THREE.MathUtils.lerp(ss.originPos.z, bed.sleepPos[2], k);
        rigidBodyRef.current.setTranslation({ x: px, y: py, z: pz }, true);

        if (characterGroupRef.current) {
          characterGroupRef.current.rotation.order = 'YXZ';
          characterGroupRef.current.rotation.set(0, shortestAngleLerp(ss.originYaw, bedYaw, k), 0);
        }

        if (ss.t >= 1) {
          ss.t = 0;
          ss.phase = 'sitting_edge';
        }
      } else if (ss.phase === 'sitting_edge') {
        // Visibly sit on bed edge with legs hanging outside before reclining smoothly in one continuous action
        ss.t += dt;
        rigidBodyRef.current.setTranslation({ x: edgeX, y: sitY, z: bed.sleepPos[2] }, true);
        if (characterGroupRef.current) {
          characterGroupRef.current.rotation.order = 'YXZ';
          characterGroupRef.current.rotation.set(0, bedYaw, 0);
        }
        if (ss.t >= 0.42) {
          ss.t = 0;
          ss.phase = 'lying_down';
          setSleepStageUI(2);
        }
      } else if (ss.phase === 'lying_down') {
        ss.t = Math.min(1, ss.t + dt * 0.98);
        const k = smoothstep(ss.t);

        // Wait until torso begins reclining before swinging legs onto mattress so knees never dip into the frame
        if (ss.t >= 0.16 && motionRef.current.sleepStage !== 2) {
          motionRef.current.sleepStage = 2;
        }

        const px = THREE.MathUtils.lerp(edgeX, lieX, k);
        const py = THREE.MathUtils.lerp(sitY, lieY, k);
        rigidBodyRef.current.setTranslation({ x: px, y: py, z: bed.sleepPos[2] }, true);

        if (characterGroupRef.current) {
          characterGroupRef.current.rotation.order = 'YXZ';
          characterGroupRef.current.rotation.set((-Math.PI / 2) * k, bedYaw, 0);
        }

        if (ss.t >= 1) {
          motionRef.current.sleepStage = 2;
          ss.phase = 'sleeping';
        }
      } else if (ss.phase === 'sleeping') {
        rigidBodyRef.current.setTranslation({ x: lieX, y: lieY, z: bed.sleepPos[2] }, true);
        if (characterGroupRef.current) {
          characterGroupRef.current.rotation.order = 'YXZ';
          characterGroupRef.current.rotation.set(-Math.PI / 2, bedYaw, 0);
        }
      } else if (ss.phase === 'sitting_up') {
        // Exact smooth reverse: bring legs back over the edge -> sit -> step smoothly off bed
        ss.t = Math.min(1, ss.t + dt * 1.15);
        const k = smoothstep(ss.t);

        const px = THREE.MathUtils.lerp(lieX, edgeX, k);
        const py = THREE.MathUtils.lerp(lieY, sitY, k);
        rigidBodyRef.current.setTranslation({ x: px, y: py, z: bed.sleepPos[2] }, true);

        if (characterGroupRef.current) {
          characterGroupRef.current.rotation.order = 'YXZ';
          characterGroupRef.current.rotation.set((-Math.PI / 2) * (1 - k), bedYaw, 0);
        }

        if (ss.t >= 1) {
          ss.t = 0;
          ss.phase = 'standing_up';
          motionRef.current.isSleeping = false;
          motionRef.current.sleepStage = 0;
          setSleepStageUI(0);
        }
      } else if (ss.phase === 'standing_up') {
        // Exact reverse of stepping_to_edge
        ss.t = Math.min(1, ss.t + dt * 2.5);
        const k = smoothstep(ss.t);

        const px = THREE.MathUtils.lerp(edgeX, aisleX, k);
        const py = THREE.MathUtils.lerp(sitY, bedFloorY + 0.80, k);
        rigidBodyRef.current.setTranslation({ x: px, y: py, z: bed.sleepPos[2] }, true);

        if (characterGroupRef.current) {
          characterGroupRef.current.rotation.order = 'YXZ';
          characterGroupRef.current.rotation.set(0, bedYaw, 0);
        }

        if (ss.t >= 1) {
          releaseFurniture(bed.id, PLAYER_ACTOR_ID);
          ss.phase = 'none';
          ss.bed = null;
          ss.autoStandAfterSitUp = true;
          motionRef.current.isSleeping = false;
          motionRef.current.sleepStage = 0;
          setPhysicsLocked(false);
          setIsSleepingUI(false);
          setSleepStageUI(0);
        }
      }
    }

    // 4. Locomotion (Keyboard WASD + Mobile Analog Joystick + Mobile Jump & Sprint)
    if (mobileControls.jumpQueued) {
      mobileControls.jumpQueued = false;
      if (!isLocked && Math.abs(linvel.y) < 0.25) {
        rigidBodyRef.current.setLinvel({ x: linvel.x, y: 4.5, z: linvel.z }, true);
      }
    }

    const keyForward = (keys.current.forward ? 1 : 0) - (keys.current.backward ? 1 : 0);
    const keyRight = (keys.current.right ? 1 : 0) - (keys.current.left ? 1 : 0);
    const forward = !isLocked ? THREE.MathUtils.clamp(keyForward + mobileControls.joyY, -1, 1) : 0;
    const right = !isLocked ? THREE.MathUtils.clamp(keyRight + mobileControls.joyX, -1, 1) : 0;
    const hasKeyMove = keyForward !== 0 || keyRight !== 0;
    const analogScale = hasKeyMove ? 1 : mobileControls.joyMag;
    const crouching = !isLocked && (mobileControls.crouchToggle || crouchRef.current);
    const sprint = !isLocked && !crouching && (keys.current.shift || mobileControls.sprintLock || mobileControls.joyMag > 0.86);

    _moveVec.current.set(right, 0, -forward);
    const moving = !isLocked && _moveVec.current.lengthSq() > 0.015;
    const running = sprint && moving;

    motionRef.current.isMoving = moving;
    motionRef.current.isRunning = running;
    motionRef.current.isCrouching = crouching;

    // Detect if player is inside any of the 3 7-floor U-shaped stairwells
    let inStairZone = false;
    let inEndStair = false;
    let onSlopeFlight = false;
    let slopeAxis = 'x';
    let climbUpSign = 1;

    if (currentPos.x >= 28.55 && currentPos.x <= 31.45 && currentPos.z <= -7.25 && currentPos.z >= -12.1) {
      // North End-Wall Stairwell (Wing A East dead-end wall)
      inStairZone = true;
      inEndStair = true;
      onSlopeFlight = currentPos.z >= -10.22;
      slopeAxis = 'z';
      climbUpSign = currentPos.x < 30.00 ? -1 : 1;
    } else if (currentPos.x >= 28.55 && currentPos.x <= 31.45 && currentPos.z >= 38.65 && currentPos.z <= 43.5) {
      // South Opposite End-Wall Stairwell (Wing B East dead-end wall)
      inStairZone = true;
      inEndStair = true;
      onSlopeFlight = currentPos.z <= 41.62;
      slopeAxis = 'z';
      climbUpSign = currentPos.x >= 30.00 ? 1 : -1;
    } else if (currentPos.x >= -34.25 && currentPos.x <= -30.60 && currentPos.z >= 0.05 && currentPos.z <= 4.90) {
      // West End Real Hostel Staircase - Wing A (Left UP Lane X >= -32.36 rises +Z; Right DOWN Lane X < -32.36 rises -Z)
      inStairZone = true;
      onSlopeFlight = currentPos.z <= 3.02;
      slopeAxis = 'z';
      climbUpSign = currentPos.x >= -32.36 ? 1 : -1;
    } else if (currentPos.x >= -34.25 && currentPos.x <= -30.60 && currentPos.z >= 43.45 && currentPos.z <= 48.30) {
      // West End Real Hostel Staircase - Parallel Wing B (shifted +43.40 along Z)
      inStairZone = true;
      onSlopeFlight = (currentPos.z - 43.40) <= 3.02;
      slopeAxis = 'z';
      climbUpSign = currentPos.x >= -32.36 ? 1 : -1;
    }

    if (!isLocked) {
      const wantStairHold = onSlopeFlight && !moving && !keys.current.jump && Math.abs(linvel.y) < 1.3;
      if (wantStairHold !== stairGravityDisabledRef.current) {
        stairGravityDisabledRef.current = wantStairHold;
        rigidBodyRef.current.setGravityScale(wantStairHold ? 0 : 1.0, true);
      }
    }

    // Smoothly carry player vertically while riding inside the Elevator Cabin (zero physics bounce!)
    const ridingLift = elevatorBridge.isPlayerInside && elevatorBridge.phase === 'moving';
    if (ridingLift) {
      rigidBodyRef.current.setTranslation(
        { x: currentPos.x, y: elevatorBridge.cabinY + 0.80, z: currentPos.z },
        true
      );
      rigidBodyRef.current.setLinvel({ x: linvel.x * 0.85, y: 0, z: linvel.z * 0.85 }, true);
    }

    if (moving && !isLocked) {
      _moveVec.current.normalize();
      _moveVec.current.applyAxisAngle(_yAxis.current, mouse.current.yaw);

      const speedGain = hasKeyMove ? 1 : Math.min(1, 0.35 + 0.65 * analogScale);
      const targetSpeed = (crouching ? 1.12 : sprint ? 4.65 : 1.92) * speedGain;
      const targetVelX = _moveVec.current.x * targetSpeed;
      const targetVelZ = _moveVec.current.z * targetSpeed;

      const accelFactor = Math.min((sprint ? 16 : 20) * dt, 1);
      const newVelX = THREE.MathUtils.lerp(linvel.x, targetVelX, accelFactor);
      const newVelZ = THREE.MathUtils.lerp(linvel.z, targetVelZ, accelFactor);

      let nextVelY = ridingLift ? 0 : linvel.y;
      if (!ridingLift && onSlopeFlight && !keys.current.jump && linvel.y < 2.2) {
        const alongSlopeVel = (slopeAxis === 'x' ? newVelX : newVelZ) * climbUpSign;
        nextVelY = alongSlopeVel * (1.70 / 2.88) - 0.18;
        motionRef.current.stairDir = alongSlopeVel > 0.22 ? 1 : alongSlopeVel < -0.22 ? -1 : 0;
      } else {
        motionRef.current.stairDir = 0;
      }

      rigidBodyRef.current.setLinvel({ x: newVelX, y: nextVelY, z: newVelZ }, true);

      if (characterGroupRef.current) {
        characterGroupRef.current.rotation.order = 'YXZ';
        const targetHeading = Math.atan2(_moveVec.current.x, _moveVec.current.z);
        const currentHeading = characterGroupRef.current.rotation.y;
        let diff = targetHeading - currentHeading;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        characterGroupRef.current.rotation.y += diff * Math.min(12 * dt, 1);
      }
    } else if (!isLocked) {
      motionRef.current.stairDir = 0;
      if (stairGravityDisabledRef.current) {
        rigidBodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
      } else {
        const brakeFactor = Math.min(10 * dt, 1);
        rigidBodyRef.current.setLinvel({
          x: THREE.MathUtils.lerp(linvel.x, 0, brakeFactor),
          y: linvel.y,
          z: THREE.MathUtils.lerp(linvel.z, 0, brakeFactor),
        }, true);
      }
    } else {
      motionRef.current.stairDir = 0;
    }

    // 4B. Realistic Footstep & Landing Audio synced to locomotion stride
    const isWashroom = currentPos.x >= -30.60 && currentPos.x <= -26.40 && (
      (currentPos.z >= -4.45 && currentPos.z <= 4.15) ||
      (currentPos.z >= 38.95 && currentPos.z <= 47.55)
    );
    const isAirborne = Math.abs(linvel.y) > 1.35 && !onSlopeFlight;
    motionRef.current.isAirborne = isAirborne;
    if (isAirborne) {
      wasAirborneRef.current = true;
    } else if (wasAirborneRef.current && Math.abs(linvel.y) < 0.75) {
      wasAirborneRef.current = false;
      playLandSound();
    }

    if (moving && !isLocked && (!isAirborne || onSlopeFlight)) {
      const horizSpeed = Math.hypot(linvel.x, linvel.z);
      stepDistRef.current += horizSpeed * dt;
      const strideLen = running ? 1.02 : 0.72;
      if (stepDistRef.current >= strideLen) {
        stepDistRef.current %= strideLen;
        playFootstepSound({ isRunning: running, isStair: onSlopeFlight, isWashroom });
      }
    } else {
      stepDistRef.current = 0.45; // Immediate first step feedback when pressing W
    }

    // 5. Environment-Aware Spring-Arm Third-Person Camera (Supports Full Upward Sky/Top View + Pinch/Wheel Zoom)
    const desiredDist = desiredCamDistRef.current;
    const pivotX = currentPos.x;
    const pivotY = currentPos.y + (crouching ? 0.34 : 0.58);
    const pivotZ = currentPos.z;

    const sinYaw = Math.sin(mouse.current.yaw);
    const cosYaw = Math.cos(mouse.current.yaw);
    const elev = mouse.current.pitch; // +elev = looking UP toward sky/clouds/rooftop; -elev = looking DOWN from above
    const cosPitch = Math.cos(elev);
    const sinPitch = Math.sin(elev);

    const rawVecX = sinYaw * cosPitch * desiredDist;
    const rawVecY = 0.34 - sinPitch * desiredDist;
    const rawVecZ = cosYaw * cosPitch * desiredDist;
    const maxArmLen = Math.hypot(rawVecX, rawVecY, rawVecZ) || desiredDist;
    const dirX = rawVecX / maxArmLen;
    const dirY = rawVecY / maxArmLen;
    const dirZ = rawVecZ / maxArmLen;

    // 3-whisker spring-arm raycast against Rapier walls, cubicle partitions, doors & pillars
    let targetDist = maxArmLen;
    if (world && rapier) {
      const rightX = cosYaw;
      const rightZ = -sinYaw;
      const offsets = [0, -0.14, 0.14];
      for (let oi = 0; oi < offsets.length; oi++) {
        const off = offsets[oi];
        const ray = new rapier.Ray(
          { x: pivotX + rightX * off, y: pivotY, z: pivotZ + rightZ * off },
          { x: dirX, y: dirY, z: dirZ }
        );
        const hit = world.castRay(
          ray,
          maxArmLen,
          true,
          undefined,
          undefined,
          colliderRef.current,
          rigidBodyRef.current
        );
        if (hit && hit.timeOfImpact > 0.04) {
          const obstructed = Math.max(0.38, hit.timeOfImpact - 0.18);
          if (obstructed < targetDist) targetDist = obstructed;
        }
      }
    }

    // Pull in fast when obstructed so walls never clip; ease back smoothly in open spaces
    const armRate = targetDist < armDistRef.current ? 24 : 7.5;
    armDistRef.current = THREE.MathUtils.lerp(Math.min(armDistRef.current, maxArmLen), targetDist, 1 - Math.exp(-armRate * dt));
    const finalDist = armDistRef.current;

    let targetCamX = pivotX + dirX * finalDist;
    let targetCamY = pivotY + dirY * finalDist;
    let targetCamZ = pivotZ + dirZ * finalDist;

    const inLiftZone = elevatorBridge.isPlayerInside;
    const inOutdoorCampus = currentPos.x > 31.55 && currentPos.y < 2.2 && !inStairZone;
    const nearOrInWestLobby = currentPos.x < -26.35 || (currentPos.x < -24.5 && (
      (currentPos.z >= -7.45 && currentPos.z <= -4.55) ||
      (currentPos.z >= 35.95 && currentPos.z <= 38.85)
    ));
    const minCamX = inOutdoorCampus ? -38 : (inLiftZone ? 26.35 : (inEndStair ? 28.82 : (nearOrInWestLobby ? -34.05 : -26.2)));
    const maxCamX = inOutdoorCampus ? 145 : (inEndStair ? 31.18 : (inStairZone ? 35.75 : (currentPos.x > 28.0 ? 33.6 : 31.2)));
    const currFloorY = detectedFloorIdx * FLOOR_HEIGHT;

    targetCamX = THREE.MathUtils.clamp(targetCamX, minCamX, maxCamX);
    if (inOutdoorCampus) {
      targetCamY = THREE.MathUtils.clamp(targetCamY, 0.25, 38.0);
    } else if (inLiftZone) {
      targetCamY = THREE.MathUtils.clamp(
        targetCamY,
        elevatorBridge.cabinY + 0.35,
        elevatorBridge.cabinY + 2.35
      );
    } else if (inStairZone) {
      targetCamY = THREE.MathUtils.clamp(
        targetCamY,
        Math.max(0.35, currentPos.y - 0.45),
        Math.min(NUM_FLOORS * FLOOR_HEIGHT - 0.15, currentPos.y + 2.25)
      );
    } else {
      targetCamY = THREE.MathUtils.clamp(targetCamY, currFloorY + 0.26, currFloorY + 2.86);
    }
    targetCamZ = THREE.MathUtils.clamp(targetCamZ, inOutdoorCampus ? -65.0 : -25.2, inOutdoorCampus ? 155.0 : 56.6);

    _camTarget.current.set(targetCamX, targetCamY, targetCamZ);
    currentCameraPos.current.lerp(_camTarget.current, Math.min(20 * dt, 1));
    camera.position.copy(currentCameraPos.current);

    const closeLift = THREE.MathUtils.clamp(1 - finalDist / desiredDist, 0, 1) * 0.22;
    const upBlend = Math.max(0, elev);
    const upLookForward = 2.6 * upBlend;
    const upLookRise = Math.sin(upBlend) * 3.4;
    _lookTarget.current.set(
      currentPos.x - sinYaw * cosPitch * upLookForward,
      currentPos.y + (crouching ? 0.26 : 0.46) + closeLift + upLookRise,
      currentPos.z - cosYaw * cosPitch * upLookForward,
    );
    currentLookAt.current.lerp(_lookTarget.current, Math.min(20 * dt, 1));
    camera.lookAt(currentLookAt.current);
  });

  return (
    <RigidBody
      ref={rigidBodyRef}
      position={spawnPosition}
      colliders={false}
      enabledRotations={[false, false, false]}
      friction={0.8}
      restitution={0}
      mass={75}
      linearDamping={0.5}
    >
      {/* Narrower radius 0.22m glides easily through doorways; bottom -(0.58+0.22) = -0.80 matches yOffset */}
      <CapsuleCollider ref={colliderRef} args={[0.58, 0.22]} position={[0, 0, 0]} />

      <group ref={characterGroupRef}>
        <PlayerCharacterModel
          motionRef={motionRef}
          yOffset={-0.80}
          scale={0.92}
        />
      </group>

      {!isSittingUI && !isSleepingUI && nearChair && (
        <Html position={[0, 1.15, 0]} center distanceFactor={4}>
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.88)',
              color: '#fff',
              padding: '6px 14px',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: '600',
              whiteSpace: 'nowrap',
              border: '1px solid rgba(56, 189, 248, 0.35)',
              boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
              backdropFilter: 'blur(8px)',
              cursor: 'pointer',
              userSelect: 'none',
            }}
            onClick={() => toggleSit(nearChair)}
          >
            <span style={{ color: '#38bdf8', fontWeight: '800' }}>[E]</span> Sit on Chair
          </div>
        </Html>
      )}

      {isSittingUI && (
        <Html position={[0, 0.85, 0]} center distanceFactor={4}>
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.88)',
              color: '#fff',
              padding: '6px 14px',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: '600',
              whiteSpace: 'nowrap',
              border: '1px solid rgba(251, 191, 36, 0.35)',
              boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
              backdropFilter: 'blur(8px)',
              cursor: 'pointer',
              userSelect: 'none',
            }}
            onClick={() => toggleSit()}
          >
            <span style={{ color: '#fbbf24', fontWeight: '800' }}>[E / WASD]</span> Stand Up
          </div>
        </Html>
      )}

      {!isSleepingUI && !isSittingUI && nearBed && (
        <Html position={[0, 1.15, 0]} center distanceFactor={4}>
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.92)',
              color: '#fff',
              padding: '6px 14px',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: '600',
              whiteSpace: 'nowrap',
              border: '1px solid rgba(168, 85, 247, 0.45)',
              boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
              backdropFilter: 'blur(8px)',
              cursor: 'pointer',
              userSelect: 'none',
            }}
            onClick={() => toggleSleep(nearBed)}
          >
            <span style={{ color: '#c084fc', fontWeight: '800' }}>[X]</span> Sleep on Bed
          </div>
        </Html>
      )}

      {isSleepingUI && (
        <Html position={[0, 0.85, 0]} center distanceFactor={4}>
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.92)',
              color: '#fff',
              padding: '6px 14px',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: '600',
              whiteSpace: 'nowrap',
              border: '1px solid rgba(168, 85, 247, 0.45)',
              boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
              backdropFilter: 'blur(8px)',
              cursor: 'pointer',
              userSelect: 'none',
            }}
            onClick={() => toggleSleep()}
          >
            {sleepStageUI === 1 ? (
              <span>Sitting on bed edge… <span style={{ color: '#fbbf24', fontWeight: '800' }}>[X / WASD]</span> Cancel</span>
            ) : (
              <span>Sleeping… <span style={{ color: '#c084fc', fontWeight: '800' }}>[X / WASD]</span> Get Up</span>
            )}
          </div>
        </Html>
      )}
    </RigidBody>
  );
}
