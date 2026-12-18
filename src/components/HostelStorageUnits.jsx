import React, { useState, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import { Html } from '@react-three/drei';

// Shared reusable temp vectors (zero GC allocation per frame)
const _wPos = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _cupboardQuat = new THREE.Quaternion();
const _cupboardFwd = new THREE.Vector3();

// Singleton material caches
let _storageMats = null;
function getStorageMats() {
  if (_storageMats) return _storageMats;
  const bookColors = ['#1d4ed8', '#b91c1c', '#047857', '#d97706', '#475569'];
  _storageMats = {
    cupboardMat: new THREE.MeshStandardMaterial({ color: '#65b89e', roughness: 0.45, metalness: 0.05 }),
    shelfMat: new THREE.MeshStandardMaterial({ color: '#4a8f7b', roughness: 0.5 }),
    handleMat: new THREE.MeshStandardMaterial({ color: '#d0d5dd', roughness: 0.15, metalness: 0.95 }),
    legMat: new THREE.MeshStandardMaterial({ color: '#34383d', roughness: 0.4, metalness: 0.7 }),
    clothesDarkMat: new THREE.MeshStandardMaterial({ color: '#2d3748', roughness: 0.8 }),
    clothesSlateMat: new THREE.MeshStandardMaterial({ color: '#4a5568', roughness: 0.8 }),
    boxBlueMat: new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.7 }),
    woodMat: new THREE.MeshStandardMaterial({ color: '#8c7d70', roughness: 0.55 }),
    pinBoardMat: new THREE.MeshStandardMaterial({ color: '#88b4ce', roughness: 0.8 }),
    noteWhiteMat: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    noteYellowMat: new THREE.MeshBasicMaterial({ color: '#fef08a' }),
    potWhiteMat: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 }),
    plantGreenMat: new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.7 }),
    bookMats: bookColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 })),
  };
  return _storageMats;
}

/**
 * BlueMintCupboards (Interactive 3 Compartments)
 * - Uses world-space position + camera facing dot-product check
 * - Prompt only displays when player is close AND pointing toward the cupboard
 * - Split double doors swing outward cleanly from middle seam
 */
