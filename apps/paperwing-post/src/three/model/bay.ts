import type { Material } from 'three';
import type { Route } from '../../game/flight';
import { PaperGeometry } from './paperGeometry';

type ShoreOutline = readonly (readonly [number, number])[];
const cream = 0xffe9af;
const dark = 0x313455;
const foam = 0xb6dbe4;
const plankColors = [0xc78b64, 0xdca16d, 0xb9805f, 0xd59b6c];
const shrubs = [0x397b57, 0x4a8b56, 0x6da447, 0xb0c565];

const pierShore = [[-7.8,-3.2],[-3.4,-4.6],[-1.5,-4.1],[-0.8,-2.9],[1.3,-2.4],[2.2,-0.7],
  [3.8,0.2],[4.0,2.1],[3.2,3.2],[3.5,4.6],[4.7,6.3],[2.9,7.5],[-3.1,8.7],[-7.6,8.8]] as const;
const westCliff = [[-8.7,-2.9],[-5.8,-5.6],[-3.3,-5.4],[-1.3,-4.3],[1.1,-4.4],[3,-2.8],[2.7,-1.7],
  [3.8,-0.9],[3.2,0.4],[2.2,1.5],[0.3,1.9],[-0.6,3.8],[-2.9,4.6],[-5.5,4.2],[-9.1,3.1]] as const;
const westBend = [[-6.3,-4.4],[-2.8,-5.0],[0.5,-4.4],[2.5,-3.5],[2.5,-2.1],[1.9,-1.7],[1.9,-0.5],
  [2.8,0.1],[2.5,1.7],[1.8,1.9],[1.8,3.1],[-0.4,4.1],[-3.8,4.4],[-6.5,3.3]] as const;
const eastPoint = [[2.6,-8.8],[7,-7.1],[8.7,-4.8],[8.1,1.9],[7.7,5.9],[3.1,7.2],[-0.2,6.6],[-1.2,4.3],[-2.8,3.8],
  [-3.5,2.4],[-3.2,0.5],[-5.0,-0.8],[-4.7,-2.5],[-2.7,-2.9],[-1.6,-4.8],[0.4,-4.7],[1.1,-6.7]] as const;
const eastBank = [[2,-7],[7,-8],[9,-6],[9,8],[7,10],[1,10],[-0.2,6.1],[-2.1,5.4],[-2.1,3.2],[-3.4,2],
  [-3.5,-0.1],[-2.2,-0.1],[-2.0,-3.7],[-0.2,-4.1],[-0.2,-6]] as const;
const rocks = [[-1.2,-0.3],[-0.75,-0.92],[0.22,-1.0],[0.95,-0.47],[1.19,0.17],[0.45,0.85],[-0.3,0.76],[-0.94,0.5]] as const;

function outlineAt(outline: ShoreOutline, x: number, z: number, size: number): ShoreOutline {
  return outline.map(([u, v]) => [x + u * size, z + v * size]);
}

function shore(p: PaperGeometry, outline: ShoreOutline, x: number, z: number, size: number, turf: number) {
  const waterline = outlineAt(outline, x + 0.18, z + 0.24, size * 1.028);
  p.shape(waterline, 0.039, 0x39496e);
  p.shape(outline, 0.065, 0x88675c, x + 0.10, z + 0.15, size * 1.012);
  p.shape(outline, 0.086, 0xe8ba83, x, z, size);
  p.shape(outline, 0.105, turf, x - 0.10, z - 0.08, size * 0.87);
  // 墨线只出现在两层纸之间的较暗一侧，岸边保留纸白与淡水蓝。
  for (let i = 0; i < outline.length; i++) {
    if (i % 3 === 1) continue;
    const [a, b] = outline[i];
    const [c, d] = outline[(i + 1) % outline.length];
    p.line(x + a * size, z + b * size, x + c * size, z + d * size, 0.041, 0.10, 0xa4856b);
  }
  return waterline;
}

