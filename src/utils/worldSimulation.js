/**
 * Shared World Simulation Registry (7-Floor Hostel Architecture)
 * Unifies all 7 vertically stacked floors, each containing Wing A + Wing B + Connecting Section,
 * so BOTH the player and autonomous student NPCs share identical door/light/chair/bed/stair rules.
 */

export const FLOOR_HEIGHT = 3.4; // 3.0m clear room/corridor height + slab structure
export const NUM_FLOORS = 8; // Ground Floor (0, NO rooms) + Floors 1..7 (1st..7th Floors with rooms)

export const START_X = -24.0;
export const BAY_LEN = 4.8;
export const WING_A_Z = -6.0;
export const WING_B_Z = 37.4;
export const CONNECTOR_WEST_X = 28.6;
export const CONNECTOR_EAST_X = 31.4;
export const CONNECTOR_X = 30.0;

// Stairwell coordinates attached East of Connecting Corridor (X: 31.4..36.0, Z: 14.2..17.2)
export const STAIR_ENTRY_X = 31.4;
export const STAIR_MIN_Z = 14.2;
export const STAIR_MAX_Z = 17.2;
export const STAIR_MID_X = 35.1;
export const STAIR_FLIGHT1_Z = 14.94; // Left lane ascending +X
export const STAIR_FLIGHT2_Z = 16.46; // Right lane ascending -X

export function getFloorRooms(floorIndex) {
  // floorIndex 0 = Ground Floor (ZERO rooms: open pillared breezeways, washrooms & stairs)
  // floorIndex 1 = 1st Floor (Rooms D-101..122 & D-201..222, incl. Master 112/114)
  // floorIndex 2..7 = 2nd Floor .. 7th Floor (Rooms F2..F7)
  if (floorIndex === 0) {
    return {
      wingANorth: [],
      wingASouth: [],
      wingBNorth: [],
      wingBSouth: [],
    };
  }
  if (floorIndex === 1) {
    return {
      wingANorth: ['D-101', 'D-103', 'D-105', 'D-107', 'D-109', 'D-111', 'D-113', 'D-115', 'D-117', 'D-119', 'D-121'],
      wingASouth: ['D-102', 'D-104', 'D-106', 'D-108', 'D-110', 'D-112', 'D-114', 'D-116', 'D-118', 'D-120', 'D-122'],
      wingBNorth: ['D-201', 'D-203', 'D-205', 'D-207', 'D-209', 'D-211', 'D-213', 'D-215', 'D-217', 'D-219', 'D-221'],
      wingBSouth: ['D-202', 'D-204', 'D-206', 'D-208', 'D-210', 'D-212', 'D-214', 'D-216', 'D-218', 'D-220', 'D-222'],
    };
  }
  const makeSide = (prefix, odd) =>
    Array.from({ length: 11 }, (_, i) => `${prefix}${String(i * 2 + (odd ? 1 : 2)).padStart(2, '0')}`);
  return {
    wingANorth: makeSide(`F${floorIndex}-1`, true),
    wingASouth: makeSide(`F${floorIndex}-1`, false),
    wingBNorth: makeSide(`F${floorIndex}-2`, true),
    wingBSouth: makeSide(`F${floorIndex}-2`, false),
  };
}

// 1. Live Door Controllers: id -> { x, y, z, getIsOpen(), setOpen(bool) }
export const doorRegistry = new Map();

// 2. Live Room Light & Fan Controllers: roomId -> { x, y, z, halfW, halfL, getLight(), setLight(bool), toggleLight(), getFan(), setFan(bool) }
export const roomControlRegistry = new Map();

// 3. Per-chair pull-out offsets (keyed by `${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`)
export const chairPullMap = new Map();
export function setChairPullOffset(x, y, z, offset) {
  const key = `${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`;
  if (offset <= 0.001) {
    chairPullMap.delete(key);
  } else {
    chairPullMap.set(key, offset);
  }
}
export function getChairPullOffset(x, y, z) {
  return chairPullMap.get(`${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`) || 0;
}

