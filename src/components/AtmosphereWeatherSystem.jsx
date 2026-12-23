import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { atmosphereBridge, graphicsBridge } from '../utils/graphicsSettings';

const MAX_CLOUDS = 168;
const MAX_RAIN = 1200;

function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SKY_VERT = `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = `
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uGround;
  uniform vec3 uSunDir;
  uniform float uDayFactor;
  uniform float uOvercast;
  varying vec3 vWorldPos;
  void main() {
    vec3 dir = normalize(vWorldPos - cameraPosition);
    float h = dir.y;
    vec3 skyCol = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.55));
    if (h < 0.0) {
      skyCol = mix(uHorizon, uGround, clamp(-h * 3.5, 0.0, 1.0));
    }
    vec3 sunN = normalize(uSunDir);
    float sunDot = max(dot(dir, sunN), 0.0);
    float sunDisc = smoothstep(0.9985, 0.9996, sunDot) * (1.0 - uOvercast * 0.85);
    float sunHalo = pow(sunDot, 10.0) * 0.35 * (1.0 - uOvercast * 0.75);
    vec3 discCol = mix(vec3(0.85, 0.92, 1.0), vec3(1.0, 0.93, 0.76), uDayFactor);
    skyCol += discCol * (sunDisc * 1.45 + sunHalo);
    gl_FragColor = vec4(skyCol, 1.0);
  }
