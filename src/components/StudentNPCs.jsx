import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { PlayerCharacterModel } from './PlayerCharacterModel';
import {
  SUITES,
  FLOOR_HEIGHT,
  WING_A_Z,
  WING_B_Z,
  CONNECTOR_X,
  doorRegistry,
  roomControlRegistry,
  setChairPullOffset,
  tryClaimFurniture,
  releaseFurniture,
  isFurnitureOccupied,
  playerTelemetry,
} from '../utils/worldSimulation';

const smoothstep = (t) => t * t * (3 - 2 * t);

function shortestAngleLerp(from, to, t) {
  let diff = to - from;
  while (diff < -Math.PI) diff += Math.PI * 2;
  while (diff > Math.PI) diff -= Math.PI * 2;
  return from + diff * t;
}

const NPC_CONFIGS = [
  { id: 'npc-1', startSuiteIdx: 5, startZone: 'outer', startPos: [0.45, -2.0], shirt: '#1e3a5f', pants: '#cbd5e1', skin: '#e2b594', hair: '#151210', hairStyle: 'parted', glasses: 'black', facialHair: 'none', lanyard: '#0284c7', scale: 0.84, build: 0.94, speed: 1.36, floorIdx: 1 },
  { id: 'npc-2', startSuiteIdx: 5, startZone: 'inner', startPos: [0.45, 7.6], shirt: '#6b1d2f', pants: '#334155', skin: '#c48a69', hair: '#1a1412', hairStyle: 'curly', glasses: 'none', facialHair: 'beard', lanyard: null, scale: 1.02, build: 1.06, speed: 1.44, floorIdx: 1 },
  { id: 'npc-3', startSuiteIdx: null, startZone: 'corridor', startPos: [-12.0, -6.0], shirt: '#2d5a34', pants: '#d6cbb8', skin: '#ecc2a3', hair: '#3b2416', hairStyle: 'spiky', glasses: 'none', facialHair: 'none', lanyard: '#059669', scale: 0.81, build: 0.92, speed: 1.30, floorIdx: 1 },
  { id: 'npc-4', startSuiteIdx: null, startZone: 'corridor', startPos: [-4.5, -5.7], shirt: '#2c3038', pants: '#94a3b8', skin: '#a96f4d', hair: '#0f0d0c', hairStyle: 'buzz', glasses: 'gold', facialHair: 'goatee', lanyard: '#dc2626', scale: 1.05, build: 1.08, speed: 1.48, floorIdx: 1 },
  { id: 'npc-5', startSuiteIdx: null, startZone: 'corridor', startPos: [3.5, -6.2], shirt: '#3f3478', pants: '#d4d4d8', skin: '#d6a180', hair: '#2a1c14', hairStyle: 'wavy', glasses: 'round', facialHair: 'none', lanyard: null, scale: 0.89, build: 0.96, speed: 1.34, floorIdx: 1 },
  { id: 'npc-6', startSuiteIdx: null, startZone: 'corridor', startPos: [11.5, -5.8], shirt: '#0f5257', pants: '#475569', skin: '#f0c7ab', hair: '#4a2e1d', hairStyle: 'quiff', glasses: 'none', facialHair: 'stubble', lanyard: '#d97706', scale: 0.97, build: 1.01, speed: 1.42, floorIdx: 1 },
  { id: 'npc-7', startSuiteIdx: null, startZone: 'corridor', startPos: [18.5, -6.1], shirt: '#6c4228', pants: '#a1a1aa', skin: '#ce9572', hair: '#1d1916', hairStyle: 'parted', glasses: 'black', facialHair: 'beard', lanyard: '#0284c7', scale: 0.86, build: 1.04, speed: 1.28, floorIdx: 1 },
  { id: 'npc-8', startSuiteIdx: null, startZone: 'corridor', startPos: [-19.0, -5.8], shirt: '#1a4a6e', pants: '#c7bfb0', skin: '#e8bc9f', hair: '#332014', hairStyle: 'wavy', glasses: 'none', facialHair: 'none', lanyard: '#7c3aed', scale: 0.95, build: 0.95, speed: 1.35, floorIdx: 0 },
  { id: 'npc-9', startSuiteIdx: 12, startZone: 'corridor', startPos: [-7.5, -6.2], shirt: '#7c2d4a', pants: '#cbd5e1', skin: '#bf8463', hair: '#141110', hairStyle: 'curly', glasses: 'round', facialHair: 'stubble', lanyard: null, scale: 0.91, build: 1.00, speed: 1.31, floorIdx: 1 },
  { id: 'npc-10', startSuiteIdx: 16, startZone: 'corridor', startPos: [7.5, -5.7], shirt: '#475569', pants: '#1e293b', skin: '#dfb190', hair: '#2e2017', hairStyle: 'spiky', glasses: 'none', facialHair: 'goatee', lanyard: '#059669', scale: 0.83, build: 0.93, speed: 1.37, floorIdx: 1 },
  { id: 'npc-11', startSuiteIdx: null, startZone: 'corridor', startPos: [30.0, 12.0], shirt: '#4a5a2b', pants: '#b4bcc6', skin: '#d19a79', hair: '#1a1614', hairStyle: 'buzz', glasses: 'black', facialHair: 'none', lanyard: '#dc2626', scale: 0.99, build: 1.07, speed: 1.44, startWing: 'C', floorIdx: 0 },
  { id: 'npc-12', startSuiteIdx: null, startZone: 'corridor', startPos: [8.0, 37.4], shirt: '#5b2a68', pants: '#dcd7cd', skin: '#c68b69', hair: '#241913', hairStyle: 'quiff', glasses: 'gold', facialHair: 'beard', lanyard: null, scale: 0.87, build: 0.97, speed: 1.32, startWing: 'B', floorIdx: 1 },
  { id: 'npc-13', startSuiteIdx: null, startZone: 'corridor', startPos: [-10.0, 37.4], shirt: '#1d4ed8', pants: '#64748b', skin: '#e3b698', hair: '#1b1816', hairStyle: 'wavy', glasses: 'none', facialHair: 'stubble', lanyard: '#0284c7', scale: 1.00, build: 0.99, speed: 1.38, startWing: 'B', floorIdx: 0 },
  { id: 'npc-14', startSuiteIdx: null, startZone: 'corridor', startPos: [30.0, 28.0], shirt: '#b45309', pants: '#374151', skin: '#b57856', hair: '#120f0e', hairStyle: 'curly', glasses: 'none', facialHair: 'none', lanyard: '#d97706', scale: 0.88, build: 1.03, speed: 1.40, startWing: 'C', floorIdx: 0 },
  { id: 'npc-15', startSuiteIdx: null, startZone: 'corridor', startPos: [20.0, -6.0], shirt: '#e2e8f0', pants: '#1e293b', skin: '#d8a484', hair: '#291c15', hairStyle: 'parted', glasses: 'round', facialHair: 'goatee', lanyard: '#7c3aed', scale: 0.96, build: 0.94, speed: 1.38, startWing: 'A', floorIdx: 2 },
  { id: 'npc-16', startSuiteIdx: null, startZone: 'corridor', startPos: [30.0, 16.0], shirt: '#14532d', pants: '#d6d3d1', skin: '#c88d6b', hair: '#181412', hairStyle: 'spiky', glasses: 'none', facialHair: 'none', lanyard: null, scale: 1.04, build: 1.05, speed: 1.40, startWing: 'C', floorIdx: 3 },
  { id: 'npc-17', startSuiteIdx: null, startZone: 'corridor', startPos: [-4.0, 37.4], shirt: '#881337', pants: '#94a3b8', skin: '#ecc1a4', hair: '#3a2619', hairStyle: 'wavy', glasses: 'black', facialHair: 'stubble', lanyard: '#059669', scale: 0.85, build: 0.91, speed: 1.34, startWing: 'B', floorIdx: 4 },
  { id: 'npc-18', startSuiteIdx: null, startZone: 'corridor', startPos: [14.0, -6.0], shirt: '#0369a1', pants: '#cbd5e1', skin: '#ae7250', hair: '#100e0d', hairStyle: 'buzz', glasses: 'none', facialHair: 'beard', lanyard: '#dc2626', scale: 1.06, build: 1.09, speed: 1.42, startWing: 'A', floorIdx: 5 },
  { id: 'npc-19', startSuiteIdx: null, startZone: 'corridor', startPos: [30.0, 8.0], shirt: '#365314', pants: '#52525b', skin: '#d5a080', hair: '#261b14', hairStyle: 'parted', glasses: 'gold', facialHair: 'none', lanyard: '#0284c7', scale: 0.93, build: 0.98, speed: 1.36, startWing: 'C', floorIdx: 6 },
  { id: 'npc-20', startSuiteIdx: null, startZone: 'corridor', startPos: [4.0, -6.0], shirt: '#78350f', pants: '#e5e7eb', skin: '#dfB396', hair: '#1b1816', hairStyle: 'curly', glasses: 'none', facialHair: 'goatee', lanyard: null, scale: 0.98, build: 1.02, speed: 1.39, startWing: 'A', floorIdx: 7 },
];