// 4. Shared Occupancy Locks for Beds & Chairs
export const occupiedFurniture = new Map();
export function tryClaimFurniture(furnitureId, actorId) {
  const cur = occupiedFurniture.get(furnitureId);
  if (cur && cur !== actorId) return false;
  occupiedFurniture.set(furnitureId, actorId);
  return true;
}
export function releaseFurniture(furnitureId, actorId) {
  if (!furnitureId) return;
  if (occupiedFurniture.get(furnitureId) === actorId) {
    occupiedFurniture.delete(furnitureId);
  }
}
export function isFurnitureOccupied(furnitureId, excludeActorId = null) {
  const cur = occupiedFurniture.get(furnitureId);
  return Boolean(cur && cur !== excludeActorId);
}

// 5. Build Canonical 7-Floor Suite, Chair & Bed Registry
function buildWorldLayout() {
  const suites = [];
  const chairs = [];
  const beds = [];

  for (let floorIdx = 0; floorIdx < NUM_FLOORS; floorIdx++) {
    const floorY = floorIdx * FLOOR_HEIGHT;
    const rooms = getFloorRooms(floorIdx);

    // Master Suite D-112/114 sits on 1st Floor (floorIdx === 1, Y = 3.4m)
    if (floorIdx === 1) {
      const suite112OuterChairs = [
        { id: '112-side', seatPos: [-1.18, floorY + 0.44, -3.9], yaw: -Math.PI / 2, label: 'Study Chair' },
        { id: '112-table-1', seatPos: [1.22, floorY + 0.44, -0.7], yaw: Math.PI / 2, label: 'Table Chair' },
        { id: '112-table-2', seatPos: [1.22, floorY + 0.44, 0.0], yaw: Math.PI / 2, label: 'Table Chair' },
        { id: '112-table-3', seatPos: [1.22, floorY + 0.44, 0.7], yaw: Math.PI / 2, label: 'Table Chair' },
      ];
      const suite112OuterBeds = [
        { id: 'bed-112-1', sleepPos: [-1.15, floorY + 0.62, -2.8], aisleDir: 1, label: 'Bed 1' },
        { id: 'bed-112-2', sleepPos: [-1.15, floorY + 0.62, -1.3], aisleDir: 1, label: 'Bed 2' },
        { id: 'bed-112-3', sleepPos: [-1.15, floorY + 0.62, 0.4], aisleDir: 1, label: 'Bed 3' },
        { id: 'bed-112-4', sleepPos: [-1.15, floorY + 0.62, 1.9], aisleDir: 1, label: 'Bed 4' },
      ];
      const suite112InnerChairs = [
        { id: '114-side', seatPos: [-1.18, floorY + 0.44, 5.6], yaw: -Math.PI / 2, label: 'Study Chair' },
        { id: '114-table-1', seatPos: [1.22, floorY + 0.44, 8.3], yaw: Math.PI / 2, label: 'Table Chair' },
        { id: '114-table-2', seatPos: [1.22, floorY + 0.44, 9.0], yaw: Math.PI / 2, label: 'Table Chair' },
        { id: '114-table-3', seatPos: [1.22, floorY + 0.44, 9.7], yaw: Math.PI / 2, label: 'Table Chair' },
      ];
      const suite112InnerBeds = [
        { id: 'bed-114-1', sleepPos: [-1.15, floorY + 0.62, 6.9], aisleDir: 1, label: 'Bed 5' },
        { id: 'bed-114-2', sleepPos: [-1.15, floorY + 0.62, 8.1], aisleDir: 1, label: 'Bed 6' },
        { id: 'bed-114-3', sleepPos: [-1.15, floorY + 0.62, 9.6], aisleDir: 1, label: 'Bed 7' },
        { id: 'bed-114-4', sleepPos: [-1.15, floorY + 0.62, 10.8], aisleDir: 1, label: 'Bed 8' },
      ];

      chairs.push(...suite112OuterChairs, ...suite112InnerChairs);
      beds.push(...suite112OuterBeds, ...suite112InnerBeds);

      suites.push({
        suiteId: 'D-112',
        floorIdx,
        floorY,
        wing: 'A',
        corridorZ: WING_A_Z,
        corridorDoor: { id: 'door-D-112', x: 0.35, y: floorY, z: -4.5, side: 'south' },
        innerDoor: { id: 'door-D-112-inner', x: 1.4, y: floorY, z: 4.5 },
        outerRoom: {
          roomId: 'room-112',
          aislePoints: [{ x: 0.35, z: -3.5 }, { x: 0.45, z: 0.0 }, { x: 0.55, z: 3.6 }],
          switchSpot: { x: 0.4, z: 3.9 },
          beds: suite112OuterBeds,
          chairs: suite112OuterChairs,
        },
        innerRoom: {
          roomId: 'room-114',
          aislePoints: [{ x: 0.85, z: 5.4 }, { x: 0.45, z: 9.0 }, { x: 0.45, z: 12.0 }],
          switchSpot: { x: 0.4, z: 5.1 },
          beds: suite112InnerBeds,
          chairs: suite112InnerChairs,
        },
      });
    }

    const addReplicatedSuite = (roomNum, wing, corridorZ, bayX, bayZ, rotY) => {
      const dir = rotY === 0 ? 1 : -1;
      const toWorld = (bx, bz) => [bayX + dir * bx, bayZ + dir * bz];
      const yawToWorld = (ly) => (rotY === 0 ? ly : ly + Math.PI);
      const aisleDir = dir;

      const outerChairDefs = [
        { key: 'outer-side', bx: -1.18, bz: -0.8, yaw: -Math.PI / 2 },
        { key: 'outer-t1', bx: 1.22, bz: -3.8, yaw: Math.PI / 2 },
        { key: 'outer-t2', bx: 1.22, bz: -4.5, yaw: Math.PI / 2 },
        { key: 'outer-t3', bx: 1.22, bz: -5.2, yaw: Math.PI / 2 },
      ];
      const outerBedBzs = [-1.9, -3.4, -5.1, -6.6];

      const innerChairDefs = [
        { key: 'inner-side', bx: -1.18, bz: -10.1, yaw: -Math.PI / 2 },
        { key: 'inner-t1', bx: 1.22, bz: -12.8, yaw: Math.PI / 2 },
        { key: 'inner-t2', bx: 1.22, bz: -13.5, yaw: Math.PI / 2 },
        { key: 'inner-t3', bx: 1.22, bz: -14.2, yaw: Math.PI / 2 },
      ];
      const innerBedBzs = [-11.4, -12.6, -14.1, -15.3];

      const outerChairs = outerChairDefs.map((c) => {
        const [wx, wz] = toWorld(c.bx, c.bz);
        return { id: `${roomNum}-${c.key}`, seatPos: [wx, floorY + 0.44, wz], yaw: yawToWorld(c.yaw), label: 'Chair' };
      });
      const outerBeds = outerBedBzs.map((bz, bi) => {
        const [wx, wz] = toWorld(-1.15, bz);
        return { id: `${roomNum}-outer-bed-${bi}`, sleepPos: [wx, floorY + 0.62, wz], aisleDir, label: 'Bed' };
      });
      const innerChairs = innerChairDefs.map((c) => {
        const [wx, wz] = toWorld(c.bx, c.bz);
        return { id: `${roomNum}-${c.key}`, seatPos: [wx, floorY + 0.44, wz], yaw: yawToWorld(c.yaw), label: 'Chair' };
      });
      const innerBeds = innerBedBzs.map((bz, bi) => {
        const [wx, wz] = toWorld(-1.15, bz);
        return { id: `${roomNum}-inner-bed-${bi}`, sleepPos: [wx, floorY + 0.62, wz], aisleDir, label: 'Bed' };
      });

      chairs.push(...outerChairs, ...innerChairs);
      beds.push(...outerBeds, ...innerBeds);

      const [cdx, cdz] = toWorld(0.35, 0);
      const [idx, idz] = toWorld(1.1, -9.0);
      const [oa1x, oa1z] = toWorld(0.35, -1.2);
      const [oa2x, oa2z] = toWorld(0.45, -4.5);
      const [oa3x, oa3z] = toWorld(0.75, -8.0);
      const [oswx, oswz] = toWorld(0.2, -8.4);

      const [ia1x, ia1z] = toWorld(0.75, -10.0);
      const [ia2x, ia2z] = toWorld(0.45, -13.5);
      const [ia3x, ia3z] = toWorld(0.45, -16.5);
      const [iswx, iswz] = toWorld(0.2, -9.6);

      suites.push({
        suiteId: roomNum,
        floorIdx,
        floorY,
        wing,
        corridorZ,
        corridorDoor: { id: `door-${roomNum}`, x: cdx, y: floorY, z: cdz, side: rotY === 0 ? 'north' : 'south' },
        innerDoor: { id: `door-${roomNum}-inner`, x: idx, y: floorY, z: idz },
        outerRoom: {
          roomId: `${roomNum}-outer`,
          aislePoints: [{ x: oa1x, z: oa1z }, { x: oa2x, z: oa2z }, { x: oa3x, z: oa3z }],
          switchSpot: { x: oswx, z: oswz },
          beds: outerBeds,
          chairs: outerChairs,
        },
        innerRoom: {
          roomId: `${roomNum}-inner`,
          aislePoints: [{ x: ia1x, z: ia1z }, { x: ia2x, z: ia2z }, { x: ia3x, z: ia3z }],
          switchSpot: { x: iswx, z: iswz },
          beds: innerBeds,
          chairs: innerChairs,
        },
      });
    };

    rooms.wingANorth.forEach((rm, idx) => {
      addReplicatedSuite(rm, 'A', WING_A_Z, START_X + idx * BAY_LEN, WING_A_Z - 1.4, 0);
    });
    rooms.wingASouth.forEach((rm, idx) => {
      if (floorIdx === 1 && rm === 'D-112') return;
      addReplicatedSuite(rm, 'A', WING_A_Z, START_X + idx * BAY_LEN, WING_A_Z + 1.4, Math.PI);
    });
    rooms.wingBNorth.forEach((rm, idx) => {
      addReplicatedSuite(rm, 'B', WING_B_Z, START_X + idx * BAY_LEN, WING_B_Z - 1.4, 0);
    });
    rooms.wingBSouth.forEach((rm, idx) => {
      addReplicatedSuite(rm, 'B', WING_B_Z, START_X + idx * BAY_LEN, WING_B_Z + 1.4, Math.PI);
    });
  }

  return { SUITES: suites, CHAIRS: chairs, BEDS: beds };
}

