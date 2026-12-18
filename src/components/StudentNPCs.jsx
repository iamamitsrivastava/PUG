import React, { useRef, useState, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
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
  npcChatBridge,
} from '../utils/worldSimulation';
import { speakStudentLine } from '../utils/hostelAudio';

const smoothstep = (t) => t * t * (3 - 2 * t);

function shortestAngleLerp(from, to, t) {
  let diff = to - from;
  while (diff < -Math.PI) diff += Math.PI * 2;
  while (diff > Math.PI) diff -= Math.PI * 2;
  return from + diff * t;
}

const STUDENT_NAMES = [
  'Aarav', 'Rohan', 'Kabir', 'Vikram', 'Aditya', 'Siddharth', 'Karan', 'Arjun', 'Dev', 'Nikhil',
  'Pranav', 'Ishaan', 'Yash', 'Manav', 'Harsh', 'Kunal', 'Varun', 'Rishabh', 'Ankit', 'Sahil',
];

const STUDENT_RANDOM_LINES = [
  'Hey! Did anyone remember to turn off the Room 112 fan?',
  'Mess dinner starts soon, are you coming downstairs?',
  'Careful on the West stairs, the cleaner just mopped there.',
  'Washroom is super clean today, right next to the staircase.',
  'Anyone got the notes from today’s morning lecture?',
  'Bro, keep the corridor door shut at night, mosquitoes get in!',
  'I was just looking for my hostel ID card—seen it near the table?',
  'Let’s catch up in the connecting corridor after lab!',
  'Lights in Wing B were flickering earlier, everything good here?',
  'Good evening! Heading to the study table or calling it a day?',
  'Water supply is back in the washroom taps now.',
  'Check out how tidy the parallel washroom cubicles look!',
];

const _talkCamDir = new THREE.Vector3();

