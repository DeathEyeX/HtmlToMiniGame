import type { RigidBody, RigidBodyDesc, Vector } from '@dimforge/rapier3d';
import type { Object3D } from 'three';
import { createFixedStepper } from './createFixedStepper';
import type { loadRapier } from './loadRapier';

function syncPose(body: RigidBody, visual: Object3D) {
  const { x, y, z } = body.translation();
  const rotation = body.rotation();
  visual.position.set(x, y, z);
  visual.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
}

export function createRapierPhysics(
  rapier: Awaited<ReturnType<typeof loadRapier>>,
  gravity: Vector,
  stepSeconds = 1 / 60,
  maxSubSteps = 3
) {
  const clock = createFixedStepper(stepSeconds, maxSubSteps);
  const world = new rapier.World(gravity);
  world.timestep = stepSeconds;
  const visuals = new Map<RigidBody, Object3D>();
  let disposed = false;

  return {
    world,
    // 画面对象的父节点与物理世界共用坐标。模型偏移可留在子节点。
    addBody(desc: RigidBodyDesc, visual?: Object3D) {
      const body = world.createRigidBody(desc);
      if (visual) {
        visuals.set(body, visual);
        syncPose(body, visual);
      }
      return body;
    },
    removeBody(body: RigidBody) {
      visuals.delete(body);
      world.removeRigidBody(body);
    },
    step(deltaSeconds: number) {
      const steps = clock.advance(deltaSeconds, () => world.step());
      if (steps) {
        for (const [body, visual] of visuals) syncPose(body, visual);
      }
      return steps;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      visuals.clear();
      world.free();
    }
  };
}