export const { SUITES, CHAIRS, BEDS } = buildWorldLayout();

/**
 * Find the room controller containing world (px, py, pz) so [L] toggles the exact room on the player's current floor!
 */
export function toggleLightAtPosition(px, py, pz) {
  let best = null;
  let bestDist = Infinity;
  for (const ctrl of roomControlRegistry.values()) {
    if (Math.abs(py - ctrl.y) > 2.4) continue;
    if (Math.abs(px - ctrl.x) <= ctrl.halfW && Math.abs(pz - ctrl.z) <= ctrl.halfL) {
      ctrl.toggleLight();
      return true;
    }
    const d = Math.hypot(px - ctrl.x, pz - ctrl.z);
    if (d < bestDist) {
      bestDist = d;
      best = ctrl;
    }
  }
  if (best && bestDist < 8) {
    best.toggleLight();
    return true;
  }
  return false;
}

// 6. Mutable zero-re-render telemetry shared with the adaptive Minimap HUD
export const playerTelemetry = {
  x: 0,
  y: FLOOR_HEIGHT + 0.85,
  z: 0,
  yaw: 0,
  floorIdx: 1,
  npcs: [], // Array of [x, z, floorIdx] updated by StudentNPCs
  isChatOpen: false,
  chatTargetNpc: null,
  isVendingOpen: false,
  isCampusMapOpen: false,
};