export function BlueMintCupboards({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  width = 1.05,
  height = 2.45,
  depth = 0.65,
  playerPosRef = null,
  playerPos = null,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isNear, setIsNear] = useState(false);
  const isNearRef = useRef(false);
  const openProgress = useRef(0);

  const rootRef = useRef();
  const leftDoorRef = useRef();
  const rightDoorRef = useRef();
  const upperDoorRef = useRef();
  const worldPosRef = useRef(null);

  useFrame(({ camera }, delta) => {
    const p = playerPosRef?.current || playerPos;
    if (p && rootRef.current) {
      if (!worldPosRef.current) {
        rootRef.current.getWorldPosition(_wPos);
        worldPosRef.current = _wPos.clone();
      }
      const wx = worldPosRef.current.x;
      const wy = worldPosRef.current.y;
      const wz = worldPosRef.current.z;
      const dx = wx - p[0];
      const dz = wz - p[2];
      const dist = Math.hypot(dx, dz);

      let nextNear = false;
      if (Math.abs(wy - p[1]) < 2.2 && dist < 2.5) {
        rootRef.current.getWorldQuaternion(_cupboardQuat);
        _cupboardFwd.set(0, 0, 1).applyQuaternion(_cupboardQuat);
        const sideDot = (p[0] - wx) * _cupboardFwd.x + (p[2] - wz) * _cupboardFwd.z;
        if (sideDot > 0.05) {
          camera.getWorldDirection(_camDir);
          const horizLen = Math.hypot(_camDir.x, _camDir.z) || 1;
          const dot = (dx * _camDir.x + dz * _camDir.z) / ((dist || 1) * horizLen);
          nextNear = dot > 0.42;
        }
      }

      if (nextNear !== isNearRef.current) {
        isNearRef.current = nextNear;
        setIsNear(nextNear);
      }
    }

    const targetAngle = isOpen ? Math.PI * 0.65 : 0;
    if (Math.abs(openProgress.current - targetAngle) > 0.001) {
      openProgress.current = THREE.MathUtils.lerp(openProgress.current, targetAngle, Math.min(delta * 7, 1));
      if (leftDoorRef.current) leftDoorRef.current.rotation.y = -openProgress.current;
      if (rightDoorRef.current) rightDoorRef.current.rotation.y = openProgress.current;
      if (upperDoorRef.current) upperDoorRef.current.rotation.x = -openProgress.current * 0.75;
    }
  });

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA') return;
      if ((e.code === 'KeyE' || e.code === 'KeyC') && isNearRef.current) {
        setIsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const M = getStorageMats();
  const legHeight = 0.14;
  const bodyHeight = height - legHeight;
  const upperCompHeight = 0.55;
  const lowerCompHeight = 0.45;
  const mainWardrobeHeight = bodyHeight - upperCompHeight - lowerCompHeight;

  return (
    <group ref={rootRef} position={position} rotation={rotation}>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[width / 2, height / 2, depth / 2]} position={[0, height / 2, 0]} />
      </RigidBody>

      <group position={[0, legHeight, 0]}>
        <mesh position={[0, bodyHeight / 2, -depth / 2 + 0.015]} material={M.cupboardMat} castShadow>
          <boxGeometry args={[width, bodyHeight, 0.03]} />
        </mesh>
        <mesh position={[-width / 2 + 0.015, bodyHeight / 2, 0]} material={M.cupboardMat} castShadow>
          <boxGeometry args={[0.03, bodyHeight, depth]} />
        </mesh>
        <mesh position={[width / 2 - 0.015, bodyHeight / 2, 0]} material={M.cupboardMat} castShadow>
          <boxGeometry args={[0.03, bodyHeight, depth]} />
        </mesh>
        <mesh position={[0, bodyHeight - 0.015, 0]} material={M.cupboardMat} castShadow>
          <boxGeometry args={[width, 0.03, depth]} />
        </mesh>
        <mesh position={[0, 0.015, 0]} material={M.cupboardMat}>
          <boxGeometry args={[width, 0.03, depth]} />
        </mesh>

        <mesh position={[0, lowerCompHeight, 0]} material={M.shelfMat}>
          <boxGeometry args={[width - 0.06, 0.025, depth - 0.06]} />
        </mesh>
        <mesh position={[0, lowerCompHeight + mainWardrobeHeight, 0]} material={M.shelfMat}>
          <boxGeometry args={[width - 0.06, 0.025, depth - 0.06]} />
        </mesh>

        <mesh position={[0, lowerCompHeight + mainWardrobeHeight - 0.08, 0]} rotation={[0, 0, Math.PI / 2]} material={M.handleMat}>
          <cylinderGeometry args={[0.012, 0.012, width - 0.08, 12]} />
        </mesh>
        <mesh position={[-0.2, lowerCompHeight + mainWardrobeHeight - 0.35, 0]} material={M.clothesDarkMat} castShadow>
          <boxGeometry args={[0.22, 0.45, 0.38]} />
        </mesh>
        <mesh position={[0.18, lowerCompHeight + mainWardrobeHeight - 0.35, 0]} material={M.clothesSlateMat} castShadow>
          <boxGeometry args={[0.24, 0.45, 0.38]} />
        </mesh>
        <mesh position={[0, lowerCompHeight + mainWardrobeHeight + upperCompHeight / 2, 0]} material={M.boxBlueMat} castShadow>
          <boxGeometry args={[width * 0.75, upperCompHeight * 0.7, depth * 0.7]} />
        </mesh>
      </group>

      {/* Upper Compartment Overhead Flip Door */}
      <group position={[0, legHeight + lowerCompHeight + mainWardrobeHeight + upperCompHeight, depth / 2]}>
        <group ref={upperDoorRef}>
          <mesh position={[0, -upperCompHeight / 2, 0]} material={M.cupboardMat} castShadow>
            <boxGeometry args={[width - 0.01, upperCompHeight - 0.01, 0.02]} />
          </mesh>
          <mesh position={[0, -upperCompHeight + 0.06, 0.025]} material={M.handleMat} castShadow>
            <boxGeometry args={[0.16, 0.016, 0.02]} />
          </mesh>
        </group>
      </group>

      {/* Main Wardrobe Dual Hinged Doors */}
      <group position={[-width / 2 + 0.015, legHeight + lowerCompHeight, depth / 2]}>
        <group ref={leftDoorRef}>
          <mesh
            position={[(width - 0.03) / 4, mainWardrobeHeight / 2, 0]}
            material={M.cupboardMat}
            castShadow
            onClick={(e) => { e.stopPropagation(); setIsOpen((p) => !p); }}
          >
            <boxGeometry args={[(width - 0.03) / 2, mainWardrobeHeight - 0.01, 0.02]} />
          </mesh>
          <mesh position={[(width - 0.03) / 2 - 0.05, mainWardrobeHeight / 2, 0.025]} material={M.handleMat} castShadow>
            <cylinderGeometry args={[0.008, 0.008, 0.22, 12]} />
          </mesh>
        </group>
      </group>

      <group position={[width / 2 - 0.015, legHeight + lowerCompHeight, depth / 2]}>
        <group ref={rightDoorRef}>
          <mesh
            position={[-(width - 0.03) / 4, mainWardrobeHeight / 2, 0]}
            material={M.cupboardMat}
            castShadow
            onClick={(e) => { e.stopPropagation(); setIsOpen((p) => !p); }}
          >
            <boxGeometry args={[(width - 0.03) / 2, mainWardrobeHeight - 0.01, 0.02]} />
          </mesh>
          <mesh position={[-(width - 0.03) / 2 + 0.05, mainWardrobeHeight / 2, 0.025]} material={M.handleMat} castShadow>
            <cylinderGeometry args={[0.008, 0.008, 0.22, 12]} />
          </mesh>
        </group>
      </group>

      {/* Lower Compartment */}
      <group position={[0, legHeight + lowerCompHeight / 2, depth / 2]}>
        <mesh material={M.cupboardMat} castShadow>
          <boxGeometry args={[width - 0.01, lowerCompHeight - 0.01, 0.02]} />
        </mesh>
        <mesh position={[0, 0, 0.025]} material={M.handleMat} castShadow>
          <boxGeometry args={[0.16, 0.016, 0.02]} />
        </mesh>
      </group>

      {/* 4 Supporting Base Legs */}
      {[
        [-width / 2 + 0.08, -depth / 2 + 0.08],
        [width / 2 - 0.08, -depth / 2 + 0.08],
        [-width / 2 + 0.08, depth / 2 - 0.08],
        [width / 2 - 0.08, depth / 2 - 0.08],
      ].map(([lx, lz], idx) => (
        <mesh key={idx} position={[lx, legHeight / 2, lz]} material={M.legMat}>
          <boxGeometry args={[0.04, legHeight, 0.04]} />
        </mesh>
      ))}

      {isNear && (
        <Html position={[0, 1.4, depth / 2 + 0.15]} center distanceFactor={4}>
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.9)',
              color: '#fff',
              padding: '6px 12px',
              borderRadius: '8px',
              fontSize: '11px',
              fontWeight: '600',
              whiteSpace: 'nowrap',
              border: '1px solid rgba(52, 211, 153, 0.4)',
              cursor: 'pointer',
              userSelect: 'none',
              boxShadow: '0 4px 12px rgba(0,0,0,0.4)'
            }}
            onClick={() => setIsOpen((p) => !p)}
          >
            <span style={{ color: '#34d399', fontWeight: '800' }}>[C / E]</span> {isOpen ? 'Close Cupboard' : 'Open Cupboard'}
          </div>
        </Html>
      )}
    </group>
  );
}