const NPC_CONFIGS = [
  { id: 'npc-1', startSuiteIdx: 5, startZone: 'outer', startPos: [0.45, -2.0], shirt: '#1e3a5f', pants: '#cbd5e1', skin: '#d8a98a', hair: '#1a1715', scale: 0.91, speed: 1.36, floorIdx: 1 },
  { id: 'npc-2', startSuiteIdx: 5, startZone: 'inner', startPos: [0.45, 7.6], shirt: '#4a1c24', pants: '#475569', skin: '#c99372', hair: '#181412', scale: 0.94, speed: 1.40, floorIdx: 1 },
  { id: 'npc-3', startSuiteIdx: null, startZone: 'corridor', startPos: [-12.0, -6.0], shirt: '#274029', pants: '#d1c7b7', skin: '#dfb395', hair: '#2e2017', scale: 0.89, speed: 1.30, floorIdx: 1 },
  { id: 'npc-4', startSuiteIdx: null, startZone: 'corridor', startPos: [-4.5, -5.7], shirt: '#2d3138', pants: '#94a3b8', skin: '#b97e5c', hair: '#12100f', scale: 0.95, speed: 1.48, floorIdx: 1 },
  { id: 'npc-5', startSuiteIdx: null, startZone: 'corridor', startPos: [3.5, -6.2], shirt: '#312e59', pants: '#cbd5e1', skin: '#d6a485', hair: '#261b14', scale: 0.90, speed: 1.34, floorIdx: 1 },
  { id: 'npc-6', startSuiteIdx: null, startZone: 'corridor', startPos: [11.5, -5.8], shirt: '#1e4247', pants: '#64748b', skin: '#e0b79b', hair: '#3b281c', scale: 0.93, speed: 1.42, floorIdx: 1 },
  { id: 'npc-7', startSuiteIdx: null, startZone: 'corridor', startPos: [18.5, -6.1], shirt: '#3b2a1e', pants: '#9ca3af', skin: '#d29e7d', hair: '#1b1816', scale: 0.90, speed: 1.28, floorIdx: 1 },
  { id: 'npc-8', startSuiteIdx: null, startZone: 'corridor', startPos: [-19.0, -5.8], shirt: '#1f3b4d', pants: '#b8b2a6', skin: '#e2b89c', hair: '#2d1e15', scale: 0.93, speed: 1.35, floorIdx: 0 },
  { id: 'npc-9', startSuiteIdx: 12, startZone: 'corridor', startPos: [-7.5, -6.2], shirt: '#472836', pants: '#cbd5e1', skin: '#c78f6e', hair: '#151312', scale: 0.92, speed: 1.31, floorIdx: 1 },
  { id: 'npc-10', startSuiteIdx: 16, startZone: 'corridor', startPos: [7.5, -5.7], shirt: '#253342', pants: '#8e96a0', skin: '#daab8d', hair: '#2b1e16', scale: 0.88, speed: 1.37, floorIdx: 1 },
  { id: 'npc-11', startSuiteIdx: null, startZone: 'corridor', startPos: [30.0, 12.0], shirt: '#38422b', pants: '#a8b0ba', skin: '#d5a384', hair: '#1a1614', scale: 0.92, speed: 1.44, startWing: 'C', floorIdx: 0 },
  { id: 'npc-12', startSuiteIdx: null, startZone: 'corridor', startPos: [8.0, 37.4], shirt: '#3b243e', pants: '#cbd5e1', skin: '#cc9776', hair: '#211914', scale: 0.91, speed: 1.32, startWing: 'B', floorIdx: 1 },
  { id: 'npc-13', startSuiteIdx: null, startZone: 'corridor', startPos: [-10.0, 37.4], shirt: '#1d4ed8', pants: '#94a3b8', skin: '#d8a98a', hair: '#1b1816', scale: 0.93, speed: 1.38, startWing: 'B', floorIdx: 0 },
  { id: 'npc-14', startSuiteIdx: null, startZone: 'corridor', startPos: [30.0, 28.0], shirt: '#334155', pants: '#cbd5e1', skin: '#dfb395', hair: '#261b14', scale: 0.90, speed: 1.40, startWing: 'C', floorIdx: 0 },
  { id: 'npc-15', startSuiteIdx: null, startZone: 'corridor', startPos: [20.0, -6.0], shirt: '#1e3a5f', pants: '#cbd5e1', skin: '#d8a98a', hair: '#1a1715', scale: 0.92, speed: 1.38, startWing: 'A', floorIdx: 2 },
  { id: 'npc-16', startSuiteIdx: null, startZone: 'corridor', startPos: [30.0, 16.0], shirt: '#274029', pants: '#94a3b8', skin: '#c99372', hair: '#181412', scale: 0.91, speed: 1.40, startWing: 'C', floorIdx: 3 },
  { id: 'npc-17', startSuiteIdx: null, startZone: 'corridor', startPos: [-4.0, 37.4], shirt: '#4a1c24', pants: '#cbd5e1', skin: '#dfb395', hair: '#2e2017', scale: 0.93, speed: 1.34, startWing: 'B', floorIdx: 4 },
  { id: 'npc-18', startSuiteIdx: null, startZone: 'corridor', startPos: [14.0, -6.0], shirt: '#312e59', pants: '#64748b', skin: '#b97e5c', hair: '#12100f', scale: 0.90, speed: 1.42, startWing: 'A', floorIdx: 5 },
  { id: 'npc-19', startSuiteIdx: null, startZone: 'corridor', startPos: [30.0, 8.0], shirt: '#1e4247', pants: '#cbd5e1', skin: '#d6a485', hair: '#261b14', scale: 0.92, speed: 1.36, startWing: 'C', floorIdx: 6 },
  { id: 'npc-20', startSuiteIdx: null, startZone: 'corridor', startPos: [4.0, -6.0], shirt: '#3b243e', pants: '#94a3b8', skin: '#e0b79b', hair: '#1b1816', scale: 0.91, speed: 1.39, startWing: 'A', floorIdx: 7 },
];