/**
 * Shared Vending Machine State Bridge connecting 3D "Crazzy" Machines to VendingMachineModal UI
 */
export const vendingBridge = {
  activeMachine: null,
  walletBalance: 500,
  purchasedItems: [],
  listeners: new Set(),
  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  },
  _emit() {
    const snap = {
      activeMachine: this.activeMachine,
      walletBalance: this.walletBalance,
      purchasedItems: [...this.purchasedItems],
    };
    this.listeners.forEach((fn) => fn(snap));
  },
  openVending(machineMeta) {
    this.activeMachine = machineMeta;
    playerTelemetry.isVendingOpen = true;
    if (typeof document !== 'undefined' && document.pointerLockElement) {
      try {
        document.exitPointerLock();
      } catch (_) {}
    }
    this._emit();
  },
  closeVending() {
    this.activeMachine = null;
    playerTelemetry.isVendingOpen = false;
    this._emit();
  },
  recordPurchase(item) {
    if (this.walletBalance < item.price) return false;
    this.walletBalance -= item.price;
    this.purchasedItems.unshift({
      ...item,
      orderedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
    if (this.purchasedItems.length > 24) this.purchasedItems.length = 24;
    this._emit();
    return true;
  },
  topUpWallet(amount = 200) {
    this.walletBalance += amount;
    this._emit();
  },
};

/**
 * React-external bridge so in-canvas NPCs trigger the DOM StudentChatModal cleanly.
 */
export const npcChatBridge = {
  activeNpc: null,
  listeners: new Set(),
  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  },
  _emit() {
    this.listeners.forEach((fn) => fn(this.activeNpc));
  },
  openChat() {
    // NPC speaking/chat disabled
    this.activeNpc = null;
    playerTelemetry.isChatOpen = false;
  },
  closeChat() {
    this.activeNpc = null;
    playerTelemetry.isChatOpen = false;
    this._emit();
  },
};