function grassPatch(p: PaperGeometry, x: number, z: number, size: number, seed: number) {
  const colors = [0x468858, 0x5a9a53, 0x79ac58, 0xa2bd61];
  const stamp = [
    [-2,-5,4,2], [-4,-3,8,3], [-5,0,11,3], [-3,3,8,2], [-1,5,5,1]
  ] as const;
  for (const [u, v, w, h] of stamp) {
    p.rect(x + u * size, z + v * size, w * size, h * size, 0.135, colors[seed % 4]);
  }
  for (let i = 0; i < 6; i++) {
    const u = ((seed * 7 + i * 11) % 9) - 4;
    const v = ((seed * 13 + i * 7) % 8) - 3;
    p.rect(x + u * size, z + v * size, size, (i % 3 + 1) * size, 0.14, colors[(seed + i + 2) % 4]);
    if (i % 3 === 0) p.rect(x + u * size, z + (v - 1) * size, size, size, 0.145, 0xffd884);
  }
}

function reedFan(p: PaperGeometry, x: number, z: number, scale: number, seed: number) {
  const base = 0.158;
  for (let j = 0; j < 7; j++) {
    const sway = (j - 3) * (0.18 + ((j + seed) % 3) * 0.052);
    const length = 0.55 + ((j * 7 + seed) % 11) * 0.087;
    const u = x + sway * scale;
    const v = z - length * scale;
    p.shape([[-0.06, 0.1], [sway * 0.45, -length * 0.55], [sway, -length],
      [sway + 0.13, -length * 0.72], [0.08, 0.13]], base + j * 0.001, shrubs[(j + seed) % shrubs.length], x, z, scale);
    if (j % 3 === 0) p.shape([[-0.12, -0.03], [0.10, -0.07], [0.15, 0.11], [-0.09, 0.16]], base + 0.016, 0xe2ba70, u, v, scale);
  }
}

function stone(p: PaperGeometry, x: number, z: number, size: number) {
  p.shape(rocks, 0.078, 0x626576, x + 0.19 * size, z + 0.22 * size, size);
  p.shape(rocks, 0.126, 0xc5bfaa, x, z, size * 0.90);
  p.shape([[-0.98,-0.26],[-0.67,-0.79],[0.2,-0.87],[0.72,-0.48],[0.22,-0.05],[-0.66,0.25]],
    0.141, 0xe9d6b2, x, z, size);
}

function buoy(p: PaperGeometry, x: number, z: number, flag: number, size: number) {
  p.arc(x, z, 0.97 * size, 0.05, 0.38, 2.92, 0.018, foam);
  p.arc(x, z - 0.08, 0.75 * size, 0.045, 3.5, 5.2, 0.018, 0x9bbcd8);
  p.disk(x + 0.17 * size, z + 0.15 * size, 0.47 * size, 0.047, 0x526d91, 12);
  p.disk(x, z, 0.45 * size, 0.075, dark, 12);
  p.disk(x, z, 0.40 * size, 0.087, cream, 12);
  p.disk(x - 0.04 * size, z - 0.06 * size, 0.29 * size, 0.106, flag, 9);
  p.line(x - 0.13 * size, z - 0.03 * size, x + 0.09 * size, z - 0.13 * size, 0.05 * size, 0.12, 0xffefd2);
}

function timber(p: PaperGeometry, x: number, z: number, w: number, length: number, count: number) {
  p.rect(x + 0.27, z + 0.33, w + 0.17, length + 0.16, 0.042, 0x3e5581);
  p.rect(x - 0.10, z - 0.08, w + 0.20, length + 0.16, 0.15, dark);
  p.rect(x, z, w, length, 0.18, 0x8f685a);
  const gap = length / count;
  for (let i = 0; i < count; i++) {
    const board = z + i * gap;
    p.rect(x + 0.08, board + 0.035, w - 0.16, gap - 0.07, 0.23, plankColors[i % plankColors.length]);
    p.line(x + w * 0.12, board + gap * 0.56, x + w * (0.64 + (i % 5) * 0.04), board + gap * 0.49, 0.029, 0.245, 0xba8464);
    for (const offset of [0.22, w - 0.28]) p.disk(x + offset, board + gap * 0.42, 0.034, 0.25, 0x795848, 6);
  }
}