/**
 * Autonomous Student NPC with full Hostel Rules (silent autonomous lifestyle, varied heights & looks):
 * - Walks along corridor, enters any two-room suite
 * - Opens closed doors before walking through, and closes doors behind itself
 * - Can toggle room lights ON/OFF at the room switchboard (e.g., lights off before sleep)
 * - Can pull out a chair, sit down, tuck in, study, push back, stand up, tuck chair back
 * - Can sit on a bed edge, lie down flat onto pillow, sleep, then sit up and stand cleanly
 */
function AutonomousStudentNPC({ cfg, index, playerPosRef, allNpcPosRef }) {
  const floorIdx = cfg.floorIdx || 0;
  const floorY = floorIdx * FLOOR_HEIGHT;
  const groupRef = useRef();
  const motionRef = useRef({
    isMoving: false,
    isRunning: false,
    isSitting: false,
    isSleeping: false,
    sleepStage: 0,
  });

  const masterSuite = SUITES.find((su) => su.suiteId === 'D-112') || SUITES[0];
  const sRef = useRef({
    x: cfg.startPos[0],
    y: 0,
    z: cfg.startPos[1],
    floorIdx,
    floorY,
    yaw: (index * 1.4) % (Math.PI * 2),
    location: cfg.startZone === 'outer' && masterSuite ? { kind: 'outer', suite: masterSuite }
      : cfg.startZone === 'inner' && masterSuite ? { kind: 'inner', suite: masterSuite }
      : { kind: 'corridor', wing: cfg.startWing || 'A' },
    queue: [],
    currentTask: null,
    subPhase: 'idle',
    timer: 0.5 + (index % 5) * 0.4,
    t: 0,
    originX: cfg.startPos[0],
    originY: 0,
    originZ: cfg.startPos[1],
    originYaw: 0,
    claimedChair: null,
    claimedBed: null,
    pendingCloseDoorId: null,
    closeDoorTimer: 0,
    seed: index * 131 + 17,
  });

  const rand = () => {
    const s = sRef.current;
    s.seed = (s.seed * 1664525 + 1013904223) >>> 0;
    return s.seed / 4294967296;
  };

  // Enqueue doorway traversal sequence (respects open/closed doors & closes behind!)
  const pushDoorPass = (queue, door, fromSideZ, toSideZ) => {
    queue.push({ type: 'walk', x: door.x, z: fromSideZ });
    queue.push({ type: 'open_door', doorId: door.id });
    queue.push({ type: 'walk', x: door.x, z: toSideZ });
    queue.push({ type: 'maybe_close_door', doorId: door.id });
  };

  const planNextDecision = () => {
    const s = sRef.current;
    const loc = s.location;

    // 1. Inside CORRIDOR (Wing A, Wing B, or Connecting Corridor 'C')
    if (loc.kind === 'corridor') {
      const curWing = loc.wing || 'A';
      if (curWing === 'C') {
        // Walk out of empty connecting corridor into either Wing A or Wing B
        const nextWing = rand() < 0.5 ? 'A' : 'B';
        const targetZ = nextWing === 'A' ? WING_A_Z : WING_B_Z;
        s.queue.push({ type: 'walk', x: CONNECTOR_X + (rand() - 0.5) * 0.6, z: targetZ });
        s.queue.push({ type: 'walk', x: 20.0 + rand() * 4.0, z: targetZ });
        s.queue.push({ type: 'set_loc', loc: { kind: 'corridor', wing: nextWing } });
        return;
      }

      const curWingZ = curWing === 'A' ? WING_A_Z : WING_B_Z;
      const roll = rand();

      if (roll < 0.65) {
        // Enter a two-room suite in the current wing on THIS NPC's floor (Ground Floor has 0 rooms -> stroll corridors instead)
        const wingSuites = SUITES.filter((su) => (su.floorIdx || 0) === floorIdx && su.wing === curWing);
        if (wingSuites.length > 0) {
          const suite = wingSuites[Math.floor(rand() * wingSuites.length)];
          const d = suite.corridorDoor;
          const corrSideZ = d.side === 'north' ? d.z + 0.65 : d.z - 0.65;
          const roomSideZ = d.side === 'north' ? d.z - 0.65 : d.z + 0.65;

          s.queue.push({ type: 'walk', x: d.x, z: curWingZ + (rand() - 0.5) * 0.5 });
          pushDoorPass(s.queue, d, corrSideZ, roomSideZ);
          const ap = suite.outerRoom.aislePoints;
          s.queue.push({ type: 'walk', x: ap[0].x, z: ap[0].z });
          s.queue.push({ type: 'set_loc', loc: { kind: 'outer', suite } });
          return;
        }
      }
      if (roll < 0.85) {
        // Walk along the empty connecting corridor to the other parallel wing!
        const nextWing = curWing === 'A' ? 'B' : 'A';
        const nextWingZ = nextWing === 'A' ? WING_A_Z : WING_B_Z;
        s.queue.push({ type: 'walk', x: CONNECTOR_X + (rand() - 0.5) * 0.5, z: curWingZ });
        s.queue.push({ type: 'walk', x: CONNECTOR_X + (rand() - 0.5) * 0.5, z: nextWingZ });
        s.queue.push({ type: 'walk', x: 18.0 + rand() * 6.0, z: nextWingZ });
        s.queue.push({ type: 'set_loc', loc: { kind: 'corridor', wing: nextWing } });
      } else {
        const targetX = -22.5 + rand() * 45.0;
        s.queue.push({ type: 'walk', x: targetX, z: curWingZ + (rand() - 0.5) * 0.9 });
        s.queue.push({ type: 'pause', duration: 1.2 + rand() * 2.2 });
      }
      return;
    }

    // 2. Inside OUTER ROOM of a suite
    if (loc.kind === 'outer') {
      const suite = loc.suite;
      const room = suite.outerRoom;
      const roll = rand();

      if (roll < 0.25) {
        // Sit on a study chair (with pull-back & tuck-in!)
        const freeChairs = room.chairs.filter((c) => !isFurnitureOccupied(c.id, cfg.id));
        if (freeChairs.length > 0) {
          const ch = freeChairs[Math.floor(rand() * freeChairs.length)];
          s.queue.push({ type: 'walk', x: room.aislePoints[1].x, z: ch.seatPos[2] });
          s.queue.push({ type: 'sit_chair', chair: ch, duration: 4.5 + rand() * 5.0 });
          return;
        }
      } else if (roll < 0.48) {
        // Turn off light (sometimes) and sleep on an open bed!
        const freeBeds = room.beds.filter((b) => !isFurnitureOccupied(b.id, cfg.id));
        if (freeBeds.length > 0) {
          const bed = freeBeds[Math.floor(rand() * freeBeds.length)];
          if (rand() < 0.7) {
            s.queue.push({ type: 'walk', x: room.switchSpot.x, z: room.switchSpot.z });
            s.queue.push({ type: 'toggle_light', roomId: room.roomId, state: false });
          }
          s.queue.push({ type: 'walk', x: bed.sleepPos[0] + bed.aisleDir * 0.90, z: bed.sleepPos[2] });
          s.queue.push({ type: 'sleep_bed', bed, duration: 5.5 + rand() * 6.5 });
          // Turn light back on after waking up
          s.queue.push({ type: 'walk', x: room.switchSpot.x, z: room.switchSpot.z });
          s.queue.push({ type: 'toggle_light', roomId: room.roomId, state: true });
          return;
        }
      } else if (roll < 0.62) {
        // Toggle light ON/OFF at switchboard
        const ctrl = roomControlRegistry.get(room.roomId);
        const nextState = ctrl ? !ctrl.getLight() : true;
        s.queue.push({ type: 'walk', x: room.switchSpot.x, z: room.switchSpot.z });
        s.queue.push({ type: 'toggle_light', roomId: room.roomId, state: nextState });
        return;
      } else if (roll < 0.84) {
        // Go through interior dividing door into the INNER ROOM!
        const id = suite.innerDoor;
        const isNorth = suite.corridorDoor.side === 'north' || suite.suiteId === 'D-112';
        // Note: For D-112, inner is +Z (>4.5); for North suites, inner is -Z (<-16.4); for South replicated suites, inner is +Z (>+4.4)
        const innerIsPlusZ = suite.suiteId === 'D-112' || suite.corridorDoor.side === 'south';
        const fromZ = innerIsPlusZ ? id.z - 0.65 : id.z + 0.65;
        const toZ = innerIsPlusZ ? id.z + 0.65 : id.z - 0.65;

        s.queue.push({ type: 'walk', x: room.aislePoints[2].x, z: room.aislePoints[2].z });
        pushDoorPass(s.queue, id, fromZ, toZ);
        const iap = suite.innerRoom.aislePoints;
        s.queue.push({ type: 'walk', x: iap[0].x, z: iap[0].z });
        s.queue.push({ type: 'set_loc', loc: { kind: 'inner', suite } });
        return;
      }

      // Otherwise leave back out to corridor
      const cd = suite.corridorDoor;
      const corrSideZ = cd.side === 'north' ? cd.z + 0.65 : cd.z - 0.65;
      const roomSideZ = cd.side === 'north' ? cd.z - 0.65 : cd.z + 0.65;
      s.queue.push({ type: 'walk', x: room.aislePoints[0].x, z: room.aislePoints[0].z });
      pushDoorPass(s.queue, cd, roomSideZ, corrSideZ);
      s.queue.push({ type: 'walk', x: cd.x, z: suite.corridorZ });
      s.queue.push({ type: 'set_loc', loc: { kind: 'corridor', wing: suite.wing } });
      return;
    }

    // 3. Inside INNER ROOM of a suite
    if (loc.kind === 'inner') {
      const suite = loc.suite;
      const room = suite.innerRoom;
      const roll = rand();

      if (roll < 0.30) {
        const freeChairs = room.chairs.filter((c) => !isFurnitureOccupied(c.id, cfg.id));
        if (freeChairs.length > 0) {
          const ch = freeChairs[Math.floor(rand() * freeChairs.length)];
          s.queue.push({ type: 'walk', x: room.aislePoints[1].x, z: ch.seatPos[2] });
          s.queue.push({ type: 'sit_chair', chair: ch, duration: 4.5 + rand() * 5.0 });
          return;
        }
      } else if (roll < 0.60) {
        const freeBeds = room.beds.filter((b) => !isFurnitureOccupied(b.id, cfg.id));
        if (freeBeds.length > 0) {
          const bed = freeBeds[Math.floor(rand() * freeBeds.length)];
          if (rand() < 0.75) {
            s.queue.push({ type: 'walk', x: room.switchSpot.x, z: room.switchSpot.z });
            s.queue.push({ type: 'toggle_light', roomId: room.roomId, state: false });
          }
          s.queue.push({ type: 'walk', x: bed.sleepPos[0] + bed.aisleDir * 0.90, z: bed.sleepPos[2] });
          s.queue.push({ type: 'sleep_bed', bed, duration: 5.5 + rand() * 7.0 });
          s.queue.push({ type: 'walk', x: room.switchSpot.x, z: room.switchSpot.z });
          s.queue.push({ type: 'toggle_light', roomId: room.roomId, state: true });
          return;
        }
      } else if (roll < 0.72) {
        const ctrl = roomControlRegistry.get(room.roomId);
        const nextState = ctrl ? !ctrl.getLight() : true;
        s.queue.push({ type: 'walk', x: room.switchSpot.x, z: room.switchSpot.z });
        s.queue.push({ type: 'toggle_light', roomId: room.roomId, state: nextState });
        return;
      }

      // Leave back through dividing door into Outer Room
      const id = suite.innerDoor;
      const innerIsPlusZ = suite.suiteId === 'D-112' || suite.corridorDoor.side === 'south';
      const innerSideZ = innerIsPlusZ ? id.z + 0.65 : id.z - 0.65;
      const outerSideZ = innerIsPlusZ ? id.z - 0.65 : id.z + 0.65;
      s.queue.push({ type: 'walk', x: room.aislePoints[0].x, z: room.aislePoints[0].z });
      pushDoorPass(s.queue, id, innerSideZ, outerSideZ);
      const oap = suite.outerRoom.aislePoints;
      s.queue.push({ type: 'walk', x: oap[2].x, z: oap[2].z });
      s.queue.push({ type: 'set_loc', loc: { kind: 'outer', suite } });
    }
  };

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const s = sRef.current;
    const grp = groupRef.current;
    if (!grp) return;

    allNpcPosRef.current[index][0] = s.x;
    allNpcPosRef.current[index][1] = s.z;
    allNpcPosRef.current[index][2] = floorIdx;

    const p = playerPosRef?.current;
    const pDistSq = p ? (p[0] - s.x) ** 2 + (p[2] - s.z) ** 2 : 0;
    const pSameFloor = p ? Math.abs((p[1] - 0.8) - floorY) < 4.5 : true;
    grp.visible = pSameFloor && pDistSq < 784; // 28m visibility culling on active floor range

    // Delayed closing door behind NPC after walking clear of doorway
    if (s.pendingCloseDoorId) {
      s.closeDoorTimer -= dt;
      if (s.closeDoorTimer <= 0) {
        const d = doorRegistry.get(s.pendingCloseDoorId);
        // Only close if player isn't standing right inside the doorway!
        const playerInDoor = d && p && Math.hypot(p[0] - d.x, p[2] - d.z) < 1.1;
        if (d && !playerInDoor) d.setOpen(false);
        s.pendingCloseDoorId = null;
      }
    }

    // Pop next task if none active
    if (!s.currentTask) {
      if (s.timer > 0) {
        s.timer -= dt;
        motionRef.current.isMoving = false;
        return;
      }
      if (s.queue.length === 0) {
        planNextDecision();
      }
      s.currentTask = s.queue.shift() || null;
      s.subPhase = 'init';
      s.t = 0;
      if (!s.currentTask) return;
    }

    const task = s.currentTask;

    // --- TASK: SET LOCATION ---
    if (task.type === 'set_loc') {
      s.location = task.loc;
      s.currentTask = null;
      return;
    }

    // --- TASK: PAUSE ---
    if (task.type === 'pause') {
      motionRef.current.isMoving = false;
      s.t += dt;
      if (s.t >= task.duration) s.currentTask = null;
      return;
    }

    // --- TASK: TOGGLE ROOM LIGHT ---
    if (task.type === 'toggle_light') {
      motionRef.current.isMoving = false;
      if (s.subPhase === 'init') {
        s.subPhase = 'flipping';
        s.t = 0;
      }
      s.t += dt;
      if (s.t >= 0.30) {
        const ctrl = roomControlRegistry.get(task.roomId);
        if (ctrl) ctrl.setLight(task.state);
        s.currentTask = null;
      }
      return;
    }

    // --- TASK: OPEN DOOR ---
    if (task.type === 'open_door') {
      motionRef.current.isMoving = false;
      const d = doorRegistry.get(task.doorId);
      if (!d || d.getIsOpen()) {
        s.currentTask = null;
        return;
      }
      if (s.subPhase === 'init') {
        s.subPhase = 'opening';
        s.t = 0;
        // Turn toward door
        s.originYaw = s.yaw;
      }
      s.t += dt;
      const targetYaw = Math.atan2(d.x - s.x, d.z - s.z);
      s.yaw = shortestAngleLerp(s.yaw, targetYaw, Math.min(8 * dt, 1));
      grp.rotation.y = s.yaw;
      if (s.t >= 0.25 && s.subPhase === 'opening') {
        d.setOpen(true);
        s.subPhase = 'waiting_swing';
      }
      if (s.t >= 0.65) {
        s.currentTask = null;
      }
      return;
    }

    // --- TASK: MAYBE CLOSE DOOR BEHIND ---
    if (task.type === 'maybe_close_door') {
      if (rand() < 0.78) {
        s.pendingCloseDoorId = task.doorId;
        s.closeDoorTimer = 0.75;
      }
      s.currentTask = null;
      return;
    }

    // --- TASK: WALK ---
    if (task.type === 'walk') {
      let dx = task.x - s.x;
      let dz = task.z - s.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.18) {
        motionRef.current.isMoving = false;
        s.currentTask = null;
        return;
      }
      dx /= dist;
      dz /= dist;

      // Soft personal-space avoidance around player & other walking NPCs
      if (p && pSameFloor && pDistSq < 1.0 && pDistSq > 0.001) {
        const pd = Math.sqrt(pDistSq);
        const push = (1.0 - pd) * 1.1;
        dx += ((s.x - p[0]) / pd) * push;
        dz += ((s.z - p[2]) / pd) * push;
      }
      for (let j = 0; j < allNpcPosRef.current.length; j++) {
        if (j === index) continue;
        const o = allNpcPosRef.current[j];
        if ((o[2] || 0) !== floorIdx) continue;
        const odx = s.x - o[0];
        const odz = s.z - o[1];
        const od2 = odx * odx + odz * odz;
        if (od2 < 0.45 && od2 > 0.001) {
          const od = Math.sqrt(od2);
          dx += (odx / od) * (0.67 - od) * 0.9;
          dz += (odz / od) * (0.67 - od) * 0.9;
        }
      }
      const dl = Math.hypot(dx, dz) || 1;
      dx /= dl;
      dz /= dl;

      const step = Math.min(cfg.speed * dt, dist);
      s.x += dx * step;
      s.z += dz * step;
      s.yaw = shortestAngleLerp(s.yaw, Math.atan2(dx, dz), Math.min(9 * dt, 1));

      grp.position.set(s.x, floorY, s.z);
      grp.rotation.order = 'YXZ';
      grp.rotation.set(0, s.yaw, 0);
      motionRef.current.isMoving = true;
      return;
    }

    // --- TASK: SIT ON CHAIR (Pull Back -> Sit Down -> Tuck In -> Study -> Reverse!) ---
    if (task.type === 'sit_chair') {
      const chair = task.chair;
      const fwdX = Math.sin(chair.yaw);
      const fwdZ = Math.cos(chair.yaw);
      motionRef.current.isMoving = false;

      if (s.subPhase === 'init') {
        if (!tryClaimFurniture(chair.id, cfg.id)) {
          s.currentTask = null;
          return;
        }
        s.claimedChair = chair.id;
        s.originX = s.x;
        s.originZ = s.z;
        s.originYaw = s.yaw;
        s.t = 0;
        s.subPhase = 'pulling_out';
      } else if (s.subPhase === 'pulling_out') {
        s.t = Math.min(1, s.t + dt * 2.6);
        const k = smoothstep(s.t);
        setChairPullOffset(chair.seatPos[0], chair.seatPos[1], chair.seatPos[2], k * 0.34);
        s.x = THREE.MathUtils.lerp(s.originX, chair.seatPos[0] - fwdX * 0.42, k);
        s.z = THREE.MathUtils.lerp(s.originZ, chair.seatPos[2] - fwdZ * 0.42, k);
        s.yaw = shortestAngleLerp(s.originYaw, chair.yaw, k);
        grp.position.set(s.x, floorY, s.z);
        grp.rotation.set(0, s.yaw, 0);
        if (s.t >= 1) {
          s.t = 0;
          s.subPhase = 'sitting_down';
          motionRef.current.isSitting = true;
        }
      } else if (s.subPhase === 'sitting_down') {
        s.t = Math.min(1, s.t + dt * 2.4);
        const k = smoothstep(s.t);
        s.x = chair.seatPos[0] - fwdX * THREE.MathUtils.lerp(0.42, 0.34, k);
        s.z = chair.seatPos[2] - fwdZ * THREE.MathUtils.lerp(0.42, 0.34, k);
        s.y = THREE.MathUtils.lerp(0, 0.06, k);
        grp.position.set(s.x, floorY + s.y, s.z);
        if (s.t >= 1) { s.t = 0; s.subPhase = 'tucking_in'; }
      } else if (s.subPhase === 'tucking_in') {
        s.t = Math.min(1, s.t + dt * 3.0);
        const k = smoothstep(s.t);
        const pull = THREE.MathUtils.lerp(0.34, 0.10, k);
        setChairPullOffset(chair.seatPos[0], chair.seatPos[1], chair.seatPos[2], pull);
        s.x = chair.seatPos[0] - fwdX * pull;
        s.z = chair.seatPos[2] - fwdZ * pull;
        grp.position.set(s.x, floorY + 0.06, s.z);
        if (s.t >= 1) { s.t = 0; s.subPhase = 'seated'; }
      } else if (s.subPhase === 'seated') {
        s.t += dt;
        if (s.t >= task.duration) { s.t = 0; s.subPhase = 'pushing_back'; }
      } else if (s.subPhase === 'pushing_back') {
        s.t = Math.min(1, s.t + dt * 3.0);
        const k = smoothstep(s.t);
        const pull = THREE.MathUtils.lerp(0.10, 0.34, k);
        setChairPullOffset(chair.seatPos[0], chair.seatPos[1], chair.seatPos[2], pull);
        s.x = chair.seatPos[0] - fwdX * pull;
        s.z = chair.seatPos[2] - fwdZ * pull;
        grp.position.set(s.x, floorY + 0.06, s.z);
        if (s.t >= 1) {
          s.t = 0;
          s.subPhase = 'standing_up';
          motionRef.current.isSitting = false;
        }
      } else if (s.subPhase === 'standing_up') {
        s.t = Math.min(1, s.t + dt * 2.4);
        const k = smoothstep(s.t);
        setChairPullOffset(chair.seatPos[0], chair.seatPos[1], chair.seatPos[2], THREE.MathUtils.lerp(0.34, 0, k));
        const back = THREE.MathUtils.lerp(0.34, 0.56, k);
        s.x = chair.seatPos[0] - fwdX * back;
        s.z = chair.seatPos[2] - fwdZ * back;
        s.y = THREE.MathUtils.lerp(0.06, 0, k);
        grp.position.set(s.x, floorY + s.y, s.z);
        if (s.t >= 1) {
          setChairPullOffset(chair.seatPos[0], chair.seatPos[1], chair.seatPos[2], 0);
          releaseFurniture(s.claimedChair, cfg.id);
          s.claimedChair = null;
          s.currentTask = null;
        }
      }
      return;
    }

    // --- TASK: SLEEP ON BED (Step to Edge -> Sit -> Lie Down -> Sleep -> Sit Up -> Stand Up!) ---
    if (task.type === 'sleep_bed') {
      const bed = task.bed;
      const bedYaw = bed.aisleDir > 0 ? Math.PI / 2 : -Math.PI / 2;
      const edgeX = bed.sleepPos[0] + bed.aisleDir * 0.45;
      const lieFeetX = bed.sleepPos[0] + bed.aisleDir * 0.69; // With yOffset=0, feet at +0.69 puts head at -0.79 on pillow!
      const aisleX = bed.sleepPos[0] + bed.aisleDir * 0.90;
      motionRef.current.isMoving = false;

      if (s.subPhase === 'init') {
        if (!tryClaimFurniture(bed.id, cfg.id)) {
          s.currentTask = null;
          return;
        }
        s.claimedBed = bed.id;
        s.originX = s.x;
        s.originZ = s.z;
        s.originYaw = s.yaw;
        s.t = 0;
        s.subPhase = 'stepping_to_edge';
        motionRef.current.isSleeping = true;
        motionRef.current.sleepStage = 1;
      } else if (s.subPhase === 'stepping_to_edge') {
        s.t = Math.min(1, s.t + dt * 2.2);
        const k = smoothstep(s.t);
        s.x = THREE.MathUtils.lerp(s.originX, edgeX, k);
        s.y = THREE.MathUtils.lerp(0, 0.16, k);
        s.z = THREE.MathUtils.lerp(s.originZ, bed.sleepPos[2], k);
        s.yaw = shortestAngleLerp(s.originYaw, bedYaw, k);
        grp.position.set(s.x, floorY + s.y, s.z);
        grp.rotation.order = 'YXZ';
        grp.rotation.set(0, s.yaw, 0);
        if (s.t >= 1) { s.t = 0; s.subPhase = 'pause_edge'; }
      } else if (s.subPhase === 'pause_edge') {
        s.t += dt;
        if (s.t >= 0.4) {
          s.t = 0;
          s.subPhase = 'lying_down';
          motionRef.current.sleepStage = 2;
        }
      } else if (s.subPhase === 'lying_down') {
        s.t = Math.min(1, s.t + dt * 1.5);
        const k = smoothstep(s.t);
        s.x = THREE.MathUtils.lerp(edgeX, lieFeetX, k);
        s.y = THREE.MathUtils.lerp(0.16, 0.69, k);
        grp.position.set(s.x, floorY + s.y, bed.sleepPos[2]);
        grp.rotation.order = 'YXZ';
        grp.rotation.set(-Math.PI / 2 * k, bedYaw, 0);
        if (s.t >= 1) { s.t = 0; s.subPhase = 'sleeping'; }
      } else if (s.subPhase === 'sleeping') {
        s.t += dt;
        if (s.t >= task.duration) {
          s.t = 0;
          s.subPhase = 'sitting_up';
          motionRef.current.sleepStage = 1;
        }
      } else if (s.subPhase === 'sitting_up') {
        s.t = Math.min(1, s.t + dt * 1.6);
        const k = smoothstep(s.t);
        s.x = THREE.MathUtils.lerp(lieFeetX, edgeX, k);
        s.y = THREE.MathUtils.lerp(0.69, 0.16, k);
        grp.position.set(s.x, floorY + s.y, bed.sleepPos[2]);
        grp.rotation.order = 'YXZ';
        grp.rotation.set(-Math.PI / 2 * (1 - k), bedYaw, 0);
        if (s.t >= 1) {
          s.t = 0;
          s.subPhase = 'standing_up';
          motionRef.current.isSleeping = false;
          motionRef.current.sleepStage = 0;
        }
      } else if (s.subPhase === 'standing_up') {
        s.t = Math.min(1, s.t + dt * 2.2);
        const k = smoothstep(s.t);
        s.x = THREE.MathUtils.lerp(edgeX, aisleX, k);
        s.y = THREE.MathUtils.lerp(0.16, 0, k);
        grp.position.set(s.x, floorY + s.y, bed.sleepPos[2]);
        grp.rotation.order = 'YXZ';
        grp.rotation.set(0, bedYaw, 0);
        if (s.t >= 1) {
          releaseFurniture(s.claimedBed, cfg.id);
          s.claimedBed = null;
          s.currentTask = null;
        }
      }
    }
  });

  return (
    <group ref={groupRef} position={[cfg.startPos[0], floorY, cfg.startPos[1]]} rotation={[0, (index * 1.4) % (Math.PI * 2), 0]}>
      <PlayerCharacterModel
        motionRef={motionRef}
        yOffset={0}
        scale={cfg.scale}
        build={cfg.build || 1}
        shirtColor={cfg.shirt}
        pantsColor={cfg.pants}
        skinColor={cfg.skin}
        hairColor={cfg.hair}
        hairStyle={cfg.hairStyle || 'quiff'}
        glasses={cfg.glasses || 'none'}
        facialHair={cfg.facialHair || 'none'}
        lanyardColor={cfg.lanyard || null}
        gaitSpeed={cfg.speed / 1.45}
      />
    </group>
  );
}

/**
 * StudentNPCs
 * Renders autonomous students ONLY on active & adjacent floors for high browser FPS, updating playerTelemetry.npcs.
 */
export function StudentNPCs({ playerPosRef = null, activeFloorIdx = 0 }) {
  const allNpcPosRef = useRef(NPC_CONFIGS.map((c) => [c.startPos[0], c.startPos[1], c.floorIdx || 0]));
  playerTelemetry.npcs = allNpcPosRef.current;

  return (
    <group>
      {NPC_CONFIGS.map((cfg, idx) => {
        if (Math.abs((cfg.floorIdx || 0) - activeFloorIdx) > 1) return null;
        return (
          <AutonomousStudentNPC
            key={cfg.id}
            cfg={cfg}
            index={idx}
            playerPosRef={playerPosRef}
            allNpcPosRef={allNpcPosRef}
          />
        );
      })}
    </group>
  );
}