/**
 * Shared 8-Floor Elevator / Lift Bridge connecting HostelElevator (3D physics),
 * ThirdPersonPlayer (smooth cabin ride + 0/G, 1..7 hotkeys), and ElevatorPanelModal UI.
 */
export const elevatorBridge = {
  phase: 'idle', // 'idle' | 'closing' | 'moving' | 'opening'
  currentFloor: 1,
  targetFloor: 1,
  cabinY: FLOOR_HEIGHT,
  doorProgress: 0, // 0 = closed, 1 = open
  isPlayerInside: false,
  nearOutsideFloor: null, // floorIdx when standing in front of lift outside
  panelOpen: false,
  listeners: new Set(),
  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  },
  emit() {
    const snap = {
      phase: this.phase,
      currentFloor: this.currentFloor,
      targetFloor: this.targetFloor,
      cabinY: this.cabinY,
      doorProgress: this.doorProgress,
      isPlayerInside: this.isPlayerInside,
      nearOutsideFloor: this.nearOutsideFloor,
      panelOpen: this.panelOpen,
    };
    this.listeners.forEach((fn) => fn(snap));
  },
  setPlayerInside(inside) {
    if (this.isPlayerInside !== inside) {
      this.isPlayerInside = inside;
      if (!inside) {
        this.panelOpen = false;
      }
      this.emit();
    }
  },
  setNearOutsideFloor(floorIdx) {
    if (this.nearOutsideFloor !== floorIdx) {
      this.nearOutsideFloor = floorIdx;
      this.emit();
    }
  },
  setPanelOpen(open) {
    const next = Boolean(open);
    if (this.panelOpen !== next) {
      this.panelOpen = next;
      if (next && typeof document !== 'undefined' && document.pointerLockElement) {
        try {
          document.exitPointerLock();
        } catch (_) {}
      }
      this.emit();
    }
  },
  callToFloor(floorIdx) {
    const clamped = Math.max(0, Math.min(NUM_FLOORS - 1, floorIdx));
    this.targetFloor = clamped;
    if (Math.abs(this.cabinY - clamped * FLOOR_HEIGHT) < 0.05 && this.phase === 'idle') {
      this.phase = this.doorProgress > 0.8 ? 'closing' : 'opening';
    } else if (this.doorProgress > 0.02) {
      this.phase = 'closing';
    } else {
      this.phase = 'moving';
    }
    this.emit();
  },
  requestFloor(floorIdx) {
    const clamped = Math.max(0, Math.min(NUM_FLOORS - 1, floorIdx));
    this.targetFloor = clamped;
    if (Math.abs(this.cabinY - clamped * FLOOR_HEIGHT) < 0.05) {
      this.phase = 'opening';
    } else if (this.doorProgress > 0.02) {
      this.phase = 'closing';
    } else {
      this.phase = 'moving';
    }
    this.panelOpen = false;
    this.emit();
  },
};

/**
 * Determine whether the player is currently inside a Suite Room (Outer/Inner),
 * a Wing/Connecting Corridor, or one of the 3 7-floor Stairwells.
 */
