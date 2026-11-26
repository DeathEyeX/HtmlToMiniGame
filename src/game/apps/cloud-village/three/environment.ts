// 环境布景：天光、四层山峦、云带、远景村落、拱桥与承载塔身的岩崖。
// 全部程序生成，随镜头高度做轻微视差，让「云上筑村」的纵深在竖屏里立住。
import {
  BufferAttribute, BufferGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry,
  Fog, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Scene, SphereGeometry,
  type PerspectiveCamera
} from 'three-platformize';
import { BASE_HALF, palette } from '../content';
import { material } from './materials';

interface ParallaxLayer {
  group: Group;
  /** 视差系数：越远的层跟镜头越少 */
  factor: number;
}

function flat(color: number, opacity = 1): MeshBasicMaterial {
  return new MeshBasicMaterial({ color, opacity, transparent: opacity < 1, depthWrite: opacity >= 1 });
}

/** 折线山脊：底边贴 y=0，峰形按 seed 确定性抖动，保证每次构建一致。 */
function ridge(width: number, height: number, segments: number, color: number, seed: number): Mesh {
  const step = width / segments;
  let random = Math.abs(seed) % 233280;
  const next = () => {
    random = (random * 9301 + 49297) % 233280;
    return random / 233280;
  };
  const top: [number, number][] = [];
  for (let index = 0; index <= segments; index++) {
    const x = -width / 2 + index * step;
    const peak = height * (0.35 + 0.65 * Math.abs(Math.sin(index * 1.7 + seed))) * (0.6 + 0.4 * next());
    top.push([x, peak]);
  }
  const positions: number[] = [];
  for (let index = 0; index < segments; index++) {
    const [x0, y0] = top[index];
    const [x1, y1] = top[index + 1];
    positions.push(x0, 0, 0, x1, 0, 0, x1, y1, 0);
    positions.push(x0, 0, 0, x1, y1, 0, x0, y0, 0);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.computeVertexNormals();
  return new Mesh(geometry, flat(color));
}

/** 横向云带：压扁的球体串，缓慢漂移制造呼吸感。 */
function cloudBand(count: number, spread: number, y: number, z: number, scale: number): Group {
  const group = new Group();
  const cloud = flat(0xffffff, 0.55);
  for (let index = 0; index < count; index++) {
    const puff = new Mesh(new SphereGeometry(scale, 7, 5), cloud);
    puff.position.set(-spread / 2 + (spread / count) * index + (index % 3) * 1.4, y + (index % 2) * 0.8, z);
    puff.scale.set(2.6, 0.5, 1);
    group.add(puff);
  }
  return group;
}

/** 远景村落剪影：锯齿屋顶排布在中景山脊上，对应参考图右侧的远村。 */
function villageSilhouette(): Group {
  const group = new Group();
  const ink = flat(0x7c918e, 0.5);
  for (let index = 0; index < 9; index++) {
    const width = 1.6 + (index % 3) * 0.7;
    const house = new Mesh(new PlaneGeometry(width, 1.1), ink);
    house.position.set(-16 + index * 3.6, 6.4 + (index % 2) * 0.5, -46);
    group.add(house);
    const roof = new Mesh(new PlaneGeometry(width + 0.5, 0.9), ink);
    roof.position.set(house.position.x, house.position.y + 0.9, -46);
    roof.rotation.z = Math.PI / 4;
    group.add(roof);
  }
  return group;
}

/** 左中景拱桥：桥面 + 三段半圆拱 + 桥墩，参考图左下的石桥。 */
function archBridge(): Group {
  const group = new Group();
  const stone = material(palette.light);
  const deck = new Mesh(new CylinderGeometry(0.18, 0.18, 26, 6), stone);
  deck.rotation.z = Math.PI / 2;
  deck.position.set(-16, 5.4, -30);
  group.add(deck);
  for (const offset of [-6, 0, 6]) {
    const arch = new Mesh(new CylinderGeometry(2.4, 2.4, 1.2, 10, 1, false, 0, Math.PI), stone);
    arch.rotation.x = Math.PI / 2;
    arch.rotation.z = Math.PI;
    arch.position.set(-16 + offset, 5.2, -30);
    group.add(arch);
    const pier = new Mesh(new CylinderGeometry(0.5, 0.6, 3.4, 6), stone);
    pier.position.set(-16 + offset, 3.4, -30);
    group.add(pier);
  }
  return group;
}

/** 岩崖：三层收分棱柱托住 y=0 的塔基，顶面半宽即 BASE_HALF。 */
function cliffBase(): Group {
  const group = new Group();
  const layers: [number, number, number, number][] = [
    // [顶半径, 底半径, 高, 颜色]
    [BASE_HALF + 0.4, BASE_HALF + 1.0, 2.2, palette.warm],
    [BASE_HALF + 1.0, BASE_HALF + 2.2, 3.4, palette.mid],
    [BASE_HALF + 2.2, BASE_HALF + 3.6, 5.2, palette.deep]
  ];
  let y = 0;
  for (const [top, bottom, height, color] of layers) {
    y -= height;
    const rock = new Mesh(new CylinderGeometry(top, bottom, height, 9), material(color));
    rock.position.y = y + height / 2;
    rock.rotation.y = top * 0.7;
    group.add(rock);
  }
  // 顶台苔痕与两棵松
  const moss = new Mesh(new CylinderGeometry(BASE_HALF + 0.42, BASE_HALF + 0.42, 0.12, 9), flat(0x8fa9a6, 0.8));
  moss.position.y = 0.06;
  group.add(moss);
  for (const x of [-2.1, 2.3]) {
    const trunk = new Mesh(new CylinderGeometry(0.1, 0.14, 1.0, 5), material(palette.deep));
    trunk.position.set(x, 0.5, 1.6);
    group.add(trunk);
    const crown = new Mesh(new ConeGeometry(0.7, 1.8, 6), material(0x5e6d5a));
    crown.position.set(x, 1.9, 1.6);
    group.add(crown);
  }
  // 塔基前缘木栅栏
  for (let index = 0; index < 6; index++) {
    const post = new Mesh(new CylinderGeometry(0.05, 0.05, 0.7, 4), material(palette.deep));
    post.position.set(-2.6 + index * 1.05, 0.35, 2.6);
    group.add(post);
  }
  return group;
}

export interface Environment {
  group: Group;
  update(delta: number, camera: PerspectiveCamera): void;
  dispose(): void;
}

export function createEnvironment(scene: Scene): Environment {
  const group = new Group();
  scene.background = new Color(palette.paper);
  // 近处清晰、远处吃雾，山峦层次靠雾自然拉开
  scene.fog = new Fog(0xf4f2ed, 55, 170);

  const layers: ParallaxLayer[] = [];
  const ridgeSpecs: [number, number, number, number, number, number][] = [
    // [宽, 高, 段数, 颜色, z, 视差系数]
    [150, 26, 14, 0xc9d6d2, -80, 0.15],
    [130, 22, 16, 0xa9bfbb, -62, 0.3],
    [120, 17, 18, 0x8fa9a6, -46, 0.5],
    [110, 12, 20, 0x7c918e, -34, 0.7]
  ];
  for (const [width, height, segments, color, z, factor] of ridgeSpecs) {
    const layer = new Group();
    const mesh = ridge(width, height, segments, color, z + 100);
    mesh.position.z = z;
    layer.add(mesh);
    group.add(layer);
    layers.push({ group: layer, factor });
  }

  // 天光圆盘（示意图左上的淡日）
  const sun = new Mesh(new CircleGeometry(7, 28), flat(0xfbf8f0, 0.9));
  sun.position.set(-26, 44, -86);
  group.add(sun);

  const clouds = [
    cloudBand(5, 60, 24, -70, 3.2),
    cloudBand(4, 52, 14, -54, 2.6),
    cloudBand(6, 70, 6, -40, 2.2)
  ];
  for (const band of clouds) group.add(band);
  group.add(villageSilhouette());
  group.add(archBridge());
  group.add(cliffBase());

  scene.add(group);

  return {
    group,
    update(_delta: number, camera: PerspectiveCamera) {
      // 山峦按镜头高度做纵向视差：塔越长，远山缓慢下沉，保持构图重心
      for (const layer of layers) {
        layer.group.position.y = -camera.position.y * (1 - layer.factor) * 0.4;
      }
      const drift = performance.now() / 9000;
      for (const [index, band] of clouds.entries()) {
        band.position.x = Math.sin(drift + index * 2.1) * 2.2;
      }
    },
    dispose() {
      scene.remove(group);
      group.traverse(object => {
        const mesh = object as Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
      });
    }
  };
}
