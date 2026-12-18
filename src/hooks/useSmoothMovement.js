import { useRef, useCallback } from 'react';
import * as THREE from 'three';

/**
 * Frame-rate-independent movement smoothing.
 *
 * Use the returned velocity and direction with
 * your existing Rapier character controller.
 */
export function useSmoothMovement({
  walkSpeed = 2.0,
  runSpeed = 4.5,
  acceleration = 9,
  deceleration = 12,
  rotationSpeed = 10,
} = {}) {
  const velocity = useRef(new THREE.Vector3());
  const desiredVelocity = useRef(new THREE.Vector3());
  const facing = useRef(0);

  const update = useCallback((
    delta,
    input,
    cameraYaw = 0,
    running = false
  ) => {
    // Clamp large frame gaps.
    const dt = Math.min(delta, 0.05);

    const forward = new THREE.Vector3(
      -Math.sin(cameraYaw),
      0,
      -Math.cos(cameraYaw)
    );

    const right = new THREE.Vector3(
      Math.cos(cameraYaw),
      0,
      -Math.sin(cameraYaw)
    );

    desiredVelocity.current.set(0, 0, 0);

    desiredVelocity.current.addScaledVector(
      forward,
      input.forward || 0
    );

    desiredVelocity.current.addScaledVector(
      right,
      input.right || 0
    );

    if (desiredVelocity.current.lengthSq() > 1) {
      desiredVelocity.current.normalize();
    }

    const moving = desiredVelocity.current.lengthSq() > 0.001;

    const speed = running ? runSpeed : walkSpeed;

    desiredVelocity.current.multiplyScalar(
      speed
    );

    // Smooth acceleration and deceleration.
    const rate = moving ? acceleration : deceleration;

    const alpha = 1 - Math.exp(-rate * dt);

    velocity.current.lerp(
      desiredVelocity.current,
      alpha
    );

    // Calculate facing angle.
    if (velocity.current.lengthSq() > 0.01) {
      const target = Math.atan2(
        -velocity.current.x,
        -velocity.current.z
      );

      const angleDifference = Math.atan2(
        Math.sin(target - facing.current),
        Math.cos(target - facing.current)
      );

      facing.current +=
        angleDifference *
        (1 - Math.exp(-rotationSpeed * dt));
    }

    return {
      velocity: velocity.current.clone(),
      direction: desiredVelocity.current.clone(),
      facing: facing.current,
      isMoving: velocity.current.lengthSq() > 0.04,
      isRunning: running && moving,
    };

  }, [
    walkSpeed,
    runSpeed,
    acceleration,
    deceleration,
    rotationSpeed
  ]);

  return { update, velocity, facing };
}