export function detectPlayerZone(x, y, z) {
  const floorIdx = Math.max(0, Math.min(NUM_FLOORS - 1, Math.floor(Math.max(0, y - 0.2) / FLOOR_HEIGHT)));
  const rooms = getFloorRooms(floorIdx);

  // 1. Check Stairwells, Lift Shaft, Outdoor Campus & West End Lobbies (Wing A + Parallel Wing B)
  if (floorIdx === 0 && x > 31.55) {
    return { mode: 'corridor', zoneType: 'corridor', label: 'AZAD CAMPUS', wing: 'CAMPUS', floorIdx: 0 };
  }
  if (x >= 26.25 && x <= 28.60 && z >= 14.50 && z <= 16.90) {
    return { mode: 'corridor', zoneType: 'lift', label: 'HOSTEL LIFT', wing: 'LIFT', floorIdx };
  }
  if (x >= 28.55 && x <= 31.45 && z <= -7.35 && z >= -12.1) {
    return { mode: 'corridor', zoneType: 'stairwell', label: 'NORTH STAIRS', wing: 'STAIR_NORTH', floorIdx };
  }
  if (x >= 28.55 && x <= 31.45 && z >= 38.75 && z <= 43.5) {
    return { mode: 'corridor', zoneType: 'stairwell', label: 'SOUTH STAIRS', wing: 'STAIR_SOUTH', floorIdx };
  }
  // Wing A West Lobby / Washroom / Stairs
  if (x < -25.8 && z >= -15.6 && z <= 5.2) {
    if (z >= 0.05 && z <= 4.95 && x >= -34.3 && x <= -30.60) {
      return { mode: 'corridor', zoneType: 'stairwell', label: 'WEST STAIRS A', wing: 'STAIR_WEST', floorIdx };
    }
    if (x >= -30.60 && z >= -4.45 && z <= 4.15) {
      return { mode: 'corridor', zoneType: 'corridor', label: 'WASHROOM (WING A)', wing: 'WEST_LOBBY', floorIdx };
    }
    return { mode: 'corridor', zoneType: 'corridor', label: 'WEST LOBBY A', wing: 'WEST_LOBBY', floorIdx };
  }
  // Parallel Wing B West Lobby / Washroom / Stairs (shifted +43.40 along Z)
  if (x < -25.8 && z >= 27.8 && z <= 48.6) {
    const lz = z - 43.40;
    if (lz >= 0.05 && lz <= 4.95 && x >= -34.3 && x <= -30.60) {
      return { mode: 'corridor', zoneType: 'stairwell', label: 'WEST STAIRS B', wing: 'STAIR_WEST_B', floorIdx };
    }
    if (x >= -30.60 && lz >= -4.45 && lz <= 4.15) {
      return { mode: 'corridor', zoneType: 'corridor', label: 'WASHROOM (WING B)', wing: 'WEST_LOBBY_B', floorIdx };
    }
    return { mode: 'corridor', zoneType: 'corridor', label: 'WEST LOBBY B', wing: 'WEST_LOBBY_B', floorIdx };
  }

  // 2. Check Master Suite Room 112 & 114 (1st Floor, floorIdx === 1)
  if (floorIdx === 1 && x >= -2.35 && x <= 2.35 && z >= -4.55 && z <= 13.55) {
    const isInner = z > 4.50;
    return {
      mode: 'room',
      zoneType: 'room',
      floorIdx,
      wing: 'A',
      suiteId: 'D-112',
      roomLabel: isInner ? 'ROOM 114' : 'ROOM 112',
      subZone: isInner ? 'Inner Suite' : 'Outer Suite',
      bayX: 0,
      bayOriginZ: -4.5,
      bayRotY: Math.PI,
      isInner,
    };
  }

  // 3. Check all Replicated Wing A / Wing B Suites (Floors 1..7 only; Ground Floor has NO rooms)
  if (floorIdx >= 1 && x >= -26.4 && x <= 26.4) {
    const bayIdx = Math.max(0, Math.min(10, Math.round((x - START_X) / BAY_LEN)));
    const bayX = START_X + bayIdx * BAY_LEN;
    if (Math.abs(x - bayX) <= 2.35) {
      if (z <= WING_A_Z - 1.38 && z >= WING_A_Z - 19.5) {
        const suiteId = rooms.wingANorth[bayIdx];
        const isInner = z <= WING_A_Z - 1.4 - 9.0;
        return {
          mode: 'room', zoneType: 'room', floorIdx, wing: 'A', suiteId,
          roomLabel: suiteId, subZone: isInner ? 'Inner Room' : 'Outer Room',
          bayX, bayOriginZ: WING_A_Z - 1.4, bayRotY: 0, isInner,
        };
      }
      if (z >= WING_A_Z + 1.38 && z <= WING_A_Z + 19.5) {
        const suiteId = rooms.wingASouth[bayIdx];
        const isInner = z >= WING_A_Z + 1.4 + 9.0;
        return {
          mode: 'room', zoneType: 'room', floorIdx, wing: 'A', suiteId,
          roomLabel: suiteId, subZone: isInner ? 'Inner Room' : 'Outer Room',
          bayX, bayOriginZ: WING_A_Z + 1.4, bayRotY: Math.PI, isInner,
        };
      }
      if (z <= WING_B_Z - 1.38 && z >= WING_B_Z - 19.5) {
        const suiteId = rooms.wingBNorth[bayIdx];
        const isInner = z <= WING_B_Z - 1.4 - 9.0;
        return {
          mode: 'room', zoneType: 'room', floorIdx, wing: 'B', suiteId,
          roomLabel: suiteId, subZone: isInner ? 'Inner Room' : 'Outer Room',
          bayX, bayOriginZ: WING_B_Z - 1.4, bayRotY: 0, isInner,
        };
      }
      if (z >= WING_B_Z + 1.38 && z <= WING_B_Z + 19.5) {
        const suiteId = rooms.wingBSouth[bayIdx];
        const isInner = z >= WING_B_Z + 1.4 + 9.0;
        return {
          mode: 'room', zoneType: 'room', floorIdx, wing: 'B', suiteId,
          roomLabel: suiteId, subZone: isInner ? 'Inner Room' : 'Outer Room',
          bayX, bayOriginZ: WING_B_Z + 1.4, bayRotY: Math.PI, isInner,
        };
      }
    }
  }

  // 4. Corridors & Connecting Section
  if (x >= 28.55) {
    return { mode: 'corridor', zoneType: 'corridor', label: 'EAST PASSAGE', wing: 'C', floorIdx };
  }
  if (z < 15.7) {
    return { mode: 'corridor', zoneType: 'corridor', label: 'WING A CORRIDOR', wing: 'A', floorIdx };
  }
  return { mode: 'corridor', zoneType: 'corridor', label: 'WING B CORRIDOR', wing: 'B', floorIdx };
}

