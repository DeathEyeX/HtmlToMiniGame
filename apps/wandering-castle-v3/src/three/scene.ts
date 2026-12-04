import {
  BufferGeometry, Group, InstancedMesh, Material, Mesh, MeshStandardMaterial, PerspectiveCamera,
  Scene, Sprite, WebGLRenderer
} from 'three';
import { addDistricts } from './model/districts';
import { addDrive } from './model/drive';
import { createWorkshop } from './model/geometry';
import { createRoute, speed } from './model/route';
import { addValley } from './model/valley';
import { addAir } from './render/air';
import { addInk } from './render/ink';
import { cityPalette } from './render/materials';

declare const GAME_BROWSER_CHECK: boolean;
type FrameMode = 'normal' | 'massing' | 'courtyard';

export function createCastleValley(scene: Scene, renderer: WebGLRenderer) {
  const world = new Group();
  scene.add(world);
  const city = new Group(), body = new Group();
  city.add(body);
  world.add(city);
  const route = createRoute();
  const w = createWorkshop();
  const palette = cityPalette();
  const valley = addValley(world, route, w);
  const vents = addDistricts(body, w, palette);
  const drive = addDrive(city, body, route, w, palette);
  w.flush();
  const ink = addInk(city);
  const air = addAir(scene, world, body, [...drive.vents, ...vents]);
  const camera = new PerspectiveCamera(41, 390 / 844, 0.28, 740);
  let time = 0;
  let mode: FrameMode = 'normal';
  let hold: number | undefined;
  let massing: MeshStandardMaterial | undefined;
  const original = new Map<Mesh, Material | Material[]>();
  const browser = globalThis as typeof globalThis & {
    __castleV3?: {
      seek: (seconds: number, view?: FrameMode) => void;
      stats: () => { time: number; mode: FrameMode; calls: number; triangles: number; loop: number };
    }
  };
  if (typeof GAME_BROWSER_CHECK !== 'undefined' && GAME_BROWSER_CHECK) {
    browser.__castleV3 = {
      seek(seconds, view = 'normal') {
        hold = seconds;
        mode = view;
        ink.show(view !== 'massing');
        if (view === 'massing' && original.size === 0) {
          massing ??= new MeshStandardMaterial({ color: 0xd2cfc4, roughness: 0.94 });
          city.traverse(subject => {
            if (subject instanceof Mesh && !subject.userData.artInk) {
              original.set(subject, subject.material);
              subject.material = massing!;
            }
          });
        } else if (view !== 'massing') restoreMaterials();
        city.traverse(subject => { if (subject instanceof Sprite) subject.visible = view !== 'massing'; });
      },
      stats: () => ({ time, mode, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, loop: route.length / speed })
    };
  }
  function restoreMaterials() {
    original.forEach((material, mesh) => { mesh.material = material; });
    original.clear();
  }

  function pose() {
    drive.update(time);
    valley.update(time);
    const distance = time * speed;
    const center = city.position;
    // Long-baseline heading keeps the tracking camera smooth even as the legs settle into a curve.
    const forward = route.point(distance + 13).sub(route.point(distance - 13)).setY(0).normalize();
    const portrait = camera.aspect < 0.74;
    const side = mode === 'courtyard' ? 48 : portrait ? 96 : 67;
    const back = mode === 'courtyard' ? 36 : portrait ? 167 + Math.max(0, 0.47 - camera.aspect) * 220 : 102;
    const elevation = mode === 'courtyard' ? 35 : portrait ? 53 : 56;
    const lead = mode === 'courtyard' ? -3 : portrait ? 0 : 11;
    camera.position.set(center.x + forward.z * side - forward.x * back, center.y + elevation,
      center.z - forward.x * side - forward.z * back);
    camera.lookAt(center.x + forward.x * lead + (mode === 'courtyard' ? forward.z * 8 : 0),
      center.y + (mode === 'courtyard' ? 24 : 26), center.z + forward.z * lead);
    air.update(time, camera.position, center, city.rotation.y);
  }

  pose();
  return {
    camera,
    resize(width: number, height: number) {
      ink.resize(width, height);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
      pose();
    },
    update(dt: number) {
      time = hold ?? (time + Math.min(Math.max(dt, 0), 0.12));
      pose();
    },
    dispose() {
      restoreMaterials();
      const geometries = new Set<BufferGeometry>([w.cube, w.roller]);
      const materials = new Set<Material>(Object.values(palette));
      world.traverse(subject => {
        if (subject instanceof InstancedMesh) subject.dispose();
        if (subject instanceof Sprite) materials.add(subject.material);
        if (!(subject instanceof Mesh)) return;
        geometries.add(subject.geometry);
        for (const material of Array.isArray(subject.material) ? subject.material : [subject.material]) materials.add(material);
      });
      geometries.forEach(geometry => geometry.dispose());
      materials.forEach(material => material.dispose());
      massing?.dispose();
      air.dispose();
      if (typeof GAME_BROWSER_CHECK !== 'undefined' && GAME_BROWSER_CHECK) delete browser.__castleV3;
      scene.remove(world);
    }
  };
}
