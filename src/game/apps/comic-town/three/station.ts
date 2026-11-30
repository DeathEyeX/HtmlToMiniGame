import { BoxGeometry, CircleGeometry, PlaneGeometry } from 'three';
import { palette as p } from '../content';
import type { TownBatch } from './batch';

function buildForecourt(b: TownBatch) {
  // The diagonal return skirts the existing rock near (5.83, 5.42) and meets the curb face.
  b.ground([
    [3.11, 4.61], [4.24, 4.61], [4.24, 5.20], [5.18, 5.63], [5.91, 6.16],
    [6.22, 6.58], [6.22, 10.17], [5.09, 10.17], [5.09, 6.84], [3.11, 5.90]
  ], 0.056, p.rim);
  b.ground([
    [3.20, 4.61], [4.15, 4.61], [4.15, 5.26], [5.13, 5.71], [5.85, 6.24],
    [6.13, 6.61], [6.13, 10.17], [5.18, 10.17], [5.18, 6.79], [3.20, 5.84]
  ], 0.087, p.paper);
  b.box(3.675, 0.027, 4.78, 0.95, 0.107, 0.34, p.paper);
  b.box(3.675, 0.027, 5.01, 0.95, 0.070, 0.12, p.paper);
  for (const z of [6.96, 7.40, 7.84, 8.28]) b.box(5.655, 0.103, z, 0.95, 0.003, 0.028, p.rim);
  b.box(3.79, 0.023, 10.34, 5.05, 0.093, 3.83, p.rim, true);
  b.box(3.79, 0.116, 10.34, 4.89, 0.028, 3.67, p.curb);
  for (let row = 0; row < 4; row++) {
    for (let column = 0; column < 5; column++) {
      b.box(1.86 + column * 0.96, 0.144, 8.99 + row * 0.90, 0.92, 0.021, 0.86,
        (column + row) % 3 === 0 ? p.sand : p.paper);
    }
  }

  // A short offset keeps the printed shadows on the lot and above the paving.
  b.ground([[1.48, 9.30], [4.50, 9.30], [5.03, 8.82], [5.03, 6.37], [2.14, 6.37]], 0.043, p.shadow);
  b.ground([[3.85, 10.21], [5.81, 10.21], [6.24, 9.81], [6.24, 8.90], [4.42, 8.90]], 0.188, p.shadow);
}

function buildClock(b: TownBatch, x: number, y: number, z: number) {
  // The wide Town view needs depth separation between the clock's overlapping ink layers.
  for (const [radius, faceZ, color] of [[0.65, z, p.ink], [0.54, z + 0.026, p.white]]) {
    b.add(new CircleGeometry(radius, 24).translate(x, y, faceZ), color, false, false);
  }
  for (let tick = 0; tick < 4; tick++) {
    const angle = tick * Math.PI / 2;
    b.add(new PlaneGeometry(0.074, 0.099).rotateZ(-angle)
      .translate(x + Math.sin(angle) * 0.43, y + Math.cos(angle) * 0.43, z + 0.056), p.teal, false, false);
  }
  for (const [length, angle] of [[0.34, Math.PI / 3], [0.43, -Math.PI / 4]]) {
    b.add(new PlaneGeometry(0.093, length).translate(0, length / 2, 0).rotateZ(angle)
      .translate(x, y, z + 0.084), p.ink, false, false);
  }
  b.add(new CircleGeometry(0.063, 8).translate(x, y, z + 0.112), p.red, false, false);
}

