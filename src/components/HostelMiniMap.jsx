import React, { useEffect, useRef, useState } from 'react';
import {
  START_X,
  BAY_LEN,
  WING_A_Z,
  WING_B_Z,
  playerTelemetry,
  detectPlayerZone,
  doorRegistry,
  roomControlRegistry,
  getFloorRooms,
  mobileControls,
  isTouchOrCompactViewport,
} from '../utils/worldSimulation';

/**
 * Draw a compact directional player arrow with subtle FOV cone
 */
function drawPlayerMarker(ctx, px, py, headingRad) {
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(headingRad);

  // Subtle view cone
  const fovGrad = ctx.createRadialGradient(0, 0, 2, 0, -14, 24);
  fovGrad.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
  fovGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = fovGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 24, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
  ctx.closePath();
  ctx.fill();

  // Outer glow
  ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.beginPath();
  ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
  ctx.fill();

  // Crisp chevron arrow pointing forward (-Y in canvas space)
  ctx.fillStyle = '#38bdf8';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -6.5);
  ctx.lineTo(4.8, 4.5);
  ctx.lineTo(0, 2.2);
  ctx.lineTo(-4.8, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/**
 * Render detailed architectural 2-Room Suite Map when player is inside ANY room
 * Bay local coords: x in [-2.25, +2.25], z in [0 (corridor door), -18.0 (inner back window)]
 */
function drawRoomBlueprint(ctx, w, h, zone) {
  const { bayX, bayOriginZ, bayRotY, suiteId, floorIdx } = zone;

  // Map bay-local [-2.25..+2.25] x [-18..0] nicely centered with padding
  const padX = 24;
  const padTop = 16;
  const padBot = 20;
  const suiteW = 4.5;
  const suiteL = 18.0;
  const scale = Math.min((w - padX * 2) / suiteW, (h - padTop - padBot) / suiteL);
  const drawW = suiteW * scale;
  const drawL = suiteL * scale;
  const ox = (w - drawW) / 2;
  const oy = padTop + (h - padTop - padBot - drawL) / 2;

  // Local (lx in [-2.25, 2.25], lz in [-18, 0]) -> Canvas (cx, cy)
  // Top = inner back window (lz = -18), Bottom = corridor entrance (lz = 0)
  const toCanvas = (lx, lz) => [
    ox + (lx + 2.25) * scale,
    oy + (lz + 18.0) * scale,
  ];
  const rectLocal = (lx, lz, lw, ll) => {
    const [cx, cy] = toCanvas(lx - lw / 2, lz - ll / 2);
    return [cx, cy, lw * scale, ll * scale];
  };

  // World -> bay local inverse transform
  const cosR = Math.cos(-bayRotY);
  const sinR = Math.sin(-bayRotY);
  const worldToLocal = (wx, wz) => {
    const dx = wx - bayX;
    const dz = wz - bayOriginZ;
    return [dx * cosR - dz * sinR, dx * sinR + dz * cosR];
  };

  // Room lights state
  const outerCtrl = roomControlRegistry.get(suiteId === 'D-112' ? 'room-112' : `${suiteId}-outer`);
  const innerCtrl = roomControlRegistry.get(suiteId === 'D-112' ? 'room-114' : `${suiteId}-inner`);
  const outerLit = outerCtrl ? outerCtrl.getLight() : true;
  const innerLit = innerCtrl ? innerCtrl.getLight() : true;

  // Inner room floor (z: -18..-9)
  ctx.fillStyle = innerLit ? 'rgba(30, 58, 82, 0.72)' : 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(...rectLocal(0, -13.5, 4.5, 9.0));
  // Outer room floor (z: -9..0)
  ctx.fillStyle = outerLit ? 'rgba(30, 58, 82, 0.72)' : 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(...rectLocal(0, -4.5, 4.5, 9.0));

  // Corridor threshold outside door
  ctx.fillStyle = 'rgba(100, 116, 139, 0.25)';
  ctx.fillRect(ox - 10, oy + drawL, drawW + 20, 14);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
  ctx.font = '600 8px ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('CORRIDOR', ox + drawW / 2, oy + drawL + 10);

  // Furniture inside both rooms (identical canonical coordinates)
  // Beds (left wall x = -1.15)
  const beds = [
    [-1.15, -1.9], [-1.15, -3.4], [-1.15, -5.1], [-1.15, -6.6],
    [-1.15, -11.4], [-1.15, -12.6], [-1.15, -14.1], [-1.15, -15.3],
  ];
  beds.forEach(([bx, bz]) => {
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(...rectLocal(bx, bz, 1.95, 0.88));
    // White pillow at wall end (-X)
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(...rectLocal(bx - 0.72, bz, 0.34, 0.60));
  });

  // Cupboards (mint green along right wall x = +1.88)
  const cupboards = [
    [1.88, -1.4, 0.65, 0.95], [1.88, -2.4, 0.65, 0.95],
    [1.88, -6.6, 0.65, 0.95], [1.88, -7.6, 0.65, 0.95],
    [1.88, -11.3, 0.65, 1.05], [1.88, -15.7, 0.65, 1.05],
  ];
  ctx.fillStyle = '#34d399';
  cupboards.forEach(([cx, cz, cw, cl]) => {
    ctx.fillRect(...rectLocal(cx, cz, cw, cl));
  });

  // Desks (right long desks + left side desks)
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(...rectLocal(1.88, -4.5, 0.60, 3.0));
  ctx.fillRect(...rectLocal(1.88, -13.5, 0.60, 3.0));
  ctx.fillRect(...rectLocal(-1.75, -0.8, 0.62, 1.1));
  ctx.fillRect(...rectLocal(-1.75, -10.1, 0.62, 1.4));

  // Chairs
  const chairs = [
    [-1.18, -0.8, '#eab308'], [1.22, -3.8, '#eab308'], [1.22, -4.5, '#22c55e'], [1.22, -5.2, '#eab308'],
    [-1.18, -10.1, '#22c55e'], [1.22, -12.8, '#22c55e'], [1.22, -13.5, '#eab308'], [1.22, -14.2, '#22c55e'],
  ];
  chairs.forEach(([chx, chz, col]) => {
    ctx.fillStyle = col;
    ctx.fillRect(...rectLocal(chx, chz, 0.42, 0.42));
  });

  // Real-time Mirrors along left wall
  ctx.fillStyle = '#67e8f9';
  [-4.25, -7.65, -13.35, -16.25].forEach((mz) => {
    ctx.fillRect(...rectLocal(-2.22, mz, 0.08, 0.65));
  });

  // Suite Perimeter Walls & Dividing Wall
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.strokeRect(ox, oy, drawW, drawL);

  // Back Window (z = -18)
  const [wx1, wy1] = toCanvas(-0.69, -18.0);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(wx1, wy1 - 2, 1.38 * scale, 4);

  // Dividing Wall at z = -9.0 (with inner door gap at x = +1.1)
  const [dlx, dly] = toCanvas(-2.25, -9.0);
  const [dgx1] = toCanvas(0.55, -9.0);
  const [dgx2] = toCanvas(1.65, -9.0);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(dlx, dly);
  ctx.lineTo(dgx1, dly);
  ctx.moveTo(dgx2, dly);
  ctx.lineTo(ox + drawW, dly);
  ctx.stroke();

  // Inner Door Indicator (Open green vs Closed amber)
  const innerDoorCtrl = doorRegistry.get(`door-${suiteId}-inner`);
  const innerOpen = innerDoorCtrl ? innerDoorCtrl.getIsOpen() : false;
  ctx.strokeStyle = innerOpen ? '#4ade80' : '#fbbf24';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(dgx1, dly);
  if (innerOpen) ctx.lineTo(dgx1 + 3, dly - 9);
  else ctx.lineTo(dgx2, dly);
  ctx.stroke();

  // Corridor Entry Door (at z = 0, x = +0.35, width 1.0m)
  const corrDoorCtrl = doorRegistry.get(`door-${suiteId}`);
  const corrOpen = corrDoorCtrl ? corrDoorCtrl.getIsOpen() : false;
  const [cdx1, cdy] = toCanvas(-0.15, 0);
  const [cdx2] = toCanvas(0.85, 0);
  // Punch doorway gap in perimeter stroke
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(cdx1, cdy - 2, cdx2 - cdx1, 4);
  ctx.strokeStyle = corrOpen ? '#4ade80' : '#fbbf24';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cdx1, cdy);
  if (corrOpen) ctx.lineTo(cdx1, cdy - 9);
  else ctx.lineTo(cdx2, cdy);
  ctx.stroke();

  // Subtle Room Zone Labels
  ctx.fillStyle = 'rgba(226, 232, 240, 0.35)';
  ctx.font = '700 9px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('INNER', ox + drawW / 2, oy + drawL * 0.25);
  ctx.fillText('OUTER', ox + drawW / 2, oy + drawL * 0.75);

  // NPCs inside this suite
  for (const n of playerTelemetry.npcs) {
    if (Math.abs((n[2] || 0) - floorIdx) > 0) continue;
    const [nlx, nlz] = worldToLocal(n[0], n[1]);
    if (Math.abs(nlx) <= 2.35 && nlz >= -18.2 && nlz <= 0.4) {
      const [nx, ny] = toCanvas(nlx, nlz);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(nx, ny, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Player Live Marker inside Suite
  const [plx, plz] = worldToLocal(playerTelemetry.x, playerTelemetry.z);
  const [px, py] = toCanvas(plx, plz);
  // Forward direction in Three.js is (-sin(yaw), -cos(yaw)) relative to camera; transform into suite local frame
  const fwX = -Math.sin(playerTelemetry.yaw);
  const fwZ = -Math.cos(playerTelemetry.yaw);
  const flX = fwX * cosR - fwZ * sinR;
  const flZ = fwX * sinR + fwZ * cosR;
  const canvasAngle = Math.atan2(flX, -flZ);
  drawPlayerMarker(ctx, px, py, canvasAngle);
}

/**
 * Render Full Floor Architectural Radar when player is in Corridors or Stairwells
 * Shows Wing A (top), Wing B (bottom), Connecting Corridor (right), + all 3 7-Floor Stairwells!
 */
function drawFloorBlueprint(ctx, w, h, zone) {
  const { floorIdx } = zone;
  const floorRooms = getFloorRooms(floorIdx);

  // Building footprint bounds: X in [-35.8, +35.0] (includes West Lobby + Staircase), Z in [-26.5, +58.0]
  const pad = 11;
  const worldMinX = -35.8;
  const worldMaxX = 35.0;
  const worldMinZ = -26.5;
  const worldMaxZ = 58.0;
  const spanX = worldMaxX - worldMinX;
  const spanZ = worldMaxZ - worldMinZ;
  const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
  const drawW = spanX * scale;
  const drawH = spanZ * scale;
  const ox = (w - drawW) / 2;
  const oy = (h - drawH) / 2;

  const toCanvas = (wx, wz) => [
    ox + (wx - worldMinX) * scale,
    oy + (wz - worldMinZ) * scale,
  ];
  const fillWorldRect = (x0, z0, x1, z1) => {
    const [cx, cy] = toCanvas(x0, z0);
    ctx.fillRect(cx, cy, (x1 - x0) * scale, (z1 - z0) * scale);
  };
  const strokeWorldRect = (x0, z0, x1, z1) => {
    const [cx, cy] = toCanvas(x0, z0);
    ctx.strokeRect(cx, cy, (x1 - x0) * scale, (z1 - z0) * scale);
  };

  // Draw Suites on North & South sides of Wing A & Wing B
  const drawWingSuites = (roomList, corridorEdgeZ, depthDir) => {
    roomList.forEach((rm, idx) => {
      const cx = START_X + idx * BAY_LEN;
      const x0 = cx - 2.25;
      const x1 = cx + 2.25;
      const z0 = depthDir < 0 ? corridorEdgeZ - 18.0 : corridorEdgeZ;
      const z1 = depthDir < 0 ? corridorEdgeZ : corridorEdgeZ + 18.0;

      ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
      fillWorldRect(x0, z0, x1, z1);
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
      ctx.lineWidth = 0.8;
      strokeWorldRect(x0, z0, x1, z1);

      // Door status dot along corridor wall
      const door = doorRegistry.get(`door-${rm}`);
      const isOpen = door ? door.getIsOpen() : false;
      const [dx, dy] = toCanvas(cx, corridorEdgeZ);
      ctx.fillStyle = isOpen ? '#4ade80' : '#64748b';
      ctx.fillRect(dx - 1.5, dy - 1, 3, 2);
    });
  };

  drawWingSuites(floorRooms.wingANorth, WING_A_Z - 1.4, -1);
  drawWingSuites(floorRooms.wingASouth, WING_A_Z + 1.4, 1);
  drawWingSuites(floorRooms.wingBNorth, WING_B_Z - 1.4, -1);
  drawWingSuites(floorRooms.wingBSouth, WING_B_Z + 1.4, 1);

  // Corridors (Wing A, Wing B, Connecting Passage)
  const wingHighlight = (wKey) =>
    zone.wing === wKey ? 'rgba(56, 189, 248, 0.28)' : 'rgba(100, 116, 139, 0.25)';

  ctx.fillStyle = wingHighlight('A');
  fillWorldRect(-26.4, WING_A_Z - 1.4, 28.6, WING_A_Z + 1.4);
  ctx.fillStyle = wingHighlight('B');
  fillWorldRect(-26.4, WING_B_Z - 1.4, 28.6, WING_B_Z + 1.4);
  ctx.fillStyle = wingHighlight('C');
  fillWorldRect(28.6, WING_A_Z - 1.4, 31.4, WING_B_Z + 1.4);

  // Connected West Real Hostel Lobby + Washrooms on BOTH Parallel Wings (Wing A & Wing B shifted +43.40)
  ctx.fillStyle = wingHighlight('WEST_LOBBY');
  fillWorldRect(-34.2, -15.4, -30.65, 0.2);
  fillWorldRect(-30.65, WING_A_Z - 1.4, -26.4, WING_A_Z + 1.4);

  ctx.fillStyle = wingHighlight('WEST_LOBBY_B');
  fillWorldRect(-34.2, 28.0, -30.65, 43.6);
  fillWorldRect(-30.65, WING_B_Z - 1.4, -26.4, WING_B_Z + 1.4);

  // Wing A & Parallel Wing B Washrooms (4 Sinks North, 3 Urinals East, Parallel Toilet/Bathroom Chambers)
  [0, 43.40].forEach((zOff) => {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    fillWorldRect(-30.45, -4.4 + zOff, -26.55, 4.1 + zOff);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    fillWorldRect(-27.70, -0.14 + zOff, -26.55, 3.79 + zOff);
    fillWorldRect(-30.45, -0.14 + zOff, -29.30, 3.79 + zOff);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.lineWidth = 0.8;
    strokeWorldRect(-30.45, -4.4 + zOff, -26.55, 4.1 + zOff);

    const [fx, fy] = toCanvas(-29.40, -7.35 + zOff);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(fx - 2.4, fy - 1.2, 4.8, 2.4);
  });

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.75)';
  ctx.lineWidth = 1;
  strokeWorldRect(-26.4, WING_A_Z - 1.4, 28.6, WING_A_Z + 1.4);
  strokeWorldRect(-26.4, WING_B_Z - 1.4, 28.6, WING_B_Z + 1.4);
  strokeWorldRect(28.6, WING_A_Z - 1.4, 31.4, WING_B_Z + 1.4);
  strokeWorldRect(-34.2, -15.4, -30.65, 0.2);
  strokeWorldRect(-34.2, 28.0, -30.65, 43.6);

  // Central Walk-In Lift Shaft (X = 26.25..28.60, Z = 14.55..16.85)
  const liftActive = zone.wing === 'LIFT';
  ctx.fillStyle = liftActive ? 'rgba(56, 189, 248, 0.50)' : 'rgba(56, 189, 248, 0.26)';
  fillWorldRect(26.25, 14.55, 28.60, 16.85);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = liftActive ? 1.6 : 1.0;
  strokeWorldRect(26.25, 14.55, 28.60, 16.85);
  const [lx, ly] = toCanvas(27.42, 15.70);
  ctx.fillStyle = '#bae6fd';
  ctx.font = '800 6px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('L', lx, ly + 2);

  // U-Shaped 8-Floor Stairwells (West Lobby A & B, + North End & South End on East Passage — no stairs in front of Lift!)
  const stairwells = [
    { x0: -34.2, z0: 0.2, x1: -30.65, z1: 4.8, key: 'STAIR_WEST', tag: 'WA' },
    { x0: -34.2, z0: 43.6, x1: -30.65, z1: 48.2, key: 'STAIR_WEST_B', tag: 'WB' },
    { x0: 28.6, z0: -12.0, x1: 31.4, z1: -7.4, key: 'STAIR_NORTH', tag: 'N' },
    { x0: 28.6, z0: 38.8, x1: 31.4, z1: 43.4, key: 'STAIR_SOUTH', tag: 'S' },
  ];
  stairwells.forEach((st) => {
    const activeStair = zone.wing === st.key;
    ctx.fillStyle = activeStair ? 'rgba(251, 191, 36, 0.50)' : 'rgba(251, 191, 36, 0.25)';
    fillWorldRect(st.x0, st.z0, st.x1, st.z1);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = activeStair ? 1.6 : 1.0;
    strokeWorldRect(st.x0, st.z0, st.x1, st.z1);

    const [sx, sy] = toCanvas((st.x0 + st.x1) / 2, (st.z0 + st.z1) / 2);
    ctx.fillStyle = '#fde68a';
    ctx.font = '800 7px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('↕', sx, sy + 2.5);
  });

  // Wing Labels
  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.font = '700 8px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'left';
  const [waX, waY] = toCanvas(-25.4, WING_A_Z);
  ctx.fillText('WING A', waX, waY + 3);
  const [wbX, wbY] = toCanvas(-25.4, WING_B_Z);
  ctx.fillText('WING B', wbX, wbY + 3);

  // NPCs on current floor
  for (const n of playerTelemetry.npcs) {
    if ((n[2] || 0) !== floorIdx) continue;
    const [nx, ny] = toCanvas(n[0], n[1]);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(nx, ny, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player Live Marker (+X is right, +Z is down on map; clamped cleanly inside view when exploring outside lawn)
  const [px, py] = toCanvas(
    Math.max(worldMinX + 1.0, Math.min(worldMaxX - 1.0, playerTelemetry.x)),
    Math.max(worldMinZ + 1.0, Math.min(worldMaxZ - 1.0, playerTelemetry.z))
  );
  const fwX = -Math.sin(playerTelemetry.yaw);
  const fwZ = -Math.cos(playerTelemetry.yaw);
  const canvasAngle = Math.atan2(fwX, -fwZ);
  drawPlayerMarker(ctx, px, py, canvasAngle);
}

// H33 (Azad Bhawan - A) exact normalized coordinates on /textures/parul-campus-map.jpg (1070x1052)
export const H33_MAP_ANCHOR = {
  cx: 0.8678,
  cy: 0.3864,
};

export function worldToCampusNorm(wx, wz) {
  const nx = Math.max(0.03, Math.min(0.97, H33_MAP_ANCHOR.cx + ((wx - 4.0) / 130.0) * 0.145));
  const ny = Math.max(0.03, Math.min(0.97, H33_MAP_ANCHOR.cy + ((wz - 16.0) / 130.0) * 0.095));
  return [nx, ny];
}

/**
 * Compact small directional map pointer (used on zoomed campus map so building stays visible)
 */
function drawSmallMapPointer(ctx, px, py, headingRad, nowMs = 0, radiusScale = 1) {
  ctx.save();
  ctx.translate(px, py);

  // Subtle dynamic sonar pulse around the small pointer
  const pulse = ((nowMs % 1600) / 1600);
  ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - pulse) * 0.65})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, (6 + pulse * 11) * radiusScale, 0, Math.PI * 2);
  ctx.stroke();

  ctx.rotate(headingRad);
  const s = 5.2 * radiusScale;
  ctx.fillStyle = '#38bdf8';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(0, -s * 1.25);
  ctx.lineTo(s * 0.85, s * 0.85);
  ctx.lineTo(0, s * 0.42);
  ctx.lineTo(-s * 0.85, s * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/**
 * Renders the dynamic, zoomable monochrome Parul University Campus Map centered on (focusNx, focusNy)
 */
function drawDynamicCampusMap(ctx, w, h, img, zone, {
  zoom = 3.2,
  focusNx = H33_MAP_ANCHOR.cx,
  focusNy = H33_MAP_ANCHOR.cy,
  circularMask = false,
  nowMs = 0,
} = {}) {
  ctx.save();
  if (circularMask) {
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 1, 0, Math.PI * 2);
    ctx.clip();
  }

  ctx.fillStyle = '#11161d';
  ctx.fillRect(0, 0, w, h);

  const [pNx, pNy] = worldToCampusNorm(playerTelemetry.x, playerTelemetry.z);
  const imgW = (img && img.naturalWidth) ? img.naturalWidth : 1070;
  const imgH = (img && img.naturalHeight) ? img.naturalHeight : 1052;
  const aspect = imgW / imgH;

  const baseSize = Math.min(w, h) * zoom;
  const drawW = aspect >= 1 ? baseSize * aspect : baseSize;
  const drawH = aspect >= 1 ? baseSize : baseSize / aspect;

  // Clamp focus center cleanly near edges at low zoom
  const halfViewNx = Math.min(0.5, (w / 2) / drawW);
  const halfViewNy = Math.min(0.5, (h / 2) / drawH);
  const clampedFx = zoom <= 1.05 ? 0.5 : Math.max(halfViewNx, Math.min(1 - halfViewNx, focusNx));
  const clampedFy = zoom <= 1.05 ? 0.5 : Math.max(halfViewNy, Math.min(1 - halfViewNy, focusNy));

  const imgX = w / 2 - clampedFx * drawW;
  const imgY = h / 2 - clampedFy * drawH;

  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, imgX, imgY, drawW, drawH);
  } else {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 11px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Loading Campus Map...', w / 2, h / 2);
  }

  // Subtle translucent tactical tint for realistic GPS night-mode look
  ctx.fillStyle = 'rgba(8, 13, 24, 0.16)';
  ctx.fillRect(0, 0, w, h);

  // When zoomed close into H33, subtly draw live nearby student markers on current floor
  const toCanvasPt = (nx, ny) => [imgX + nx * drawW, imgY + ny * drawH];
  if (zoom >= 2.2) {
    for (const n of playerTelemetry.npcs) {
      if ((n[2] || 0) !== zone.floorIdx) continue;
      const [nnx, nny] = worldToCampusNorm(n[0], n[1]);
      const [sx, sy] = toCanvasPt(nnx, nny);
      if (sx < -6 || sx > w + 6 || sy < -6 || sy > h + 6) continue;
      ctx.fillStyle = 'rgba(251, 191, 36, 0.88)';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Small crisp rotating directional pointer at exact player coordinates inside H33
  const [px, py] = toCanvasPt(pNx, pNy);
  const fwX = -Math.sin(playerTelemetry.yaw);
  const fwZ = -Math.cos(playerTelemetry.yaw);
  const heading = Math.atan2(fwX, -fwZ);
  drawSmallMapPointer(ctx, px, py, heading, nowMs, zoom >= 2.5 ? 1.0 : 0.9);

  if (circularMask) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w * 0.29, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w * 0.45, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * HostelMiniMap
 * Bottom-left Circular Dynamic Campus Radar + Expandable Zoomable Campus Map ([M]):
 * - Displays the new sleek monochrome Parul University Map dynamically centered & zoomed onto H33 (Azad Bhawan - A)
 * - Uses a small dynamic directional pointer showing your live spot & camera facing
 * - Supports live Zoom In / Zoom Out (+ / - & wheel), panning when expanded, and optional Interior Floor Plan switch
 */
export function HostelMiniMap() {
  const canvasRef = useRef(null);
  const modalCanvasRef = useRef(null);
  const campusImgRef = useRef(null);

  const [mapOpen, setMapOpen] = useState(false);
  const [modalTab, setModalTab] = useState('campus'); // 'campus' | 'floor'
  const [circleZoom, setCircleZoom] = useState(3.4);
  const [modalZoom, setModalZoom] = useState(2.8);
  const [circleView, setCircleView] = useState('campus'); // 'campus' | 'interior'
  const [compactHud, setCompactHud] = useState(() => (
    mobileControls.touchModeEnabled !== null ? mobileControls.touchModeEnabled : isTouchOrCompactViewport()
  ));
  const [hudMeta, setHudMeta] = useState({
    floorNum: 1,
    title: 'ROOM 112',
    subtitle: 'Outer Suite',
    mode: 'room',
    inRoom: true,
  });

  const metaRef = useRef('');
  const mapOpenRef = useRef(false);
  const modalTabRef = useRef('campus');
  const circleZoomRef = useRef(3.4);
  const modalZoomRef = useRef(2.8);
  const circleViewRef = useRef('campus');
  const panOffsetRef = useRef({ dx: 0, dy: 0 });
  const dragRef = useRef({ dragging: false, lastX: 0, lastY: 0 });

  mapOpenRef.current = mapOpen;
  modalTabRef.current = modalTab;
  circleZoomRef.current = circleZoom;
  modalZoomRef.current = modalZoom;
  circleViewRef.current = circleView;

  useEffect(() => {
    const syncCompact = () => {
      setCompactHud(
        mobileControls.touchModeEnabled !== null ? mobileControls.touchModeEnabled : isTouchOrCompactViewport()
      );
    };
    const unsub = mobileControls.subscribe(syncCompact);
    window.addEventListener('resize', syncCompact);
    return () => {
      unsub();
      window.removeEventListener('resize', syncCompact);
    };
  }, []);

  useEffect(() => {
    if (typeof Image === 'undefined') return;
    const img = new Image();
    img.src = '/textures/parul-campus-map.jpg';
    campusImgRef.current = img;
  }, []);

  const setCampusModal = (nextOpen) => {
    setMapOpen(nextOpen);
    playerTelemetry.isCampusMapOpen = nextOpen;
    if (nextOpen) {
      panOffsetRef.current = { dx: 0, dy: 0 };
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        try {
          document.exitPointerLock();
        } catch (_) {}
      }
    }
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA') return;
      if (playerTelemetry.isChatOpen || playerTelemetry.isVendingOpen) return;
      if (e.code === 'KeyM') {
        e.preventDefault();
        setCampusModal(!mapOpenRef.current);
      } else if (e.code === 'Escape' && mapOpenRef.current) {
        e.preventDefault();
        e.stopPropagation();
        setCampusModal(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastDraw = 0;

    const render = (now) => {
      rafId = requestAnimationFrame(render);
      if (now - lastDraw < 34) return;
      lastDraw = now;

      const zone = detectPlayerZone(playerTelemetry.x, playerTelemetry.y, playerTelemetry.z);
      const [pNx, pNy] = worldToCampusNorm(playerTelemetry.x, playerTelemetry.z);

      // 1. Render Circular Radar (Bottom-Left on Desktop, Top-Right on Mobile/Touch)
      const cCanvas = canvasRef.current;
      if (cCanvas) {
        const cSize = compactHud ? 104 : 178;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (cCanvas.width !== cSize * dpr || cCanvas.height !== cSize * dpr) {
          cCanvas.width = cSize * dpr;
          cCanvas.height = cSize * dpr;
        }
        const ctx = cCanvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.clearRect(0, 0, cSize, cSize);
          if (circleViewRef.current === 'interior') {
            ctx.beginPath();
            ctx.arc(cSize / 2, cSize / 2, cSize / 2 - 1, 0, Math.PI * 2);
            ctx.clip();
            ctx.fillStyle = 'rgba(9, 13, 22, 0.94)';
            ctx.fillRect(0, 0, cSize, cSize);
            if (zone.mode === 'room') drawRoomBlueprint(ctx, cSize, cSize, zone);
            else drawFloorBlueprint(ctx, cSize, cSize, zone);
          } else {
            drawDynamicCampusMap(ctx, cSize, cSize, campusImgRef.current, zone, {
              zoom: circleZoomRef.current,
              focusNx: pNx,
              focusNy: pNy,
              circularMask: true,
              nowMs: now,
            });
          }
          ctx.restore();
        }
      }

      // 2. Render Expanded Interactive Modal Map when open
      if (mapOpenRef.current && modalCanvasRef.current) {
        const mCanvas = modalCanvasRef.current;
        const mw = modalTabRef.current === 'campus' ? 560 : 380;
        const mh = modalTabRef.current === 'campus' ? 550 : 380;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (mCanvas.width !== mw * dpr || mCanvas.height !== mh * dpr) {
          mCanvas.width = mw * dpr;
          mCanvas.height = mh * dpr;
        }
        const ctx = mCanvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.clearRect(0, 0, mw, mh);
          if (modalTabRef.current === 'campus') {
            drawDynamicCampusMap(ctx, mw, mh, campusImgRef.current, zone, {
              zoom: modalZoomRef.current,
              focusNx: pNx + panOffsetRef.current.dx,
              focusNy: pNy + panOffsetRef.current.dy,
              circularMask: false,
              nowMs: now,
            });
          } else {
            ctx.fillStyle = '#090d16';
            ctx.fillRect(0, 0, mw, mh);
            if (zone.mode === 'room') drawRoomBlueprint(ctx, mw, mh, zone);
            else drawFloorBlueprint(ctx, mw, mh, zone);
          }
          ctx.restore();
        }
      }

      const floorNum = zone.floorIdx;
      const title = zone.mode === 'room' ? zone.roomLabel : zone.label;
      const subtitle = zone.mode === 'room'
        ? zone.subZone
        : (zone.zoneType === 'stairwell' ? 'Staircase' : zone.zoneType === 'lift' ? 'Hostel Lift' : 'Campus Corridor');
      const sig = `${floorNum}|${title}|${subtitle}|${zone.mode}`;
      if (sig !== metaRef.current) {
        metaRef.current = sig;
        setHudMeta({ floorNum, title, subtitle, mode: zone.mode, inRoom: zone.mode === 'room' });
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [compactHud]);

  const circleSize = compactHud ? 104 : 178;
  const floorBadge = hudMeta.floorNum === 0 ? 'Ground Floor' : `Floor ${hudMeta.floorNum}`;

  return (
    <>
      {/* Adaptive Circular Dynamic Campus Map Radar (Top-Right on Mobile/Touch, Bottom-Left on Desktop) */}
      <div
        style={{
          position: 'absolute',
          ...(compactHud
            ? { top: 'max(12px, env(safe-area-inset-top, 12px))', right: 'max(12px, env(safe-area-inset-right, 12px))' }
            : { bottom: 18, left: 20 }),
          zIndex: 14,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '6px',
          userSelect: 'none',
        }}
      >
        {/* Top Compact H33 Location Telemetry Pill */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            background: 'rgba(13, 18, 28, 0.90)',
            backdropFilter: 'blur(10px)',
            border: '1px solid rgba(56, 189, 248, 0.38)',
            borderRadius: '999px',
            padding: '4px 10px',
            boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
          }}
        >
          <span
            style={{
              width: '7px',
              height: '7px',
              borderRadius: '50%',
              background: '#38bdf8',
              boxShadow: '0 0 8px #38bdf8',
            }}
          />
          <span style={{ color: '#f8fafc', fontSize: '10.5px', fontWeight: 800, letterSpacing: '0.3px' }}>
            H33 • {hudMeta.title}
          </span>
          <span style={{ color: '#fbbf24', fontSize: '9.5px', fontWeight: 700 }}>
            {hudMeta.floorNum === 0 ? 'GF' : `F${hudMeta.floorNum}`}
          </span>
        </div>

        {/* Circular Interactive Map Ring with Built-In +/- Zoom */}
        <div
          style={{
            position: 'relative',
            width: `${circleSize + 10}px`,
            height: `${circleSize + 10}px`,
            borderRadius: '50%',
            padding: '5px',
            background: 'radial-gradient(circle, rgba(15,23,42,0.96) 60%, rgba(30,41,59,0.92) 100%)',
            border: '2px solid rgba(56, 189, 248, 0.65)',
            boxShadow: '0 12px 32px rgba(0, 0, 0, 0.65), inset 0 0 18px rgba(56, 189, 248, 0.16)',
          }}
          onWheel={(e) => {
            if (circleView === 'campus') {
              setCircleZoom((z) => Math.max(1.2, Math.min(6.5, Number((z + (e.deltaY < 0 ? 0.45 : -0.45)).toFixed(2)))));
            }
          }}
        >
          <span style={{ position: 'absolute', top: 2, left: '50%', transform: 'translateX(-50%)', fontSize: '8px', fontWeight: 800, color: '#fbbf24', pointerEvents: 'none' }}>N</span>
          <span style={{ position: 'absolute', bottom: 2, left: '50%', transform: 'translateX(-50%)', fontSize: '8px', fontWeight: 800, color: '#64748b', pointerEvents: 'none' }}>S</span>
          <span style={{ position: 'absolute', left: 3, top: '50%', transform: 'translateY(-50%)', fontSize: '8px', fontWeight: 800, color: '#64748b', pointerEvents: 'none' }}>W</span>
          <span style={{ position: 'absolute', right: 3, top: '50%', transform: 'translateY(-50%)', fontSize: '8px', fontWeight: 800, color: '#64748b', pointerEvents: 'none' }}>E</span>

          <canvas
            ref={canvasRef}
            onClick={() => setCampusModal(true)}
            title="Click or press [M] to expand Parul University Campus Map"
            style={{
              width: `${circleSize}px`,
              height: `${circleSize}px`,
              display: 'block',
              borderRadius: '50%',
              cursor: 'pointer',
            }}
          />

          {/* Compact Circular Zoom In / Out Buttons right on Rim */}
          {circleView === 'campus' && (
            <>
              <button
                type="button"
                title="Zoom In"
                onClick={(e) => {
                  e.stopPropagation();
                  setCircleZoom((z) => Math.min(6.5, Number((z + 0.7).toFixed(1))));
                }}
                style={{
                  position: 'absolute',
                  right: '-6px',
                  top: '36px',
                  width: '22px',
                  height: '22px',
                  borderRadius: '50%',
                  background: '#0f172a',
                  color: '#38bdf8',
                  border: '1px solid rgba(56, 189, 248, 0.55)',
                  fontSize: '13px',
                  fontWeight: 800,
                  lineHeight: '18px',
                  cursor: 'pointer',
                }}
              >
                +
              </button>
              <button
                type="button"
                title="Zoom Out"
                onClick={(e) => {
                  e.stopPropagation();
                  setCircleZoom((z) => Math.max(1.2, Number((z - 0.7).toFixed(1))));
                }}
                style={{
                  position: 'absolute',
                  right: '-6px',
                  bottom: '36px',
                  width: '22px',
                  height: '22px',
                  borderRadius: '50%',
                  background: '#0f172a',
                  color: '#cbd5e1',
                  border: '1px solid rgba(148, 163, 184, 0.45)',
                  fontSize: '13px',
                  fontWeight: 800,
                  lineHeight: '18px',
                  cursor: 'pointer',
                }}
              >
                −
              </button>
            </>
          )}
        </div>

        {/* Bottom Map Quick Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <button
            type="button"
            onClick={() => setCircleView((v) => (v === 'campus' ? 'interior' : 'campus'))}
            style={{
              background: 'rgba(15, 23, 42, 0.88)',
              color: '#cbd5e1',
              border: '1px solid rgba(148, 163, 184, 0.3)',
              borderRadius: '999px',
              fontSize: '9.5px',
              fontWeight: 700,
              padding: '4px 9px',
              cursor: 'pointer',
            }}
          >
            {circleView === 'campus' ? 'Interior' : 'Campus'}
          </button>
          <button
            type="button"
            onClick={() => setCampusModal(true)}
            style={{
              background: 'rgba(2, 132, 199, 0.88)',
              color: '#ffffff',
              border: '1px solid rgba(125, 211, 252, 0.55)',
              borderRadius: '999px',
              fontSize: '9.5px',
              fontWeight: 800,
              padding: '4px 10px',
              cursor: 'pointer',
            }}
          >
            [M] Expand ({circleZoom.toFixed(1)}×)
          </button>
        </div>
      </div>

      {/* Expandable Dynamic Campus Map & Interior Floor Modal */}
      {mapOpen && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.78)',
            backdropFilter: 'blur(7px)',
            zIndex: 80,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
          }}
        >
          <div
            style={{
              width: 'min(640px, 100%)',
              background: '#0f172a',
              border: '1px solid rgba(56, 189, 248, 0.45)',
              borderRadius: '16px',
              boxShadow: '0 24px 64px rgba(0,0,0,0.75)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              color: '#f8fafc',
            }}
          >
            {/* Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '11px 16px',
                background: 'rgba(30, 41, 59, 0.88)',
                borderBottom: '1px solid rgba(148, 163, 184, 0.18)',
                gap: '8px',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#f8fafc' }}>
                  Campus Navigation — <span style={{ color: '#38bdf8' }}>H33 (Azad Bhawan - A)</span>
                </div>
                <div style={{ fontSize: '10.5px', color: '#94a3b8', fontWeight: 600 }}>
                  Live Pointer: {hudMeta.title} • {floorBadge}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setModalTab('campus')}
                  style={{
                    background: modalTab === 'campus' ? '#0284c7' : 'rgba(51, 65, 85, 0.7)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '7px',
                    padding: '5px 10px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Campus Map
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab('floor')}
                  style={{
                    background: modalTab === 'floor' ? '#0284c7' : 'rgba(51, 65, 85, 0.7)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '7px',
                    padding: '5px 10px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Building Plan
                </button>
                <button
                  type="button"
                  onClick={() => setCampusModal(false)}
                  style={{
                    background: 'rgba(239, 68, 68, 0.22)',
                    color: '#fca5a5',
                    border: '1px solid rgba(239, 68, 68, 0.45)',
                    borderRadius: '7px',
                    padding: '5px 10px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Close [M / Esc]
                </button>
              </div>
            </div>

            {/* Canvas Body */}
            <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', background: '#090d16' }}>
              <canvas
                ref={modalCanvasRef}
                onWheel={(e) => {
                  if (modalTab !== 'campus') return;
                  setModalZoom((z) => Math.max(1.0, Math.min(6.5, Number((z + (e.deltaY < 0 ? 0.4 : -0.4)).toFixed(2)))));
                }}
                onMouseDown={(e) => {
                  if (modalTab !== 'campus') return;
                  dragRef.current = { dragging: true, lastX: e.clientX, lastY: e.clientY };
                }}
                onMouseMove={(e) => {
                  if (!dragRef.current.dragging || modalTab !== 'campus') return;
                  const dxPx = e.clientX - dragRef.current.lastX;
                  const dyPx = e.clientY - dragRef.current.lastY;
                  dragRef.current.lastX = e.clientX;
                  dragRef.current.lastY = e.clientY;
                  const scale = 550 * modalZoomRef.current;
                  panOffsetRef.current.dx -= dxPx / scale;
                  panOffsetRef.current.dy -= dyPx / scale;
                }}
                onMouseUp={() => { dragRef.current.dragging = false; }}
                onMouseLeave={() => { dragRef.current.dragging = false; }}
                onTouchStart={(e) => {
                  if (modalTab !== 'campus' || e.touches.length !== 1) return;
                  dragRef.current = { dragging: true, lastX: e.touches[0].clientX, lastY: e.touches[0].clientY };
                }}
                onTouchMove={(e) => {
                  if (!dragRef.current.dragging || modalTab !== 'campus' || e.touches.length !== 1) return;
                  if (e.cancelable) e.preventDefault();
                  const dxPx = e.touches[0].clientX - dragRef.current.lastX;
                  const dyPx = e.touches[0].clientY - dragRef.current.lastY;
                  dragRef.current.lastX = e.touches[0].clientX;
                  dragRef.current.lastY = e.touches[0].clientY;
                  const scale = 550 * modalZoomRef.current;
                  panOffsetRef.current.dx -= dxPx / scale;
                  panOffsetRef.current.dy -= dyPx / scale;
                }}
                onTouchEnd={() => { dragRef.current.dragging = false; }}
                style={{
                  width: modalTab === 'campus' ? 'min(560px, 100%)' : 'min(380px, 86vw)',
                  height: modalTab === 'campus' ? 'min(550px, 60vh)' : 'min(380px, 60vh)',
                  borderRadius: '12px',
                  border: '1px solid rgba(148, 163, 184, 0.3)',
                  cursor: modalTab === 'campus' ? 'grab' : 'default',
                  touchAction: 'none',
                }}
              />

              {modalTab === 'campus' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                  <button
                    type="button"
                    onClick={() => setModalZoom((z) => Math.max(1.0, Number((z - 0.6).toFixed(1))))}
                    style={{ background: '#1e293b', color: '#e2e8f0', border: '1px solid rgba(148,163,184,0.35)', borderRadius: '7px', padding: '5px 11px', fontSize: '12px', fontWeight: 800, cursor: 'pointer' }}
                  >
                    Zoom Out (−)
                  </button>
                  <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#38bdf8', minWidth: '48px', textAlign: 'center' }}>
                    {modalZoom.toFixed(1)}×
                  </span>
                  <button
                    type="button"
                    onClick={() => setModalZoom((z) => Math.min(6.5, Number((z + 0.6).toFixed(1))))}
                    style={{ background: '#1e293b', color: '#e2e8f0', border: '1px solid rgba(148,163,184,0.35)', borderRadius: '7px', padding: '5px 11px', fontSize: '12px', fontWeight: 800, cursor: 'pointer' }}
                  >
                    Zoom In (+)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      panOffsetRef.current = { dx: 0, dy: 0 };
                      setModalZoom(3.4);
                    }}
                    style={{ background: 'rgba(2, 132, 199, 0.28)', color: '#7dd3fc', border: '1px solid rgba(56,189,248,0.45)', borderRadius: '7px', padding: '5px 11px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Center Pointer (H33)
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default HostelMiniMap;