function bollard(p: PaperGeometry, x: number, z: number) {
  p.disk(x + 0.18, z + 0.20, 0.51, 0.34, 0x786359, 12);
  p.disk(x, z, 0.49, 0.45, dark, 12);
  p.disk(x - 0.04, z - 0.056, 0.43, 0.48, 0xe9c48b, 11);
  p.arc(x, z, 0.33, 0.061, 0.55, 5.4, 0.50, 0xa77862);
  p.arc(x - 0.04, z - 0.07, 0.22, 0.039, 2.2, 4.9, 0.51, 0xffe8b2);
}

function mailCrate(p: PaperGeometry, x: number, z: number, w: number, l: number, shade: number) {
  p.rect(x + 0.14, z + 0.16, w, l, 0.34, 0x725754);
  p.rect(x - 0.06, z - 0.05, w + 0.12, l + 0.11, 0.37, dark);
  p.rect(x, z, w, l, 0.42, shade);
  p.rect(x + w * 0.38, z, w * 0.24, l, 0.43, 0xecc587);
  p.rect(x + 0.10, z + 0.11, w * 0.32, 0.23, 0.44, cream);
  p.rect(x + 0.15, z + 0.13, w * 0.11, 0.10, 0.45, 0xa67560);
}

function launchPier(p: PaperGeometry) {
  timber(p, -10.8, 3.85, 10.5, 2.73, 5);
  timber(p, -4.36, -1.10, 8.72, 11.38, 19);
  timber(p, 4.22, 1.14, 0.58, 3.78, 6);
  for (const z of [1.30, 4.72]) bollard(p, 4.59, z);
  p.shape([[-2.9,-0.78],[2.88,-0.73],[2.88,3.52],[-2.95,3.63]], 0.264, dark);
  p.shape([[-2.80,-0.67],[2.76,-0.61],[2.74,3.40],[-2.81,3.52]], 0.29, 0x7ca2a1);
  p.shape([[-2.59,-0.48],[2.57,-0.51],[2.58,3.21],[-2.65,3.25]], 0.302, 0x588786);
  for (const x of [-2.51, 2.51]) p.rect(x, -0.31, 0.065, 3.23, 0.32, 0xbcd1a9);
  p.rect(-2.47, 2.93, 4.93, 0.069, 0.32, 0xbcd1a9);
  for (let i = 0; i < 4; i++) p.rect(-0.055, 1.02 + i * 0.48, 0.11, 0.23, 0.32, 0xcbd7ae);
  for (const x of [-3.78, 3.78]) {
    for (const z of [-0.85, 3.81, 8.75]) bollard(p, x, z);
  }
  for (const x of [-2.97, 2.97]) {
    p.rect(x - 0.26, -0.32, 0.53, 0.98, 0.34, dark);
    p.rect(x - 0.23, -0.36, 0.45, 0.76, 0.38, 0xd3846b);
    p.rect(x - 0.18, -0.36, 0.35, 0.14, 0.40, cream);
  }
  // 亭的门朝向栈桥入口，屋檐投影与发射台区分开。
  p.rect(-8.32, 4.05, 3.28, 2.61, 0.40, 0x6d635c);
  p.rect(-8.63, 3.63, 3.42, 2.78, 0.64, cream);
  p.shape([[-8.81,3.35],[-5.01,3.35],[-4.86,4.83],[-5.14,5.07],[-8.92,4.93]], 0.82, 0xbe645c);
  p.shape([[-8.55,3.43],[-5.18,3.48],[-5.17,4.21],[-8.63,4.29]], 0.85, 0xe89676);
  p.rect(-8.52, 4.64, 3.37, 0.13, 0.87, cream);
  p.rect(-8.20, 5.09, 1.15, 0.91, 0.70, 0x345e70);
  // 屋顶信封标记和装卸箱放在发射区侧面，保留拉拽垫上的留白。
  p.rect(-7.88, 3.57, 1.83, 0.73, 0.88, 0x9b5757);
  p.rect(-7.79, 3.61, 1.65, 0.59, 0.89, cream);
  p.line(-7.73, 3.68, -6.98, 4.00, 0.09, 0.91, 0x9b5757);
  p.line(-6.98, 4.00, -6.21, 3.68, 0.09, 0.91, 0x9b5757);
  mailCrate(p, 2.58, 3.63, 1.32, 0.84, 0xa86d57);
  mailCrate(p, 2.81, 4.66, 0.94, 0.69, 0xbc815b);
  mailCrate(p, -4.00, 2.89, 1.03, 0.75, 0x718d77);
  p.rect(-8.88, 5.22, 0.98, 0.10, 0.33, cream);
  p.rect(-8.88, 5.59, 0.98, 0.10, 0.33, cream);
  for (let i = 0; i < 3; i++) {
    const x = -3.0 + i * 2.0;
    p.shape([[-0.28,-0.16],[0.74,-0.06],[0.79,0.56],[-0.24,0.52]], 0.35, dark, x + 0.06, 5.15);
    p.shape([[-0.28,-0.16],[0.74,-0.06],[0.79,0.56],[-0.24,0.52]], 0.36, i === 1 ? cream : 0xe2c08d, x, 5.08);
    p.line(x - 0.23, 4.95, x + 0.24, 5.29, 0.05, 0.38, 0xa98465);
    p.line(x + 0.24, 5.29, x + 0.73, 5.05, 0.05, 0.38, 0xa98465);
  }
}