/**
 * Shared Mobile & Touch Controls State (virtual analog joystick + action triggers + context hints)
 */
export function isTouchOrCompactViewport() {
  if (typeof window === 'undefined') return false;
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const hasTouch = 'ontouchstart' in window || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
  return coarse || hasTouch || window.innerWidth <= 920;
}

export const mobileControls = {
  joyX: 0, // -1 left .. +1 right
  joyY: 0, // -1 backward .. +1 forward
  joyMag: 0,
  sprintLock: false,
  jumpQueued: false,
  crouchToggle: false,
  touchModeEnabled: null, // null = auto detect, true/false = manual override
  nearChair: false,
  isSitting: false,
  nearBed: false,
  isSleeping: false,
  listeners: new Set(),
  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  },
  _emit() {
    const snap = {
      sprintLock: this.sprintLock,
      crouchToggle: this.crouchToggle,
      touchModeEnabled: this.touchModeEnabled,
      nearChair: this.nearChair,
      isSitting: this.isSitting,
      nearBed: this.nearBed,
      isSleeping: this.isSleeping,
    };
    this.listeners.forEach((fn) => fn(snap));
  },
  setJoystick(x, y) {
    this.joyX = x;
    this.joyY = y;
    this.joyMag = Math.min(1, Math.hypot(x, y));
  },
  toggleSprintLock() {
    this.sprintLock = !this.sprintLock;
    this._emit();
  },
  toggleCrouch() {
    this.crouchToggle = !this.crouchToggle;
    this._emit();
  },
  setTouchMode(enabled) {
    this.touchModeEnabled = enabled;
    this._emit();
  },
  triggerJump() {
    this.jumpQueued = true;
  },
  setContextFlags({ nearChair, isSitting, nearBed, isSleeping }) {
    if (
      this.nearChair !== nearChair ||
      this.isSitting !== isSitting ||
      this.nearBed !== nearBed ||
      this.isSleeping !== isSleeping
    ) {
      this.nearChair = nearChair;
      this.isSitting = isSitting;
      this.nearBed = nearBed;
      this.isSleeping = isSleeping;
      this._emit();
    }
  },
};

export function dispatchGameKey(code) {
  if (typeof window === 'undefined') return;
  try {
    const downEvt = new KeyboardEvent('keydown', { code, key: code, bubbles: true, cancelable: true });
    window.dispatchEvent(downEvt);
    setTimeout(() => {
      const upEvt = new KeyboardEvent('keyup', { code, key: code, bubbles: true, cancelable: true });
      window.dispatchEvent(upEvt);
    }, 60);
  } catch (_) {}
}
