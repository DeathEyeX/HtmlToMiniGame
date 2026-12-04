import { BufferGeometry, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, Vector3 } from 'three';
import { createCastle } from './model/castle';
import { createValley } from './model/valley';
import { createAtmosphere } from './render/atmosphere';
import { createSceneEffects } from './render/sceneEffects';

export function createWanderingCastleScenery(scene: Scene) {
  const previousBackground = scene.background;
  const previousFog = scene.fog;
  const root = new Group(); scene.add(root);
  const clearAtmosphere = createAtmosphere(scene, root);
  const valley = createValley(root);
  const castle = createCastle(valley.sample, valley.length);
  const effects = createSceneEffects(valley.waterGeometry, castle.smoke);
  root.add(castle.root);

  const camera = new PerspectiveCamera(38, 1, 0.1, 230);
  const lookTarget = new Vector3();
  function fit(width: number, height: number) {
    const aspect = width / Math.max(1, height);
    camera.aspect = aspect;
    const distance = 23 + Math.max(0, 0.8 - aspect) * 7;
    camera.position.set(distance * 0.7, distance * 0.47, distance * 0.62);
    camera.lookAt(lookTarget);
    camera.updateProjectionMatrix();
  }
  fit(390, 844);
  let elapsed = 0;
  let distance = 0;
  const ownedGeometry = new Set<BufferGeometry>();
  const ownedMaterial = new Set<MeshStandardMaterial>();
  return {
    camera,
    resize: fit,
    update(delta: number) {
      const dt = Math.min(delta, 0.05);
      elapsed += dt;
      distance = (distance + dt * 0.95) % valley.length;
      castle.update(distance, elapsed);
      effects.update(elapsed);
      const center = valley.sample(distance);
      const ahead = valley.sample(distance + 1.5);
      lookTarget.set(center.x + (ahead.x - center.x) * 0.2, 3.55, center.z + (ahead.z - center.z) * 0.2);
      const cameraDistance = 23 + Math.max(0, 0.8 - camera.aspect) * 7;
      camera.position.set(center.x + cameraDistance * 0.7, center.y + cameraDistance * 0.47, center.z + cameraDistance * 0.62);
      camera.lookAt(lookTarget);
    },
    dispose() {
      root.traverse(node => {
        if (!(node instanceof Mesh)) return;
        ownedGeometry.add(node.geometry);
        if (Array.isArray(node.material)) node.material.forEach(material => ownedMaterial.add(material as MeshStandardMaterial));
        else ownedMaterial.add(node.material as MeshStandardMaterial);
      });
      ownedGeometry.forEach(geometry => geometry.dispose());
      ownedMaterial.forEach(material => material.dispose());
      scene.remove(root); clearAtmosphere();
      scene.background = previousBackground;
      scene.fog = previousFog;
    }
  };
}