function buildStationHouse(b: TownBatch) {
  // The narrower east shoulder leaves the curb approach visible from the southeast camera.
  const x = 3.02, z = 7.80, front = 9.05, entrance = 2.61;
  b.box(x, 0.055, z, 3.24, 0.18, 2.72, p.brick, true);
  b.box(x, 0.235, z, 2.92, 2.16, 2.5, p.sand, true);
  b.box(x, 2.395, z, 3.18, 0.17, 2.72, p.ink, true);
  b.box(x, 2.565, z, 3.14, 0.21, 2.68, p.teal, true);
  b.box(x, 2.775, z, 3.09, 0.096, 2.63, p.paper);

  // The clock on the near face sits above the canopy in the fixed Town view.
  b.box(entrance, 0.235, 8.69, 1.55, 3.97, 0.92, p.orange, true);
  b.box(entrance, 4.205, 8.69, 1.67, 0.16, 0.96, p.paper, true);
  b.box(entrance, 4.365, 8.66, 1.31, 0.14, 0.83, p.teal, true);
  buildClock(b, entrance, 3.53, 9.180);
  b.box(entrance, 0.24, 9.185, 1.33, 1.88, 0.14, p.paper, true);
  b.box(entrance, 0.27, 9.263, 1.12, 1.62, 0.049, p.ink);
  for (const offset of [-0.27, 0.27]) {
    b.box(entrance + offset, 0.38, 9.297, 0.43, 1.34, 0.026, p.glass);
    b.box(entrance + offset, 0.38, 9.317, 0.43, 0.28, 0.022, p.teal);
  }
  b.box(entrance, 0.92, 9.326, 0.19, 0.11, 0.026, p.yellow);
  b.box(entrance, 0.168, 9.51, 1.57, 0.088, 0.45, p.paper, true);

  b.box(3.96, 0.81, front, 0.81, 1.07, 0.11, p.ink);
  b.box(3.96, 1.01, front + 0.068, 0.63, 0.72, 0.055, p.glass);
  b.box(3.96, 0.80, front + 0.13, 0.91, 0.12, 0.19, p.teal);
  for (const sideZ of [7.22, 8.37]) {
    b.box(4.49, 0.69, sideZ, 0.11, 1.18, 0.94, p.ink);
    b.box(4.56, 0.82, sideZ, 0.035, 0.90, 0.76, p.glass);
    b.box(4.587, 0.82, sideZ - 0.10, 0.020, 0.90, 0.093, p.teal);
  }
}

const busLetters = [
  [30, 17, 30, 17, 30], [17, 17, 17, 17, 14], [15, 16, 14, 1, 30]
];

function buildShelter(b: TownBatch) {
  const x = 4.97, z = 9.58;
  for (const [postX, postZ] of [[4.06, 9.07], [5.89, 9.07], [5.89, 10.11]]) {
    b.box(postX, 0.169, postZ, 0.15, 1.99, 0.15, p.ink, true);
    b.box(postX, 0.169, postZ, 0.226, 0.20, 0.226, p.paper);
  }
  b.add(new BoxGeometry(2.65, 0.16, 1.62).rotateX(0.07).translate(x, 2.25, z), p.teal, true);
  b.add(new BoxGeometry(2.54, 0.067, 1.56).rotateX(0.07).translate(x, 2.365, z), p.jade, true);
  b.box(x, 1.99, 10.375, 2.65, 0.58, 0.15, p.ink, true);
  b.box(x, 2.02, 10.465, 2.53, 0.51, 0.035, p.teal);
  const step = 0.089;
  busLetters.forEach((rows, letter) => rows.forEach((mask, row) => {
    for (let column = 0; column < 5; column++) {
      if (mask & (16 >> column)) {
        b.add(new PlaneGeometry(step, step)
          .translate(x + (letter * 6 + column - 8) * step, 2.28 - row * step, 10.512), p.white, false, false);
      }
    }
  }));

  for (const leg of [4.38, 5.52]) b.box(leg, 0.169, 10.26, 0.11, 0.43, 0.42, p.ink);
  b.box(4.95, 0.59, 10.26, 1.59, 0.14, 0.48, p.orange, true);
  b.box(4.95, 0.73, 10.06, 1.59, 0.41, 0.10, p.orange, true);

  const stopX = 5.77, stopZ = 11.55;
  b.box(stopX, 0.167, stopZ, 0.09, 1.27, 0.09, p.ink);
  b.box(stopX, 1.08, stopZ, 0.50, 0.56, 0.095, p.ink, true);
  b.box(stopX, 1.13, stopZ + 0.055, 0.42, 0.47, 0.026, p.paper);
  b.box(stopX, 1.42, stopZ + 0.073, 0.30, 0.12, 0.026, p.teal);
  for (const y of [1.21, 1.28, 1.35]) b.box(stopX, y, stopZ + 0.074, 0.23, 0.027, 0.022, p.rim);
}

export function buildStation(batch: TownBatch): void {
  buildForecourt(batch);
  buildStationHouse(batch);
  buildShelter(batch);
}
