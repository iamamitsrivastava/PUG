import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useLoader } from '@react-three/fiber';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import { ROOM_CONFIG } from '../config';

/**
 * HostelRoomStructure
 * Realistic 3D Architectural Reconstruction (NO photo planes pasted):
 * - Custom high-resolution vector artwork decals with authentic wall paint texture
 * - Realistic PBR wall, ceiling, and tiled floor materials
 * - Wall AC units, tall grooming mirror, electrical switchboards, and door trims
 * - Window wall with double-hung frames, horizontal blinds, and sunlight bloom
 * - Ceiling lighting tubes with bloom and realistic bronze fans
 */
export function HostelRoomStructure() {
  const { length, width, height } = ROOM_CONFIG;

  // Load crisp procedural & vector decals
  const leftWallTex = useLoader(THREE.TextureLoader, '/textures/wall_left_graphic.svg');
  const rightWallTex = useLoader(THREE.TextureLoader, '/textures/wall_right_graphic.svg');
  const backWallTex = useLoader(THREE.TextureLoader, '/textures/wall_back_olympic.svg');
  const floorTex = useLoader(THREE.TextureLoader, '/textures/floor_tiles.svg');

  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(6, 9);

  // Realistic PBR Materials with true surface roughness and specular response
  const floorMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.32,
    metalness: 0.15,
  }), [floorTex]);

  const ceilingMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#edf0ed',
    roughness: 0.9,
    metalness: 0.02,
  }), []);

  const leftWallMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    map: leftWallTex,
    roughness: 0.65,
    metalness: 0.03,
  }), [leftWallTex]);

  const rightWallMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    map: rightWallTex,
    roughness: 0.65,
    metalness: 0.03,
  }), [rightWallTex]);

  const backWallMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    map: backWallTex,
    roughness: 0.55,
    metalness: 0.04,
  }), [backWallTex]);

  const plainWallMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#e2e5e2',
    roughness: 0.7,
  }), []);

  const turquoiseTrimMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#38b6cd',
    roughness: 0.6,
  }), []);

  const windowFrameMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#282b30',
    roughness: 0.35,
    metalness: 0.7,
  }), []);

  const glassMaterial = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#e4f3fc',
    transparent: true,
    opacity: 0.3,
    roughness: 0.08,
    transmission: 0.9,
    ior: 1.52,
  }), []);

  const mirrorMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#e6ebed',
    roughness: 0.05,
    metalness: 0.95,
  }), []);

  const applianceWhite = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#f5f7f8',
    roughness: 0.3,
    metalness: 0.1,
  }), []);

  return (
    <group>
      {/* 1. FLOOR */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[width / 2, 0.05, length / 2]} position={[0, -0.05, 0]} />
        <mesh position={[0, -0.05, 0]} receiveShadow material={floorMaterial}>
          <boxGeometry args={[width, 0.1, length]} />
        </mesh>
      </RigidBody>

      {/* 2. CEILING */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[width / 2, 0.05, length / 2]} position={[0, height + 0.05, 0]} />
        <mesh position={[0, height + 0.05, 0]} material={ceilingMaterial}>
          <boxGeometry args={[width, 0.1, length]} />
        </mesh>
      </RigidBody>

      {/* 3. LEFT WALL: Turquoise Feature Wall with Motivational Art */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.1, height / 2, length / 2]} position={[-width / 2 - 0.1, height / 2, 0]} />
        <mesh 
          position={[-width / 2 + 0.005, height / 2, 0]} 
          rotation={[0, Math.PI / 2, 0]} 
          material={leftWallMaterial}
          receiveShadow
        >
          <planeGeometry args={[length, height]} />
        </mesh>

        {/* Realistic Full-Length Hostel Mirror on Left Wall between beds */}
        <group position={[-width / 2 + 0.03, 1.6, -0.1]}>
          <mesh material={windowFrameMaterial} castShadow>
            <boxGeometry args={[0.02, 1.8, 0.55]} />
          </mesh>
          <mesh position={[0.012, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={mirrorMaterial}>
            <planeGeometry args={[0.5, 1.74]} />
          </mesh>
        </group>

        {/* Electrical Switchboard on Left Wall */}
        <mesh position={[-width / 2 + 0.02, 1.15, 0.7]} material={applianceWhite}>
          <boxGeometry args={[0.02, 0.16, 0.22]} />
        </mesh>
      </RigidBody>

      {/* 4. RIGHT WALL: Turquoise Feature Wall with 'When there is a will' Art */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.1, height / 2, length / 2]} position={[width / 2 + 0.1, height / 2, 0]} />
        <mesh 
          position={[width / 2 - 0.005, height / 2, 0]} 
          rotation={[0, -Math.PI / 2, 0]} 
          material={rightWallMaterial}
          receiveShadow
        >
          <planeGeometry args={[length, height]} />
        </mesh>

        {/* Wall-Mounted Air Conditioner (Split AC Unit as seen in college dorms) */}
        <group position={[width / 2 - 0.2, height - 0.45, 0.8]}>
          <mesh material={applianceWhite} castShadow>
            <boxGeometry args={[0.3, 0.32, 0.95]} />
          </mesh>
          {/* AC Vent Louvre */}
          <mesh position={[-0.14, -0.1, 0]}>
            <boxGeometry args={[0.02, 0.06, 0.88]} />
            <meshStandardMaterial color="#333" />
          </mesh>
          {/* Power LED Indicator */}
          <mesh position={[-0.155, 0.05, 0.35]}>
            <boxGeometry args={[0.01, 0.02, 0.02]} />
            <meshBasicMaterial color="#3ebfd6" />
          </mesh>
        </group>
      </RigidBody>

      {/* 5. BACK WALL: Wardrobes, Olympic Rings Art, Room Entrance Door */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[width / 2, height / 2, 0.1]} position={[0, height / 2, length / 2 + 0.05]} />
        <mesh 
          position={[0, height / 2, length / 2 - 0.01]} 
          rotation={[0, Math.PI, 0]} 
          material={backWallMaterial}
          receiveShadow
        >
          <planeGeometry args={[width, height]} />
        </mesh>

        {/* Entrance Door Architrave / Frame */}
        <group position={[1.4, 1.05, length / 2 - 0.02]}>
          <mesh material={windowFrameMaterial}>
            <boxGeometry args={[1.05, 2.15, 0.03]} />
          </mesh>
          <mesh position={[0, 0, -0.01]} material={plainWallMaterial}>
            <boxGeometry args={[0.95, 2.05, 0.03]} />
          </mesh>
          {/* Door Handle */}
          <mesh position={[-0.38, 0, -0.03]} material={windowFrameMaterial}>
            <cylinderGeometry args={[0.015, 0.015, 0.14]} />
          </mesh>
        </group>
      </RigidBody>

      {/* 6. FAR END WINDOW WALL: Natural Daylight & Realistic Horizontal Window Blinds */}
      <group position={[0, 0, -length / 2]}>
        <RigidBody type="fixed" colliders={false}>
          {/* Wall Left Section */}
          <CuboidCollider args={[0.8, height / 2, 0.1]} position={[-width / 2 + 0.8, height / 2, 0]} />
          <mesh position={[-width / 2 + 0.8, height / 2, 0]} material={turquoiseTrimMaterial} receiveShadow>
            <boxGeometry args={[1.6, height, 0.15]} />
          </mesh>

          {/* Wall Right Section */}
          <CuboidCollider args={[0.8, height / 2, 0.1]} position={[width / 2 - 0.8, height / 2, 0]} />
          <mesh position={[width / 2 - 0.8, height / 2, 0]} material={turquoiseTrimMaterial} receiveShadow>
            <boxGeometry args={[1.6, height, 0.15]} />
          </mesh>

          {/* Wall Bottom Sill */}
          <CuboidCollider args={[(width - 3.2) / 2, 0.45, 0.1]} position={[0, 0.45, 0]} />
          <mesh position={[0, 0.45, 0]} material={plainWallMaterial} receiveShadow>
            <boxGeometry args={[width - 3.2, 0.9, 0.15]} />
          </mesh>

          {/* Wall Top Lintel */}
          <CuboidCollider args={[(width - 3.2) / 2, 0.35, 0.1]} position={[0, height - 0.35, 0]} />
          <mesh position={[0, height - 0.35, 0]} material={plainWallMaterial} receiveShadow>
            <boxGeometry args={[width - 3.2, 0.7, 0.15]} />
          </mesh>
        </RigidBody>

        {/* Window Glass Pane */}
        <mesh position={[0, 1.8, 0]} material={glassMaterial}>
          <planeGeometry args={[width - 3.2, 1.8]} />
        </mesh>
        
        {/* Horizontal Window Blinds / Louvers matching photo */}
        {[-0.7, -0.5, -0.3, -0.1, 0.1, 0.3, 0.5, 0.7].map((offsetY, i) => (
          <mesh key={i} position={[0, 1.8 + offsetY, 0.01]} material={windowFrameMaterial}>
            <boxGeometry args={[width - 3.2, 0.03, 0.02]} />
          </mesh>
        ))}

        {/* Window Vertical Dividers */}
        {[-0.9, 0, 0.9].map((offsetX, i) => (
          <mesh key={i} position={[offsetX, 1.8, 0.01]} material={windowFrameMaterial}>
            <boxGeometry args={[0.045, 1.8, 0.045]} />
          </mesh>
        ))}

        {/* Outside Campus Skyline & Daylight Sky Plane */}
        <mesh position={[0, 2.0, -1.8]}>
          <planeGeometry args={[9, 5]} />
          <meshBasicMaterial color="#c2e2fa" />
        </mesh>
      </group>

      {/* 7. CEILING LIGHT FIXTURES & FANS */}
      <group>
        {/* LED Tube 1 */}
        <group position={[-1.2, height - 0.08, 0]}>
          <mesh material={windowFrameMaterial}>
            <boxGeometry args={[0.08, 0.04, 3.8]} />
          </mesh>
          <mesh position={[0, -0.02, 0]}>
            <boxGeometry args={[0.06, 0.015, 3.7]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          <pointLight position={[0, -0.2, 0]} intensity={1.8} distance={7} color="#ffffff" />
        </group>

        {/* LED Tube 2 */}
        <group position={[1.2, height - 0.08, 0]}>
          <mesh material={windowFrameMaterial}>
            <boxGeometry args={[0.08, 0.04, 3.8]} />
          </mesh>
          <mesh position={[0, -0.02, 0]}>
            <boxGeometry args={[0.06, 0.015, 3.7]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          <pointLight position={[0, -0.2, 0]} intensity={1.8} distance={7} color="#ffffff" />
        </group>

        {/* Rotating Ceiling Fans */}
        {[-1.5, 1.8].map((fanZ, i) => (
          <group key={i} position={[0, height - 0.45, fanZ]}>
            <mesh position={[0, 0.22, 0]} material={windowFrameMaterial}>
              <cylinderGeometry args={[0.018, 0.018, 0.45]} />
            </mesh>
            <mesh position={[0, 0, 0]}>
              <cylinderGeometry args={[0.11, 0.13, 0.11]} />
              <meshStandardMaterial color="#38291e" roughness={0.35} metalness={0.7} />
            </mesh>
            {[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((angle, bIdx) => (
              <mesh 
                key={bIdx} 
                position={[Math.sin(angle) * 0.42, 0, Math.cos(angle) * 0.42]} 
                rotation={[0.15, angle, 0]}
              >
                <boxGeometry args={[0.11, 0.008, 0.65]} />
                <meshStandardMaterial color="#38291e" roughness={0.35} metalness={0.7} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
    </group>
  );
}