/**
 * WallStudyShelfUnit (Symmetric shelf above study table)
 */
export function WallStudyShelfUnit({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  width = 1.8
}) {
  const M = getStorageMats();

  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0, 0.13]} material={M.woodMat} castShadow receiveShadow>
        <boxGeometry args={[width, 0.03, 0.26]} />
      </mesh>
      <mesh position={[0, 0.48, 0.13]} material={M.woodMat} castShadow>
        <boxGeometry args={[width, 0.03, 0.26]} />
      </mesh>
      <mesh position={[-width / 2 + 0.015, 0.24, 0.13]} material={M.woodMat}>
        <boxGeometry args={[0.03, 0.48, 0.26]} />
      </mesh>
      <mesh position={[0, 0.24, 0.13]} material={M.woodMat}>
        <boxGeometry args={[0.03, 0.48, 0.26]} />
      </mesh>
      <mesh position={[width / 2 - 0.015, 0.24, 0.13]} material={M.woodMat}>
        <boxGeometry args={[0.03, 0.48, 0.26]} />
      </mesh>

      <mesh position={[0, -0.28, 0.01]} material={M.pinBoardMat}>
        <planeGeometry args={[width, 0.48]} />
      </mesh>
      <mesh position={[-0.35, -0.26, 0.015]} material={M.noteWhiteMat}>
        <planeGeometry args={[0.18, 0.24]} />
      </mesh>
      <mesh position={[0.35, -0.26, 0.015]} material={M.noteYellowMat}>
        <planeGeometry args={[0.18, 0.24]} />
      </mesh>

      {[-0.72, -0.65, -0.58, -0.51, -0.44].map((x, i) => (
        <mesh key={`l-${i}`} position={[x, 0.16, 0.13]} material={M.bookMats[i % M.bookMats.length]} castShadow>
          <boxGeometry args={[0.05, 0.28, 0.19]} />
        </mesh>
      ))}
      {[0.44, 0.51, 0.58, 0.65, 0.72].map((x, i) => (
        <mesh key={`r-${i}`} position={[x, 0.16, 0.13]} material={M.bookMats[(i + 1) % M.bookMats.length]} castShadow>
          <boxGeometry args={[0.05, 0.28, 0.19]} />
        </mesh>
      ))}

      {[-0.14, 0.14].map((px, idx) => (
        <group key={idx} position={[px, 0.08, 0.14]}>
          <mesh material={M.potWhiteMat} castShadow>
            <cylinderGeometry args={[0.05, 0.035, 0.09, 12]} />
          </mesh>
          <mesh position={[0, 0.065, 0]} material={M.plantGreenMat}>
            <sphereGeometry args={[0.06, 10, 10]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
