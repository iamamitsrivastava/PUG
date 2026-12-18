import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import { getChairPullOffset } from '../utils/worldSimulation';

const _chairWPos = new THREE.Vector3();

// Singleton material caches for desks & chairs
let _deskMats = null;
function getDeskMats() {
  if (_deskMats) return _deskMats;
  _deskMats = {
    topMaterial: new THREE.MeshStandardMaterial({ color: '#d6dad7', roughness: 0.35, metalness: 0.05 }),
    metalMaterial: new THREE.MeshStandardMaterial({ color: '#34383d', roughness: 0.4, metalness: 0.8 }),
    shelfWood: new THREE.MeshStandardMaterial({ color: '#c2c6c2', roughness: 0.5 }),
    bagMat: new THREE.MeshStandardMaterial({ color: '#252c42', roughness: 0.8 }),
    bookGreenMat: new THREE.MeshStandardMaterial({ color: '#4a7c59', roughness: 0.7 }),
    bookRedMat: new THREE.MeshStandardMaterial({ color: '#b33939', roughness: 0.7 }),
    laptopBaseMat: new THREE.MeshStandardMaterial({ color: '#1a1c1e', roughness: 0.3, metalness: 0.7 }),
    laptopLidMat: new THREE.MeshStandardMaterial({ color: '#121314', roughness: 0.2, metalness: 0.8 }),
    screenMat: new THREE.MeshBasicMaterial({ color: '#7098d6' }),
    mouseMat: new THREE.MeshStandardMaterial({ color: '#181818', roughness: 0.5 }),
    notebookMat: new THREE.MeshStandardMaterial({ color: '#2d68c4', roughness: 0.6 }),
  };
  return _deskMats;
}

const _chairPlasticCache = new Map();
let _chairLegMat = null;
function getChairMats(color) {
  if (!_chairLegMat) {
    _chairLegMat = new THREE.MeshStandardMaterial({ color: '#8b9196', roughness: 0.25, metalness: 0.85 });
  }
  if (!_chairPlasticCache.has(color)) {
    _chairPlasticCache.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.05 }));
  }
  return { plasticMat: _chairPlasticCache.get(color), legMat: _chairLegMat };
}

/**
 * HostelDesk
 */
export function HostelDesk({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  length = 2.0,
  hasLaptop = true,
  hasUpperShelf = true
}) {
  const width = 0.65;
  const height = 0.76;
  const legThick = 0.04;
  const topThick = 0.035;
  const M = getDeskMats();

  return (
    <group position={position} rotation={rotation}>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[length / 2, height / 2, width / 2]} position={[0, height / 2, 0]} />
        {hasUpperShelf && (
          <CuboidCollider args={[length / 2, 0.35, 0.2]} position={[0, height + 1.1, -width / 2 + 0.18]} />
        )}
      </RigidBody>

      <mesh position={[0, height - topThick / 2, 0]} material={M.topMaterial} castShadow receiveShadow>
        <boxGeometry args={[length, topThick, width]} />
      </mesh>

      <group>
        <mesh position={[-length / 2 + 0.05, height / 2 - topThick, width / 2 - 0.05]} material={M.metalMaterial} castShadow>
          <boxGeometry args={[legThick, height - topThick, legThick]} />
        </mesh>
        <mesh position={[length / 2 - 0.05, height / 2 - topThick, width / 2 - 0.05]} material={M.metalMaterial} castShadow>
          <boxGeometry args={[legThick, height - topThick, legThick]} />
        </mesh>
        <mesh position={[-length / 2 + 0.05, height / 2 - topThick, -width / 2 + 0.05]} material={M.metalMaterial} castShadow>
          <boxGeometry args={[legThick, height - topThick, legThick]} />
        </mesh>
        <mesh position={[length / 2 - 0.05, height / 2 - topThick, -width / 2 + 0.05]} material={M.metalMaterial} castShadow>
          <boxGeometry args={[legThick, height - topThick, legThick]} />
        </mesh>
        <mesh position={[0, height / 2, -width / 2 + 0.03]} material={M.topMaterial}>
          <boxGeometry args={[length - 0.1, height * 0.6, 0.02]} />
        </mesh>
      </group>

      {hasUpperShelf && (
        <group position={[0, height + 0.95, -width / 2 + 0.18]}>
          <mesh position={[0, 0, 0]} material={M.shelfWood} castShadow receiveShadow>
            <boxGeometry args={[length, 0.03, 0.35]} />
          </mesh>
          <mesh position={[-length / 2 + 0.02, 0.25, 0]} material={M.shelfWood}>
            <boxGeometry args={[0.03, 0.5, 0.35]} />
          </mesh>
          <mesh position={[length / 2 - 0.02, 0.25, 0]} material={M.shelfWood}>
            <boxGeometry args={[0.03, 0.5, 0.35]} />
          </mesh>
          <mesh position={[0, 0.5, 0]} material={M.shelfWood} castShadow>
            <boxGeometry args={[length, 0.03, 0.35]} />
          </mesh>
          <mesh position={[-0.4, 0.14, 0]} rotation={[0, 0.15, 0]} material={M.bagMat} castShadow>
            <boxGeometry args={[0.38, 0.24, 0.25]} />
          </mesh>
          <mesh position={[0.4, 0.12, 0]} rotation={[0, 0, 0.1]} material={M.bookGreenMat} castShadow>
            <boxGeometry args={[0.12, 0.22, 0.2]} />
          </mesh>
          <mesh position={[0.55, 0.11, 0]} material={M.bookRedMat} castShadow>
            <boxGeometry args={[0.15, 0.2, 0.2]} />
          </mesh>
        </group>
      )}

      {hasLaptop && (
        <group position={[-0.2, height, 0.02]} rotation={[0, 0.05, 0]}>
          <mesh position={[0, 0.01, 0]} material={M.laptopBaseMat} castShadow>
            <boxGeometry args={[0.34, 0.015, 0.24]} />
          </mesh>
          <group position={[0, 0.015, -0.11]} rotation={[-0.35, 0, 0]}>
            <mesh position={[0, 0.11, 0]} material={M.laptopLidMat} castShadow>
              <boxGeometry args={[0.34, 0.22, 0.01]} />
            </mesh>
            <mesh position={[0, 0.11, 0.006]} material={M.screenMat}>
              <planeGeometry args={[0.31, 0.19]} />
            </mesh>
          </group>
          <mesh position={[0.26, 0.008, 0.04]} material={M.mouseMat} castShadow>
            <boxGeometry args={[0.06, 0.015, 0.09]} />
          </mesh>
          <mesh position={[-0.55, 0.006, 0.05]} rotation={[0, -0.1, 0]} material={M.notebookMat} castShadow>
            <boxGeometry args={[0.22, 0.012, 0.28]} />
          </mesh>
        </group>
      )}
    </group>
  );
}

