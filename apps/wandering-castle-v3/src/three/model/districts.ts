import { CylinderGeometry, Group, Material, SphereGeometry, Vector3 } from 'three';
import { type CityPalette } from '../render/materials';
import { archFace, createWorkshop, mergeStaticRods } from './geometry';
import { xyz } from './route';

export function addDistricts(body: Group, w: ReturnType<typeof createWorkshop>, m: CityPalette) {
  const B = w.box;
  const model = new Group();
  body.add(model);
  const vents: Vector3[] = [];
  const caps = new CylinderGeometry(0.16, 1, 1, 8);
  const columns = new CylinderGeometry(1, 1, 1, 12);
  const rod = (material: Material, a: Vector3, b: Vector3, r: number) => w.rod(model, material, a, b, r);

  // 石墩和甲板留出底部通风舱，也为上部平台和偏置建筑提供承点。
  B(model, m.iron, 0, 17.35, 0, 32.8, 1.65, 43.8);
  B(model, m.stone, 0, 18.69, 0, 34.0, 1.35, 45.0);
  for (const side of [-1, 1]) {
    for (const z of [-16, 0, 16]) B(model, m.stone, side * 11, 15.55, z, 6.8, 4.5, 5.3);
    B(model, m.chalk, side * 17.15, 19.15, 0, 0.42, 0.23, 43.8);
    B(model, m.iron, side * 17.13, 18.23, 0, 0.4, 0.36, 43.7);
    for (let i = 0; i < 13; i++) {
      B(model, m.mortar, side * 16.91, 18.73, -19.9 + i * 3.32, 0.46, 0.69, 0.95);
      B(model, m.brass, side * 17.38, 18.25, -19.9 + i * 3.32, 0.16, 0.2, 0.22);
    }
  }

  housing(-9, 6, 11, 16, 6, m.roofRed);
  housing(-1.3, 6.5, 7.3, 15, 5, m.roof);
  housing(-10.5, -6.5, 8.3, 8.7, 4, m.roofPale);
  housing(-1.1, -4.3, 6.8, 7.3, 4, m.roofRed);
  housing(-8.5, 16.8, 9.3, 7.4, 4, m.roof);

  // 开放凹院和连廊为住宅、公共厨房与温室提供连续的步行面。
  B(model, m.stone, 7.15, 22.0, 6, 6.1, 0.65, 16.6);
  B(model, m.stone, 12.4, 21.82, -1.5, 7.7, 0.55, 3.7);
  rail(10.2, 22.34, -2, 14);
  rail(16.3, 22.14, -14, 14);
  stair(xyz(7.2, 19.43, 16.8), xyz(7.2, 22.32, 11.85), 2.25, 12);
  stair(xyz(12.8, 19.42, -18), xyz(12.8, 22.14, -13.2), 1.85, 12);
  stair(xyz(13.1, 22.35, 8.15), xyz(13.1, 23.39, 6.5), 1.85, 5);
  rail(16.85, 19.34, 7.1, 14.5);
  B(model, m.mortar, 13.2, 22.1, 8.25, 5.2, 0.58, 5.0);
  planter(16.06, 19.67, 16.9, 4.8);
  for (const z of [-0.9, 4.3, 9.5]) {
    const landing = archRight(model, 5, 18.9, z, 3.7, 2.0, 0.44, 1.5);
    B(landing, m.stone, 0, 4.85, 0, 4.7, 0.44, 1.8);
    B(model, m.wood, 7.2, 22.78, z, 1.75, 0.22, 0.45);
  }
  const lineStart = xyz(3.3, 26.15, -3.3), lineEnd = xyz(8.5, 25.8, -0.75);
  rod(m.trim, lineStart, lineEnd, 0.075);
  for (let i = 0; i < 5; i++) {
    const at = lineStart.clone().lerp(lineEnd, (i + 1) / 6);
    const cloth = B(model, i % 3 === 0 ? m.roofRed : m.linen, at.x, at.y - 0.47, at.z, 0.77, 0.89, 0.085);
    cloth.rotation.set(0.18, -0.42, (i % 2 ? 1 : -1) * 0.11);
  }
  for (const z of [2.8, 11.5]) planter(7.7, 22.5, z, 1.9);
  cart(10.4, 19.5, -18.65);

  // 中央厅大窗和钟楼超过住宅屋顶，塔身的钟口由四角石柱承接。
  B(model, m.stone, 1.5, 30.55, 12.2, 10.4, 16.3, 10.8);
  B(model, m.chalk, 1.5, 38.73, 12.2, 11.08, 0.6, 11.3);
  const hallFront = archRight(model, 6.82, 29.12, 12.4, 5.0, 4.35, 0.68, 0.77);
  B(hallFront, m.shade, 0, 3.18, -0.325, 4.96, 6.6, 0.21);
  B(hallFront, m.amber, 0, 3.0, -0.2, 4.25, 5.7, 0.16);
  for (const x of [-1.36, 0, 1.36]) B(hallFront, m.trim, x, 3.18, 0.0, 0.17, 6.2, 0.21);
  B(hallFront, m.trim, 0, 2.12, 0.01, 4.71, 0.22, 0.2);
  B(hallFront, m.trim, 0, 4.18, 0.01, 4.71, 0.22, 0.2);
  B(model, m.mortar, 5.18, 37.6, 17.28, 6.3, 1.4, 2.38);
  for (const z of [7.19, 16.42]) {
    B(model, m.mortar, 6.97, 25.5, z, 1.48, 12.1, 1.18);
    B(model, m.stone, 6.79, 33.08, z, 0.96, 4.34, 1.08);
  }
  B(model, m.stone, 4.47, 40.7, 16.7, 5.82, 5.2, 5.65);
  for (const x of [2.12, 6.83]) for (const z of [14.37, 19.02]) B(model, m.chalk, x, 44.9, z, 0.72, 4.14, 0.72);
  const bell = w.mesh(model, new CylinderGeometry(0.6, 1.42, 2.3, 16), m.brass, xyz(4.47, 44.82, 16.7));
  bell.rotation.z = 0.07;
  B(model, m.iron, 4.47, 46.95, 16.7, 6.0, 0.56, 5.9);
  cap(4.47, 50.29, 16.7, 3.9, 6.7, m.roof);
  rod(m.brass, xyz(4.47, 53.2, 16.7), xyz(4.47, 55, 16.7), 0.16);
  const clock = w.mesh(model, columns, m.shade, xyz(7.42, 41.2, 16.7));
  clock.rotation.z = Math.PI / 2;
  clock.scale.set(1.44, 0.22, 1.44);
  rod(m.brass, xyz(7.58, 41.2, 16.7), xyz(7.58, 42.14, 16.42), 0.10);
  rod(m.brass, xyz(7.58, 41.2, 16.7), xyz(7.58, 40.8, 17.4), 0.084);

  // 厨房外侧留作开口，餐桌和操作面有自己的深度和遮挡。
  B(model, m.mortar, 11.5, 23.18, 2.0, 9.2, 0.42, 9.0);
  B(model, m.stone, 7.2, 25.4, 2.0, 0.75, 4.9, 9.0);
  for (const z of [-2.43, 6.42]) B(model, m.stone, 11.5, 25.4, z, 9.2, 4.9, 0.8);
  for (const z of [-1, 2, 5]) archRight(model, 15.95, 23.4, z, 2.41, 2.46, 0.45, 0.96);
  B(model, m.cream, 15.9, 27.3, 2.0, 0.88, 0.66, 9.5);
  gable(11.5, 27.55, 2.0, 9.8, 10.3, 2.2, m.roofRed);
  B(model, m.wood, 11.77, 24.16, 2.1, 1.49, 0.25, 5.6);
  for (const z of [-0.34, 4.56]) B(model, m.wood, 11.77, 23.73, z, 1.35, 0.9, 0.27);
  for (const x of [10.35, 13.14]) B(model, m.wood, x, 23.72, 2.1, 0.56, 0.42, 5.5);
  for (const z of [0.5, 2.6, 4.25]) B(model, m.linen, 11.82, 24.38, z, 0.57, 0.1, 0.47);
  B(model, m.ironDark, 8.57, 24.08, 4.75, 1.7, 1.63, 2.47);
  B(model, m.amber, 9.45, 24, 4.75, 0.14, 0.44, 1.28);
  B(model, m.cream, 13.53, 28.87, 4.57, 1.56, 4.66, 1.46);
  B(model, m.iron, 13.53, 31.30, 4.57, 1.81, 0.35, 1.72);
  vents.push(xyz(13.53, 31.49, 4.57));

  B(model, m.stone, 10.22, 21.45, -8.81, 12.2, 1.1, 12.0);
  B(model, m.glass, 10.22, 23.43, -14.55, 11.91, 2.85, 0.2);
  B(model, m.glass, 10.22, 23.43, -3.07, 11.91, 2.85, 0.2);
  for (const z of [-14.7, -12.4, -10.1, -7.7, -5.36, -2.93]) {
    rod(m.iron, xyz(4.31, 22, z), xyz(4.31, 25.05, z), 0.15);
    rod(m.iron, xyz(16.1, 22, z), xyz(16.1, 25.05, z), 0.15);
    rod(m.iron, xyz(4.31, 25.05, z), xyz(10.22, 27.65, z), 0.15);
    rod(m.iron, xyz(16.1, 25.05, z), xyz(10.22, 27.65, z), 0.15);
    if (z < -4.2) planter(13.5, 22.45, z + 0.49, 1.55);
  }
  gable(10.22, 25.0, -8.8, 11.85, 11.82, 2.62, m.glass, false);
  for (const y of [22.05, 23.45, 25.05]) rod(m.iron, xyz(16.14, y, -14.76), xyz(16.14, y, -2.91), 0.12);
  rod(m.roof, xyz(15.65, 20.65, -12.0), xyz(15.65, 23.1, -12.0), 0.78);
  rod(m.copper, xyz(15.65, 20.68, -12.0), xyz(15.65, 13.8, -11.96), 0.16);
  planter(16.0, 22.46, -15.21, 4.2);

  // 后部库房从背面开门，侧视可见吊轨和通往上层的装卸区。
  B(model, m.stone, -5, 20.46, -17.2, 17.5, 2.4, 10.4);
  B(model, m.mortar, -6.5, 24.2, -12.4, 13.1, 5.55, 0.94);
  for (const x of [-13.6, 3.5]) B(model, m.stone, x, 24.03, -17.35, 1.25, 5.13, 10.3);
  B(model, m.stone, -5, 26.75, -17.25, 18.2, 1.0, 11.1);
  const loading = archFace(model, w, m.chalk, -4.4, 21.6, -22.52, 6.35, 2.14, 0.61, 1.0);
  loading.rotation.y = Math.PI;
  B(model, m.shade, -4.5, 24, -21.72, 6.1, 4.7, 0.22);
  B(model, m.iron, -6.1, 27.35, -17.55, 20.1, 0.65, 11.75).rotation.x = -0.105;
  for (const z of [-22.1, -20, -17.9, -15.8, -13.7]) {
    B(model, m.trim, -6.1, 27.74 - (z + 17.55) * 0.105, z, 19.8, 0.16, 0.12);
  }
  rod(m.iron, xyz(-1.29, 25.3, -23.1), xyz(9.99, 25.3, -23.1), 0.35);
  rod(m.trim, xyz(8.2, 25.28, -23.1), xyz(8.2, 21.2, -23.1), 0.105);
  B(model, m.wood, 8.1, 20.18, -23.06, 1.39, 1.55, 1.43);
  for (const z of [-22.55, -20.6, -18.52]) B(model, m.wood, 4.57, 20.3, z, 1.74, 1.58, 1.59);
  B(model, m.stone, 6.8, 19.65, -19.4, 15.6, 0.55, 7.15);
  rail(14.55, 19.9, -22.6, 6.1);

  // The water service tower reads as metal tank, masonry plinth and connected piping.
  w.rod(model, m.stone, xyz(0.8, 19.3, -11.4), xyz(0.8, 33.65, -11.4), 2.73);
  w.rod(model, m.iron, xyz(0.8, 33.2, -11.4), xyz(0.8, 36.81, -11.4), 2.5);
  for (const y of [33.75, 35.96]) w.rod(model, m.trim, xyz(0.8, y - 0.16, -11.4), xyz(0.8, y + 0.16, -11.4), 2.61);
  cap(0.8, 37.32, -11.4, 2.68, 1.70, m.roofPale);
  rod(m.iron, xyz(3.47, 32.5, -11.4), xyz(3.47, 37.17, -11.4), 0.12);
  rod(m.copper, xyz(0.8, 34, -9.05), xyz(4.0, 34, -9.05), 0.20);
  rod(m.copper, xyz(4.0, 34, -9.05), xyz(4.0, 21.95, -9.05), 0.20);
  const faceStone = new SphereGeometry(1, 8, 6);
  resident(14.7, 20.0, -17.7, m.roofRed);
  resident(7.18, 22.37, 10.37, m.roof);
  mergeStaticRods(model, w.roller);
  return vents;

  function cap(x: number, y: number, z: number, radius: number, height: number, mat: Material) {
    const mesh = w.mesh(model, caps, mat, xyz(x, y, z));
    mesh.scale.set(radius, height, radius);
    mesh.rotation.y = Math.PI / 8;
  }

  function gable(x: number, y: number, z: number, width: number, depth: number, rise: number, mat: Material, seams = true) {
    const length = Math.hypot(width / 2, rise);
    for (const side of [-1, 1]) {
      B(model, mat, x + side * width / 4, y + rise / 2, z, length, 0.27, depth)
        .rotation.z = -side * Math.atan2(rise, width / 2);
      if (!seams) continue;
      B(model, m.trim, x + side * width / 2, y - 0.06, z, 0.32, 0.3, depth + 0.22);
      for (let i = 1; i <= 4; i++) {
        const t = i / 5;
        B(model, i % 2 ? m.roofPale : m.roof, x + side * width * t / 2, y + (1 - t) * rise + 0.13,
          z, 0.1, 0.15, depth - 0.07);
      }
    }
    B(model, m.iron, x, y + rise, z, 0.26, 0.27, depth + 0.15);
  }

  function housing(x: number, z: number, width: number, depth: number, floors: number, roof: Material) {
    const floor = 3.17, base = 19.38, height = floors * floor;
    B(model, m.stone, x, base + height / 2, z, width, height, depth);
    for (let level = 0; level <= floors; level++) {
      B(model, level % 3 ? m.chalk : m.mortar, x, base + level * floor, z, width + 0.29, 0.24, depth + 0.3);
      if (level === floors) break;
      const y = base + level * floor + 1.57;
      const face = x + width / 2 + 0.05, rear = z - depth / 2 - 0.075;
      for (let k = 0; k < Math.max(2, Math.floor(depth / 2.55)); k++) {
        const pz = z - depth * 0.39 + k * 2.18;
        B(model, m.shade, face, y, pz, 0.19, 1.84, 1.18);
        B(model, (k + level) % 4 === 0 ? m.shade : m.amber, face + 0.1, y, pz, 0.13, 1.54, 0.93);
        B(model, m.iron, face + 0.18, y, pz, 0.09, 1.57, 0.095);
        B(model, m.mortar, face + 0.12, y - 1.01, pz, 0.42, 0.18, 1.43);
        if ((k + level) % 3 === 0) B(model, m.roof, face + 0.08, y, pz + 0.77, 0.17, 1.73, 0.37);
      }
      for (let k = 0; k < 3; k++) {
        const px = x + (k - 1) * width * 0.29;
        B(model, m.shade, px, y, rear, width * 0.16, 1.91, 0.21);
        B(model, (k + level) % 3 === 0 ? m.shade : m.amber, px, y, rear - 0.112, width * 0.12, 1.54, 0.11);
        B(model, m.mortar, px, y - 1.05, rear - 0.02, width * 0.19, 0.19, 0.36);
      }
      for (let k = 0; k < 4; k++) {
        B(model, k % 2 ? m.cream : m.chalk, x + width / 2 + 0.065, y + (k % 2 ? 1.02 : -1.18),
          z + depth * (k / 5 - 0.32) + Math.sin(level) * 0.41, 0.13, 0.25, 0.93 + (k % 3) * 0.24);
      }
    }
    gable(x, base + height, z, width + 0.76, depth + 0.82, 1.49 + width * 0.09, roof);
    B(model, m.mortar, x - width * 0.22, base + height + 1.6, z + depth * 0.30, 0.86, 2.9, 0.82);
  }

  function archRight(parent: Group, x: number, y: number, z: number, width: number, height: number, rim: number, depth: number) {
    const facade = archFace(parent, w, m.chalk, x, y, z, width, height, rim, depth);
    facade.rotation.y = Math.PI / 2;
    return facade;
  }

  function rail(x: number, y: number, z: number, length: number) {
    B(model, m.iron, x, y + 1.06, z + length / 2, 0.13, 0.14, length + 0.08);
    for (let k = 0; k <= Math.ceil(length / 1.35); k++) {
      B(model, m.iron, x, y + 0.55, z + length * k / Math.ceil(length / 1.35), 0.16, 1.1, 0.16);
    }
  }

  function stair(a: Vector3, b: Vector3, width: number, steps: number) {
    for (let i = 1; i <= steps; i++) {
      const p = a.clone().lerp(b, i / steps);
      B(model, m.stone, p.x, p.y - 0.23, p.z, width, 0.46, Math.abs(b.z - a.z) / steps + 0.1);
    }
    for (const side of [-1, 1]) {
      rod(m.iron, a.clone().add(xyz(side * width / 2, 1.1, 0)), b.clone().add(xyz(side * width / 2, 1.1, 0)), 0.09);
      for (const t of [0, 0.33, 0.66, 1]) {
        const p = a.clone().lerp(b, t).add(xyz(side * width / 2, 0, 0));
        rod(m.iron, p, p.clone().add(xyz(0, 1.1, 0)), 0.085);
      }
    }
  }

  function planter(x: number, y: number, z: number, depth: number) {
    B(model, m.mortar, x, y, z, 0.9, 0.46, depth);
    for (let i = 0; i < Math.ceil(depth * 4); i++) {
      B(model, i % 3 ? m.plant : m.plantLight, x + Math.sin(i * 2.2) * 0.22,
        y + 0.43, z + (i / Math.ceil(depth * 4) - 0.5) * depth, 0.28, 0.69, 0.24).rotation.z = Math.sin(i * 2.8) * 0.4;
    }
  }

  function cart(x: number, y: number, z: number) {
    B(model, m.wood, x, y + 0.88, z, 1.25, 0.48, 2.45);
    B(model, m.linen, x - 0.12, y + 1.27, z + 0.3, 0.9, 0.66, 0.96);
    for (const side of [-1, 1]) {
      rod(m.iron, xyz(x + side * 0.57, y + 0.42, z + 0.12), xyz(x + side * 0.78, y + 0.42, z + 0.12), 0.43);
    }
  }

  function resident(x: number, y: number, z: number, coat: Material) {
    B(model, m.ironDark, x - 0.126, y + 0.35, z, 0.2, 0.7, 0.24);
    B(model, m.ironDark, x + 0.126, y + 0.35, z, 0.2, 0.7, 0.24);
    B(model, coat, x, y + 1.0, z, 0.53, 0.76, 0.37);
    w.mesh(model, faceStone, m.linen, xyz(x, y + 1.5, z)).scale.set(0.18, 0.22, 0.19);
    B(model, m.chalk, x, y + 1.71, z, 0.51, 0.10, 0.46);
  }
}
