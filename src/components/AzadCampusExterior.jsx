import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import { FLOOR_HEIGHT, NUM_FLOORS, START_X, BAY_LEN } from '../utils/worldSimulation';
import { atmosphereBridge, graphicsBridge } from '../utils/graphicsSettings';

let _azadAssets = null;
function getAzadAssets() {
  if (_azadAssets) return _azadAssets;

  // 1. Weathered Off-White / Light-Grey Exposed Concrete Exterior (Photographs 1 & 2)
  const concCanvas = document.createElement('canvas');
  concCanvas.width = 512;
  concCanvas.height = 512;
  const cctx = concCanvas.getContext('2d');
  if (cctx) {
    cctx.fillStyle = '#dddad3';
    cctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4200; i++) {
      cctx.fillStyle = i % 2 === 0 ? 'rgba(60,58,54,0.04)' : 'rgba(255,255,255,0.04)';
      cctx.fillRect((i * 89) % 512, (i * 157) % 512, 3 + (i % 5), 3 + (i % 4));
    }
    // Subtle horizontal formwork panel seams
    cctx.strokeStyle = 'rgba(110,106,100,0.22)';
    cctx.lineWidth = 2;
    for (let y = 0; y < 512; y += 128) {
      cctx.beginPath(); cctx.moveTo(0, y); cctx.lineTo(512, y); cctx.stroke();
    }
  }
  const concTex = new THREE.CanvasTexture(concCanvas);
  concTex.wrapS = concTex.wrapT = THREE.RepeatWrapping;
  concTex.repeat.set(2, 2);
  concTex.anisotropy = 16;
  concTex.colorSpace = THREE.SRGBColorSpace;

  // 2. Large Green Campus Grass Field Texture (Photograph 1 foreground!)
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 512;
  grassCanvas.height = 512;
  const gctx = grassCanvas.getContext('2d');
  if (gctx) {
    gctx.fillStyle = '#5c8438';
    gctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6500; i++) {
      gctx.fillStyle = i % 3 === 0 ? 'rgba(118,154,66,0.22)' : i % 3 === 1 ? 'rgba(62,92,34,0.22)' : 'rgba(148,142,84,0.14)';
      gctx.fillRect((i * 73) % 512, (i * 197) % 512, 3 + (i % 4), 2 + (i % 5));
    }
  }
  const grassTex = new THREE.CanvasTexture(grassCanvas);
  grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
  grassTex.repeat.set(22, 36);
  grassTex.anisotropy = 16;
  grassTex.colorSpace = THREE.SRGBColorSpace;

  // 3. Paved Asphalt Campus Road Texture (Photograph 2!)
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const rctx = roadCanvas.getContext('2d');
  if (rctx) {
    rctx.fillStyle = '#484c52';
    rctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4200; i++) {
      rctx.fillStyle = i % 2 === 0 ? 'rgba(20,22,25,0.14)' : 'rgba(215,220,225,0.08)';
      rctx.fillRect((i * 97) % 512, (i * 163) % 512, 2 + (i % 3), 2 + (i % 3));
    }
    // Center dashed lane markings + edge lines
    rctx.fillStyle = 'rgba(242, 245, 248, 0.85)';
    rctx.fillRect(16, 0, 10, 512);
    rctx.fillRect(486, 0, 10, 512);
    for (let y = 20; y < 512; y += 128) {
      rctx.fillRect(250, y, 12, 72);
    }
  }
  const roadTex = new THREE.CanvasTexture(roadCanvas);
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
  roadTex.repeat.set(1, 22);
  roadTex.anisotropy = 16;
  roadTex.colorSpace = THREE.SRGBColorSpace;

  // 4. Red "AZAD BHAWAN" Facade Sign Texture (visible on Photograph 1!)
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 96;
  const sctx = signCanvas.getContext('2d');
  if (sctx) {
    sctx.fillStyle = '#dddad3';
    sctx.fillRect(0, 0, 512, 96);
    sctx.fillStyle = '#991b1b';
    sctx.font = '800 44px ui-sans-serif, system-ui, sans-serif';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText('AZAD BHAWAN', 256, 49);
  }
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;

  _azadAssets = {
    concreteMat: new THREE.MeshStandardMaterial({
      map: concTex,
      roughness: 0.84,
      metalness: 0.03,
      envMapIntensity: 0.55,
    }),
    darkSpandrelMat: new THREE.MeshStandardMaterial({
      color: '#464a50',
      roughness: 0.78,
      metalness: 0.06,
    }),
    recessWindowGlassMat: new THREE.MeshPhysicalMaterial({
      color: '#1f2937',
      roughness: 0.14,
      metalness: 0.35,
      clearcoat: 0.9,
      envMapIntensity: 1.2,
    }),
    towerSlotMat: new THREE.MeshPhysicalMaterial({
      color: '#93a6b8',
      roughness: 0.22,
      metalness: 0.25,
      transparent: true,
      opacity: 0.72,
    }),
    louverSlatsMat: new THREE.MeshStandardMaterial({ color: '#272a2e', roughness: 0.55 }),
    grassMat: new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94, metalness: 0 }),
    roadMat: new THREE.MeshPhysicalMaterial({ map: roadTex, bumpMap: roadTex, bumpScale: 0.014, roughness: 0.78, metalness: 0.05, clearcoat: 0.0, clearcoatRoughness: 0.2 }),
    sidewalkMat: new THREE.MeshStandardMaterial({ color: '#9ea29d', bumpMap: concTex, bumpScale: 0.010, roughness: 0.86 }),
    curbMat: new THREE.MeshStandardMaterial({ color: '#bfc3be', roughness: 0.84 }),
    fenceMat: new THREE.MeshStandardMaterial({ color: '#1f242b', roughness: 0.38, metalness: 0.75 }),
    poleMat: new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.28, metalness: 0.85 }),
    lampHeadMat: new THREE.MeshStandardMaterial({ color: '#fef3c7', emissive: '#ffdf9e', emissiveIntensity: 0.25, roughness: 0.25 }),
    benchWoodMat: new THREE.MeshStandardMaterial({ color: '#7c5333', roughness: 0.76 }),
    skylineMat: new THREE.MeshStandardMaterial({ color: '#a5b0bc', roughness: 0.88 }),
    trunkMat: new THREE.MeshStandardMaterial({ color: '#5c4635', roughness: 0.92 }),
    canopyMat: new THREE.MeshStandardMaterial({ color: '#457629', roughness: 0.78 }),
    hedgeMat: new THREE.MeshStandardMaterial({ color: '#3b6424', roughness: 0.82 }),
    signMat: new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.75 }),
  };

  return _azadAssets;
}

