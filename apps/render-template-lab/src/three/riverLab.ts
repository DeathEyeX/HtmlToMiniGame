import {
  ACESFilmicToneMapping, Group, InstancedMesh, Mesh, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, Sprite, Vector2,
  type Scene, type WebGLRenderer
} from 'three';
import { createWindField } from '../../../../src/framework/rendering/world/createWindField';
import { createTerrainSurfaceMaterial } from '../../../../src/game/templates/three/render/createTerrainSurfaceMaterial';
import { createWindBentMaterial } from '../../../../src/game/templates/three/render/createWindBentMaterial';
import { createBankRocks, createPaving } from './model/groundDetails';
import { createStationModel } from './model/station';
import { createBank, createRiverTerrain, pathCenter } from './model/terrain';
import { createVegetation } from './model/vegetation';
import { createRiverLighting } from './render/riverLighting';
import { attachStationLighting } from './render/stationLighting';
import { createWater } from './render/water';

export function createRiverLab(scene: Scene, renderer: WebGLRenderer, sign: WechatMinigame.Image) {
  const camera = new PerspectiveCamera(38, 1, 0.1, 130);
  const root = new Group();
  scene.add(root);
  const lighting = createRiverLighting();
  scene.background = lighting.background;
  scene.fog = lighting.fog;
  root.add(lighting.daylight, lighting.ambient);

  const terrain = createRiverTerrain();
  const ground = createTerrainSurfaceMaterial(terrain, { color: 0x4b745b, roughness: 0.9 });
  const shore = new MeshStandardMaterial({ color: 0xa9a07d, roughness: 0.96 });
  for (const mesh of createBank(ground, shore)) {
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  const wind = createWindField(new Vector2(0.86, 0.5), 0.72);
  const waterTime = { value: 0 };
  const water = createWater(waterTime, wind.strength, terrain);
  const station = createStationModel();
  const stationLighting = attachStationLighting(station, sign);
  const foliage = createWindBentMaterial(wind, 0.25);
  const plants = createVegetation(foliage, terrain, (x, z) => station.coversGround(x, z) || Math.abs(x - pathCenter(z)) < 1.33);
  root.add(water.mesh, plants.group, station.group, createPaving(), createBankRocks());

  let night = true;
  let detail = true;
  let blowing = true;

  function updateLighting() {
    lighting.setNight(night);
    ground.color.setHex(night ? 0x555472 : 0x63815a);
    shore.color.setHex(night ? 0x625971 : 0xa9a07d);
    water.setNight(night);
    stationLighting.setLighting(night, detail);
  }
  updateLighting();

  return {
    camera,
    renderSettings: { toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1 },
    shadowSettings: { enabled: true, type: PCFShadowMap, autoUpdate: false, needsUpdate: true },
    resize(width: number, height: number) {
      // 取景落在场景内部。竖屏仍保留站房、近岸和步道的关系。
      const distance = Math.max(18, 11.3 * height / width);
      camera.position.set(distance * 0.33, distance * 0.64, distance * 0.72);
      camera.lookAt(0.45, 0.95, 0.15);
    },
    update(delta: number) {
      waterTime.value += delta;
      if (blowing) wind.time.value += delta;
      stationLighting.reveal.value = Math.min(1, stationLighting.reveal.value + delta * 1.8);
      // 有风和静风共享同一片水面，风强为零时仍保留自然河面纹理运动。
      const target = blowing ? 0.72 : 0;
      wind.strength.value += (target - wind.strength.value) * Math.min(1, delta * 6);
    },
    toggleNight() {
      night = !night;
      stationLighting.reveal.value = 0;
      updateLighting();
    },
    toggleWind() { blowing = !blowing; },
    toggleDetail() {
      detail = !detail;
      plants.setDetail(detail);
      stationLighting.setLighting(night, detail);
    },
    read() {
      const { calls, triangles } = renderer.info.render;
      return { night, blowing, detail, wind: wind.strength.value, signReveal: stationLighting.reveal.value,
        ...plants.read(), calls, triangles };
    },
    dispose() {
      // 树叶和草共享材质，站房的实例共享几何，退出时各资源只释放一次。
      const geometries = new Set<Mesh['geometry']>();
      const materials = new Set<Mesh['material']>();
      root.traverse(node => {
        if (node instanceof InstancedMesh) node.dispose();
        if (node instanceof Mesh) {
          geometries.add(node.geometry);
          materials.add(node.material);
        } else if (node instanceof Sprite) {
          // Sprite 使用 Three.js 共用的四边形几何。
          materials.add(node.material);
        }
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) {
        if (Array.isArray(material)) material.forEach(entry => entry.dispose());
        else material.dispose();
      }
      stationLighting.textures.forEach(texture => texture.dispose());
      terrain.dispose();
      wind.dispose();
      lighting.daylight.shadow.dispose();
      scene.fog = null;
      scene.remove(root);
    }
  };
}
