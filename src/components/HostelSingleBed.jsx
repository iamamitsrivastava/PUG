import React from 'react';
import * as THREE from 'three';
import { RigidBody, CuboidCollider } from '@react-three/rapier';

const BED_LENGTH = 2.05;
const BED_WIDTH = 1.0;
const FRAME_HEIGHT = 0.42;
const MATTRESS_THICKNESS = 0.16;
const LEG_THICKNESS = 0.045;

// Singleton cached assets so 90+ beds share 1 texture & 1 material set
let _bedAssets = null;
function getBedAssets() {
  if (_bedAssets) return _bedAssets;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#5c4033';
    ctx.fillRect(0, 0, 256, 256);
    const stripeWidth = 16;
    for (let x = 0; x < 256; x += stripeWidth * 2) {
      ctx.fillStyle = '#2c1e18';
      ctx.fillRect(x, 0, stripeWidth, 256);
      ctx.fillStyle = '#8b6951';
      ctx.fillRect(x + stripeWidth - 2, 0, 2, 256);
    }
    const imgData = ctx.getImageData(0, 0, 256, 256);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const noise = ((i * 13) % 15) - 7;
      data[i] = Math.min(255, Math.max(0, data[i] + noise));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
    }
    ctx.putImageData(imgData, 0, 0);
  }

  const stripedTex = new THREE.CanvasTexture(canvas);
  stripedTex.wrapS = THREE.RepeatWrapping;
  stripedTex.wrapT = THREE.RepeatWrapping;
  stripedTex.repeat.set(2, 4);
  stripedTex.colorSpace = THREE.SRGBColorSpace;

  const shape = new THREE.Shape();
  const partH = 0.72;
  const footH = 0.36;
  shape.moveTo(0, 0);
  shape.lineTo(BED_LENGTH, 0);
  shape.lineTo(BED_LENGTH, footH);
  shape.quadraticCurveTo(BED_LENGTH * 0.45, partH, 0, partH);
  shape.closePath();

  const partitionGeometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 3,
  });

  _bedAssets = {
    metalFrameMaterial: new THREE.MeshStandardMaterial({
      color: '#2a2d32',
      metalness: 0.85,
      roughness: 0.35,
    }),
    bedsheetMaterial: new THREE.MeshStandardMaterial({
      map: stripedTex,
      roughness: 0.85,
      metalness: 0.02,
    }),
    blanketMaterial: new THREE.MeshStandardMaterial({
      color: '#3d2817',
      roughness: 0.9,
    }),
    pillowMaterial: new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.88,
      metalness: 0.01,
    }),
    partitionMaterial: new THREE.MeshStandardMaterial({
      color: '#d9ddd8',
      roughness: 0.45,
      metalness: 0.05,
    }),
    partitionGeometry,
  };
  return _bedAssets;
}

/**
 * HostelSingleBed
 * - Dark grey metal frame with 4 clean legs
 * - Realistic brown & dark striped fitted bedsheet with fabric texture
 * - Puffed soft, sculpted organic pillow
 * - Full-length curved privacy partition board aligned cleanly along the side edge between adjacent beds
 */
