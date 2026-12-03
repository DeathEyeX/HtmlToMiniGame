import type { ColliderHandle, EventQueue, RigidBody, RigidBodyDesc, Vector } from '@dimforge/rapier3d';
import { Quaternion, Vector3, type Object3D } from 'three';
import { createFixedStepper } from './createFixedStepper';
import type { loadRapier } from './loadRapier';

function readPose(body: RigidBody, position: Vector3, quaternion: Quaternion) {
  const { x, y, z } = body.translation();
  const rotation = body.rotation();
  position.set(x, y, z);
  quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
}

interface StepHooks {
  beforeStep?(seconds: number): void;
  onCollision?(first: ColliderHandle, second: ColliderHandle, started: boolean): void;
  afterStep?(seconds: number): void;
}

interface PoseHistory {
  previousPosition: Vector3;
  previousRotation: Quaternion;
  position: Vector3;
  rotation: Quaternion;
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
  const histories = new Map<RigidBody, PoseHistory>();
  let events: EventQueue | undefined;
  let disposed = false;

  function snapVisual(body: RigidBody) {
    const visual = visuals.get(body);
    if (!visual) return;
    readPose(body, visual.position, visual.quaternion);
    const pose = histories.get(body);
    if (pose) {
      pose.position.copy(visual.position);
      pose.rotation.copy(visual.quaternion);
      pose.previousPosition.copy(visual.position);
      pose.previousRotation.copy(visual.quaternion);
    }
  }

  return {
    world,
    // 画面对象的父节点与物理世界共用坐标。模型偏移可留在子节点。
    addBody(desc: RigidBodyDesc, visual?: Object3D, interpolate = false) {
      const body = world.createRigidBody(desc);
      if (visual) {
        visuals.set(body, visual);
        if (interpolate) histories.set(body, {
          previousPosition: new Vector3(), previousRotation: new Quaternion(),
          position: new Vector3(), rotation: new Quaternion()
        });
        snapVisual(body);
      }
      return body;
    },
    removeBody(body: RigidBody) {
      visuals.delete(body);
      histories.delete(body);
      world.removeRigidBody(body);
    },
    // 重生和传送后同时刷新两份姿态，避免渲染跨越整段传送距离。
    snapVisual,
    step(deltaSeconds: number, hooks?: StepHooks) {
      const onCollision = hooks?.onCollision;
      const queue = onCollision ? events ??= new rapier.EventQueue(true) : undefined;
      const steps = clock.advance(deltaSeconds, seconds => {
        hooks?.beforeStep?.(seconds);
        world.step(queue);
        // 每步读完事件，避免下一次 World.step 自动清空这一步的进出记录。
        if (queue && onCollision) queue.drainCollisionEvents(onCollision);
        hooks?.afterStep?.(seconds);
        for (const [body, pose] of histories) {
          pose.previousPosition.copy(pose.position);
          pose.previousRotation.copy(pose.rotation);
          readPose(body, pose.position, pose.rotation);
        }
      });
      if (!steps && !histories.size) return steps;
      const alpha = clock.alpha;
      for (const [body, visual] of visuals) {
        const pose = histories.get(body);
        if (pose) {
          // 画面在最近两步之间插值，碰撞和玩法始终读取当前物理状态。
          visual.position.lerpVectors(pose.previousPosition, pose.position, alpha);
          visual.quaternion.slerpQuaternions(pose.previousRotation, pose.rotation, alpha);
        } else if (steps) {
          readPose(body, visual.position, visual.quaternion);
        }
      }
      return steps;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      visuals.clear();
      histories.clear();
      events?.free();
      world.free();
    }
  };
}
