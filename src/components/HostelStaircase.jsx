import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import { FLOOR_HEIGHT, NUM_FLOORS } from '../utils/worldSimulation';
import { getPlaqueMaterial } from '../utils/hostelTextures';

let _stairAssets = null;
function getStairAssets() {
  if (_stairAssets) return _stairAssets;

  // Dark grey concrete stair & tread canvas texture
  const stairCanvas = document.createElement('canvas');
  stairCanvas.width = 256;
  stairCanvas.height = 256;
  const sCtx = stairCanvas.getContext('2d');
  if (sCtx) {
    sCtx.fillStyle = '#5c636b';
    sCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4200; i++) {
      const shade = i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)';
      sCtx.fillStyle = shade;
      sCtx.fillRect((i * 73) % 256, (i * 151) % 256, 3, 2);
    }
    // Subtle worn foot-traffic center sheen
    const grad = sCtx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0.12)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.06)');
    grad.addColorStop(1, 'rgba(0,0,0,0.12)');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 256, 256);
  }
  const stairTex = new THREE.CanvasTexture(stairCanvas);
  stairTex.wrapS = stairTex.wrapT = THREE.RepeatWrapping;
  stairTex.colorSpace = THREE.SRGBColorSpace;

  // Slightly weathered off-white / pinkish-beige plaster wall texture matching the reference photo
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 512;
  wallCanvas.height = 512;
  const wCtx = wallCanvas.getContext('2d');
  if (wCtx) {
    const grad = wCtx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#dcd1c6');
    grad.addColorStop(0.55, '#d5c7ba');
    grad.addColorStop(1, '#c4b3a3');
    wCtx.fillStyle = grad;
    wCtx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6500; i++) {
      wCtx.fillStyle = i % 3 === 0 ? 'rgba(70,50,40,0.045)' : 'rgba(255,255,255,0.035)';
      wCtx.fillRect((i * 97) % 512, (i * 193) % 512, 4 + (i % 5), 3);
    }
  }
  const wallTex = new THREE.CanvasTexture(wallCanvas);
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  wallTex.repeat.set(2, 1);
  wallTex.colorSpace = THREE.SRGBColorSpace;

  // Grey vitrified landing floor tile texture
  const tileCanvas = document.createElement('canvas');
  tileCanvas.width = 256;
  tileCanvas.height = 256;
  const tCtx = tileCanvas.getContext('2d');
  if (tCtx) {
    tCtx.fillStyle = '#535a62';
    tCtx.fillRect(0, 0, 256, 256);
    tCtx.fillStyle = '#687079';
    tCtx.fillRect(3, 3, 122, 122);
    tCtx.fillRect(131, 131, 122, 122);
    tCtx.fillStyle = '#636b74';
    tCtx.fillRect(131, 3, 122, 122);
    tCtx.fillRect(3, 131, 122, 122);
  }
  const tileTex = new THREE.CanvasTexture(tileCanvas);
  tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
  tileTex.repeat.set(3, 4);
  tileTex.anisotropy = 16;
  tileTex.colorSpace = THREE.SRGBColorSpace;
  stairTex.anisotropy = 16;
  wallTex.anisotropy = 16;

  _stairAssets = {
    concreteTreadMat: new THREE.MeshStandardMaterial({ map: stairTex, roughness: 0.48, metalness: 0.12, envMapIntensity: 1.15 }),
    nosingMat: new THREE.MeshStandardMaterial({ color: '#464d55', roughness: 0.36, metalness: 0.18, envMapIntensity: 1.2 }),
    riserMat: new THREE.MeshStandardMaterial({ color: '#4e555d', roughness: 0.68 }),
    soffitMat: new THREE.MeshStandardMaterial({ color: '#d8d2cb', roughness: 0.85 }),
    skirtingMat: new THREE.MeshStandardMaterial({ color: '#555d66', roughness: 0.38, metalness: 0.12 }),
    landingFloorMat: new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.28, metalness: 0.16, envMapIntensity: 1.3 }),
    plasterWallMat: new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.84, metalness: 0.02, envMapIntensity: 0.85 }),
    lintelMat: new THREE.MeshStandardMaterial({ color: '#dad4cc', roughness: 0.80 }),
    railingMat: new THREE.MeshStandardMaterial({ color: '#dad4c8', roughness: 0.40, metalness: 0.65 }),
    grillMat: new THREE.MeshStandardMaterial({ color: '#24272c', roughness: 0.35, metalness: 0.78 }),
    windowGlassMat: new THREE.MeshPhysicalMaterial({ color: '#b8d4e8', transparent: true, opacity: 0.22, roughness: 0.08 }),
    nightBackdropMat: new THREE.MeshBasicMaterial({ color: '#07090d' }),
    fireRedMat: new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35 }),
    conduitWhiteMat: new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.35 }),
    fixtureBodyMat: new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35 }),
    tubeGlowMat: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  };
  return _stairAssets;
}

const STEPS_PER_FLIGHT = 10;
const HALF_H = FLOOR_HEIGHT / 2; // 1.70m
const TREAD_D = 0.28;            // 2.80m horizontal run
const RISER_H = HALF_H / STEPS_PER_FLIGHT; // 0.17m
const FLIGHT_W = 1.38;           // Width of each stair lane
const FLIGHT1_Z = 14.94;         // Left lane (Z: 14.25..15.63)
const FLIGHT2_Z = 16.46;         // Right lane (Z: 15.77..17.15)
const START_X = 31.40;
const LANDING_START_X = 34.20;
const LANDING_END_X = 36.00;     // 1.80m deep intermediate landing
const WELL_MIN_Z = 14.20;
const WELL_MAX_Z = 17.20;
const WELL_CENTER_Z = 15.70;

