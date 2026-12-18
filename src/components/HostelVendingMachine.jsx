import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import { Html } from '@react-three/drei';
import { FLOOR_HEIGHT, playerTelemetry, vendingBridge, elevatorBridge } from '../utils/worldSimulation';
import { playElevatorBell } from '../utils/hostelAudio';

const _wPos = new THREE.Vector3();
const _camDir = new THREE.Vector3();

let _vendingMats = null;
function getVendingAssets() {
  if (_vendingMats) return _vendingMats;

  // 1. Red Top Header Banner ("Crăzzy" + "Call On : 75750 75008/09")
  const hdr = document.createElement('canvas');
  hdr.width = 512;
  hdr.height = 96;
  const hctx = hdr.getContext('2d');
  if (hctx) {
    hctx.fillStyle = '#d11319';
    hctx.fillRect(0, 0, 512, 96);
    hctx.fillStyle = '#ffffff';
    hctx.font = 'italic 800 36px Georgia, serif';
    hctx.textAlign = 'left';
    hctx.textBaseline = 'middle';
    hctx.fillText('Crăzzy', 22, 50);
    hctx.font = '700 20px ui-sans-serif, system-ui, sans-serif';
    hctx.textAlign = 'right';
    hctx.fillText('Call On : 75750 75008/09', 492, 50);
  }
  const hdrTex = new THREE.CanvasTexture(hdr);
  hdrTex.colorSpace = THREE.SRGBColorSpace;

  // 2. White-Bezel Touchscreen Face ("Crăzzy / Press [F] to Order / Choose • After sales")
  const scr = document.createElement('canvas');
  scr.width = 256;
  scr.height = 384;
  const sctx = scr.getContext('2d');
  if (sctx) {
    const grad = sctx.createLinearGradient(0, 0, 0, 384);
    grad.addColorStop(0, '#bae6fd');
    grad.addColorStop(0.6, '#7dd3fc');
    grad.addColorStop(1, '#38bdf8');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 256, 384);

    sctx.fillStyle = '#0f172a';
    sctx.fillRect(0, 0, 256, 22);
    sctx.fillStyle = '#e2e8f0';
    sctx.font = '600 10px ui-monospace, monospace';
    sctx.fillText('PARUL-AZAD • ONLINE', 10, 14);

    sctx.fillStyle = '#b91c1c';
    sctx.font = 'italic 800 34px Georgia, serif';
    sctx.textAlign = 'center';
    sctx.fillText('Crăzzy', 128, 72);

    sctx.fillStyle = '#0f172a';
    sctx.font = '700 16px ui-sans-serif, system-ui, sans-serif';
    sctx.fillText('READY TO ORDER', 128, 152);
    sctx.font = '600 13px ui-sans-serif, system-ui, sans-serif';
    sctx.fillStyle = '#1e293b';
    sctx.fillText('Press [F] for Snacks,', 128, 184);
    sctx.fillText('Drinks, Meals & More', 128, 204);

    sctx.fillStyle = '#0f172a';
    sctx.fillRect(18, 258, 220, 38);
    sctx.fillStyle = '#ffffff';
    sctx.font = '700 11px ui-sans-serif, system-ui, sans-serif';
    sctx.fillText('CUSTOMER CARE', 128, 272);
    sctx.font = '700 10px ui-monospace, monospace';
    sctx.fillText('75750-75008 / 75009', 128, 286);

    sctx.fillStyle = '#0369a1';
    sctx.fillRect(28, 326, 86, 36);
    sctx.fillRect(142, 326, 86, 36);
    sctx.fillStyle = '#ffffff';
    sctx.font = '700 12px ui-sans-serif, system-ui, sans-serif';
    sctx.fillText('Choose', 71, 348);
    sctx.fillText('Help', 185, 348);
  }
  const scrTex = new THREE.CanvasTexture(scr);
  scrTex.colorSpace = THREE.SRGBColorSpace;

  // 3. Red Bottom "Push" Dispense Flap Decal
  const push = document.createElement('canvas');
  push.width = 256;
  push.height = 128;
  const pctx = push.getContext('2d');
  if (pctx) {
    pctx.fillStyle = '#d11319';
    pctx.fillRect(0, 0, 256, 128);
    pctx.fillStyle = '#111827';
    pctx.beginPath();
    pctx.ellipse(128, 64, 114, 52, 0, 0, Math.PI * 2);
    pctx.fill();
    pctx.fillStyle = '#dc2626';
    pctx.beginPath();
    pctx.ellipse(128, 64, 96, 40, 0, 0, Math.PI * 2);
    pctx.fill();
    pctx.fillStyle = '#ffffff';
    pctx.font = 'italic 800 44px ui-sans-serif, system-ui, sans-serif';
    pctx.textAlign = 'center';
    pctx.textBaseline = 'middle';
    pctx.fillText('Push', 128, 66);
  }
  const pushTex = new THREE.CanvasTexture(push);
  pushTex.colorSpace = THREE.SRGBColorSpace;

  // 4. Parul University DOs & DON'Ts Hostel Wall Board (left pier detail in Image 2)
  const dos = document.createElement('canvas');
  dos.width = 256;
  dos.height = 384;
  const dctx = dos.getContext('2d');
  if (dctx) {
    dctx.fillStyle = '#1e293b';
    dctx.fillRect(0, 0, 256, 384);
    dctx.fillStyle = '#facc15';
    dctx.fillRect(0, 0, 256, 54);
    dctx.fillStyle = '#0f172a';
    dctx.font = '800 20px ui-sans-serif, system-ui, sans-serif';
    dctx.textAlign = 'center';
    dctx.fillText('PARUL UNIVERSITY', 128, 22);
    dctx.font = '700 13px ui-sans-serif, system-ui, sans-serif';
    dctx.fillText('HOSTEL DOs AND DON\'Ts', 128, 42);
    dctx.textAlign = 'left';
    dctx.fillStyle = '#cbd5e1';
    dctx.font = '600 11px ui-sans-serif, system-ui, sans-serif';
    for (let i = 0; i < 9; i++) {
      const y = 84 + i * 32;
      dctx.fillStyle = '#facc15';
      dctx.beginPath();
      dctx.arc(22, y - 3, 7, 0, Math.PI * 2);
      dctx.fill();
      dctx.fillStyle = '#e2e8f0';
      dctx.fillRect(38, y - 7, 196, 4);
      dctx.fillStyle = '#94a3b8';
      dctx.fillRect(38, y + 1, 152, 3);
    }
  }
  const dosTex = new THREE.CanvasTexture(dos);
  dosTex.colorSpace = THREE.SRGBColorSpace;

  _vendingMats = {
    redEnamelMat: new THREE.MeshStandardMaterial({ color: '#d11319', roughness: 0.24, metalness: 0.22 }),
    interiorWhiteMat: new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.45 }),
    shelfWireMat: new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.35, metalness: 0.72 }),
    coilDarkMat: new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35, metalness: 0.8 }),
    silverTrimMat: new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.22, metalness: 0.85 }),
    touchWhiteMat: new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.26, metalness: 0.08 }),
    glassFrontMat: new THREE.MeshPhysicalMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0.22,
      roughness: 0.06,
      metalness: 0.1,
      clearcoat: 1.0,
    }),
    hdrMat: new THREE.MeshBasicMaterial({ map: hdrTex }),
    scrMat: new THREE.MeshBasicMaterial({ map: scrTex }),
    pushMat: new THREE.MeshBasicMaterial({ map: pushTex }),
    dosMat: new THREE.MeshStandardMaterial({ map: dosTex, roughness: 0.35 }),
    prodPalette: [
      new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.35 }),
      new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.3 }),
      new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.3 }),
      new THREE.MeshStandardMaterial({ color: '#3b82f6', roughness: 0.32 }),
      new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.35 }),
      new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.4 }),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.3 }),
    ],
  };
  return _vendingMats;
}

