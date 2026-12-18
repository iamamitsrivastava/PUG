import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';

let _campusAssets = null;
function getCampusAssets() {
  if (_campusAssets) return _campusAssets;

  // Slightly weathered institutional concrete walkway texture
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 512;
  pCanvas.height = 512;
  const pctx = pCanvas.getContext('2d');
  if (pctx) {
    pctx.fillStyle = '#737672';
    pctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 3600; i++) {
      pctx.fillStyle = i % 2 === 0 ? 'rgba(20,20,18,0.06)' : 'rgba(235,232,225,0.045)';
      pctx.fillRect((i * 89) % 512, (i * 157) % 512, 3 + (i % 4), 3 + (i % 4));
    }
    pctx.strokeStyle = 'rgba(32,34,32,0.45)';
    pctx.lineWidth = 3;
    for (let k = 0; k <= 512; k += 128) {
      pctx.beginPath(); pctx.moveTo(k, 0); pctx.lineTo(k, 512); pctx.stroke();
      pctx.beginPath(); pctx.moveTo(0, k); pctx.lineTo(512, k); pctx.stroke();
    }
  }
  const plazaTex = new THREE.CanvasTexture(pCanvas);
  plazaTex.wrapS = plazaTex.wrapT = THREE.RepeatWrapping;
  plazaTex.repeat.set(9, 18);
  plazaTex.anisotropy = 16;
  plazaTex.colorSpace = THREE.SRGBColorSpace;

  // Custom curved swan-neck arm tube geometry for Double-Headed Streetlights (Image 1!)
  const armCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.18, 0.55, 0),
    new THREE.Vector3(0.62, 0.92, 0),
    new THREE.Vector3(1.12, 0.88, 0),
  ]);
  const armGeoL = new THREE.TubeGeometry(armCurveL, 14, 0.036, 8, false);

  const armCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.18, 0.55, 0),
    new THREE.Vector3(-0.62, 0.92, 0),
    new THREE.Vector3(-1.12, 0.88, 0),
  ]);
  const armGeoR = new THREE.TubeGeometry(armCurveR, 14, 0.036, 8, false);

  // Arched tapered palm frond blade geometry (curved downward along +Z)
  const frondGeo = new THREE.BufferGeometry();
  const segs = 7;
  const verts = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const len = t * 2.15;
    const droop = -0.78 * t * t + 0.34 * t;
    const halfW = 0.24 * Math.sin(Math.pow(t, 0.7) * Math.PI);
    verts.push(-halfW, droop - 0.04 * halfW, len);
    verts.push(0, droop + 0.025, len);
    verts.push(halfW, droop - 0.04 * halfW, len);
    uvs.push(0, t, 0.5, t, 1, t);
    if (i < segs) {
      const r = i * 3;
      indices.push(r, r + 3, r + 1, r + 1, r + 3, r + 4);
      indices.push(r + 1, r + 4, r + 2, r + 2, r + 4, r + 5);
    }
  }
  frondGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  frondGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  frondGeo.setIndex(indices);
  frondGeo.computeVertexNormals();

  _campusAssets = {
    groundNightMat: new THREE.MeshStandardMaterial({ color: '#090e09', roughness: 0.96, metalness: 0 }),
    soilBedMat: new THREE.MeshStandardMaterial({ color: '#142012', roughness: 0.94 }),
    plazaMat: new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.68, metalness: 0.06, envMapIntensity: 0.65 }),
    curbMat: new THREE.MeshStandardMaterial({ color: '#6b6e6a', roughness: 0.85 }),
    trunkMat: new THREE.MeshStandardMaterial({ color: '#5c4b3b', roughness: 0.90 }),
    frondMat: new THREE.MeshStandardMaterial({
      color: '#5a8e36',
      roughness: 0.56,
      metalness: 0.04,
      side: THREE.DoubleSide,
      envMapIntensity: 0.5,
    }),
    bushMat: new THREE.MeshStandardMaterial({ color: '#396223', roughness: 0.78 }),
    poleMat: new THREE.MeshStandardMaterial({ color: '#aeb6bf', roughness: 0.28, metalness: 0.84 }),
    lampGlowMat: new THREE.MeshBasicMaterial({ color: '#fff9eb' }),
    heroFrameMat: new THREE.MeshStandardMaterial({ color: '#9c9286', roughness: 0.82, metalness: 0.04 }),
    heroTowerMat: new THREE.MeshStandardMaterial({ color: '#7e766d', roughness: 0.86 }),
    heroCorridorGlowMat: new THREE.MeshBasicMaterial({ color: '#fff7e8' }),
    heroDarkDoorMat: new THREE.MeshBasicMaterial({ color: '#262322' }),
    heroRailMat: new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.45, metalness: 0.6 }),
    armGeoL,
    armGeoR,
    frondGeo,
  };
  return _campusAssets;
}

