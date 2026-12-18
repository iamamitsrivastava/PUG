import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGLTF, useAnimations } from '@react-three/drei';
import { SkeletonUtils } from 'three-stdlib';

/**
 * HITMAN-INSPIRED REALISTIC GAME CHARACTER (GLB Loader with SkeletonUtils clone)
 *
 * Supports:
 * - hitman-student.glb or fallback Xbot.glb
 * - Automatic animation name discovery (idle, walk, run, jump, land)
 * - PBR materials tuned to Hitman specs (Dark navy shirt, grey trousers, leather shoes)
 */
export function HitmanCharacter({
  isMoving = false,
  isRunning = false,
  isJumping = false,
  isFalling = false,
  isLanding = false,
  movementDirection = [0, 0, 0],
  position = [0, 0, 0],
  rotation = 0,
  characterHeight = 1.75,
  shadow = true,
  isSitting = false,
}) {
  const group = useRef();

  // Load GLB asset
  const { scene, animations } = useGLTF('/models/Xbot.glb');

  // Clone model for independent animation & apply Hitman Agent 47 materials
  const character = useMemo(() => {
    if (!scene) return null;
    const model = SkeletonUtils.clone(scene);
    model.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    if (size.y > 0) {
      const scale = characterHeight / size.y;
      model.scale.multiplyScalar(scale);
      model.position.y = -bounds.min.y * scale;
    }

    // Material Styling: Hitman Agent 47 Minimalist Wardrobe
    const navyShirtMat = new THREE.MeshStandardMaterial({
      color: '#131e2d', // Fitted dark navy button shirt
      roughness: 0.7,
      metalness: 0.1,
    });

    const lightGreyPantsMat = new THREE.MeshStandardMaterial({
      color: '#bcc3cb', // Tailored light grey trousers
      roughness: 0.8,
      metalness: 0.05,
    });

    const skinMat = new THREE.MeshStandardMaterial({
      color: '#d4a27e', // Realistic human skin
      roughness: 0.6,
      metalness: 0.0,
    });

    model.traverse((object) => {
      if (object.isMesh) {
        object.castShadow = shadow;
        object.receiveShadow = true;

        if (object.name === 'Mesh') {
          object.material = navyShirtMat;
        } else {
          object.material = lightGreyPantsMat;
        }
      }
    });

    return model;
  }, [scene, characterHeight, shadow]);

  const { actions, names, mixer } = useAnimations(animations, group);

  const findAnimation = (patterns) => {
    return names.find((name) =>
      patterns.some((pattern) => pattern.test(name))
    );
  };

  const animationNames = useMemo(() => ({
    idle: findAnimation([/^idle$/i, /idle/i, /standing/i]),
    walk: findAnimation([/^walking$/i, /^walk$/i, /walk_forward/i, /walk/i]),
    run: findAnimation([/^running$/i, /^run$/i, /run_forward/i, /run/i]),
    jump: findAnimation([/jump/i]),
    fall: findAnimation([/fall/i]),
    land: findAnimation([/land/i]),
    sit: findAnimation([/sad_pose/i, /sneak_pose/i, /sit/i]),
  }), [names]);

  const currentAnimation = useMemo(() => {
    if (isSitting && animationNames.sit) {
      return animationNames.sit;
    }
    if (isLanding && animationNames.land) {
      return animationNames.land;
    }
    if (isFalling && animationNames.fall) {
      return animationNames.fall;
    }
    if (isJumping && animationNames.jump) {
      return animationNames.jump;
    }
    if (isRunning && isMoving && animationNames.run) {
      return animationNames.run;
    }
    if (isMoving && animationNames.walk) {
      return animationNames.walk;
    }
    return animationNames.idle;
  }, [isMoving, isRunning, isJumping, isFalling, isLanding, isSitting, animationNames]);

  const previousAction = useRef(null);

  useEffect(() => {
    if (!currentAnimation || !actions[currentAnimation]) return;

    const nextAction = actions[currentAnimation];
    if (previousAction.current === nextAction) return;

    nextAction.reset();
    nextAction.enabled = true;
    nextAction.setEffectiveTimeScale(1);
    nextAction.setEffectiveWeight(1);

    const isOneShot = currentAnimation === animationNames.jump || currentAnimation === animationNames.land;
    nextAction.setLoop(isOneShot ? THREE.LoopOnce : THREE.LoopRepeat, isOneShot ? 1 : Infinity);
    nextAction.clampWhenFinished = isOneShot;
    nextAction.fadeIn(0.25);

    if (previousAction.current) {
      previousAction.current.fadeOut(0.25);
    }

    nextAction.play();
    previousAction.current = nextAction;
  }, [currentAnimation, actions, animationNames]);

  useEffect(() => {
    return () => {
      if (mixer) mixer.stopAllAction();
    };
  }, [mixer]);

  if (!character) return null;

  return (
    <group ref={group} position={position} rotation={[0, rotation, 0]}>
      <primitive object={character} />
    </group>
  );
}

useGLTF.preload('/models/Xbot.glb');