/**
 * Playable AZAD (A, B) Exterior Architectural Cladding (Photographs 1 & 2)
 * Wraps the playable 7-floor Wing A, East Balcony & Wing B interior with:
 * - Projecting White/Light-Grey Concrete Stair/End Towers (25.8m tall) with tall vertical glass slots & louvers
 * - Exposed concrete columns & dark charcoal horizontal spandrel bands along Wing A North, Wing B South & East facade
 * - Red "AZAD BHAWAN" ground-level fascia sign + Rooftop water tank/stair headhouses + Perimeter colliders
 */
function AzadABExteriorShell() {
  const A = getAzadAssets();
  const H = NUM_FLOORS * FLOOR_HEIGHT; // 23.80m
  const towerH = H + 2.4; // 26.20m projecting architectural stair towers

  return (
    <group>
      {/* 1. Ground-Level Campus Sidewalk Apron under & around East Balcony Porch */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[2.0, 0.05, 36.0]} position={[33.6, -0.31, 15.7]} />
        <mesh position={[33.6, -0.26, 15.7]} rotation={[-Math.PI / 2, 0, 0]} material={A.sidewalkMat} receiveShadow>
          <planeGeometry args={[4.0, 72.0]} />
        </mesh>

        {/* Wing A North-East Corner Tower Crown & Outer East Cladding (leaves HostelEndStaircase interior completely open!) */}
        <mesh position={[30.0, H + 1.2, -9.8]} material={A.concreteMat} castShadow receiveShadow>
          <boxGeometry args={[3.4, 2.4, 4.8]} />
        </mesh>
        <mesh position={[31.72, H / 2, -9.8]} material={A.concreteMat} castShadow receiveShadow>
          <boxGeometry args={[0.16, H, 4.8]} />
        </mesh>
        <mesh position={[31.84, towerH / 2, -9.8]} material={A.towerSlotMat}>
          <boxGeometry args={[0.08, towerH - 3.6, 1.4]} />
        </mesh>

        {/* Wing B South-East Corner Tower Crown & Outer East Cladding (leaves HostelEndStaircase interior completely open!) */}
        <mesh position={[30.0, H + 1.2, 41.2]} material={A.concreteMat} castShadow receiveShadow>
          <boxGeometry args={[3.4, 2.4, 4.8]} />
        </mesh>
        <mesh position={[31.72, H / 2, 41.2]} material={A.concreteMat} castShadow receiveShadow>
          <boxGeometry args={[0.16, H, 4.8]} />
        </mesh>
        <mesh position={[31.84, towerH / 2, 41.2]} material={A.towerSlotMat}>
          <boxGeometry args={[0.08, towerH - 3.6, 1.4]} />
        </mesh>

        {/* Wing A & Wing B West Projecting Concrete Towers (Z = -15.4 .. +5.0 & +28.0 .. +48.2) */}
        <mesh position={[-32.4, H + 1.1, -13.8]} material={A.concreteMat} castShadow>
          <boxGeometry args={[4.0, 2.2, 3.6]} />
        </mesh>
        <mesh position={[-32.4, H + 1.1, 46.6]} material={A.concreteMat} castShadow>
          <boxGeometry args={[4.0, 2.2, 3.6]} />
        </mesh>
      </RigidBody>

      {/* Red "AZAD BHAWAN" Fascia Nameplate above Ground Floor Porch Beam (Photograph 1!) */}
      <mesh position={[31.66, 3.04, 2.8]} rotation={[0, Math.PI / 2, 0]} material={A.signMat}>
        <planeGeometry args={[2.8, 0.52]} />
      </mesh>
      <mesh position={[31.66, 3.04, 28.0]} rotation={[0, Math.PI / 2, 0]} material={A.signMat}>
        <planeGeometry args={[2.8, 0.52]} />
      </mesh>

      {/* Wing A North Exterior (Z = -25.6) & Wing B South Exterior (Z = +57.0) Exposed Concrete Grid */}
      {[-25.62, 57.02].map((extZ, wi) => (
        <group key={`ext-wing-${wi}`}>
          {/* Full-height vertical white concrete structural bay columns (between window bays so no window blocked!) */}
          {Array.from({ length: 12 }).map((_, ci) => {
            const colX = START_X - 2.4 + ci * BAY_LEN;
            return (
              <mesh key={`wcol-${wi}-${ci}`} position={[colX, H / 2, extZ]} material={A.concreteMat} castShadow receiveShadow>
                <boxGeometry args={[0.42, H + 0.5, 0.36]} />
              </mesh>
            );
          })}
          {/* Horizontal Dark Charcoal Spandrels + Light Concrete Slab Bands for room floors 1..7 (Ground Floor is open-pillared!) */}
          {Array.from({ length: NUM_FLOORS - 1 }).map((_, ri) => {
            const fi = ri + 1;
            const fy = fi * FLOOR_HEIGHT;
            return (
              <group key={`wband-${wi}-${fi}`}>
                <mesh position={[0, fy + 0.42, extZ]} material={A.darkSpandrelMat} receiveShadow>
                  <boxGeometry args={[53.2, 0.84, 0.18]} />
                </mesh>
                <mesh position={[0, fy + 2.85, extZ]} material={A.darkSpandrelMat} receiveShadow>
                  <boxGeometry args={[53.2, 0.72, 0.18]} />
                </mesh>
                <mesh position={[0, fy + FLOOR_HEIGHT - 0.12, extZ + (wi === 0 ? -0.10 : 0.10)]} material={A.concreteMat} castShadow>
                  <boxGeometry args={[53.6, 0.24, 0.34]} />
                </mesh>
              </group>
            );
          })}
        </group>
      ))}
    </group>
  );
}