/**
 * Realistic "Crazzy" Hostel Vending Machine (Image 2 replica) + Interactive [F] Order Prompt
 */
export function HostelVendingMachine({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  machineId = 'vending-1',
  floorIdx = 1,
  playerPosRef = null,
  showNoticeBoard = true,
}) {
  const M = useMemo(() => getVendingAssets(), []);
  const rootRef = useRef();
  const [isNear, setIsNear] = useState(false);
  const isNearRef = useRef(false);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (
        playerTelemetry.isChatOpen ||
        playerTelemetry.isVendingOpen ||
        playerTelemetry.isCampusMapOpen ||
        elevatorBridge.isPlayerInside ||
        e.target?.tagName === 'INPUT' ||
        e.target?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      if (e.code === 'KeyF' && isNearRef.current) {
        e.preventDefault();
        playElevatorBell('press');
        vendingBridge.openVending({ id: machineId, floorIdx });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [floorIdx, machineId]);

  useFrame(({ camera }) => {
    const p = playerPosRef?.current;
    if (!p || !rootRef.current) return;
    rootRef.current.getWorldPosition(_wPos);
    const dx = _wPos.x - p[0];
    const dy = (_wPos.y + 1.0) - p[1];
    const dz = _wPos.z - p[2];
    const dist = Math.hypot(dx, dz);

    let nextNear = false;
    if (Math.abs(dy) < 1.8 && dist < 2.25) {
      camera.getWorldDirection(_camDir);
      const hl = Math.hypot(_camDir.x, _camDir.z) || 1;
      const dot = (dx * _camDir.x + dz * _camDir.z) / ((dist || 1) * hl);
      nextNear = dot > 0.25 || dist < 1.1;
    }

    if (nextNear !== isNearRef.current) {
      isNearRef.current = nextNear;
      setIsNear(nextNear);
    }
  });

  // Cabinet local coords: width X = 0.94, height Y = 1.98, depth Z = 0.64 (front faces +Z)
  const shelfYs = [0.58, 0.84, 1.10, 1.36, 1.62];
  const slotXs = [-0.26, -0.09, 0.08, 0.25];

  return (
    <group ref={rootRef} position={position} rotation={rotation}>
      {/* Solid Collider */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.47, 0.99, 0.32]} position={[0, 0.99, 0]} />
      </RigidBody>

      {/* Outer Red Enamel Frame (Back, Left, Right, Top, Bottom Panels — Recessed Center Showcase!) */}
      <mesh position={[0, 0.99, -0.22]} material={M.redEnamelMat} castShadow receiveShadow>
        <boxGeometry args={[0.94, 1.98, 0.20]} />
      </mesh>
      {/* Left Side Wall */}
      <mesh position={[-0.41, 0.99, 0.06]} material={M.redEnamelMat} castShadow receiveShadow>
        <boxGeometry args={[0.12, 1.98, 0.44]} />
      </mesh>
      {/* Right Side Wall */}
      <mesh position={[0.41, 0.99, 0.06]} material={M.redEnamelMat} castShadow receiveShadow>
        <boxGeometry args={[0.12, 1.98, 0.44]} />
      </mesh>
      {/* Top Header Fascia */}
      <mesh position={[0, 1.88, 0.06]} material={M.redEnamelMat} castShadow>
        <boxGeometry args={[0.72, 0.20, 0.44]} />
      </mesh>
      <mesh position={[0, 1.88, 0.285]} material={M.hdrMat}>
        <planeGeometry args={[0.88, 0.165]} />
      </mesh>

      {/* Bottom Base & Oval "Push" Pickup Flap */}
      <mesh position={[0, 0.24, 0.06]} material={M.redEnamelMat} castShadow receiveShadow>
        <boxGeometry args={[0.72, 0.48, 0.44]} />
      </mesh>
      <mesh position={[0, 0.26, 0.285]} material={M.pushMat}>
        <planeGeometry args={[0.38, 0.19]} />
      </mesh>

      {/* Illuminated Interior Showcase Cavity */}
      <mesh position={[0, 1.13, -0.10]} material={M.interiorWhiteMat}>
        <planeGeometry args={[0.70, 1.28]} />
      </mesh>
      {/* Side Interior Lining */}
      <mesh position={[-0.34, 1.13, 0.07]} rotation={[0, Math.PI / 2, 0]} material={M.interiorWhiteMat}>
        <planeGeometry args={[0.36, 1.28]} />
      </mesh>
      <mesh position={[0.34, 1.13, 0.07]} rotation={[0, -Math.PI / 2, 0]} material={M.interiorWhiteMat}>
        <planeGeometry args={[0.36, 1.28]} />
      </mesh>

      {/* 5 Metal Shelves + Coils + Stocked Bottles, Cans, Snacks & Meal Packs */}
      {shelfYs.map((sy, rIdx) => (
        <group key={`sh-${rIdx}`}>
          <mesh position={[0, sy, 0.04]} material={M.shelfWireMat}>
            <boxGeometry args={[0.68, 0.018, 0.30]} />
          </mesh>
          {slotXs.map((sx, cIdx) => {
            const pMat = M.prodPalette[(rIdx * 4 + cIdx) % M.prodPalette.length];
            const isBottle = rIdx === 1 || rIdx === 3;
            return (
              <group key={`sl-${rIdx}-${cIdx}`} position={[sx, sy + 0.01, 0.08]}>
                {/* Spiral Dispense Coil */}
                <mesh position={[0, 0.055, 0.06]} rotation={[Math.PI / 2, 0, 0]} material={M.coilDarkMat}>
                  <torusGeometry args={[0.042, 0.006, 6, 12]} />
                </mesh>
                {/* Stocked Item */}
                {isBottle ? (
                  <mesh position={[0, 0.085, 0.01]} material={pMat}>
                    <cylinderGeometry args={[0.028, 0.030, 0.15, 10]} />
                  </mesh>
                ) : (
                  <mesh position={[0, 0.075, 0.01]} material={pMat}>
                    <boxGeometry args={[0.082, 0.13, 0.052]} />
                  </mesh>
                )}
              </group>
            );
          })}
        </group>
      ))}

      {/* Silver Glass Window Frame Trim + Clear Showcase Glass */}
      <mesh position={[0, 1.13, 0.24]} material={M.glassFrontMat}>
        <planeGeometry args={[0.72, 1.30]} />
      </mesh>
      {/* Silver Chrome Handle Latch on Right Red Pillar */}
      <mesh position={[0.41, 0.88, 0.288]} material={M.silverTrimMat}>
        <boxGeometry args={[0.036, 0.12, 0.018]} />
      </mesh>

      {/* Signature Left-Side Protruding White Touchscreen Tablet Kiosk (Image 2!) */}
      <group
        position={[-0.30, 1.30, 0.305]}
        onClick={(e) => {
          e.stopPropagation();
          playElevatorBell('press');
          vendingBridge.openVending({ id: machineId, floorIdx });
        }}
      >
        <mesh material={M.touchWhiteMat} castShadow>
          <boxGeometry args={[0.32, 0.48, 0.038]} />
        </mesh>
        <mesh position={[0, 0, 0.021]} material={M.scrMat}>
          <planeGeometry args={[0.27, 0.41]} />
        </mesh>
      </group>

      {/* Optional Parul University DOs & DON'Ts Framed Wall Poster flush against adjacent wall pier */}
      {showNoticeBoard && (
        <mesh position={[-0.78, 1.52, -0.31]} rotation={[0, 0, 0]} material={M.dosMat}>
          <planeGeometry args={[0.56, 0.84]} />
        </mesh>
      )}

      {/* Proximity Ordering Prompt ([F]) */}
      {isNear && (
        <Html position={[0, 2.22, 0.2]} center distanceFactor={4.5}>
          <div
            onClick={() => {
              playElevatorBell('press');
              vendingBridge.openVending({ id: machineId, floorIdx });
            }}
            style={{
              background: 'rgba(15, 23, 42, 0.94)',
              color: '#f8fafc',
              padding: '7px 14px',
              borderRadius: '10px',
              fontSize: '12px',
              fontWeight: 700,
              whiteSpace: 'nowrap',
              border: '1px solid rgba(239, 68, 68, 0.65)',
              boxShadow: '0 6px 20px rgba(0,0,0,0.55)',
              cursor: 'pointer',
              userSelect: 'none',
            }}
          >
            <span style={{ color: '#fbbf24', fontWeight: 800 }}>[F]</span> Crăzzy Vending — Snacks, Drinks &amp; Meals
          </div>
        </Html>
      )}
    </group>
  );
}