/**
 * HostelChair
 * - Smoothly pulls backward when player initiates sitting, then tucks back in
 * - Reverses smoothly when player stands up
 */
export function HostelChair({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  color = '#e8bb24'
}) {
  const { plasticMat, legMat } = getChairMats(color);
  const rootRef = useRef();
  const visualRef = useRef();
  const worldPosRef = useRef(null);
  const currentPullRef = useRef(0);

  useFrame((_, delta) => {
    if (!rootRef.current || !visualRef.current) return;
    if (!worldPosRef.current) {
      rootRef.current.getWorldPosition(_chairWPos);
      worldPosRef.current = _chairWPos.clone();
    }

    const targetPull = getChairPullOffset(
      worldPosRef.current.x,
      worldPosRef.current.y,
      worldPosRef.current.z
    );

    if (Math.abs(currentPullRef.current - targetPull) > 0.0005) {
      currentPullRef.current = THREE.MathUtils.lerp(currentPullRef.current, targetPull, Math.min(delta * 14, 1));
      // Chair faces +Z locally (toward desk); pulling back moves along -Z
      visualRef.current.position.z = -currentPullRef.current;
    }
  });

  return (
    <group ref={rootRef} position={position} rotation={rotation}>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.22, 0.25, 0.05]} position={[0, 0.68, -0.2]} />
        <CuboidCollider args={[0.18, 0.18, 0.18]} position={[0, 0.18, 0]} />
      </RigidBody>

      <group ref={visualRef}>
        <mesh position={[0, 0.44, 0]} material={plasticMat} castShadow receiveShadow>
          <boxGeometry args={[0.44, 0.035, 0.42]} />
        </mesh>
        <mesh position={[0, 0.68, -0.19]} rotation={[0.08, 0, 0]} material={plasticMat} castShadow>
          <boxGeometry args={[0.42, 0.44, 0.03]} />
        </mesh>

        <mesh position={[-0.18, 0.22, 0.17]} rotation={[0.06, 0, -0.06]} material={legMat} castShadow>
          <cylinderGeometry args={[0.014, 0.012, 0.44]} />
        </mesh>
        <mesh position={[0.18, 0.22, 0.17]} rotation={[0.06, 0, 0.06]} material={legMat} castShadow>
          <cylinderGeometry args={[0.014, 0.012, 0.44]} />
        </mesh>
        <mesh position={[-0.18, 0.22, -0.17]} rotation={[-0.06, 0, -0.06]} material={legMat} castShadow>
          <cylinderGeometry args={[0.014, 0.012, 0.44]} />
        </mesh>
        <mesh position={[0.18, 0.22, -0.17]} rotation={[-0.06, 0, 0.06]} material={legMat} castShadow>
          <cylinderGeometry args={[0.014, 0.012, 0.44]} />
        </mesh>
      </group>
    </group>
  );
}
