import { BoxGeometry, Shape, ShapeGeometry, Vector2 } from 'three';
import { palette as p } from '../content';
import type { TownBatch } from './batch';

// Five-column letters read clearly on the small signs and batch with the buildings.
const letters = {
  A: [14, 17, 17, 31, 17, 17, 17], D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31], G: [14, 17, 16, 23, 17, 17, 15],
  I: [31, 4, 4, 4, 4, 4, 31], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
  R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14]
} as const;

export function lettering(b: TownBatch, word: string, x: number, y: number, z: number, size: number, color: number) {
  const left = x - (word.length * 6 - 1) * size / 2;
  for (let i = 0; i < word.length; i++) {
    const rows = letters[word[i] as keyof typeof letters];
    if (!rows) continue;
    rows.forEach((bits, row) => {
      for (let start = 0; start < 5;) {
        if (!(bits & (16 >> start))) { start++; continue; }
        let end = start + 1;
        while (end < 5 && (bits & (16 >> end))) end++;
        const dx = left + (i * 6 + start) * size;
        const dy = y + (6 - row) * size;
        const shape = new Shape([new Vector2(dx, dy), new Vector2(dx + (end - start) * size, dy),
          new Vector2(dx + (end - start) * size, dy + size), new Vector2(dx, dy + size)]);
        b.add(new ShapeGeometry(shape).translate(0, 0, z), color, false, false);
        start = end;
      }
    });
  }
}

function windowFront(b: TownBatch, x: number, y: number, z: number, w: number, h: number, frame = p.ink) {
  b.box(x, y, z, w, h, 0.12, frame);
  b.box(x, y + 0.11, z + 0.069, w - 0.19, h - 0.22, 0.04, p.glass);
  b.box(x + w * 0.19, y + 0.14, z + 0.095, w * 0.13, h - 0.28, 0.035, p.white);
  b.box(x, y + h * 0.4, z + 0.1, w - 0.1, 0.055, 0.05, frame);
}

export function diner(b: TownBatch) {
  const x = -2.05, z = -2.8, front = -0.53;
  b.shadow(x, z, 7.05, 4.4);
  b.box(x, 0.10, z, 7.85, 0.16, 5.25, p.white, true);
  b.box(x, 0.26, z, 7.3, 2.64, 4.54, p.jade, true);
  b.box(x, 0.29, front, 7.3, 0.37, 0.14, p.teal);
  b.box(x, 1.98, front, 7.42, 0.21, 0.22, p.paper);
  b.box(x, 2.64, z, 7.62, 0.15, 4.78, p.paper, true);
  b.box(x, 2.81, z, 7.7, 0.26, 4.78, p.red, true);
  b.box(x, 3.08, z, 7.29, 0.11, 4.32, p.red);
  for (const offset of [-2.68, -1.35, 1.13, 2.55]) {
    windowFront(b, x + offset, 0.77, front + 0.03, 1.17, 1.10);
  }
  windowFront(b, x - 0.08, 0.32, front + 0.04, 0.95, 1.55);
  b.box(x + 0.19, 0.91, front + 0.19, 0.07, 0.21, 0.065, p.yellow);
  for (const side of [0, 1, 2]) {
    b.box(x + 3.69, 0.82, z + 1.35 - side * 1.1, 0.13, 1.12, 0.87, p.ink);
    b.box(x + 3.77, 0.95, z + 1.35 - side * 1.1, 0.08, 0.87, 0.68, p.glass);
  }
  b.box(x, 2.11, front + 0.39, 7.58, 0.10, 0.95, p.ink);
  for (let i = 0; i < 12; i++) {
    b.box(x - 3.465 + i * 0.63, 2.21, front + 0.39, 0.63, 0.17, 0.93, i % 2 ? p.paper : p.red);
  }
  for (const offset of [-1.6, 1.6]) b.box(x + offset, 3.19, -1.18, 0.11, 0.59, 0.19, p.ink);
  b.box(x, 3.54, -1.18, 4.35, 0.98, 0.22, p.ink, true);
  b.box(x, 3.65, -1.04, 4.13, 0.76, 0.065, p.yellow);
  lettering(b, 'DINER', x, 3.76, -1.004, 0.071, p.ink);
  b.box(x + 2.25, 3.19, -4.05, 0.92, 0.49, 0.74, p.blue, true);
  b.box(x + 2.25, 3.67, -4.05, 1.00, 0.10, 0.82, p.paper);
}

