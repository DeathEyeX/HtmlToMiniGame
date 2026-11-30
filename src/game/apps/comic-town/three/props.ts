import { BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry, Vector3 } from 'three';
import { palette as p } from '../content';
import type { TownBatch } from './batch';

export function palm(b: TownBatch, x: number, z: number, h: number) {
  b.disc(x + h * 0.22, 0.031, z - h * 0.11, h * 0.32, 0.28, p.shadow, 10);
  const trunk = new CylinderGeometry(h * 0.025, h * 0.053, h, 8)
    .rotateZ(-0.13).translate(x + h * 0.06, h * 0.5, z);
  b.add(trunk, p.rim, true);
  for (let n = 1; n <= 4; n++) {
    const ring = new CylinderGeometry(h * (0.052 - n * 0.004), h * (0.053 - n * 0.004), 0.09, 8)
      .rotateZ(-0.13).translate(x + h * 0.13 * n / 5, h * n / 5, z);
    b.add(ring, p.ink, false);
  }
  const center = new Vector3(x + h * 0.13, h, z);
  for (let k = 0; k < 7; k++) {
    const angle = k * Math.PI * 2 / 7 + 0.12;
    const length = h * (k % 2 ? 0.42 : 0.37);
    const direction = new Vector3(Math.cos(angle), 0, Math.sin(angle));
    const across = new Vector3(-direction.z, 0, direction.x);
    function point(distance: number, side: number, rise: number) {
      const tip = center.clone().addScaledVector(direction, length * distance).addScaledVector(across, length * side);
      tip.y += length * rise;
      return tip;
    }
    const root = point(0, 0, 0);
    const middle = point(0.52, 0, 0.15);
    const left = point(0.44, -0.13, 0.062);
    const right = point(0.44, 0.13, 0.062);
    const end = point(1, 0, -0.27);
    // A continuous fold gives the frond a pointed silhouette without overlapping surfaces.
    const vertices = [root, middle, left, middle, end, left, root, right, middle, middle, right, end];
    const frond = new BufferGeometry();
    frond.setAttribute('position', new Float32BufferAttribute(vertices.flatMap(v => v.toArray()), 3));
    frond.computeVertexNormals();
    b.add(frond, k % 3 ? p.green : p.jade, true);
  }
}

export function lamp(b: TownBatch, x: number, z: number) {
  b.box(x, 0.04, z, 0.32, 0.16, 0.32, p.rim);
  b.box(x, 0.2, z, 0.095, 2.8, 0.095, p.ink);
  b.box(x, 2.98, z + 0.25, 0.095, 0.085, 0.53, p.ink);
  b.box(x, 2.82, z + 0.49, 0.29, 0.17, 0.31, p.yellow, true);
  b.box(x, 2.98, z + 0.49, 0.34, 0.09, 0.38, p.ink);
}

export function car(b: TownBatch, x: number, z: number, body: number, reverse = false) {
  const nose = reverse ? -1 : 1;
  b.disc(x + 0.1, 0.042, z - 0.08, 1.63, 0.70, p.ink);
  b.box(x, 0.25, z, 3.05, 0.48, 1.35, body, true);
  b.box(x - nose * 0.26, 0.72, z, 1.62, 0.49, 1.19, p.ink, true);
  b.box(x - nose * 0.24, 1.19, z, 1.65, 0.16, 1.22, p.paper, true);
  for (const across of [-1, 1]) {
    b.box(x - nose * 0.25, 0.83, z + across * 0.6, 1.38, 0.29, 0.055, p.glass);
    b.box(x - nose * 0.31, 0.76, z + across * 0.64, 0.079, 0.44, 0.055, p.ink);
    b.box(x, 0.49, z + across * 0.691, 2.92, 0.064, 0.025, p.paper);
    for (const along of [-1, 1]) {
      const center = x + along * 0.97;
      b.add(new CylinderGeometry(0.31, 0.31, 0.20, 12).rotateX(Math.PI / 2)
        .translate(center, 0.32, z + across * 0.67), p.ink, false);
      b.add(new CylinderGeometry(0.16, 0.16, 0.024, 10).rotateX(Math.PI / 2)
        .translate(center, 0.32, z + across * 0.779), p.paper, false);
    }
    b.box(x + nose * 1.55, 0.52, z + across * 0.43, 0.11, 0.16, 0.24, p.yellow);
  }
  for (const end of [-1, 1]) b.box(x + end * 1.53, 0.26, z, 0.14, 0.15, 1.36, p.paper);
}

