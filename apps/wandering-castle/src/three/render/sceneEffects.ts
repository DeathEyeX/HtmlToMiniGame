import { BufferGeometry, Mesh, MeshStandardMaterial } from 'three';

export type SmokePuff = { mesh: Mesh; x: number; y: number; z: number; phase: number };

/** Animates pooled water vertices and fixed-count smoke meshes without allocating during the frame loop. */
export function createSceneEffects(water: BufferGeometry, smoke: SmokePuff[]) {
  return {
    update(elapsed: number) {
      const positions = water.attributes.position.array as Float32Array;
      for (let i = 0; i < positions.length; i += 3) {
        positions[i + 1] = -0.22 + Math.sin(elapsed * 1.4 + positions[i] * 0.14 + positions[i + 2] * 0.3) * 0.025;
      }
      water.attributes.position.needsUpdate = true;
      water.computeVertexNormals();
      for (const puff of smoke) {
        const t = (elapsed * 0.38 + puff.phase) % 1;
        puff.mesh.position.set(puff.x + Math.sin(elapsed * 0.7 + puff.phase * 4) * t * 0.3, puff.y + t * 1.45, puff.z);
        puff.mesh.scale.setScalar(0.1 + t * 0.43);
        (puff.mesh.material as MeshStandardMaterial).opacity = 0.43 * (1 - t);
      }
    }
  };
}