function lighthouse(p: PaperGeometry, x: number, z: number) {
  p.disk(x + 0.35, z + 0.32, 1.42, 0.25, 0x5f795e, 15);
  p.disk(x, z, 1.37, 0.28, dark, 15);
  p.disk(x, z, 1.30, 0.31, 0xe8cc99, 15);
  p.disk(x - 0.11, z - 0.12, 1.00, 0.57, 0xfcf1d1, 14);
  p.disk(x - 0.22, z - 0.23, 0.78, 0.74, 0xa75755, 13);
  p.disk(x - 0.29, z - 0.32, 0.60, 0.81, 0xe78e6f, 12);
  p.disk(x - 0.33, z - 0.40, 0.31, 0.86, cream, 9);
  p.rect(x - 0.31, z + 0.59, 0.47, 0.37, 0.60, 0x688496);
}

function postStation(p: PaperGeometry, route: Route) {
  const { x, s, radius, core } = route.station;
  const z = -s;
  const pontoon = [[-2.05,-2.21],[-0.96,-2.68],[1.66,-2.48],[2.13,-1.64],[2.48,0.71],[1.58,2.13],[-1.57,2.18],[-2.45,1.15],[-2.44,-0.79]] as const;
  const size = radius / 3.3;
  p.shape(pontoon, 0.052, 0x4e6289, x + 0.42, z + 0.39, size * 1.12);
  p.shape(pontoon, 0.096, dark, x + 0.09, z + 0.13, size);
  p.shape(pontoon, 0.11, 0xd4a277, x, z, size * 0.985);
  for (let i = 0; i < 7; i++) {
    const dz = -1.49 + i * 0.52;
    p.line(x - 2.05 * size, z + dz * size, x + 2.07 * size, z + dz * size, 0.105, 0.116, plankColors[i % plankColors.length]);
  }
  p.disk(x, z + 0.06, 1.83 * size, 0.13, 0x873e48, 20);
  p.disk(x, z, 1.73 * size, 0.14, route.dispatch ? 0x4e8d85 : 0xd87766, 20);
  p.disk(x, z, 1.51 * size, 0.15, route.dispatch ? 0x78aba0 : 0xea9475, 20);
  p.disk(x, z, core, 0.166, 0xf4d19d, 20);
  p.arc(x, z, core + 0.02, 0.076, 0.04, Math.PI * 2 - 0.04, 0.179, 0xb67561);
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * i / 4;
    p.arc(x, z, radius, 0.095, a + 0.06, a + 0.59, 0.045, 0xffe7b4);
  }
  for (const bx of [-1.69, 1.67]) {
    p.disk(x + bx * size, z + 1.31 * size, 0.27, 0.19, dark, 9);
    p.disk(x + bx * size - 0.035, z + 1.24 * size, 0.208, 0.20, cream, 9);
  }
  p.rect(x - 0.66, z - 0.36, 1.33, 0.74, 0.183, 0xa46d55);
  p.rect(x - 0.63, z - 0.42, 1.25, 0.69, 0.20, 0xffefc2);
  p.line(x - 0.6, z - 0.39, x, z + 0.01, 0.064, 0.22, 0xa46d55);
  p.line(x, z + 0.01, x + 0.59, z - 0.39, 0.064, 0.22, 0xa46d55);
}

