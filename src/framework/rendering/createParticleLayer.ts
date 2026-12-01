import type { Object3D, Scene, Texture } from 'three';
import { BatchedRenderer, ParticleEmitter, type ParticleSystem } from 'three.quarks';

/** One WebGL particle layer per scene. The caller owns input materials, textures and geometry. */
export function createParticleLayer(scene: Scene) {
  const renderer = new BatchedRenderer();
  scene.add(renderer);

  return {
    add(system: ParticleSystem, parent: Object3D = scene) {
      parent.add(system.emitter);
      renderer.addSystem(system);
      return system;
    },
    attach(effect: Object3D, parent: Object3D = scene) {
      parent.add(effect);
      effect.traverse(child => {
        if (child instanceof ParticleEmitter) renderer.addSystem(child.system);
      });
    },
    setDepthTexture(depth: Texture | null) {
      renderer.setDepthTexture(depth);
    },
    update(delta: number) {
      // Quarks reads matrixWorld before Three renders. Refresh moving parents before distance emission.
      for (const system of renderer.systemToBatchIndex.keys()) {
        if (system.emitter instanceof ParticleEmitter) system.emitter.updateWorldMatrix(true, false);
      }
      renderer.update(delta);
    },
    stats() {
      let particles = 0;
      for (const system of renderer.systemToBatchIndex.keys()) particles += system.particleNum;
      return { particles, systems: renderer.systemToBatchIndex.size, batches: renderer.batches.length };
    },
    dispose() {
      for (const system of renderer.systemToBatchIndex.keys()) (system as ParticleSystem).dispose();
      // Quarks 0.18 only releases batch geometry in dispose(). The two materials belong to the batch.
      for (const batch of renderer.batches) {
        batch.dispose();
        for (const material of Array.isArray(batch.material) ? batch.material : [batch.material]) material.dispose();
        batch.settings.material.dispose();
      }
      renderer.batches.length = 0;
      renderer.clear();
      renderer.removeFromParent();
      renderer.depthTexture = null;
    }
  };
}