/**
 * Neighbouring 7-Storey AZAD (C, D) Hostel Building on the LEFT side (when viewing from East grass lawn!)
 * Matches Photograph 1 & 2's exposed white/light-grey concrete grid, projecting towers & dark spandrel rhythm
 */
function AzadCDNeighborBuilding({ position = [2.0, -0.28, 102.0] }) {
  const A = getAzadAssets();
  const cols = 12;
  const colSpacing = 4.6;
  const wingLen = (cols - 1) * colSpacing; // 50.6m
  const wingDepth = 36.0;
  const H = NUM_FLOORS * FLOOR_HEIGHT; // 23.80m
  const towerH = H + 2.5;

  const colRef = useRef();
  const spandrelRef = useRef();
  const glassRef = useRef();

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (colRef.current) {
      let idx = 0;
      for (let f = 0; f < NUM_FLOORS; f++) {
        for (let c = 0; c < cols; c++) {
          const z = -wingLen / 2 + c * colSpacing;
          dummy.position.set(wingDepth / 2 + 0.15, f * FLOOR_HEIGHT + FLOOR_HEIGHT / 2, z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          colRef.current.setMatrixAt(idx++, dummy.matrix);
        }
      }
      colRef.current.instanceMatrix.needsUpdate = true;
    }

    if (spandrelRef.current && glassRef.current) {
      for (let f = 0; f < NUM_FLOORS; f++) {
        // Horizontal exposed concrete floor spandrel
        dummy.position.set(wingDepth / 2 + 0.12, f * FLOOR_HEIGHT + 0.45, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        spandrelRef.current.setMatrixAt(f, dummy.matrix);

        // Recessed dark-grey window/balcony strip
        dummy.position.set(wingDepth / 2 - 0.15, f * FLOOR_HEIGHT + 1.95, 0);
        dummy.updateMatrix();
        glassRef.current.setMatrixAt(f, dummy.matrix);
      }
      spandrelRef.current.instanceMatrix.needsUpdate = true;
      glassRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [wingLen, cols, colSpacing]);

  return (
    <group position={position}>
      {/* Solid Structural Body + Rapier Physics Colliders */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[wingDepth / 2, H / 2, wingLen / 2]} position={[0, H / 2, 0]} />
        <mesh position={[0, H / 2, 0]} material={A.darkSpandrelMat} castShadow receiveShadow>
          <boxGeometry args={[wingDepth, H, wingLen]} />
        </mesh>

        {/* Projecting Left (South) & Right (North) White Concrete End Stair Towers (Photograph 1!) */}
        <CuboidCollider args={[2.2, towerH / 2, 3.2]} position={[wingDepth / 2 + 0.4, towerH / 2, -wingLen / 2 - 2.6]} />
        <mesh position={[wingDepth / 2 + 0.4, towerH / 2, -wingLen / 2 - 2.6]} material={A.concreteMat} castShadow receiveShadow>
          <boxGeometry args={[4.4, towerH, 6.4]} />
        </mesh>
        <mesh position={[wingDepth / 2 + 2.62, towerH / 2, -wingLen / 2 - 2.6]} material={A.towerSlotMat}>
          <boxGeometry args={[0.10, towerH - 3.6, 1.5]} />
        </mesh>

        <CuboidCollider args={[2.2, towerH / 2, 3.2]} position={[wingDepth / 2 + 0.4, towerH / 2, wingLen / 2 + 2.6]} />
        <mesh position={[wingDepth / 2 + 0.4, towerH / 2, wingLen / 2 + 2.6]} material={A.concreteMat} castShadow receiveShadow>
          <boxGeometry args={[4.4, towerH, 6.4]} />
        </mesh>
        <mesh position={[wingDepth / 2 + 2.62, towerH / 2, wingLen / 2 + 2.6]} material={A.towerSlotMat}>
          <boxGeometry args={[0.10, towerH - 3.6, 1.5]} />
        </mesh>

        {/* Center Projecting Stair Tower */}
        <CuboidCollider args={[2.1, towerH / 2, 2.1]} position={[wingDepth / 2 + 0.9, towerH / 2, 0]} />
        <mesh position={[wingDepth / 2 + 0.9, towerH / 2, 0]} material={A.concreteMat} castShadow receiveShadow>
          <boxGeometry args={[4.2, towerH, 4.2]} />
        </mesh>
        <mesh position={[wingDepth / 2 + 3.02, towerH / 2, 0]} material={A.towerSlotMat}>
          <boxGeometry args={[0.10, towerH - 3.6, 1.25]} />
        </mesh>
      </RigidBody>

      {/* Roof Coping Slab */}
      <mesh position={[0, H + 0.20, 0]} material={A.concreteMat} castShadow>
        <boxGeometry args={[wingDepth + 0.8, 0.40, wingLen + 1.2]} />
      </mesh>

      {/* Instanced Exposed Concrete Facade Grid & Dark Window/Balcony Bands */}
      <instancedMesh ref={colRef} args={[null, null, cols * NUM_FLOORS]} material={A.concreteMat} castShadow>
        <boxGeometry args={[0.55, FLOOR_HEIGHT, 0.52]} />
      </instancedMesh>
      <instancedMesh ref={spandrelRef} args={[null, null, NUM_FLOORS]} material={A.concreteMat} castShadow>
        <boxGeometry args={[0.48, 0.92, wingLen]} />
      </instancedMesh>
      <instancedMesh ref={glassRef} args={[null, null, NUM_FLOORS]} material={A.recessWindowGlassMat}>
        <boxGeometry args={[0.25, 1.65, wingLen - 0.8]} />
      </instancedMesh>
    </group>
  );
}

/**
 * Instanced Campus Avenue Trees & Road Median Hedges
 */
function CampusVegetation({ lawnTrees }) {
  const A = getAzadAssets();
  const trunkRef = useRef();
  const crownRef = useRef();
  const hedgeRef = useRef();

  const hedgeCount = 34;

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (trunkRef.current && crownRef.current) {
      lawnTrees.forEach((t, i) => {
        dummy.position.set(t.x, -0.28 + t.h * 0.42, t.z);
        dummy.rotation.set(0, i * 0.7, 0);
        dummy.scale.set(t.s, t.h * 0.84, t.s);
        dummy.updateMatrix();
        trunkRef.current.setMatrixAt(i, dummy.matrix);

        dummy.position.set(t.x, -0.28 + t.h * 0.92, t.z);
        dummy.scale.set(t.s * 1.45, t.s * 1.25, t.s * 1.45);
        dummy.updateMatrix();
        crownRef.current.setMatrixAt(i, dummy.matrix);
      });
      trunkRef.current.instanceMatrix.needsUpdate = true;
      crownRef.current.instanceMatrix.needsUpdate = true;
    }

    if (hedgeRef.current) {
      for (let i = 0; i < hedgeCount; i++) {
        const hz = -36 + i * 5.2;
        dummy.position.set(44.4, 0.22, hz);
        dummy.rotation.set(0, (i % 3) * 0.4, 0);
        dummy.scale.set(1.1, 0.85, 2.4);
        dummy.updateMatrix();
        hedgeRef.current.setMatrixAt(i, dummy.matrix);
      }
      hedgeRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [lawnTrees]);

  return (
    <group>
      <instancedMesh ref={trunkRef} args={[null, null, lawnTrees.length]} material={A.trunkMat} castShadow>
        <cylinderGeometry args={[0.14, 0.20, 1, 8]} />
      </instancedMesh>
      <instancedMesh ref={crownRef} args={[null, null, lawnTrees.length]} material={A.canopyMat} castShadow>
        <dodecahedronGeometry args={[1.4, 1]} />
      </instancedMesh>
      <instancedMesh ref={hedgeRef} args={[null, null, hedgeCount]} material={A.hedgeMat} castShadow>
        <boxGeometry args={[0.9, 0.9, 1.9]} />
      </instancedMesh>
    </group>
  );
}

/**
 * Instanced Campus Details: Roadside Lamp Heads, Bollards, Park Benches & Distant Horizon Academic Blocks
 */
function CampusEnvironmentDetails({ streetLights }) {
  const A = getAzadAssets();
  const lampHeadRef = useRef();
  const bollardRef = useRef();
  const benchRef = useRef();
  const skylineRef = useRef();

  const benchZs = useMemo(() => [-14, 10, 32, 56, 82], []);
  const bollardZs = useMemo(() => Array.from({ length: 24 }, (_, i) => -32 + i * 7.5), []);
  const skylineSpecs = useMemo(() => [
    { x: 162, z: -58, w: 28, h: 24, d: 40 },
    { x: 168, z: 6, w: 24, h: 19, d: 34 },
    { x: 160, z: 66, w: 30, h: 28, d: 42 },
    { x: 155, z: 132, w: 26, h: 22, d: 36 },
    { x: 64, z: -92, w: 46, h: 20, d: 22 },
    { x: 108, z: -96, w: 38, h: 26, d: 24 },
  ], []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (lampHeadRef.current) {
      let idx = 0;
      streetLights.forEach((lz) => {
        for (const sx of [-1.45, 1.45]) {
          dummy.position.set(46.6 + sx, 8.66, lz);
          dummy.rotation.set(0, 0, sx < 0 ? -0.18 : 0.18);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          lampHeadRef.current.setMatrixAt(idx++, dummy.matrix);
        }
      });
      lampHeadRef.current.instanceMatrix.needsUpdate = true;
    }
    if (bollardRef.current) {
      bollardZs.forEach((bz, i) => {
        dummy.position.set(35.3, 0.18, bz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bollardRef.current.setMatrixAt(i, dummy.matrix);
      });
      bollardRef.current.instanceMatrix.needsUpdate = true;
    }
    if (benchRef.current) {
      benchZs.forEach((bz, i) => {
        dummy.position.set(48.8, 0.20, bz);
        dummy.rotation.set(0, -Math.PI / 2, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        benchRef.current.setMatrixAt(i, dummy.matrix);
      });
      benchRef.current.instanceMatrix.needsUpdate = true;
    }
    if (skylineRef.current) {
      skylineSpecs.forEach((b, i) => {
        dummy.position.set(b.x, b.h / 2 - 0.3, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(b.w, b.h, b.d);
        dummy.updateMatrix();
        skylineRef.current.setMatrixAt(i, dummy.matrix);
      });
      skylineRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [streetLights, bollardZs, benchZs, skylineSpecs]);

  return (
    <group>
      <instancedMesh ref={lampHeadRef} args={[null, null, streetLights.length * 2]} material={A.lampHeadMat}>
        <boxGeometry args={[0.48, 0.10, 0.24]} />
      </instancedMesh>
      <instancedMesh ref={bollardRef} args={[null, null, bollardZs.length]} material={A.curbMat}>
        <cylinderGeometry args={[0.09, 0.11, 0.72, 8]} />
      </instancedMesh>
      <instancedMesh ref={benchRef} args={[null, null, benchZs.length]} material={A.benchWoodMat} castShadow>
        <boxGeometry args={[1.6, 0.44, 0.52]} />
      </instancedMesh>
      <instancedMesh ref={skylineRef} args={[null, null, skylineSpecs.length]} material={A.skylineMat}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
    </group>
  );
}

/**
 * AzadCampusExterior
 * Complete Real-World Daytime/Dynamic-Weather Reconstruction (AZAD A, B + AZAD C, D + Lawn + Campus Road + Wetness!)
 */
export function AzadCampusExterior() {
  const A = getAzadAssets();

  useFrame(() => {
    const snap = atmosphereBridge.getSnapshot();
    const targetRoadRough = THREE.MathUtils.lerp(0.78, 0.22, snap.wetness);
    const targetClearcoat = snap.wetness * 0.85;
    if (Math.abs(A.roadMat.roughness - targetRoadRough) > 0.02) {
      A.roadMat.roughness = targetRoadRough;
      A.roadMat.clearcoat = targetClearcoat;
      A.sidewalkMat.roughness = THREE.MathUtils.lerp(0.86, 0.34, snap.wetness);
      A.roadMat.needsUpdate = true;
    }
    const targetEmissive = snap.nightLightsOn ? 2.4 : 0.25;
    if (Math.abs(A.lampHeadMat.emissiveIntensity - targetEmissive) > 0.05) {
      A.lampHeadMat.emissiveIntensity = targetEmissive;
    }
    const maxA = Math.min(graphicsBridge.maxGpuAnisotropy || 8, graphicsBridge.getPreset().anisotropy || 8);
    if (A.roadMat.map && A.roadMat.map.anisotropy !== maxA) {
      A.roadMat.map.anisotropy = maxA;
      A.roadMat.map.needsUpdate = true;
      A.grassMat.map.anisotropy = maxA;
      A.grassMat.map.needsUpdate = true;
    }
  });

  const lawnTrees = useMemo(() => [
    // Campus roadside trees & boundary saplings matching Photographs 1 & 2
    { x: 35.8, z: -20.0, h: 4.5, s: 1.0 },
    { x: 35.8, z: -6.0, h: 4.2, s: 0.92 },
    { x: 35.8, z: 24.5, h: 4.8, s: 1.08 },
    { x: 35.8, z: 48.0, h: 5.2, s: 1.15 },
    { x: 35.8, z: 62.0, h: 5.6, s: 1.25 },
    { x: 36.4, z: 86.0, h: 4.9, s: 1.10 },
    { x: 36.4, z: 112.0, h: 5.3, s: 1.20 },
    { x: 47.4, z: -12.0, h: 4.0, s: 0.85 },
    { x: 47.4, z: 14.0, h: 3.8, s: 0.82 },
    { x: 47.4, z: 36.0, h: 4.2, s: 0.90 },
    { x: 47.4, z: 68.0, h: 4.4, s: 0.95 },
    { x: 47.4, z: 96.0, h: 4.1, s: 0.88 },
    // Far perimeter treeline framing background campus
    { x: 118, z: -38, h: 6.5, s: 1.5 },
    { x: 122, z: -10, h: 7.0, s: 1.6 },
    { x: 120, z: 22, h: 6.4, s: 1.45 },
    { x: 124, z: 54, h: 6.8, s: 1.55 },
    { x: 120, z: 88, h: 6.6, s: 1.50 },
    { x: 122, z: 124, h: 7.2, s: 1.65 },
  ], []);

  const streetLights = [-24, 0, 24, 48, 72, 96, 120];

  return (
    <group>
      {/* 1. SOLID RAPIER PHYSICS GROUND COLLIDER COVERING ENTIRE CAMPUS & GRASS FIELD */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[110, 0.25, 130]} position={[55, -0.53, 45]} />
        {/* Huge Green Grass Lawn Field in Foreground (Photograph 1!) */}
        <mesh position={[97.2, -0.28, 45]} rotation={[-Math.PI / 2, 0, 0]} material={A.grassMat} receiveShadow>
          <planeGeometry args={[102, 260]} />
        </mesh>
        {/* Under-Building Concrete Apron Ground Base */}
        <mesh position={[-2.8, -0.32, 45]} rotation={[-Math.PI / 2, 0, 0]} material={A.sidewalkMat} receiveShadow>
          <planeGeometry args={[80, 260]} />
        </mesh>

        {/* Campus Asphalt Road running North-South in front of AZAD (A,B) & AZAD (C,D) (Photograph 2!) */}
        <mesh position={[41.0, -0.27, 45]} rotation={[-Math.PI / 2, 0, 0]} material={A.roadMat} receiveShadow>
          <planeGeometry args={[10.4, 240]} />
        </mesh>
        {/* Median Curbs & Steel Fence along Grass Field Edge (X = 46.6, Photograph 1!) */}
        <CuboidCollider args={[0.35, 0.25, 115]} position={[46.6, -0.05, 45]} />
        <mesh position={[46.6, -0.14, 45]} material={A.curbMat} receiveShadow>
          <boxGeometry args={[0.7, 0.28, 230]} />
        </mesh>
        {/* Steel Boundary Railing (with open walk-through gaps at Z = 5..12 & Z = 60..66 onto the grass lawn!) */}
        {[[-65, 4], [14, 58], [68, 150]].map(([z0, z1], fi) => {
          const len = z1 - z0;
          const cz = (z0 + z1) / 2;
          return (
            <group key={`fence-${fi}`} position={[47.8, 0, cz]}>
              <CuboidCollider args={[0.06, 0.55, len / 2]} position={[0, 0.55, 0]} />
              <mesh position={[0, 0.72, 0]} material={A.fenceMat}><boxGeometry args={[0.05, 0.05, len]} /></mesh>
              <mesh position={[0, 0.36, 0]} material={A.fenceMat}><boxGeometry args={[0.05, 0.04, len]} /></mesh>
            </group>
          );
        })}
      </RigidBody>

      {/* 2. Tall Campus Streetlights along the Road (Photographs 1 & 2) */}
      {streetLights.map((lz, idx) => (
        <group key={`day-sl-${idx}`} position={[46.6, -0.28, lz]}>
          <mesh position={[0, 4.4, 0]} material={A.poleMat} castShadow>
            <cylinderGeometry args={[0.06, 0.10, 8.8, 10]} />
          </mesh>
          <mesh position={[-0.75, 8.75, 0]} rotation={[0, 0, 0.25]} material={A.poleMat}>
            <cylinderGeometry args={[0.035, 0.045, 1.7, 8]} />
          </mesh>
          <mesh position={[0.75, 8.75, 0]} rotation={[0, 0, -0.25]} material={A.poleMat}>
            <cylinderGeometry args={[0.035, 0.045, 1.7, 8]} />
          </mesh>
        </group>
      ))}

      {/* 3. Leafy Avenue Trees, Trimmed Median Hedges & Instanced Street Details */}
      <CampusVegetation lawnTrees={lawnTrees} />
      <CampusEnvironmentDetails streetLights={streetLights} />

      {/* 4. AZAD (A, B) Exterior Architectural Cladding around Playable Hostel (RIGHT side when viewed from lawn) */}
      <AzadABExteriorShell />

      {/* 6. AZAD (C, D) Neighbouring 7-Storey Hostel Building (LEFT side when viewed from lawn, Photograph 1!) */}
      <AzadCDNeighborBuilding position={[2.0, -0.28, 102.0]} />
    </group>
  );
}