export function createCourierBoat(paper: Material) {
  const p = new PaperGeometry();
  const hull = [[-1.42,0],[-0.74,-0.67],[0.92,-0.62],[1.47,-0.04],[0.87,0.62],[-0.72,0.62]] as const;
  p.shape(hull, 0.21, 0x37445e, 0, 0, 1.08);
  p.shape(hull, 0.28, 0xd39856);
  p.rect(-0.65, -0.48, 1.42, 0.92, 0.35, 0xffde9e);
  p.rect(-0.21, -0.42, 0.78, 0.84, 0.49, 0xb75655);
  p.rect(-0.08, -0.27, 0.54, 0.51, 0.52, 0xefb98a);
  p.line(-1.44, -0.40, -2.12, -0.52, 0.06, 0.07, 0x95b9cb);
  p.line(-1.48, 0.34, -2.27, 0.51, 0.07, 0.07, 0x9fc2d2);
  return p.mesh(paper);
}

export function createBay(paper: Material) {
  const p = new PaperGeometry();
  // 两岸都向航道收拢，低位信标和远端邮站前保留完整的通行水域。
  const waterlines = [
    shore(p, pierShore, -9.65, 3.41, 1.39, 0x6ba360),
    shore(p, westBend, -11.7, -7.25, 1.04, 0x75a765),
    shore(p, westCliff, -12.25, -17.5, 1.23, 0x74a85e),
    shore(p, eastPoint, 15.55, -34.0, 1.39, 0x639c59),
    shore(p, eastBank, 12.08, -15.6, 1.02, 0x75a858),
    shore(p, eastPoint, 13.85, 0.35, 1.08, 0x70a555),
    shore(p, westCliff, -12.9, -39.5, 1.03, 0x659b61)
  ];
  const groups = [
    [-10.6, 0.9, 1.18], [-11.8, 2.8, 0.85], [-12.2, -16.5, 1.16], [-9.7, -18.0, 1.08],
    [11.5, -33.25, 0.92], [11.95, -36.0, 1.05], [10.7, -14.0, 0.68], [11.95, -16.6, 1.12], [11.0, -2.1, 1.1],
    [-12.2, -39.5, 0.88], [-11.2, -38.7, 0.96], [-10.55, -8.1, 0.88]
  ];
  groups.forEach(([x, z, size], index) => {
    for (let j = 0; j < 5; j++) {
      const angle = j * 2.40 + index;
      reedFan(p, x + Math.cos(angle) * size * (j / 4), z + Math.sin(angle) * size * (j / 4), size * (0.61 + j * 0.09), index + j);
    }
  });
  const grass = [[-8,4.7],[-10.7,4.9],[-8.8,0.4],[-6.0,7.7],[-10.0,-19.6],[-12.1,-15.6],[-10.4,-38.8],
    [-12.2,-36.8],[11.4,-35.2],[13.1,-31.01],[10.5,-15.4],[12.0,-12.8],[11.0,-4.1],[12.4,1.0],[-11.85,-7.6]] as const;
  grass.forEach(([x,z], index) => grassPatch(p, x, z, 0.133 + (index % 3) * 0.026, index));
  const shoals = [[-8.25,-10.9,0.51], [-10.3,-25.2,0.83], [-9.45,-25.42,0.48],
    [8.0,-20.65,0.65], [8.62,-21.05,0.40], [7.7,5.1,0.51]];
  for (const [x, z, size] of shoals) {
    stone(p, x, z, size);
    waterlines.push(outlineAt(rocks, x + 0.19 * size, z + 0.22 * size, size));
  }
  for (let i = 0; i < 7; i++) {
    const s = 2.9 + i * 6.43;
    buoy(p, -7.50 + Math.sin(i * 1.36) * 0.32, -s, i % 2 ? 0xe7ad64 : 0xde776f, 0.82);
    buoy(p, 7.62 + Math.sin(i * 1.17) * 0.26, -s - 0.53, i % 2 ? 0x79a790 : 0xf2bc64, 0.82);
  }
  lighthouse(p, 11.45, -34.15);
  launchPier(p);

  const upstream = new PaperGeometry();
  waterlines.push(
    shore(upstream, westCliff, -12.5, -52.9, 1.08, 0x6da35e),
    shore(upstream, westBend, -11.95, -67.4, 1.15, 0x78a866),
    shore(upstream, eastBank, 12.7, -51.8, 1.06, 0x6d9d62),
    shore(upstream, eastPoint, 14.2, -72.5, 1.12, 0x78a764)
  );
  lighthouse(upstream, 10.7, -55.3);
  for (const [x, z] of [[-10.4,-48.9], [-9.6,-53.4], [-10.2,-55.0], [-9.8,-67.5], [10.6,-50.8], [10.4,-57.0], [11.4,-70.8]]) {
    grassPatch(upstream, x, z, 0.15, Math.round(Math.abs(x + z)));
  }
  for (let i = 0; i < 6; i++) {
    const z = -46.6 - i * 5.4;
    const color = i % 2 ? 0x83b1a0 : 0xf3bf69;
    buoy(upstream, -7.25 + Math.sin(i) * 0.45, z, color, 0.85);
    buoy(upstream, 7.95, z - 0.55, color, 0.85);
  }
  return { mesh: p.mesh(paper), upstream: upstream.mesh(paper), waterlines };
}

export function createRouteMarkers(route: Route, paper: Material) {
  const p = new PaperGeometry();
  postStation(p, route);
  if (route.branch) {
    const { beacon, post } = route.branch;
    p.arc(beacon.x, -beacon.s, beacon.radius, 0.092, 0.18, 6.16, 0.058, 0xffdc93);
    buoy(p, beacon.x, -beacon.s, 0xcf8559, 1.37);
    p.disk(post.x + 0.24, -post.s + 0.25, post.radius, 0.065, 0x516c91, 11);
    p.disk(post.x, -post.s, post.radius * 0.90, 0.13, dark, 11);
    p.disk(post.x, -post.s, post.radius * 0.74, 0.19, 0xae7759, 11);
    p.disk(post.x - 0.08, -post.s - 0.07, post.radius * 0.64, 0.22, 0xecca92, 10);
    p.arc(post.x, -post.s, post.radius * 0.49, 0.063, 0.36, 5.66, 0.23, 0xb2845d);
    p.arc(post.x, -post.s, post.radius * 0.28, 0.053, 1.10, 6.41, 0.23, 0xb2845d);
  }
  return p.mesh(paper);
}