export function HostelSingleBed({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  hasPartition = true,
  partitionSide = 'left' // 'left' or 'right'
}) {
  const A = getBedAssets();
  const sideOffset = partitionSide === 'left' ? -BED_WIDTH / 2 - 0.02 : BED_WIDTH / 2 + 0.02;

  return (
    <group position={position} rotation={rotation}>
      {/* Physical Rapier Collider */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          args={[BED_WIDTH / 2, (FRAME_HEIGHT + MATTRESS_THICKNESS) / 2, BED_LENGTH / 2]}
          position={[0, (FRAME_HEIGHT + MATTRESS_THICKNESS) / 2, 0]}
        />
        {hasPartition && (
          <CuboidCollider
            args={[0.025, 0.36, BED_LENGTH / 2]}
            position={[sideOffset, FRAME_HEIGHT + 0.34, 0]}
          />
        )}
      </RigidBody>

      {/* 4 Supporting Metal Legs */}
      {[
        [-BED_WIDTH / 2 + LEG_THICKNESS / 2, -BED_LENGTH / 2 + LEG_THICKNESS / 2],
        [BED_WIDTH / 2 - LEG_THICKNESS / 2, -BED_LENGTH / 2 + LEG_THICKNESS / 2],
        [-BED_WIDTH / 2 + LEG_THICKNESS / 2, BED_LENGTH / 2 - LEG_THICKNESS / 2],
        [BED_WIDTH / 2 - LEG_THICKNESS / 2, BED_LENGTH / 2 - LEG_THICKNESS / 2],
      ].map(([lx, lz], idx) => (
        <mesh
          key={idx}
          position={[lx, FRAME_HEIGHT / 2, lz]}
          material={A.metalFrameMaterial}
          castShadow
        >
          <boxGeometry args={[LEG_THICKNESS, FRAME_HEIGHT, LEG_THICKNESS]} />
        </mesh>
      ))}

      {/* Outer Metal Perimeter Frame */}
      <mesh position={[0, FRAME_HEIGHT - 0.025, -BED_LENGTH / 2 + 0.02]} material={A.metalFrameMaterial} castShadow>
        <boxGeometry args={[BED_WIDTH, 0.05, 0.04]} />
      </mesh>
      <mesh position={[0, FRAME_HEIGHT - 0.025, BED_LENGTH / 2 - 0.02]} material={A.metalFrameMaterial} castShadow>
        <boxGeometry args={[BED_WIDTH, 0.05, 0.04]} />
      </mesh>
      <mesh position={[-BED_WIDTH / 2 + 0.02, FRAME_HEIGHT - 0.025, 0]} material={A.metalFrameMaterial} castShadow>
        <boxGeometry args={[0.04, 0.05, BED_LENGTH]} />
      </mesh>
      <mesh position={[BED_WIDTH / 2 - 0.02, FRAME_HEIGHT - 0.025, 0]} material={A.metalFrameMaterial} castShadow>
        <boxGeometry args={[0.04, 0.05, BED_LENGTH]} />
      </mesh>

      {/* Mattress with Brown & Dark Striped Bedsheet */}
      <mesh
        position={[0, FRAME_HEIGHT + MATTRESS_THICKNESS / 2, 0]}
        material={A.bedsheetMaterial}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[BED_WIDTH - 0.02, MATTRESS_THICKNESS, BED_LENGTH - 0.02]} />
      </mesh>

      {/* Folded Blanket / Quilt at foot of bed */}
      <mesh
        position={[0, FRAME_HEIGHT + MATTRESS_THICKNESS + 0.025, BED_LENGTH / 2 - 0.35]}
        material={A.blanketMaterial}
        castShadow
      >
        <boxGeometry args={[BED_WIDTH - 0.06, 0.05, 0.65]} />
      </mesh>

      {/* Realistic Proportionate Dorm Pillow */}
      <group position={[0, FRAME_HEIGHT + MATTRESS_THICKNESS + 0.045, -BED_LENGTH / 2 + 0.30]}>
        <mesh scale={[0.26, 0.042, 0.16]} material={A.pillowMaterial} castShadow receiveShadow>
          <sphereGeometry args={[1, 24, 16]} />
        </mesh>
        <mesh position={[0, -0.005, 0]} scale={[0.27, 0.015, 0.17]} material={A.pillowMaterial}>
          <sphereGeometry args={[1, 20, 12]} />
        </mesh>
      </group>

      {/* Full-Length Privacy Partition Board running cleanly along side edge (Z: -length/2 to +length/2) */}
      {hasPartition && (
        <mesh
          geometry={A.partitionGeometry}
          material={A.partitionMaterial}
          position={[sideOffset, FRAME_HEIGHT - 0.04, -BED_LENGTH / 2]}
          rotation={[0, -Math.PI / 2, 0]}
          castShadow
          receiveShadow
        />
      )}
    </group>
  );
}
