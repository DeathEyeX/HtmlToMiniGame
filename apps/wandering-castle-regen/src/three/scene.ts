import { BufferGeometry, Group, InstancedMesh, Material, Mesh, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { createCastle, walkSpeed } from './model/castle';
import { createParts } from './model/parts';
import { createRoute } from './model/route';
import { createValley } from './model/valley';
import { addAtmosphere } from './render/atmosphere';

declare const GAME_BROWSER_CHECK: boolean;

export function createScene(scene: Scene, renderer: WebGLRenderer) {
  const root = new Group();
  scene.add(root);
  const parts = createParts();
  const route = createRoute();
  const castle = createCastle(route, parts);
  const valley = createValley(root, route, parts);
  root.add(castle.root);
  const camera = new PerspectiveCamera(38, 390 / 844, 0.1, 179);
  const atmosphere = addAtmosphere(scene, root, valley.water, castle.body, castle.vents);
  let time = 0;
  let heldTime: number | undefined;
  const browser = globalThis as typeof globalThis & {
    __castleCompare?: { seek: (seconds: number) => void; info: () => { time: number; loop: number; calls: number; triangles: number } }
  };
  if (typeof GAME_BROWSER_CHECK !== 'undefined' && GAME_BROWSER_CHECK) {
    browser.__castleCompare = {
      seek: seconds => { heldTime = seconds; },
      info: () => ({ time, loop: route.length / walkSpeed, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles })
    };
  }

  function frame() {
    castle.update(time);
    const distance = time * walkSpeed;
    const walker = castle.root.position;
    // 路线局部朝向用于步态，镜头用更长的弧长基线过弯，减少突然的横摆。
    const heading = route.point(distance + 2.8).sub(route.point(distance - 2.8)).setY(0).normalize();
    const narrow = camera.aspect < 0.7;
    const side = narrow ? 13.0 : 12;
    const rear = narrow ? 20.6 + Math.max(0, 0.48 - camera.aspect) * 22 : 15.2;
    const lead = narrow ? 0.28 : 1.23;
    camera.position.set(walker.x + heading.z * side - heading.x * rear,
      walker.y + (narrow ? 8.5 : 8.6), walker.z - heading.x * side - heading.z * rear);
    camera.lookAt(walker.x + heading.x * lead, walker.y + 3.55, walker.z + heading.z * lead);
    atmosphere.update(time, camera.position, walker, castle.root.rotation.y);
  }
  frame();
  return {
    camera,
    resize(width: number, height: number) {
      camera.aspect = width / Math.max(height, 1);
      camera.updateProjectionMatrix();
      frame();
    },
    update(delta: number) {
      time = heldTime ?? (time + Math.min(Math.max(delta, 0), 0.1));
      frame();
    },
    dispose() {
      const geometries = new Set<BufferGeometry>();
      const materials = new Set<Material>();
      root.traverse(object => {
        if (object instanceof InstancedMesh) object.dispose();
        if (!(object instanceof Mesh)) return;
        geometries.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
      });
      // parts 的两件共享形状也在遍历内，由同一个集合去重释放。
      geometries.forEach(geometry => geometry.dispose());
      materials.forEach(material => material.dispose());
      atmosphere.dispose();
      if (typeof GAME_BROWSER_CHECK !== 'undefined' && GAME_BROWSER_CHECK) delete browser.__castleCompare;
      scene.remove(root);
    }
  };
}