export function store(b: TownBatch, x: number, z: number, w: number, d: number, h: number, wall: number, trim: number, label: string) {
  const front = z + d / 2;
  b.shadow(x, z, w, d);
  b.box(x, 0.12, z, w, h, d, wall, true);
  b.box(x, h + 0.10, z, w + 0.26, 0.22, d + 0.25, trim, true);
  b.box(x, h - 0.2, front + 0.28, w + 0.1, 0.12, 0.66, p.ink);
  b.box(x, h - 0.14, front + 0.28, w + 0.1, 0.15, 0.64, trim);
  b.box(x, h - 0.76, front + 0.065, w * 0.82, 0.46, 0.11, p.paper);
  lettering(b, label, x, h - 0.67, front + 0.127, 0.039, p.ink);
  windowFront(b, x - w * 0.26, 0.63, front, w * 0.36, 1.04);
  windowFront(b, x + w * 0.24, 0.27, front, w * 0.32, 1.4);
  b.box(x, 0.04, front + 0.26, w, 0.12, 0.58, p.paper, true);
  b.box(x + w * 0.29, h + 0.31, z - d * 0.23, 0.42, 0.55, 0.49, p.brick, true);
}

export function house(b: TownBatch, x: number, z: number, wall: number, roof: number) {
  const w = 3.85, d = 2.78, h = 1.9;
  b.shadow(x, z, w, d);
  b.box(x, 0.13, z, w, h, d, wall, true);
  for (const direction of [-1, 1]) {
    const pitch = direction * 0.49;
    const slope = new BoxGeometry(w + 0.42, 0.18, 1.72)
      .rotateX(pitch).translate(x, h + 0.43, z + direction * 0.73);
    b.add(slope, roof, true);
    const slopeEdge = new BoxGeometry(w + 0.49, 0.1, 0.1)
      .translate(x, h + 0.07, z + direction * 1.48);
    b.add(slopeEdge, p.paper, true);
  }
  // The end-wall triangles fill the two gables beneath the pitched panels.
  const gable = new Shape([new Vector2(-1.4, 0), new Vector2(1.4, 0), new Vector2(0, 0.74)]);
  for (const direction of [-1, 1]) {
    b.add(new ShapeGeometry(gable).rotateY(direction * Math.PI / 2)
      .translate(x + direction * w / 2, h + 0.07, z), wall, true);
  }
  windowFront(b, x - 0.96, 0.67, z + d / 2, 0.94, 0.81);
  windowFront(b, x + 0.66, 0.22, z + d / 2, 0.75, 1.47);
  b.box(x + 0.7, 0.05, z + d / 2 + 0.26, 1.26, 0.15, 0.55, p.paper);
}

export function roadsideSign(b: TownBatch) {
  const x = 4.83, z = -0.62;
  b.shadow(x, z, 0.69, 0.54);
  b.box(x, 0.09, z, 0.63, 0.38, 0.43, p.rim, true);
  b.box(x, 0.46, z, 0.18, 3.61, 0.22, p.ink, true);
  b.box(x, 2.71, z, 2.46, 1.06, 0.24, p.ink, true);
  b.box(x, 2.8, z + 0.14, 2.29, 0.88, 0.07, p.red);
  lettering(b, 'PALM', x, 3.02, z + 0.177, 0.056, p.paper);
  const star = new Shape();
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const radius = i % 2 ? 0.15 : 0.49;
    const px = Math.sin(angle) * radius, py = Math.cos(angle) * radius;
    if (i === 0) star.moveTo(px, py);
    else star.lineTo(px, py);
  }
  star.closePath();
  b.add(new ShapeGeometry(star).translate(x + 0.63, 4.12, z + 0.2), p.yellow, true, false);
}