/**
 * Autonomous Student NPC with full Hostel Rules:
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
  const { camera } = useThree();
  const [talkBubble, setTalkBubble] = useState(null);
  const talkStateRef = useRef({
    inFront: false,
    line: '',
    hideTimer: 0,
    cooldown: 0,
    lineIdx: index % STUDENT_RANDOM_LINES.length,
  });
  const studentName = STUDENT_NAMES[index % STUDENT_NAMES.length];
  const motionRef = useRef({
    isMoving: false,
    isRunning: false,
    isSitting: false,
    isSleeping: false,
    sleepStage: 0,
  });

  const triggerRandomTalk = (speakVoice = true) => {
    const ts = talkStateRef.current;
    ts.lineIdx = (ts.lineIdx + 1 + Math.floor(Math.random() * 5)) % STUDENT_RANDOM_LINES.length;
    const text = STUDENT_RANDOM_LINES[ts.lineIdx];
    ts.line = text;
    ts.hideTimer = 4.6;
    ts.cooldown = 7.5;
    setTalkBubble(text);
    if (speakVoice) speakStudentLine(text, index);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (
        playerTelemetry.isChatOpen ||
        playerTelemetry.isVendingOpen ||
        playerTelemetry.isCampusMapOpen ||
        e.target?.tagName === 'INPUT' ||
        e.target?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      if (e.code === 'KeyT' && talkStateRef.current.inFront) {
        e.preventDefault();
        const ts = talkStateRef.current;
        const opener =
          ts.line ||
          STUDENT_RANDOM_LINES[ts.lineIdx] ||
          `Hey! I'm ${studentName}. What's up?`;
        npcChatBridge.openChat({
          id: cfg.id,
          name: studentName,
          voiceIdx: index,
          floorIdx,
          shirt: cfg.shirt,
          initialLine: opener,
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cfg.id, cfg.shirt, floorIdx, index, studentName]);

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

    // Random Student Talk when Player stands in front of this NPC
    const ts = talkStateRef.current;
    if (ts.cooldown > 0) ts.cooldown -= dt;
    if (ts.hideTimer > 0) {
      ts.hideTimer -= dt;
      if (ts.hideTimer <= 0) {
        setTalkBubble(null);
      }
    }

    if (playerTelemetry.isChatOpen && npcChatBridge.activeNpc?.id === cfg.id && p) {
      const targetYaw = Math.atan2(p[0] - s.x, p[2] - s.z);
      s.yaw = shortestAngleLerp(s.yaw, targetYaw, Math.min(8 * dt, 1));
      grp.rotation.y = s.yaw;
      motionRef.current.isMoving = false;
      ts.inFront = true;
      return;
    }

    const canConverse = p && pSameFloor && !motionRef.current.isSleeping && !motionRef.current.isSitting;
    if (canConverse && pDistSq < 5.76 && pDistSq > 0.04) {
      const pDist = Math.sqrt(pDistSq);
      const toPlayerX = (p[0] - s.x) / pDist;
      const toPlayerZ = (p[2] - s.z) / pDist;
      const npcFwdX = Math.sin(s.yaw);
      const npcFwdZ = Math.cos(s.yaw);
      const inNpcFront = toPlayerX * npcFwdX + toPlayerZ * npcFwdZ > 0.15;

      camera.getWorldDirection(_talkCamDir);
      const hl = Math.hypot(_talkCamDir.x, _talkCamDir.z) || 1;
      const playerFacingNpc = ((-toPlayerX) * _talkCamDir.x + (-toPlayerZ) * _talkCamDir.z) / hl > 0.35;

      const facingEachOther = (inNpcFront && playerFacingNpc) || (pDist < 1.65 && playerFacingNpc);
      ts.inFront = facingEachOther;

      if (facingEachOther) {
        if (ts.cooldown <= 0 && ts.hideTimer <= 0) {
          triggerRandomTalk(true);
        }
        // Pause walking & turn toward player only while actively speaking so NPC never freezes indefinitely
        if (ts.hideTimer > 0) {
          const targetYaw = Math.atan2(p[0] - s.x, p[2] - s.z);
          s.yaw = shortestAngleLerp(s.yaw, targetYaw, Math.min(8 * dt, 1));
          grp.rotation.y = s.yaw;
          motionRef.current.isMoving = false;
          return;
        }
      }
    } else {
      if (ts.inFront) ts.inFront = false;
      if (pDistSq > 10.24 && ts.hideTimer > 0) {
        ts.hideTimer = 0;
        ts.cooldown = Math.min(ts.cooldown, 1.5);
        setTalkBubble(null);
      }
    }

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
        shirtColor={cfg.shirt}
        pantsColor={cfg.pants}
        skinColor={cfg.skin}
        hairColor={cfg.hair}
        gaitSpeed={cfg.speed / 1.45}
      />
      {talkBubble && (
        <Html position={[0, 1.88, 0]} center distanceFactor={5}>
          <div style={{
            background: 'rgba(15, 23, 42, 0.94)',
            color: '#f8fafc',
            padding: '7px 11px',
            borderRadius: '10px',
            fontSize: '11.5px',
            lineHeight: 1.35,
            maxWidth: '215px',
            border: '1px solid rgba(56, 189, 248, 0.50)',
            boxShadow: '0 8px 22px rgba(0,0,0,0.45)',
            pointerEvents: 'none',
          }}>
            <div style={{ fontWeight: 700, color: '#38bdf8', fontSize: '10.5px', marginBottom: '2px', display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
              <span>{studentName}</span>
              <span style={{ color: '#fbbf24' }}>[T] Chat</span>
            </div>
            <div>{talkBubble}</div>
          </div>
        </Html>
      )}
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