/**
 * Reusable Railing Run (Angled along flight or horizontal on landing)
 * Recreates the exact off-white square-post + 3-horizontal-bar metal balustrade from the photo.
 */
function MetalRailingRun({ start, end, height = 0.92 }) {
  const A = getStairAssets();
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const dz = end[2] - start[2];
  const horizLen = Math.hypot(dx, dz) || 0.001;
  const fullLen = Math.hypot(horizLen, dy) || 0.001;
  const yaw = Math.atan2(-dz, dx);
  const pitch = Math.atan2(dy, horizLen);

  const postCount = Math.max(2, Math.round(horizLen / 0.95) + 1);

  return (
    <group position={start} rotation={[0, yaw, 0]}>
      {/* Vertical Newel Posts */}
      {Array.from({ length: postCount }).map((_, i) => {
        const frac = i / (postCount - 1);
        const px = horizLen * frac;
        const py = dy * frac;
        return (
          <mesh key={i} position={[px, py + height / 2, 0]} material={A.railingMat} castShadow>
            <boxGeometry args={[0.045, height, 0.045]} />
          </mesh>
        );
      })}

      {/* Sloped / Horizontal Top Handrail + 3 Horizontal Middle Rails */}
      <group position={[horizLen / 2, dy / 2, 0]} rotation={[0, 0, pitch]}>
        <mesh position={[0, height, 0]} material={A.railingMat} castShadow>
          <boxGeometry args={[fullLen + 0.14, 0.032, 0.065]} />
        </mesh>
        {[0.28, 0.50, 0.72].map((rh, ri) => (
          <mesh key={ri} position={[0, rh, 0]} material={A.railingMat} castShadow>
            <boxGeometry args={[fullLen + 0.18, 0.022, 0.022]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/**
 * Rectangular Window with Vertical Dark Steel Grill Bars (from reference photo)
 */
function GrilledWindow({ position, rotation = [0, 0, 0], width = 1.6, height = 1.5, barSpacing = 0.12 }) {
  const A = getStairAssets();
  const numBars = Math.max(3, Math.floor((width - 0.12) / barSpacing));
  const startBarX = -((numBars - 1) * barSpacing) / 2;

  return (
    <group position={position} rotation={rotation}>
      {/* Night exterior void behind window */}
      <mesh position={[0, 0, -0.05]} material={A.nightBackdropMat}>
        <planeGeometry args={[width, height]} />
      </mesh>
      {/* Subtle transparent window glass */}
      <mesh position={[0, 0, -0.02]} material={A.windowGlassMat}>
        <planeGeometry args={[width, height]} />
      </mesh>
      {/* Perimeter dark metal frame & concrete sill */}
      <mesh position={[0, height / 2 + 0.02, 0]} material={A.grillMat}><boxGeometry args={[width + 0.08, 0.04, 0.06]} /></mesh>
      <mesh position={[0, -height / 2 - 0.02, 0.02]} material={A.grillMat}><boxGeometry args={[width + 0.10, 0.045, 0.10]} /></mesh>
      <mesh position={[-width / 2 - 0.02, 0, 0]} material={A.grillMat}><boxGeometry args={[0.04, height, 0.06]} /></mesh>
      <mesh position={[width / 2 + 0.02, 0, 0]} material={A.grillMat}><boxGeometry args={[0.04, height, 0.06]} /></mesh>

      {/* Vertical security grill bars */}
      {Array.from({ length: numBars }).map((_, idx) => (
        <mesh key={idx} position={[startBarX + idx * barSpacing, 0, 0.015]} material={A.grillMat} castShadow>
          <boxGeometry args={[0.016, height, 0.016]} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Single Floor-to-Floor Switchback Staircase Flight Pair (Floor k -> Floor k+1)
 * - Flight 1 (Left lane): ascends +X from floorY to floorY + 1.70m
 * - Intermediate Landing: 3.00m x 1.80m platform at floorY + 1.70m
 * - Flight 2 (Right lane): ascends -X from floorY + 1.70m to floorY + 3.40m
 * - Solid Rapier inclined ramp + landing + railing colliders for flawless stair climbing
 */
function StairFloorTransition({ floorIdx, playerPosRef }) {
  const floorY = floorIdx * FLOOR_HEIGHT;
  const A = getStairAssets();
  const lightRef = useRef();

  useFrame(() => {
    const p = playerPosRef?.current;
    if (!p || !lightRef.current) return;
    const nearY = Math.abs(p[1] - (floorY + HALF_H)) < 5.5;
    const nearXZ = p[0] > 23.0 && Math.abs(p[2] - WELL_CENTER_Z) < 12.0;
    lightRef.current.visible = nearY && nearXZ;
  });

  // Ramp collision parameters
  const rampLen = Math.hypot(2.88, HALF_H); // 3.344m
  const rampAngle = Math.atan2(HALF_H, 2.88); // 0.5332 rad
  const ht = 0.08;
  const sinT = Math.sin(rampAngle);
  const cosT = Math.cos(rampAngle);

  return (
    <group>
      {/* 1. FLIGHT 1 VISUAL CONCRETE STEPS + SKIRTING + SOFFIT (Left Lane: Z=14.94, X: 29.20->32.00) */}
      <group>
        {Array.from({ length: STEPS_PER_FLIGHT }).map((_, i) => {
          const sx = START_X + i * TREAD_D + TREAD_D / 2;
          const topY = floorY + (i + 1) * RISER_H;
          const riserCenterY = topY - RISER_H / 2 - 0.03;
          return (
            <group key={`f1-step-${i}`}>
              {/* Concrete step block */}
              <mesh position={[sx, riserCenterY, FLIGHT1_Z]} material={A.riserMat} castShadow receiveShadow>
                <boxGeometry args={[TREAD_D + 0.01, RISER_H + 0.06, FLIGHT_W]} />
              </mesh>
              {/* Dark grey vitrified concrete tread cap with slight bullnose overhang */}
              <mesh position={[sx - 0.008, topY - 0.014, FLIGHT1_Z]} material={A.concreteTreadMat} receiveShadow>
                <boxGeometry args={[TREAD_D + 0.02, 0.028, FLIGHT_W]} />
              </mesh>
              {/* Front step nosing edge */}
              <mesh position={[sx - TREAD_D / 2 - 0.006, topY - 0.012, FLIGHT1_Z]} material={A.nosingMat}>
                <boxGeometry args={[0.024, 0.032, FLIGHT_W]} />
              </mesh>
              {/* Stepped grey skirting along North wall (Z=14.23) */}
              <mesh position={[sx, topY + 0.045, WELL_MIN_Z + 0.02]} material={A.skirtingMat}>
                <boxGeometry args={[TREAD_D + 0.02, 0.11, 0.025]} />
              </mesh>
            </group>
          );
        })}

        {/* Sloped plaster soffit (underside) of Flight 1 */}
        <mesh
          position={[START_X + 1.40, floorY + HALF_H / 2 - 0.14, FLIGHT1_Z]}
          rotation={[0, 0, rampAngle]}
          material={A.soffitMat}
        >
          <boxGeometry args={[3.28, 0.12, FLIGHT_W]} />
        </mesh>

        {/* Center Metal Railing on Flight 1 */}
        <MetalRailingRun
          start={[START_X + 0.05, floorY + 0.06, WELL_MIN_Z + FLIGHT_W + 0.02]}
          end={[LANDING_START_X - 0.05, floorY + HALF_H, WELL_MIN_Z + FLIGHT_W + 0.02]}
        />
      </group>

      {/* 2. INTERMEDIATE CONCRETE LANDING (X: 32.00..33.80, Z: 14.20..17.20, Y = floorY + 1.70) */}
      <group>
        <mesh position={[(LANDING_START_X + LANDING_END_X) / 2, floorY + HALF_H - 0.08, WELL_CENTER_Z]} material={A.landingFloorMat} receiveShadow>
          <boxGeometry args={[LANDING_END_X - LANDING_START_X, 0.16, WELL_MAX_Z - WELL_MIN_Z]} />
        </mesh>
        {/* Landing underside soffit */}
        <mesh position={[(LANDING_START_X + LANDING_END_X) / 2, floorY + HALF_H - 0.165, WELL_CENTER_Z]} material={A.soffitMat}>
          <boxGeometry args={[LANDING_END_X - LANDING_START_X, 0.02, WELL_MAX_Z - WELL_MIN_Z]} />
        </mesh>
        {/* Skirting around intermediate landing */}
        <mesh position={[LANDING_END_X - 0.015, floorY + HALF_H + 0.055, WELL_CENTER_Z]} material={A.skirtingMat}>
          <boxGeometry args={[0.025, 0.11, WELL_MAX_Z - WELL_MIN_Z]} />
        </mesh>
        <mesh position={[(LANDING_START_X + LANDING_END_X) / 2, floorY + HALF_H + 0.055, WELL_MIN_Z + 0.015]} material={A.skirtingMat}>
          <boxGeometry args={[LANDING_END_X - LANDING_START_X, 0.11, 0.025]} />
        </mesh>
        <mesh position={[(LANDING_START_X + LANDING_END_X) / 2, floorY + HALF_H + 0.055, WELL_MAX_Z - 0.015]} material={A.skirtingMat}>
          <boxGeometry args={[LANDING_END_X - LANDING_START_X, 0.11, 0.025]} />
        </mesh>
      </group>

      {/* 3. FLIGHT 2 VISUAL CONCRETE STEPS + SKIRTING + SOFFIT (Right Lane: Z=16.46, X: 32.00->29.20) */}
      <group>
        {Array.from({ length: STEPS_PER_FLIGHT }).map((_, i) => {
          const sx = LANDING_START_X - i * TREAD_D - TREAD_D / 2;
          const topY = floorY + HALF_H + (i + 1) * RISER_H;
          const riserCenterY = topY - RISER_H / 2 - 0.03;
          return (
            <group key={`f2-step-${i}`}>
              <mesh position={[sx, riserCenterY, FLIGHT2_Z]} material={A.riserMat} castShadow receiveShadow>
                <boxGeometry args={[TREAD_D + 0.01, RISER_H + 0.06, FLIGHT_W]} />
              </mesh>
              <mesh position={[sx + 0.008, topY - 0.014, FLIGHT2_Z]} material={A.concreteTreadMat} receiveShadow>
                <boxGeometry args={[TREAD_D + 0.02, 0.028, FLIGHT_W]} />
              </mesh>
              <mesh position={[sx + TREAD_D / 2 + 0.006, topY - 0.012, FLIGHT2_Z]} material={A.nosingMat}>
                <boxGeometry args={[0.024, 0.032, FLIGHT_W]} />
              </mesh>
              {/* Stepped grey skirting along South wall (Z=17.18) */}
              <mesh position={[sx, topY + 0.045, WELL_MAX_Z - 0.02]} material={A.skirtingMat}>
                <boxGeometry args={[TREAD_D + 0.02, 0.11, 0.025]} />
              </mesh>
            </group>
          );
        })}

        {/* Sloped plaster soffit (underside) of Flight 2 (clearly visible on right side of photo!) */}
        <mesh
          position={[START_X + 1.40, floorY + HALF_H + HALF_H / 2 - 0.14, FLIGHT2_Z]}
          rotation={[0, 0, -rampAngle]}
          material={A.soffitMat}
        >
          <boxGeometry args={[3.28, 0.12, FLIGHT_W]} />
        </mesh>

        {/* Center Metal Railing on Flight 2 */}
        <MetalRailingRun
          start={[LANDING_START_X - 0.05, floorY + HALF_H, WELL_MAX_Z - FLIGHT_W - 0.02]}
          end={[START_X + 0.05, floorY + FLOOR_HEIGHT, WELL_MAX_Z - FLIGHT_W - 0.02]}
        />
      </group>

      {/* 4. MID-LANDING EAST WINDOW & SIDE GRILLED WINDOWS + FLUORESCENT LIGHT */}
      <GrilledWindow
        position={[LANDING_END_X - 0.02, floorY + HALF_H + 1.35, WELL_CENTER_Z]}
        rotation={[0, -Math.PI / 2, 0]}
        width={1.75}
        height={1.65}
        barSpacing={0.11}
      />
      <GrilledWindow
        position={[START_X + 1.50, floorY + HALF_H + 0.75, WELL_MAX_Z - 0.02]}
        rotation={[0, Math.PI, 0]}
        width={1.85}
        height={1.05}
        barSpacing={0.11}
      />
      {/* Mid-landing fluorescent tube fixture */}
      <group position={[LANDING_END_X - 0.18, floorY + FLOOR_HEIGHT - 0.25, WELL_CENTER_Z]}>
        <mesh material={A.fixtureBodyMat}><boxGeometry args={[0.06, 0.06, 1.25]} /></mesh>
        <mesh position={[-0.02, -0.02, 0]} material={A.tubeGlowMat}><boxGeometry args={[0.04, 0.025, 1.18]} /></mesh>
        <pointLight ref={lightRef} position={[-0.4, -0.2, 0]} intensity={1.85} distance={9} color="#fff9ef" visible={false} />
      </group>

      {/* 5. EXACT RAPIER COLLISION GEOMETRY (Smooth Sloped Ramps + Landing + Railing Barriers) */}
      <RigidBody type="fixed" colliders={false}>
        {/* Flight 1 Smooth Inclined Ramp Collider (top face: (START_X-0.12, floorY) -> (START_X+2.76, floorY + 1.70)) */}
        <CuboidCollider
          args={[rampLen / 2, ht, FLIGHT_W / 2]}
          position={[START_X + 1.32 + ht * sinT, floorY + HALF_H / 2 - ht * cosT, FLIGHT1_Z]}
          rotation={[0, 0, rampAngle]}
        />

        {/* Intermediate Landing Collider */}
        <CuboidCollider
          args={[(LANDING_END_X - LANDING_START_X) / 2, 0.08, (WELL_MAX_Z - WELL_MIN_Z) / 2]}
          position={[(LANDING_START_X + LANDING_END_X) / 2, floorY + HALF_H - 0.08, WELL_CENTER_Z]}
        />

        {/* Flight 2 Smooth Inclined Ramp Collider (top face: (START_X+2.84, floorY + 1.70) -> (START_X-0.04, floorY + 3.40)) */}
        <CuboidCollider
          args={[rampLen / 2, ht, FLIGHT_W / 2]}
          position={[START_X + 1.40 - ht * sinT, floorY + HALF_H + HALF_H / 2 - ht * cosT, FLIGHT2_Z]}
          rotation={[0, 0, -rampAngle]}
        />

        {/* Solid Center Railing Colliders (prevents falling through stairwell gap) */}
        <CuboidCollider
          args={[1.45, 0.55, 0.04]}
          position={[START_X + 1.40, floorY + HALF_H / 2 + 0.48, WELL_MIN_Z + FLIGHT_W + 0.02]}
          rotation={[0, 0, rampAngle]}
        />
        <CuboidCollider
          args={[1.45, 0.55, 0.04]}
          position={[START_X + 1.40, floorY + HALF_H + HALF_H / 2 + 0.48, WELL_MAX_Z - FLIGHT_W - 0.02]}
          rotation={[0, 0, -rampAngle]}
        />
        {/* Solid divider collider along the 14cm stairwell center slot */}
        <CuboidCollider
          args={[1.45, FLOOR_HEIGHT / 2, 0.06]}
          position={[START_X + 1.40, floorY + FLOOR_HEIGHT / 2, WELL_CENTER_Z]}
        />
      </RigidBody>
    </group>
  );
}

/**
 * StairwellFloorLandingDetails
 * Per-floor architectural details at the stairwell entrance (X = 29.20, Z = 14.20..17.20):
 * - Concrete overhead portal beam + floor placard badge (F1..F7)
 * - Red Fire Alarm Call-Point box + vertical white conduit pipe on left entrance wall
 * - Ground floor (Floor 1) safety balustrade closing unused lower right pit
 * - Top floor (Floor 7) safety balustrade closing unused upper left side
 */
function StairwellFloorLandingDetails({ floorIdx }) {
  const floorY = floorIdx * FLOOR_HEIGHT;
  const floorLabel = floorIdx === 0 ? 'GROUND FL' : `FLOOR ${floorIdx}`;
  const A = getStairAssets();

  return (
    <group>
      {/* Overhead Concrete Lintel Beam across Stairwell Portal (Exact match to photo foreground) */}
      <mesh position={[START_X + 0.08, floorY + 2.82, WELL_CENTER_Z]} material={A.lintelMat} castShadow>
        <boxGeometry args={[0.24, 0.44, WELL_MAX_Z - WELL_MIN_Z]} />
      </mesh>

      {/* Floor Level Sign Placard on Lintel (Occluded CanvasTexture mesh — no bleed-through!) */}
      <mesh position={[START_X - 0.055, floorY + 2.75, WELL_CENTER_Z]} rotation={[0, -Math.PI / 2, 0]} material={getPlaqueMaterial(floorLabel, 'floor')}>
        <planeGeometry args={[0.62, 0.20]} />
      </mesh>

      {/* Red Fire Alarm Call-Point + White Vertical Conduit on Left Entrance Wall (From photo!) */}
      <group position={[START_X + 0.18, floorY, WELL_MIN_Z + 0.035]}>
        <mesh position={[0, 1.45, 0]} material={A.fireRedMat} castShadow>
          <boxGeometry args={[0.11, 0.11, 0.05]} />
        </mesh>
        <mesh position={[0, 2.15, -0.01]} material={A.conduitWhiteMat}>
          <cylinderGeometry args={[0.012, 0.012, 1.35, 8]} />
        </mesh>
      </group>

      {/* Floor 1 only: Safety railing + solid wall closing off right half (no stairs below Floor 1) */}
      {floorIdx === 0 && (
        <group>
          <MetalRailingRun
            start={[START_X + 0.04, floorY, WELL_MIN_Z + FLIGHT_W + 0.05]}
            end={[START_X + 0.04, floorY, WELL_MAX_Z - 0.04]}
          />
          <RigidBody type="fixed" colliders={false}>
            <CuboidCollider
              args={[0.05, 0.50, (WELL_MAX_Z - (WELL_MIN_Z + FLIGHT_W)) / 2]}
              position={[START_X + 0.04, floorY + 0.50, (WELL_MAX_Z + WELL_MIN_Z + FLIGHT_W) / 2]}
            />
          </RigidBody>
        </group>
      )}

      {/* Floor 7 only: Safety railing closing off left half (top floor, no stairs above Floor 7) */}
      {floorIdx === NUM_FLOORS - 1 && (
        <group>
          <MetalRailingRun
            start={[START_X + 0.04, floorY, WELL_MIN_Z + 0.04]}
            end={[START_X + 0.04, floorY, WELL_MIN_Z + FLIGHT_W]}
          />
          <RigidBody type="fixed" colliders={false}>
            <CuboidCollider
              args={[0.05, 0.50, FLIGHT_W / 2]}
              position={[START_X + 0.04, floorY + 0.50, WELL_MIN_Z + FLIGHT_W / 2]}
            />
          </RigidBody>
        </group>
      )}
    </group>
  );
}

/**
 * HostelMultiStoreyStaircase
 * Continuous 7-floor U-shaped concrete staircase shaft inside the East connecting section:
 * - Full-height plaster enclosure walls (X: 29.2..33.8, Z: 14.2..17.2, Y: 0..23.8m)
 * - 6 continuous floor-to-floor switchback transitions connecting Floors 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7
 * - Concrete floor landings, mid-landings, handrails, grilled windows, and solid colliders on every floor
 */
export function HostelMultiStoreyStaircase({ playerPosRef = null }) {
  const A = useMemo(() => getStairAssets(), []);
  const totalHeight = NUM_FLOORS * FLOOR_HEIGHT; // 7 * 3.40 = 23.80m
  const wellWidthX = LANDING_END_X - START_X;    // 4.60m
  const wellWidthZ = WELL_MAX_Z - WELL_MIN_Z;    // 3.00m
  const wellCenterX = (START_X + LANDING_END_X) / 2; // 31.50m

  return (
    <group>
      {/* 1. CONTINUOUS 7-FLOOR STAIRWELL ENCLOSURE WALLS, FLOOR 1 BASE, & TOP ROOF */}
      <RigidBody type="fixed" colliders={false}>
        {/* Ground floor base under stairwell */}
        <CuboidCollider args={[wellWidthX / 2, 0.08, wellWidthZ / 2]} position={[wellCenterX, -0.08, WELL_CENTER_Z]} />
        <mesh position={[wellCenterX, -0.08, WELL_CENTER_Z]} material={A.landingFloorMat} receiveShadow>
          <boxGeometry args={[wellWidthX, 0.16, wellWidthZ]} />
        </mesh>

        {/* Top roof slab above Floor 7 */}
        <CuboidCollider args={[wellWidthX / 2 + 0.1, 0.10, wellWidthZ / 2 + 0.1]} position={[wellCenterX, totalHeight + 0.10, WELL_CENTER_Z]} />
        <mesh position={[wellCenterX, totalHeight + 0.10, WELL_CENTER_Z]} material={A.lintelMat}>
          <boxGeometry args={[wellWidthX + 0.2, 0.20, wellWidthZ + 0.2]} />
        </mesh>

        {/* North Enclosure Wall (Z = 14.20) */}
        <CuboidCollider args={[wellWidthX / 2, totalHeight / 2, 0.10]} position={[wellCenterX, totalHeight / 2, WELL_MIN_Z - 0.10]} />
        <mesh position={[wellCenterX, totalHeight / 2, WELL_MIN_Z - 0.10]} material={A.plasterWallMat} receiveShadow>
          <boxGeometry args={[wellWidthX, totalHeight, 0.20]} />
        </mesh>

        {/* South Enclosure Wall (Z = 17.20) */}
        <CuboidCollider args={[wellWidthX / 2, totalHeight / 2, 0.10]} position={[wellCenterX, totalHeight / 2, WELL_MAX_Z + 0.10]} />
        <mesh position={[wellCenterX, totalHeight / 2, WELL_MAX_Z + 0.10]} material={A.plasterWallMat} receiveShadow>
          <boxGeometry args={[wellWidthX, totalHeight, 0.20]} />
        </mesh>

        {/* Far East Enclosure Wall (X = 33.80) */}
        <CuboidCollider args={[0.10, totalHeight / 2, (wellWidthZ + 0.4) / 2]} position={[LANDING_END_X + 0.10, totalHeight / 2, WELL_CENTER_Z]} />
        <mesh position={[LANDING_END_X + 0.10, totalHeight / 2, WELL_CENTER_Z]} material={A.plasterWallMat} receiveShadow>
          <boxGeometry args={[0.20, totalHeight, wellWidthZ + 0.4]} />
        </mesh>
      </RigidBody>

      {/* 2. ALL 7 FLOOR LANDING PORTALS, LINTELS, FIRE CALL-POINTS & END RAILINGS */}
      {Array.from({ length: NUM_FLOORS }).map((_, fIdx) => (
        <StairwellFloorLandingDetails key={`landing-${fIdx}`} floorIdx={fIdx} />
      ))}

      {/* 3. SIX CONTINUOUS FLOOR-TO-FLOOR SWITCHBACK STAIRCASE TRANSITIONS (1->2, 2->3, ..., 6->7) */}
      {Array.from({ length: NUM_FLOORS - 1 }).map((_, fIdx) => (
        <StairFloorTransition key={`flight-${fIdx}`} floorIdx={fIdx} playerPosRef={playerPosRef} />
      ))}
    </group>
  );
}

/**
 * EndStairwellFloorTransition
 * Single floor-to-floor U-shaped switchback transition in End-Stairwell local coordinates:
 * - Local Origin: Floor 1 portal center at [27.80, 0, portalZ], rotated so +Z_local runs away from corridor.
 * - Flight 1 (Left lane, X_local = +0.72): Z_local 0.00 -> 2.80, climbs floorY -> floorY + 1.70
 * - Intermediate Landing: Z_local 2.80 -> 4.60, X_local -1.40..+1.40 at floorY + 1.70
 * - Flight 2 (Right lane, X_local = -0.72): Z_local 2.80 -> 0.00, climbs floorY + 1.70 -> floorY + 3.40
 */
function EndStairwellFloorTransition({ floorIdx, wellX, playerPosRef }) {
  const floorY = floorIdx * FLOOR_HEIGHT;
  const A = getStairAssets();
  const lightRef = useRef();

  const endFlightW = 1.32;
  const endWellW = 2.80;
  const endHalfX = endWellW / 2; // 1.40
  const f1X = 0.72;
  const f2X = -0.72;
  const landStartZ = 2.80;
  const landEndZ = 4.60;

  const rampRun = 2.88;
  const rampLen = Math.hypot(rampRun, HALF_H);
  const rampAngle = Math.atan2(HALF_H, rampRun);
  const cosT = Math.cos(rampAngle);
  const sinT = Math.sin(rampAngle);
  const ht = 0.08;

  useFrame(() => {
    const p = playerPosRef?.current;
    if (!p || !lightRef.current) return;
    const dx = Math.abs(p[0] - wellX);
    const dy = Math.abs(p[1] - (floorY + HALF_H));
    lightRef.current.visible = dx < 7.0 && dy < 4.8 && (p[2] < -4.0 || p[2] > 35.0);
  });

  return (
    <group>
      {/* 1. FLIGHT 1 STEPS (Left Lane: X_local = +0.72, Z_local: 0 -> 2.80) */}
      <group>
        {Array.from({ length: STEPS_PER_FLIGHT }).map((_, i) => {
          const sz = i * TREAD_D + TREAD_D / 2;
          const topY = floorY + (i + 1) * RISER_H;
          const riserCenterY = topY - RISER_H / 2 - 0.03;
          return (
            <group key={`ef1-${i}`}>
              <mesh position={[f1X, riserCenterY, sz]} material={A.riserMat} castShadow receiveShadow>
                <boxGeometry args={[endFlightW, RISER_H + 0.06, TREAD_D + 0.01]} />
              </mesh>
              <mesh position={[f1X, topY - 0.014, sz - 0.008]} material={A.concreteTreadMat} receiveShadow>
                <boxGeometry args={[endFlightW, 0.028, TREAD_D + 0.02]} />
              </mesh>
              <mesh position={[f1X, topY - 0.012, sz - TREAD_D / 2 - 0.006]} material={A.nosingMat}>
                <boxGeometry args={[endFlightW, 0.032, 0.024]} />
              </mesh>
              {/* Stepped grey skirting along left outer wall */}
              <mesh position={[endHalfX - 0.015, topY + 0.045, sz]} material={A.skirtingMat}>
                <boxGeometry args={[0.025, 0.11, TREAD_D + 0.02]} />
              </mesh>
            </group>
          );
        })}

        {/* Sloped plaster soffit beneath Flight 1 */}
        <mesh position={[f1X, floorY + HALF_H / 2 - 0.14, 1.40]} rotation={[-rampAngle, 0, 0]} material={A.soffitMat}>
          <boxGeometry args={[endFlightW, 0.12, 3.28]} />
        </mesh>

        {/* Center Metal Railing along Flight 1 */}
        <MetalRailingRun
          start={[0.04, floorY + 0.06, 0.05]}
          end={[0.04, floorY + HALF_H, landStartZ - 0.05]}
        />
      </group>

      {/* 2. INTERMEDIATE CONCRETE LANDING (Z_local: 2.80..4.60, Y = floorY + 1.70) */}
      <group>
        <mesh position={[0, floorY + HALF_H - 0.08, (landStartZ + landEndZ) / 2]} material={A.landingFloorMat} receiveShadow>
          <boxGeometry args={[endWellW, 0.16, landEndZ - landStartZ]} />
        </mesh>
        <mesh position={[0, floorY + HALF_H - 0.165, (landStartZ + landEndZ) / 2]} material={A.soffitMat}>
          <boxGeometry args={[endWellW, 0.02, landEndZ - landStartZ]} />
        </mesh>
        <mesh position={[0, floorY + HALF_H + 0.055, landEndZ - 0.015]} material={A.skirtingMat}>
          <boxGeometry args={[endWellW, 0.11, 0.025]} />
        </mesh>
        <mesh position={[endHalfX - 0.015, floorY + HALF_H + 0.055, (landStartZ + landEndZ) / 2]} material={A.skirtingMat}>
          <boxGeometry args={[0.025, 0.11, landEndZ - landStartZ]} />
        </mesh>
        <mesh position={[-endHalfX + 0.015, floorY + HALF_H + 0.055, (landStartZ + landEndZ) / 2]} material={A.skirtingMat}>
          <boxGeometry args={[0.025, 0.11, landEndZ - landStartZ]} />
        </mesh>
      </group>

      {/* 3. FLIGHT 2 STEPS (Right Lane: X_local = -0.72, Z_local: 2.80 -> 0) */}
      <group>
        {Array.from({ length: STEPS_PER_FLIGHT }).map((_, i) => {
          const sz = landStartZ - i * TREAD_D - TREAD_D / 2;
          const topY = floorY + HALF_H + (i + 1) * RISER_H;
          const riserCenterY = topY - RISER_H / 2 - 0.03;
          return (
            <group key={`ef2-${i}`}>
              <mesh position={[f2X, riserCenterY, sz]} material={A.riserMat} castShadow receiveShadow>
                <boxGeometry args={[endFlightW, RISER_H + 0.06, TREAD_D + 0.01]} />
              </mesh>
              <mesh position={[f2X, topY - 0.014, sz + 0.008]} material={A.concreteTreadMat} receiveShadow>
                <boxGeometry args={[endFlightW, 0.028, TREAD_D + 0.02]} />
              </mesh>
              <mesh position={[f2X, topY - 0.012, sz + TREAD_D / 2 + 0.006]} material={A.nosingMat}>
                <boxGeometry args={[endFlightW, 0.032, 0.024]} />
              </mesh>
              <mesh position={[-endHalfX + 0.015, topY + 0.045, sz]} material={A.skirtingMat}>
                <boxGeometry args={[0.025, 0.11, TREAD_D + 0.02]} />
              </mesh>
            </group>
          );
        })}

        {/* Sloped plaster soffit beneath Flight 2 */}
        <mesh position={[f2X, floorY + HALF_H + HALF_H / 2 - 0.14, 1.40]} rotation={[rampAngle, 0, 0]} material={A.soffitMat}>
          <boxGeometry args={[endFlightW, 0.12, 3.28]} />
        </mesh>

        {/* Center Metal Railing along Flight 2 */}
        <MetalRailingRun
          start={[-0.04, floorY + HALF_H, landStartZ - 0.05]}
          end={[-0.04, floorY + FLOOR_HEIGHT + 0.04, 0.05]}
        />
      </group>

      {/* 4. GRILLED WINDOW ON BACK STAIRWELL WALL + TUBE LIGHT */}
      <GrilledWindow
        position={[0, floorY + HALF_H + 1.45, landEndZ - 0.02]}
        rotation={[0, Math.PI, 0]}
        width={1.15}
        height={1.32}
        barSpacing={0.10}
      />
      <group position={[0, floorY + FLOOR_HEIGHT - 0.24, landEndZ - 0.18]}>
        <mesh material={A.fixtureBodyMat}><boxGeometry args={[1.25, 0.06, 0.06]} /></mesh>
        <mesh position={[0, -0.02, -0.02]} material={A.tubeGlowMat}><boxGeometry args={[1.18, 0.025, 0.04]} /></mesh>
        <pointLight ref={lightRef} position={[0, -0.2, -0.4]} intensity={1.85} distance={9} color="#fff9ef" visible={false} />
      </group>

      {/* 5. EXACT RAPIER COLLIDERS FOR END STAIRWELL */}
      <RigidBody type="fixed" colliders={false}>
        {/* Flight 1 ramp collider: Z_local -0.12 -> 2.76, rising +Y along +Z_local */}
        <CuboidCollider
          args={[endFlightW / 2, ht, rampLen / 2]}
          position={[f1X, floorY + HALF_H / 2 - ht * cosT, 1.32 + ht * sinT]}
          rotation={[-rampAngle, 0, 0]}
        />

        {/* Intermediate Landing Collider */}
        <CuboidCollider
          args={[endWellW / 2, 0.08, (landEndZ - landStartZ) / 2]}
          position={[0, floorY + HALF_H - 0.08, (landStartZ + landEndZ) / 2]}
        />

        {/* Flight 2 ramp collider: Z_local 2.84 -> -0.04, rising +Y along -Z_local */}
        <CuboidCollider
          args={[endFlightW / 2, ht, rampLen / 2]}
          position={[f2X, floorY + HALF_H + HALF_H / 2 - ht * cosT, 1.40 - ht * sinT]}
          rotation={[rampAngle, 0, 0]}
        />

        {/* Center divider & railing colliders */}
        <CuboidCollider args={[0.06, FLOOR_HEIGHT / 2, 1.45]} position={[0, floorY + FLOOR_HEIGHT / 2, 1.45]} />
      </RigidBody>
    </group>
  );
}

/**
 * EndStairwellFloorDetails
 * Portal beam, floor badge, fire call-point, and Floor 1 / Floor 7 end safety railings.
 */
function EndStairwellFloorDetails({ floorIdx }) {
  const floorY = floorIdx * FLOOR_HEIGHT;
  const floorLabel = floorIdx === 0 ? 'GROUND FL' : `FLOOR ${floorIdx}`;
  const A = getStairAssets();

  return (
    <group>
      {/* Overhead Concrete Lintel Beam across Portal */}
      <mesh position={[0, floorY + 2.82, 0.08]} material={A.lintelMat} castShadow>
        <boxGeometry args={[2.80, 0.44, 0.24]} />
      </mesh>
      <mesh position={[0, floorY + 2.75, -0.055]} rotation={[0, Math.PI, 0]} material={getPlaqueMaterial(floorLabel, 'floor')}>
        <planeGeometry args={[0.62, 0.20]} />
      </mesh>

      {/* Red Fire Call-Point + White Vertical Conduit on Left Wall */}
      <group position={[1.365, floorY, 0.18]}>
        <mesh position={[0, 1.45, 0]} material={A.fireRedMat} castShadow>
          <boxGeometry args={[0.05, 0.11, 0.11]} />
        </mesh>
        <mesh position={[0.01, 2.15, 0]} material={A.conduitWhiteMat}>
          <cylinderGeometry args={[0.012, 0.012, 1.35, 8]} />
        </mesh>
      </group>

      {/* Floor 1 safety railing blocking lower right well */}
      {floorIdx === 0 && (
        <group>
          <MetalRailingRun start={[-0.04, floorY, 0.04]} end={[-1.36, floorY, 0.04]} />
          <RigidBody type="fixed" colliders={false}>
            <CuboidCollider args={[0.66, 0.50, 0.05]} position={[-0.70, floorY + 0.50, 0.04]} />
          </RigidBody>
        </group>
      )}

      {/* Floor 7 safety railing blocking upper left well */}
      {floorIdx === NUM_FLOORS - 1 && (
        <group>
          <MetalRailingRun start={[1.36, floorY, 0.04]} end={[0.04, floorY, 0.04]} />
          <RigidBody type="fixed" colliders={false}>
            <CuboidCollider args={[0.66, 0.50, 0.05]} position={[0.70, floorY + 0.50, 0.04]} />
          </RigidBody>
        </group>
      )}
    </group>
  );
}

/**
 * HostelEndStaircase
 * 7-floor U-shaped concrete staircase placed flush against either end wall of HostelConnectingCorridor:
 * - facing="north" at [27.80, 0, -7.40] (opens directly ahead from Wing A end wall)
 * - facing="south" at [27.80, 0, +38.80] (opens directly from opposite Wing B end wall)
 */
export function HostelEndStaircase({
  position = [27.80, 0, -7.40],
  facing = 'north',
  playerPosRef = null,
}) {
  const A = useMemo(() => getStairAssets(), []);
  const totalHeight = NUM_FLOORS * FLOOR_HEIGHT; // 23.80m
  const endWellW = 2.80;
  const wellLenZ = 4.60;
  const rotY = facing === 'north' ? Math.PI : 0;

  return (
    <group position={position} rotation={[0, rotY, 0]}>
      {/* Full-height 7-floor plaster enclosure & roof */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[endWellW / 2, 0.08, wellLenZ / 2]} position={[0, -0.08, wellLenZ / 2]} />
        <mesh position={[0, -0.08, wellLenZ / 2]} material={A.landingFloorMat} receiveShadow>
          <boxGeometry args={[endWellW, 0.16, wellLenZ]} />
        </mesh>

        <CuboidCollider args={[endWellW / 2 + 0.12, 0.10, wellLenZ / 2 + 0.1]} position={[0, totalHeight + 0.10, wellLenZ / 2]} />
        <mesh position={[0, totalHeight + 0.10, wellLenZ / 2]} material={A.lintelMat}>
          <boxGeometry args={[endWellW + 0.24, 0.20, wellLenZ + 0.2]} />
        </mesh>

        {/* Left Side Wall */}
        <CuboidCollider args={[0.10, totalHeight / 2, wellLenZ / 2]} position={[endWellW / 2 + 0.10, totalHeight / 2, wellLenZ / 2]} />
        <mesh position={[endWellW / 2 + 0.10, totalHeight / 2, wellLenZ / 2]} material={A.plasterWallMat} receiveShadow>
          <boxGeometry args={[0.20, totalHeight, wellLenZ]} />
        </mesh>

        {/* Right Side Wall */}
        <CuboidCollider args={[0.10, totalHeight / 2, wellLenZ / 2]} position={[-endWellW / 2 - 0.10, totalHeight / 2, wellLenZ / 2]} />
        <mesh position={[-endWellW / 2 - 0.10, totalHeight / 2, wellLenZ / 2]} material={A.plasterWallMat} receiveShadow>
          <boxGeometry args={[0.20, totalHeight, wellLenZ]} />
        </mesh>

        {/* Far End Wall (Z_local = 4.60) */}
        <CuboidCollider args={[(endWellW + 0.4) / 2, totalHeight / 2, 0.10]} position={[0, totalHeight / 2, wellLenZ + 0.10]} />
        <mesh position={[0, totalHeight / 2, wellLenZ + 0.10]} material={A.plasterWallMat} receiveShadow>
          <boxGeometry args={[endWellW + 0.4, totalHeight, 0.20]} />
        </mesh>
      </RigidBody>

      {Array.from({ length: NUM_FLOORS }).map((_, fIdx) => (
        <EndStairwellFloorDetails key={`end-det-${facing}-${fIdx}`} floorIdx={fIdx} />
      ))}

      {Array.from({ length: NUM_FLOORS - 1 }).map((_, fIdx) => (
        <EndStairwellFloorTransition
          key={`end-flt-${facing}-${fIdx}`}
          floorIdx={fIdx}
          wellX={position[0]}
          playerPosRef={playerPosRef}
        />
      ))}
    </group>
  );
}