/**
 * Instanced Palm Grove & Dense Tropical Bushes right outside the East Balcony (2 draw calls for 28 trees + 1 draw call for bushes!)
 */
function InstancedTropicalLandscaping() {
  const A = getCampusAssets();
  const trunkRef = useRef();
  const frondRef = useRef();
  const bushRef = useRef();

  const palmSpecs = useMemo(() => [
    // Close courtyard palms framing Floor 1-3 balconies (exact Image 1 composition)
    { x: 34.0, z: -9.5, h: 4.8, s: 0.95, tiltX: 0.05, tiltZ: -0.06 },
    { x: 35.8, z: -3.2, h: 4.1, s: 0.90, tiltX: -0.04, tiltZ: 0.05 },
    { x: 34.4, z: 2.8, h: 5.2, s: 1.05, tiltX: 0.06, tiltZ: 0.03 },
    { x: 36.6, z: 8.6, h: 4.4, s: 0.92, tiltX: -0.05, tiltZ: -0.04 },
    { x: 35.0, z: 14.5, h: 5.5, s: 1.02, tiltX: 0.03, tiltZ: 0.06 },
    { x: 34.6, z: 20.5, h: 4.3, s: 0.88, tiltX: 0.04, tiltZ: -0.05 },
    { x: 36.2, z: 26.2, h: 5.0, s: 0.98, tiltX: -0.03, tiltZ: 0.04 },
    { x: 34.5, z: 32.0, h: 4.5, s: 0.94, tiltX: 0.05, tiltZ: 0.03 },
    { x: 36.0, z: 37.8, h: 5.3, s: 1.04, tiltX: -0.04, tiltZ: -0.06 },
    { x: 34.8, z: 44.0, h: 4.9, s: 0.96, tiltX: 0.03, tiltZ: 0.05 },
    // Mid-courtyard taller palms rising behind shrubs & around streetlights
    { x: 43.2, z: -7.0, h: 6.8, s: 1.15, tiltX: 0.04, tiltZ: 0.04 },
    { x: 44.8, z: -0.5, h: 5.8, s: 1.08, tiltX: -0.06, tiltZ: -0.03 },
    { x: 42.6, z: 5.5, h: 6.4, s: 1.12, tiltX: 0.03, tiltZ: -0.05 },
    { x: 45.2, z: 11.8, h: 7.4, s: 1.20, tiltX: -0.04, tiltZ: 0.04 },
    { x: 43.4, z: 18.0, h: 6.1, s: 1.10, tiltX: 0.05, tiltZ: -0.03 },
    { x: 44.9, z: 24.4, h: 7.2, s: 1.18, tiltX: -0.03, tiltZ: 0.05 },
    { x: 43.0, z: 30.2, h: 6.5, s: 1.14, tiltX: 0.04, tiltZ: 0.02 },
    { x: 45.0, z: 36.5, h: 7.0, s: 1.16, tiltX: -0.05, tiltZ: -0.04 },
    { x: 43.8, z: 42.5, h: 6.2, s: 1.08, tiltX: 0.03, tiltZ: 0.05 },
    // Far garden palms framing the illuminated background building
    { x: 54.0, z: -4.0, h: 7.8, s: 1.22, tiltX: 0.03, tiltZ: -0.04 },
    { x: 55.6, z: 4.5, h: 6.9, s: 1.12, tiltX: -0.04, tiltZ: 0.03 },
    { x: 53.8, z: 13.0, h: 8.2, s: 1.25, tiltX: 0.05, tiltZ: 0.02 },
    { x: 56.0, z: 21.5, h: 7.3, s: 1.18, tiltX: -0.03, tiltZ: -0.05 },
    { x: 54.2, z: 29.8, h: 8.0, s: 1.20, tiltX: 0.04, tiltZ: 0.04 },
    { x: 55.4, z: 38.0, h: 7.1, s: 1.15, tiltX: -0.04, tiltZ: -0.03 },
    { x: 53.5, z: 46.5, h: 7.5, s: 1.16, tiltX: 0.03, tiltZ: 0.04 },
  ], []);

  const frondsPerPalm = 14;
  const totalTrunks = palmSpecs.length;
  const totalFronds = palmSpecs.length * frondsPerPalm;
  const bushCount = 68;

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    if (trunkRef.current && frondRef.current) {
      let fi = 0;
      palmSpecs.forEach((p, ti) => {
        // Trunk
        dummy.position.set(p.x, p.h / 2 - 0.30, p.z);
        dummy.rotation.set(p.tiltX, ti * 0.9, p.tiltZ);
        dummy.scale.set(p.s, p.h, p.s);
        dummy.updateMatrix();
        trunkRef.current.setMatrixAt(ti, dummy.matrix);

        // Crown center slightly offset by trunk tilt
        const topX = p.x + Math.sin(p.tiltZ) * p.h * 0.4;
        const topY = p.h - 0.32;
        const topZ = p.z + Math.sin(p.tiltX) * p.h * 0.4;

        for (let f = 0; f < frondsPerPalm; f++) {
          const upperLayer = f >= 7;
          const yaw = (f / (upperLayer ? 7 : 7)) * Math.PI * 2 + (upperLayer ? 0.42 : 0) + ti * 0.37;
          const pitch = upperLayer ? -0.34 : 0.06;
          dummy.position.set(topX, topY, topZ);
          dummy.rotation.set(pitch, yaw, 0, 'YXZ');
          const fScale = p.s * (upperLayer ? 0.88 : 1.05);
          dummy.scale.set(fScale, fScale, fScale);
          dummy.updateMatrix();
          frondRef.current.setMatrixAt(fi, dummy.matrix);

          // Catch warm lime streetlight hue on upper fronds, deeper forest green below
          color.setHSL(0.24 + ((f + ti) % 4) * 0.012, 0.56, upperLayer ? 0.44 : 0.28);
          frondRef.current.setColorAt(fi, color);
          fi++;
        }
      });
      trunkRef.current.instanceMatrix.needsUpdate = true;
      frondRef.current.instanceMatrix.needsUpdate = true;
      if (frondRef.current.instanceColor) frondRef.current.instanceColor.needsUpdate = true;
    }

    if (bushRef.current) {
      for (let i = 0; i < bushCount; i++) {
        const lane = i % 3;
        const bx = lane === 0 ? 33.4 + (i % 5) * 0.8 : lane === 1 ? 42.5 + (i % 6) * 0.9 : 53.0 + (i % 5) * 0.9;
        const bz = -14.0 + (i / bushCount) * 64.0;
        const bs = 0.75 + (i % 4) * 0.32;
        dummy.position.set(bx, -0.25 + bs * 0.45, bz);
        dummy.rotation.set((i % 3) * 0.2, i * 1.1, 0);
        dummy.scale.set(bs * 1.25, bs * 0.85, bs * 1.15);
        dummy.updateMatrix();
        bushRef.current.setMatrixAt(i, dummy.matrix);
        color.setHSL(0.26 + (i % 3) * 0.015, 0.52, 0.24 + (i % 4) * 0.04);
        bushRef.current.setColorAt(i, color);
      }
      bushRef.current.instanceMatrix.needsUpdate = true;
      if (bushRef.current.instanceColor) bushRef.current.instanceColor.needsUpdate = true;
    }
  }, [palmSpecs]);

  return (
    <group>
      <instancedMesh ref={trunkRef} args={[null, null, totalTrunks]} material={A.trunkMat} castShadow>
        <cylinderGeometry args={[0.10, 0.17, 1, 8]} />
      </instancedMesh>
      <instancedMesh ref={frondRef} args={[A.frondGeo, A.frondMat, totalFronds]} />
      <instancedMesh ref={bushRef} args={[null, null, bushCount]} material={A.bushMat}>
        <dodecahedronGeometry args={[0.85, 1]} />
      </instancedMesh>
    </group>
  );
}

