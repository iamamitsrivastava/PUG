import React, { useRef, useState, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import { Html } from '@react-three/drei';
import { doorRegistry } from '../utils/worldSimulation';

const _wPos = new THREE.Vector3();
const _camDir = new THREE.Vector3();

let _doorMats = null;
function getDoorMats() {
  if (_doorMats) return _doorMats;
  _doorMats = {
    frameMat: new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.35, metalness: 0.1 }),
    doorWhiteMat: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3, metalness: 0.05 }),
    doorGreyMat: new THREE.MeshStandardMaterial({ color: '#8e969d', roughness: 0.45, metalness: 0.25 }),
    bevelPanelMat: new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.35, metalness: 0.05 }),
    chromeMat: new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.1, metalness: 0.95 }),
  };
  return _doorMats;
}

/**
 * InteractiveDoor
 * - Computes exact world coordinates via getWorldPosition (fixes nested doors like Room D-112!)
 * - Swings smoothly 105 degrees when opened ([F] or click)
 * - Shows prompt ONLY when within 2.6m AND pointing/looking toward the door
 * - Solid Rapier collider when closed; open collider clears doorway completely for easy exit
 */
export function InteractiveDoor({
  doorId = null,
  position = [1.4, 0, 4.5],
  rotation = [0, 0, 0],
  playerPosRef = null,
  playerPos = null,
  variant = 'white', // 'white' | 'metal'
  label = 'Door',
  swingSign = 1,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const isOpenRef = useRef(false);
  isOpenRef.current = isOpen;
  const [isNear, setIsNear] = useState(false);
  const isNearRef = useRef(false);
  const rootRef = useRef();
  const doorPivotRef = useRef();
  const currentAngle = useRef(0);
  const worldPosRef = useRef(null);
  const M = getDoorMats();

  useEffect(() => {
    if (!doorId || !rootRef.current) return;
    rootRef.current.getWorldPosition(_wPos);
    worldPosRef.current = _wPos.clone();
    doorRegistry.set(doorId, {
      x: worldPosRef.current.x,
      y: worldPosRef.current.y,
      z: worldPosRef.current.z,
      getIsOpen: () => isOpenRef.current,
      setOpen: (val) => setIsOpen(Boolean(val)),
    });
    return () => {
      doorRegistry.delete(doorId);
    };
  }, [doorId]);

  useFrame(({ camera }, delta) => {
    const p = playerPosRef?.current || playerPos;
    if (p && rootRef.current) {
      if (!worldPosRef.current) {
        rootRef.current.getWorldPosition(_wPos);
        worldPosRef.current = _wPos.clone();
      }
      const dx = worldPosRef.current.x - p[0];
      const dy = worldPosRef.current.y - p[1];
      const dz = worldPosRef.current.z - p[2];
      const dist = Math.hypot(dx, dz);

      let nextNear = false;
      if (Math.abs(dy) < 2.2 && dist < 2.6) {
        camera.getWorldDirection(_camDir);
        const horizLen = Math.hypot(_camDir.x, _camDir.z) || 1;
        const dot = (dx * _camDir.x + dz * _camDir.z) / ((dist || 1) * horizLen);
        nextNear = dot > 0.25 || dist < 1.25;
      }

      if (nextNear !== isNearRef.current) {
        isNearRef.current = nextNear;
        setIsNear(nextNear);
      }
    }

    if (doorPivotRef.current) {
      const targetAngle = isOpen ? swingSign * Math.PI * 0.58 : 0;
      if (Math.abs(currentAngle.current - targetAngle) > 0.001) {
        currentAngle.current = THREE.MathUtils.lerp(currentAngle.current, targetAngle, Math.min(9 * delta, 1));
        doorPivotRef.current.rotation.y = currentAngle.current;
      }
    }
  });

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA') return;
      if (e.code === 'KeyF' && isNearRef.current) {
        setIsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const leafMat = variant === 'metal' ? M.doorGreyMat : M.doorWhiteMat;

  return (
    <group ref={rootRef} position={position} rotation={rotation}>
      <mesh position={[-0.49, 1.05, 0]} material={M.frameMat}>
        <boxGeometry args={[0.05, 2.15, 0.1]} />
      </mesh>
      <mesh position={[0.49, 1.05, 0]} material={M.frameMat}>
        <boxGeometry args={[0.05, 2.15, 0.1]} />
      </mesh>
      <mesh position={[0, 2.12, 0]} material={M.frameMat}>
        <boxGeometry args={[1.03, 0.06, 0.1]} />
      </mesh>

      <group position={[-0.46, 0, 0]} ref={doorPivotRef}>
        <mesh
          position={[0.46, 1.025, 0]}
          material={leafMat}
          castShadow
          receiveShadow
          onClick={(e) => { e.stopPropagation(); setIsOpen((prev) => !prev); }}
        >
          <boxGeometry args={[0.92, 2.05, 0.04]} />
        </mesh>

        {variant === 'white' && (
          <>
            <mesh position={[0.46, 1.48, 0.021]} material={M.bevelPanelMat}>
              <planeGeometry args={[0.72, 0.78]} />
            </mesh>
            <mesh position={[0.46, 1.48, -0.021]} rotation={[0, Math.PI, 0]} material={M.bevelPanelMat}>
              <planeGeometry args={[0.72, 0.78]} />
            </mesh>
            <mesh position={[0.46, 0.55, 0.021]} material={M.bevelPanelMat}>
              <planeGeometry args={[0.72, 0.78]} />
            </mesh>
            <mesh position={[0.46, 0.55, -0.021]} rotation={[0, Math.PI, 0]} material={M.bevelPanelMat}>
              <planeGeometry args={[0.72, 0.78]} />
            </mesh>
          </>
        )}

        <group position={[0.84, 1.0, 0]}>
          <mesh material={M.chromeMat} position={[0, 0, 0.035]}>
            <boxGeometry args={[0.12, 0.02, 0.02]} />
          </mesh>
          <mesh material={M.chromeMat} position={[0, 0, -0.035]}>
            <boxGeometry args={[0.12, 0.02, 0.02]} />
          </mesh>
          <mesh material={M.chromeMat}>
            <cylinderGeometry args={[0.014, 0.014, 0.09, 12]} />
          </mesh>
        </group>
      </group>

      {/* Sibling RigidBody: closed blocks doorway; open swings completely clear of doorway path */}
      <group position={[-0.46, 0, 0]}>
        <RigidBody type="fixed" colliders={false} key={isOpen ? 'open' : 'closed'}>
          {!isOpen ? (
            <CuboidCollider args={[0.46, 1.025, 0.025]} position={[0.46, 1.025, 0]} />
          ) : (
            <CuboidCollider args={[0.02, 1.025, 0.44]} position={[-0.02, 1.025, swingSign > 0 ? -0.46 : 0.46]} />
          )}
        </RigidBody>
      </group>

      {isNear && (
        <Html position={[0, 1.45, 0]} center distanceFactor={4}>
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.92)',
              color: '#fff',
              padding: '6px 12px',
              borderRadius: '8px',
              fontSize: '11px',
              fontWeight: '700',
              whiteSpace: 'nowrap',
              border: '1px solid rgba(56, 189, 248, 0.4)',
              cursor: 'pointer',
              userSelect: 'none',
              boxShadow: '0 4px 14px rgba(0,0,0,0.5)',
            }}
            onClick={() => setIsOpen((p) => !p)}
          >
            <span style={{ color: '#38bdf8' }}>[F]</span> {isOpen ? `Close ${label}` : `Open ${label}`}
          </div>
        </Html>
      )}
    </group>
  );
}