export function bench(b: TownBatch, x: number, z: number, color: number = p.red) {
  for (const dx of [-0.67, 0.67]) b.box(x + dx, 0.09, z, 0.10, 0.5, 0.65, p.ink);
  b.box(x, 0.53, z, 1.78, 0.13, 0.59, color, true);
  b.box(x, 0.66, z - 0.26, 1.78, 0.43, 0.09, color, true);
}

export function waterTower(b: TownBatch, x: number, z: number) {
  b.disc(x + 0.9, 0.039, z - 0.62, 1.95, 1.4, p.shadow);
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) b.box(x + side * 0.84, 0.1, z + end * 0.84, 0.15, 5.0, 0.15, p.ink);
    b.box(x, 1.27, z + side * 0.84, 1.9, 0.13, 0.12, p.rim);
    b.box(x, 3.34, z + side * 0.84, 1.9, 0.13, 0.12, p.rim);
    b.add(new BoxGeometry(0.105, 3.15, 0.11).rotateZ(side * 0.52)
      .translate(x, 2.37, z + side * 0.84), p.rim, true);
  }
  b.cylinder(x, 4.65, z, 1.41, 0.67, 0.48, p.teal, 12, true);
  b.cylinder(x, 5.13, z, 1.45, 1.45, 1.35, p.jade, 12, true);
  b.cylinder(x, 5.23, z, 1.49, 1.49, 0.16, p.paper, 12);
  b.cylinder(x, 6.26, z, 1.52, 1.52, 0.21, p.paper, 12);
  b.cylinder(x, 6.48, z, 0.13, 1.58, 0.67, p.red, 12, true);
  b.cylinder(x, 7.14, z, 0.10, 0.14, 0.29, p.ink, 8);
}

export function fountain(b: TownBatch, x: number, z: number) {
  b.cylinder(x, 0.12, z, 1.48, 1.62, 0.34, p.rim, 18, true);
  b.cylinder(x, 0.46, z, 1.58, 1.58, 0.15, p.paper, 18, true);
  b.disc(x, 0.616, z, 1.38, 1.38, p.teal, 18);
  b.disc(x, 0.617, z, 0.91, 0.91, p.jade);
  b.disc(x, 0.619, z, 0.62, 0.62, p.teal);
  b.cylinder(x, 0.61, z, 0.24, 0.39, 0.59, p.yellow, 10, true);
  b.cylinder(x, 1.19, z, 0.66, 0.17, 0.23, p.paper, 12, true);
  b.cylinder(x, 1.42, z, 0.07, 0.19, 0.33, p.jade, 8, true);
}

export function scrub(b: TownBatch, x: number, z: number, size: number) {
  b.disc(x + 0.15, 0.037, z, size * 0.82, size * 0.38, p.shadow, 8);
  b.add(new IcosahedronGeometry(size, 0).scale(1, 0.64, 0.83).rotateY(0.6)
    .translate(x, size * 0.3, z), p.orange, true);
  b.add(new IcosahedronGeometry(size * 0.48, 0).scale(1, 0.73, 0.81)
    .translate(x - size * 0.97, size * 0.16, z + size * 0.37), p.rim, true);
}

export function cactus(b: TownBatch, x: number, z: number, h: number) {
  b.disc(x + 0.18, 0.036, z - 0.10, h * 0.38, h * 0.28, p.shadow, 10);
  b.cylinder(x, 0.02, z, h * 0.13, h * 0.15, h, p.green, 8, true);
  for (const side of [-1, 1]) {
    const y = h * (side > 0 ? 0.66 : 0.44);
    b.box(x + h * side * 0.17, y, z, h * 0.38, h * 0.16, h * 0.13, p.green, true);
    b.cylinder(x + h * side * 0.33, y, z, h * 0.09, h * 0.10, h * 0.35, p.green, 7, true);
  }
}