/**
 * Iconic Double-Headed Decorative Campus Streetlight (Image 1!)
 */
function DoubleHeadedStreetLight({ position = [0, 0, 0], height = 8.2, rotationY = 0 }) {
  const A = getCampusAssets();
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Ground concrete plinth */}
      <mesh position={[0, -0.10, 0]} material={A.curbMat}>
        <cylinderGeometry args={[0.20, 0.24, 0.42, 10]} />
      </mesh>
      {/* Brushed silver steel mast */}
      <mesh position={[0, height / 2 - 0.15, 0]} material={A.poleMat}>
        <cylinderGeometry args={[0.055, 0.095, height, 12]} />
      </mesh>
      {/* Dual curved swan-neck arms & warm-white LED heads */}
      <group position={[0, height - 0.28, 0]}>
        <mesh geometry={A.armGeoL} material={A.poleMat} />
        <mesh geometry={A.armGeoR} material={A.poleMat} />
        <group position={[1.14, 0.87, 0]}>
          <mesh material={A.poleMat}><boxGeometry args={[0.38, 0.06, 0.18]} /></mesh>
          <mesh position={[0, -0.032, 0]} material={A.lampGlowMat}><boxGeometry args={[0.32, 0.015, 0.14]} /></mesh>
        </group>
        <group position={[-1.14, 0.87, 0]}>
          <mesh material={A.poleMat}><boxGeometry args={[0.38, 0.06, 0.18]} /></mesh>
          <mesh position={[0, -0.032, 0]} material={A.lampGlowMat}><boxGeometry args={[0.32, 0.015, 0.14]} /></mesh>
        </group>
      </group>
    </group>
  );
}