`;

/**
 * AtmosphereWeatherSystem
 * - Real-time clock driven atmospheric sky dome, twinkling night stars, drifting instanced 3D clouds,
 *   outdoor-only instanced rain streaks, occasional storm lightning, and texel-snapped directional shadows.
 * - Includes integrated GPU profiler + Dynamic Resolution Scaling (DRS) feedback loop.
 */
export function AtmosphereWeatherSystem({ playerPosRef, qualityPreset }) {
  const { gl, scene } = useThree();

  const skyMeshRef = useRef();
  const starPointsRef = useRef();
  const cloudInstRef = useRef();
  const rainInstRef = useRef();
  const ambientRef = useRef();
  const hemiRef = useRef();
  const dirLightRef = useRef();
  const fogRef = useRef();
  const bgRef = useRef();

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColorA = useMemo(() => new THREE.Color(), []);
  const tmpColorB = useMemo(() => new THREE.Color(), []);
  const lightningRef = useRef({ timer: 6.5, flash: 0 });
  const perfRef = useRef({
    accumTime: 0,
    frames: 0,
    emaFrameMs: 16.6,
    drsTimer: 0,
    lastBridgeSync: 0,
  });

  const skyMaterial = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color('#1e6fd9') },
      uHorizon: { value: new THREE.Color('#9cd0f5') },
      uGround: { value: new THREE.Color('#3b4932') },
      uSunDir: { value: new THREE.Vector3(60, 48, 24) },
      uDayFactor: { value: 1.0 },
      uOvercast: { value: 0.15 },
    },
  }), []);

  // Pre-build 28 multi-puff drifting cumulus cloud formations (up to MAX_CLOUDS puffs = 1 draw call)
  const cloudSpecs = useMemo(() => {
    const rng = mulberry32(808);
    const list = [];
    const clusterCount = 28;
    const puffsPerCluster = Math.floor(MAX_CLOUDS / clusterCount);
    for (let c = 0; c < clusterCount; c++) {
      const cx = (rng() - 0.5) * 340;
      const cy = 54 + rng() * 34;
      const cz = (rng() - 0.5) * 340;
      const speed = 1.1 + rng() * 1.8;
      const clusterThreshold = c / clusterCount;
      for (let p = 0; p < puffsPerCluster; p++) {
        list.push({
          ox: cx + (rng() - 0.5) * 18,
          oy: cy + (rng() - 0.5) * 4.5,
          oz: cz + (rng() - 0.5) * 14,
          sx: 6.2 + rng() * 8.5,
          sy: 2.8 + rng() * 3.8,
          sz: 5.5 + rng() * 7.0,
          ry: rng() * Math.PI,
          speed,
          threshold: clusterThreshold * 0.92,
        });
      }
    }
    return list;
  }, []);

  // Pre-build raindrop positions relative to player (MAX_RAIN = 1 draw call)
  const rainSpecs = useMemo(() => {
    const rng = mulberry32(909);
    const arr = [];
    for (let i = 0; i < MAX_RAIN; i++) {
      arr.push({
        rx: (rng() - 0.5) * 26,
        ry: rng() * 16,
        rz: (rng() - 0.5) * 26,
        vy: 15 + rng() * 6,
      });
    }
    return arr;
  }, []);

  // Star dome points for night sky
  const starGeo = useMemo(() => {
    const rng = mulberry32(707);
    const count = 420;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(0.08 + rng() * 0.92);
      const r = 245;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useEffect(() => {
    return () => {
      skyMaterial.dispose();
      starGeo.dispose();
    };
  }, [skyMaterial, starGeo]);

  // Apply shadow map size whenever quality preset changes
  useEffect(() => {
    const dl = dirLightRef.current;
    if (!dl || !dl.shadow) return;
    const sz = qualityPreset.shadowMapSize || 2048;
    if (dl.shadow.mapSize.width !== sz) {
      dl.shadow.mapSize.set(sz, sz);
      if (dl.shadow.map) {
        dl.shadow.map.dispose();
        dl.shadow.map = null;
      }
    }
    const range = qualityPreset.shadowRange || 34;
    dl.shadow.camera.left = -range;
    dl.shadow.camera.right = range;
    dl.shadow.camera.top = range;
    dl.shadow.camera.bottom = -range;
    dl.shadow.camera.updateProjectionMatrix();
  }, [qualityPreset.shadowMapSize, qualityPreset.shadowRange]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.08);
    const rawMs = rawDelta * 1000;

    // 1. Advance Real-Time Clock & compute smooth atmospheric parameters
    atmosphereBridge.advanceClock();
    const atm = atmosphereBridge.getSnapshot();
    const p = playerPosRef?.current || [0, 4, 0];

    // Keep Sky Dome centered around player so horizon never clips
    if (skyMeshRef.current) {
      skyMeshRef.current.position.set(p[0], 0, p[2]);
    }
    if (starPointsRef.current) {
      starPointsRef.current.position.set(p[0], 0, p[2]);
      starPointsRef.current.visible = atm.dayFactor < 0.35;
      starPointsRef.current.material.opacity = Math.max(0, (0.35 - atm.dayFactor) / 0.35) * (1 - atm.cloudCoverage * 0.75);
    }

    // Lightning pulse during Thunderstorm
    const lt = lightningRef.current;
    if (atm.stormIntensity > 0.5) {
      lt.timer -= dt;
      if (lt.timer <= 0) {
        lt.flash = 1.0;
        lt.timer = 4.5 + Math.random() * 7.5;
      }
      lt.flash = Math.max(0, lt.flash - dt * 5.2);
    } else {
      lt.flash = 0;
    }

    // Update Sky Shader Uniforms
    skyMaterial.uniforms.uZenith.value.set(atm.skyZenith);
    skyMaterial.uniforms.uHorizon.value.set(atm.skyHorizon);
    skyMaterial.uniforms.uGround.value.set(atm.hemiGroundColor);
    skyMaterial.uniforms.uSunDir.value.set(atm.sunDir[0], atm.sunDir[1], atm.sunDir[2]);
    skyMaterial.uniforms.uDayFactor.value = atm.dayFactor;
    skyMaterial.uniforms.uOvercast.value = atm.rainIntensity > 0 ? 0.85 : atm.cloudCoverage > 0.85 ? 0.65 : 0.15;

    if (lt.flash > 0.05) {
      tmpColorA.set('#dbeafe');
      skyMaterial.uniforms.uHorizon.value.lerp(tmpColorA, lt.flash * 0.55);
      skyMaterial.uniforms.uZenith.value.lerp(tmpColorA, lt.flash * 0.45);
    }

    // Update Scene Background & Atmospheric Fog
    if (bgRef.current) bgRef.current.set(atm.skyHorizon);
    if (fogRef.current) {
      fogRef.current.color.set(atm.fogColor);
      fogRef.current.near = atm.fogNear;
      fogRef.current.far = atm.fogFar;
    }

    // Update Ambient, Hemisphere & Texel-Snapped Directional Sunlight
    if (ambientRef.current) {
      ambientRef.current.intensity = atm.ambientIntensity + lt.flash * 0.55;
      ambientRef.current.color.set(atm.sunColor);
    }
    if (hemiRef.current) {
      hemiRef.current.color.set(atm.hemiSkyColor);
      hemiRef.current.groundColor.set(atm.hemiGroundColor);
      hemiRef.current.intensity = atm.hemiIntensity + lt.flash * 0.4;
    }
    if (dirLightRef.current) {
      const dl = dirLightRef.current;
      // Snap shadow target to texel grid around player to eliminate shimmering
      const range = qualityPreset.shadowRange || 34;
      const texelSize = (range * 2) / (qualityPreset.shadowMapSize || 2048);
      const snapX = Math.round(p[0] / texelSize) * texelSize;
      const snapZ = Math.round(p[2] / texelSize) * texelSize;
      dl.position.set(snapX + atm.sunDir[0], atm.sunDir[1], snapZ + atm.sunDir[2]);
      dl.target.position.set(snapX, 0, snapZ);
      dl.target.updateMatrixWorld();
      dl.color.set(atm.sunColor);
      dl.intensity = atm.sunIntensity + lt.flash * 3.8;
      dl.castShadow = Boolean(qualityPreset.shadows);
    }

    // 2. Animate Drifting 3D Instanced Clouds
    const cInst = cloudInstRef.current;
    if (cInst) {
      const activeClouds = Math.min(MAX_CLOUDS, qualityPreset.cloudCount || MAX_CLOUDS);
      cInst.count = activeClouds;
      cInst.material.color.set(atm.cloudColor);
      if (lt.flash > 0.05) {
        tmpColorB.set('#e0f2fe');
        cInst.material.color.lerp(tmpColorB, lt.flash * 0.65);
      }
      const windMult = 1 + atm.rainIntensity * 1.4 + atm.stormIntensity * 1.2;
      for (let i = 0; i < activeClouds; i++) {
        const sp = cloudSpecs[i];
        sp.ox += sp.speed * windMult * dt;
        if (sp.ox > 175) sp.ox = -175;
        const visScale = THREE.MathUtils.clamp((atm.cloudCoverage - sp.threshold) / 0.25, 0, 1);
        if (visScale <= 0.01) {
          dummy.scale.set(0, 0, 0);
        } else {
          dummy.position.set(sp.ox, sp.oy, sp.oz);
          dummy.rotation.set(0, sp.ry, 0);
          dummy.scale.set(sp.sx * visScale, sp.sy * visScale, sp.sz * visScale);
        }
        dummy.updateMatrix();
        cInst.setMatrixAt(i, dummy.matrix);
      }
      cInst.instanceMatrix.needsUpdate = true;
    }

    // 3. Animate Outdoor-Only Instanced Rain Streaks
    const rInst = rainInstRef.current;
    if (rInst) {
      const activeRain = atm.rainIntensity > 0.05
        ? Math.min(MAX_RAIN, Math.floor((qualityPreset.rainCount || 0) * atm.rainIntensity))
        : 0;
      rInst.visible = activeRain > 0;
      rInst.count = activeRain;
      if (activeRain > 0) {
        const windTilt = 0.14 + atm.stormIntensity * 0.16;
        for (let i = 0; i < activeRain; i++) {
          const r = rainSpecs[i];
          r.ry -= r.vy * dt;
          r.rx += r.vy * windTilt * dt;
          if (r.ry < 0) {
            r.ry = 14 + (i % 3);
            r.rx = (((i * 37) % 260) / 10) - 13;
          }
          if (r.rx > 13) r.rx -= 26;
          const wx = p[0] + r.rx;
          const wy = Math.max(0, p[1] - 2.0 + r.ry);
          const wz = p[2] + r.rz;
          // Keep rain strictly outdoors (never inside covered hostel rooms, corridors, or lobbies!)
          const insideHostel = wx >= -34.4 && wx <= 31.6 && wz >= -25.6 && wz <= 57.1 && wy < 24.0;
          if (insideHostel) {
            dummy.scale.set(0, 0, 0);
          } else {
            dummy.position.set(wx, wy, wz);
            dummy.rotation.set(0, 0, -windTilt);
            dummy.scale.set(1, 1, 1);
          }
          dummy.updateMatrix();
          rInst.setMatrixAt(i, dummy.matrix);
        }
        rInst.instanceMatrix.needsUpdate = true;
      }
    }

    // 4. Performance Profiler + Dynamic Resolution Scaling (DRS)
    const pf = perfRef.current;
    pf.accumTime += rawDelta;
    pf.frames += 1;
    pf.emaFrameMs = pf.emaFrameMs * 0.92 + Math.min(120, rawMs) * 0.08;
    pf.drsTimer += rawDelta;

    if (pf.accumTime >= 0.40) {
      const fps = Math.round(pf.frames / pf.accumTime);
      const size = new THREE.Vector2();
      gl.getDrawingBufferSize(size);
      graphicsBridge.publishStats({
        fps,
        frameMs: Number(pf.emaFrameMs.toFixed(1)),
        drawCalls: gl.info?.render?.calls || 0,
        triangles: gl.info?.render?.triangles || 0,
        renderWidth: Math.round(size.x),
        renderHeight: Math.round(size.y),
        effectiveDpr: Number(gl.getPixelRatio().toFixed(2)),
      });
      pf.accumTime = 0;
      pf.frames = 0;
    }

    if (graphicsBridge.autoDrs && pf.drsTimer >= 1.6) {
      pf.drsTimer = 0;
      if (pf.emaFrameMs > 23.0 && graphicsBridge.drsScale > 0.65) {
        graphicsBridge.setDrsScale(graphicsBridge.drsScale - 0.08);
      } else if (pf.emaFrameMs < 13.5 && graphicsBridge.drsScale < 1.0) {
        graphicsBridge.setDrsScale(graphicsBridge.drsScale + 0.06);
      }
    }

    // Sync HUD Clock readout every ~1 second cleanly without 60fps overhead
    pf.lastBridgeSync += rawDelta;
    if (pf.lastBridgeSync >= 1.0) {
      pf.lastBridgeSync = 0;
      atmosphereBridge._emit();
    }

    // Ensure scene environment stays gently reactive if needed
    void scene;
  });

  return (
    <group>
      <color ref={bgRef} attach="background" args={['#9cd0f5']} />
      <fog ref={fogRef} attach="fog" args={['#9fc9eb', 105, 255]} />

      {/* 1. Procedural Sky Dome with Real-Time Sun/Horizon Scattering */}
      <mesh ref={skyMeshRef} material={skyMaterial} frustumCulled={false}>
        <sphereGeometry args={[270, 32, 20]} />
      </mesh>

      {/* 2. Starfield Dome (visible smoothly at dusk/night) */}
      <points ref={starPointsRef} geometry={starGeo} frustumCulled={false}>
        <pointsMaterial color="#f8fafc" size={1.15} sizeAttenuation={false} transparent opacity={0} fog={false} />
      </points>

      {/* 3. Instanced Multi-Layer 3D Drifting Clouds */}
      <instancedMesh
        ref={cloudInstRef}
        args={[null, null, MAX_CLOUDS]}
        frustumCulled={false}
      >
        <icosahedronGeometry args={[1, 2]} />
        <meshStandardMaterial
          color="#ffffff"
          roughness={0.94}
          metalness={0.0}
          transparent
          opacity={0.86}
          fog={true}
        />
      </instancedMesh>

      {/* 4. Instanced Outdoor Rain Streaks */}
      <instancedMesh
        ref={rainInstRef}
        args={[null, null, MAX_RAIN]}
        frustumCulled={false}
        visible={false}
      >
        <boxGeometry args={[0.014, 0.58, 0.014]} />
        <meshBasicMaterial color="#cbd5e1" transparent opacity={0.48} />
      </instancedMesh>

      {/* 5. Real-Time Sun / Moon Lighting & Texel-Snapped Shadows */}
      <ambientLight ref={ambientRef} intensity={0.55} color="#f5f8fc" />
      <hemisphereLight ref={hemiRef} skyColor="#9cd0f5" groundColor="#5c6c46" intensity={0.68} />
      <directionalLight
        ref={dirLightRef}
        position={[65, 48, 24]}
        intensity={2.15}
        color="#fff8ee"
        castShadow={Boolean(qualityPreset.shadows)}
        shadow-mapSize-width={qualityPreset.shadowMapSize || 2048}
        shadow-mapSize-height={qualityPreset.shadowMapSize || 2048}
        shadow-camera-near={2}
        shadow-camera-far={210}
        shadow-camera-left={-(qualityPreset.shadowRange || 34)}
        shadow-camera-right={qualityPreset.shadowRange || 34}
        shadow-camera-top={qualityPreset.shadowRange || 34}
        shadow-camera-bottom={-(qualityPreset.shadowRange || 34)}
        shadow-bias={-0.00035}
        shadow-normalBias={0.02}
      />
    </group>
  );
}