/**
 * Hero 7-Floor Illuminated Background University Hostel Block (Right-Center of Image 1!)
 * Uses InstancedMesh for crisp 3D concrete grid columns, glowing corridor floors, doors & railings in ~5 draw calls
 */
function HeroBackgroundHostelBlock({ position = [74, -0.25, 16], rotationY = -0.12 }) {
  const A = getCampusAssets();
  const cols = 12;
  const floors = 7;
  const colSpacing = 3.85;
  const floorH = 3.35;
  const buildingLen = (cols - 1) * colSpacing; // 42.35m
  const totalH = floors * floorH; // 23.45m

  const pillarRef = useRef();
  const slabRef = useRef();
  const glowRef = useRef();
  const railRef = useRef();

  useEffect(() => {
    const dummy = new THREE.Object3D();

    if (pillarRef.current) {
      let idx = 0;
      for (let f = 0; f < floors; f++) {
        for (let c = 0; c < cols; c++) {
          const z = -buildingLen / 2 + c * colSpacing;
          dummy.position.set(-2.2, f * floorH + floorH / 2, z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          pillarRef.current.setMatrixAt(idx++, dummy.matrix);
        }
      }
      pillarRef.current.instanceMatrix.needsUpdate = true;
    }

    if (slabRef.current && glowRef.current && railRef.current) {
      for (let f = 0; f <= floors; f++) {
        dummy.position.set(-2.15, f * floorH, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        slabRef.current.setMatrixAt(f, dummy.matrix);

        if (f < floors) {
          // Brightly illuminated recessed corridor back wall (warm-white night glow!)
          dummy.position.set(-0.2, f * floorH + floorH * 0.52, 0);
          dummy.updateMatrix();
          glowRef.current.setMatrixAt(f, dummy.matrix);

          // Metallic horizontal balcony railing along front edge
          dummy.position.set(-2.28, f * floorH + 0.92, 0);
          dummy.updateMatrix();
          railRef.current.setMatrixAt(f, dummy.matrix);
        }
      }
      slabRef.current.instanceMatrix.needsUpdate = true;
      glowRef.current.instanceMatrix.needsUpdate = true;
      railRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [buildingLen, cols, floorH, floors]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Main dark architectural rear mass behind illuminated open corridors */}
      <mesh position={[1.8, totalH / 2, 0]} material={A.heroTowerMat}>
        <boxGeometry args={[4.2, totalH, buildingLen + 1.2]} />
      </mesh>

      {/* Left & Right Staircase/Lift Rooftop Towers (signature Image 1 silhouette!) */}
      <mesh position={[-0.4, totalH + 2.1, -buildingLen / 2 + 2.1]} material={A.heroTowerMat}>
        <boxGeometry args={[4.6, 4.2, 4.4]} />
      </mesh>
      <mesh position={[-0.4, totalH + 2.1, buildingLen / 2 - 2.1]} material={A.heroTowerMat}>
        <boxGeometry args={[4.6, 4.2, 4.4]} />
      </mesh>

      {/* Instanced Concrete Columns, Floor Spandrel Slabs, Illuminated Corridors & Railings */}
      <instancedMesh ref={pillarRef} args={[null, null, cols * floors]} material={A.heroFrameMat}>
        <boxGeometry args={[0.42, floorH, 0.44]} />
      </instancedMesh>
      <instancedMesh ref={slabRef} args={[null, null, floors + 1]} material={A.heroFrameMat}>
        <boxGeometry args={[0.55, 0.34, buildingLen + 0.5]} />
      </instancedMesh>
      <instancedMesh ref={glowRef} args={[null, null, floors]} material={A.heroCorridorGlowMat}>
        <boxGeometry args={[0.12, floorH - 0.52, buildingLen - 1.2]} />
      </instancedMesh>
      <instancedMesh ref={railRef} args={[null, null, floors]} material={A.heroRailMat}>
        <boxGeometry args={[0.08, 0.08, buildingLen - 0.4]} />
      </instancedMesh>

      {/* Open Staircase Switchback Silhouette on Right Bays of Hero Hostel (exact Image 1 right bays!) */}
      {Array.from({ length: floors }).map((_, fi) => (
        <mesh
          key={`hero-stair-${fi}`}
          position={[-1.4, fi * floorH + floorH * 0.5, buildingLen / 2 - 5.2]}
          rotation={[0.48, 0, 0]}
          material={A.heroDarkDoorMat}
        >
          <boxGeometry args={[0.6, 0.22, 4.2]} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * NightHostelCampus
 * Complete nighttime outdoor campus surrounding the hostel's open-air balcony:
 *  - Paved concrete courtyard plaza + planted palm beds
 *  - 26 Instanced tropical palms + 68 dense bushes
 *  - 7 Double-headed decorative streetlights + warm light pools illuminating foliage & pathways
 *  - 7-Floor illuminated hero hostel building + secondary distant night academic block
 */
export function NightHostelCampus() {
  const A = getCampusAssets();

  const streetLights = [
    { pos: [38.8, 0, -4.0], h: 7.4, rot: 0.15 },
    { pos: [38.8, 0, 9.5], h: 7.8, rot: 0.05 },
    { pos: [38.8, 0, 23.0], h: 7.5, rot: -0.05 },
    { pos: [38.8, 0, 36.5], h: 7.9, rot: -0.15 },
    { pos: [50.5, 0, 2.0], h: 8.6, rot: 0.1 },
    { pos: [50.5, 0, 17.0], h: 8.8, rot: 0 },
    { pos: [50.5, 0, 32.0], h: 8.6, rot: -0.1 },
  ];

  return (
    <group>
      {/* Extensive night campus ground plane surrounding building */}
      <mesh position={[30, -0.32, 16]} rotation={[-Math.PI / 2, 0, 0]} material={A.groundNightMat} receiveShadow>
        <planeGeometry args={[190, 190]} />
      </mesh>

      {/* Main Campus Paved Concrete Promenade Plaza East of Balcony (X: 30 .. 68, Z: -22 .. +54) */}
      <mesh position={[49, -0.26, 16]} rotation={[-Math.PI / 2, 0, 0]} material={A.plazaMat} receiveShadow>
        <planeGeometry args={[38, 76]} />
      </mesh>

      {/* Landscaped Palm & Shrub Soil Beds with Raised Concrete Kerbs */}
      {[34.8, 43.8, 54.5].map((bx, i) => (
        <group key={`bed-${i}`} position={[bx, -0.24, 16]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} material={A.soilBedMat}>
            <planeGeometry args={[3.4, 62]} />
          </mesh>
          <mesh position={[-1.72, 0.05, 0]} material={A.curbMat}><boxGeometry args={[0.10, 0.10, 62]} /></mesh>
          <mesh position={[1.72, 0.05, 0]} material={A.curbMat}><boxGeometry args={[0.10, 0.10, 62]} /></mesh>
        </group>
      ))}

      {/* Instanced Palm Trees & Dense Tropical Foliage */}
      <InstancedTropicalLandscaping />

      {/* Double-Headed Decorative Campus Streetlights */}
      {streetLights.map((sl, idx) => (
        <DoubleHeadedStreetLight key={`sl-${idx}`} position={sl.pos} height={sl.h} rotationY={sl.rot} />
      ))}

      {/* Warm Nighttime Streetlight Pools illuminating palm canopy, shrubs & plaza without FPS bloat */}
      <pointLight position={[39.5, 8.2, 2.0]} intensity={32} distance={38} decay={1.45} color="#fff1d6" />
      <pointLight position={[39.5, 8.2, 24.0]} intensity={32} distance={38} decay={1.45} color="#fff1d6" />
      <pointLight position={[51.5, 9.2, 12.0]} intensity={36} distance={44} decay={1.40} color="#fff2dc" />
      <pointLight position={[51.5, 9.2, 32.0]} intensity={32} distance={42} decay={1.45} color="#fff1d6" />

      {/* Illuminated Multi-Storey Hero Background Hostel Block (Image 1!) */}
      <HeroBackgroundHostelBlock position={[72, -0.25, 16]} rotationY={-0.14} />

      {/* Secondary Distant Campus Hostel Wing South-East & North-East for deep skyline */}
      <HeroBackgroundHostelBlock position={[66, -0.25, -36]} rotationY={0.78} />
    </group>
  );
}
