import { palette as p, stages } from '../content';
import type { TownBatch } from './batch';
import { diner, house, roadsideSign, store } from './buildings';
import { bench, cactus, car, fountain, lamp, palm, scrub, waterTower } from './props';
import { buildStation } from './station';

const roadZ = 2.55;
const roadD = 3.6;
const crossX = 8.3;
const crossW = 3.35;

function dots(b: TownBatch, x: number, z: number, width: number, depth: number, y = 0.021) {
  // Smaller dots towards the edge give the flat sand a printed shade transition.
  for (let row = 0; row < depth; row++) {
    for (let column = 0; column < width; column++) {
      const radius = 0.13 * (1 - row / (depth + 1)) * (1 - column / (width + 2));
      b.disc(x + column * 0.34 + (row % 2) * 0.12, y, z - row * 0.32, radius, radius, p.curb, 8);
    }
  }
}

export function buildTerrain(b: TownBatch, stage: number) {
  const [west, east, north, south] = stages[stage].bounds;
  const w = east - west;
  const d = south - north;
  const midX = (east + west) / 2;
  const midZ = (south + north) / 2;
  b.box(midX, -0.88, midZ, w + 0.27, 0.24, d + 0.27, p.ink, true);
  b.box(midX, -0.64, midZ, w, 0.64, d, p.sand, true);
  b.box(midX, -0.59, midZ, w + 0.03, 0.14, d + 0.03, p.rim);

  b.box(midX, 0.003, roadZ, w, 0.035, roadD, p.road);
  for (const side of [-1, 1]) {
    const curbZ = roadZ + side * (roadD / 2 + 0.13);
    const leftEdge = stage ? crossX - crossW / 2 : east;
    b.box((west + leftEdge) / 2, 0.006, curbZ, leftEdge - west, 0.13, 0.26, p.curb, true);
    const rightEdge = crossX + crossW / 2;
    if (stage) b.box((rightEdge + east) / 2, 0.006, curbZ, east - rightEdge, 0.13, 0.26, p.curb, true);
  }
  for (let x = Math.ceil(west / 1.55) * 1.55; x < east - 0.6; x += 1.55) {
    if (!stage || Math.abs(x - crossX) > 3.1) b.box(x, 0.042, roadZ, 0.75, 0.012, 0.085, p.yellow);
  }
  if (stage) {
    const northEnd = roadZ - roadD / 2;
    const southStart = roadZ + roadD / 2;
    b.box(crossX, 0.003, (north + northEnd) / 2, crossW, 0.035, northEnd - north, p.road);
    b.box(crossX, 0.003, (southStart + south) / 2, crossW, 0.035, south - southStart, p.road);
    for (let z = Math.ceil(north / 1.6) * 1.6 + 0.35; z < south - 0.4; z += 1.6) {
      if (Math.abs(z - roadZ) > 3.0) b.box(crossX, 0.043, z, 0.08, 0.012, 0.74, p.yellow);
    }
    for (let i = 0; i < 6; i++) {
      b.box(crossX - 2.04, 0.043, roadZ - 1.25 + i * 0.50, 0.53, 0.014, 0.25, p.paper);
      b.box(crossX - 1.20 + i * 0.48, 0.043, southStart + 0.43, 0.24, 0.014, 0.56, p.paper);
    }
  }
  dots(b, west + 0.32, south - 0.23, 19 + 5 * stage, 6 + stage);
  dots(b, east - 2.65, north + 2.15, 7, 6);
}

export function buildCorner(b: TownBatch) {
  diner(b);
  roadsideSign(b);
  palm(b, 4.2, -3.0, 4.8);
  palm(b, 5.9, -4.0, 3.5);
  lamp(b, -6.2, 0.31);
  bench(b, -4.66, 5.24, p.teal);
  car(b, -1.75, 3.52, p.yellow);
  for (let i = 0; i < 4; i++) {
    b.box(-4.95 + i * 1.47, 0.021, -0.09, 1.19, 0.03, 0.31, p.paper);
  }
  scrub(b, 5.83, 5.42, 0.43);
}

export function buildBlock(b: TownBatch) {
  store(b, -7.3, -7.72, 4.5, 3.14, 3.65, p.orange, p.teal, 'MART');
  store(b, -2.15, -8.1, 4.27, 3.13, 4.38, p.brick, p.paper, 'MOTEL');
  store(b, 3.35, -7.85, 4.96, 3.10, 3.0, p.blue, p.orange, 'AUTO');
  house(b, -7.95, 7.45, p.blue, p.red);
  palm(b, -10.41, -4.99, 4.9);
  palm(b, 5.85, -7.13, 5.43);
  lamp(b, 6.22, -0.31);
  lamp(b, 10.45, 5.27);
  car(b, 3.18, 1.63, p.red, true);
  b.box(-4.17, 0.021, 4.83, 7.4, 0.054, 0.18, p.paper);
  for (let i = 0; i < 7; i++) b.box(-7.52 + i * 1.05, 0.06, 4.83, 0.028, 0.018, 0.18, p.brick);
  scrub(b, 11.11, 8.81, 0.56);
}

function fillingStation(b: TownBatch) {
  const x = 13.63, z = -3.49;
  b.box(x, 0.021, z, 5.26, 0.087, 3.15, p.paper, true);
  b.box(x, 0.11, z, 3.72, 0.16, 1.18, p.curb, true);
  for (const side of [-1, 1]) {
    b.box(x + side * 1.72, 0.26, z, 0.14, 2.49, 0.17, p.ink);
    b.box(x + side * 0.73, 0.26, z, 0.48, 0.94, 0.41, p.red, true);
    b.box(x + side * 0.73, 0.79, z + 0.223, 0.34, 0.26, 0.052, p.ink);
    b.box(x + side * 0.73, 0.87, z + 0.253, 0.21, 0.12, 0.018, p.glass);
  }
  b.box(x, 2.71, z, 4.86, 0.16, 2.28, p.ink, true);
  b.box(x, 2.86, z, 4.84, 0.26, 2.26, p.red, true);
  b.box(x, 3.116, z, 4.49, 0.065, 1.99, p.white);
}

export function buildTown(b: TownBatch) {
  waterTower(b, -13.68, -10.65);
  house(b, -13.16, -4.27, p.jade, p.orange);
  store(b, 13.62, -6.70, 4.32, 3.14, 3.49, p.yellow, p.red, 'GAS');
  fillingStation(b);
  house(b, 14.53, -11.3, p.paper, p.teal);
  const plazaX = 13.64, plazaZ = 8.5;
  b.box(plazaX, 0.025, plazaZ, 6.6, 0.14, 6.05, p.paper, true);
  b.box(plazaX, 0.169, plazaZ, 5.99, 0.019, 5.43, p.curb);
  for (const side of [-1, 1]) {
    b.box(plazaX + side * 2.5, 0.19, plazaZ, 0.75, 0.065, 3.66, p.sand);
    b.box(plazaX, 0.19, plazaZ + side * 2.35, 3.9, 0.061, 0.69, p.sand);
    bench(b, plazaX + side * 1.64, plazaZ + 1.8, p.teal);
    for (let i = -2; i <= 2; i++) {
      b.box(plazaX + side * 2.82, 0.224, plazaZ + i * 0.66, 0.27, 0.023, 0.32, p.brick);
    }
  }
  fountain(b, plazaX, plazaZ);
  palm(b, 15.82, 6.13, 4.1);
  palm(b, 10.95, 10.97, 3.3);
  lamp(b, 16.7, 10.56);
  lamp(b, -12.32, 0.39);
  car(b, -12.37, 1.63, p.jade, true);
  car(b, 13.58, 3.51, p.orange);
  b.box(-2.6, 0.016, 8.7, 5.55, 0.077, 2.73, p.curb, true);
  for (let i = 0; i < 8; i++) {
    b.box(-5.00 + i * 0.69, 0.094, 8.7, 0.59, 0.042, 2.44, p.sand);
  }
  bench(b, -2.52, 8.04, p.red);
  cactus(b, -4.67, 8.45, 1.18);
  cactus(b, -0.73, 8.83, 1.56);
  cactus(b, -12.24, 11.25, 1.12);
  scrub(b, -15.12, 8.92, 0.88);
  scrub(b, -13.51, 11.13, 0.54);
  scrub(b, 16.11, -3.06, 0.72);
  scrub(b, -1.17, -11.99, 0.68);
  dots(b, -16.35, 10.8, 6, 9);
  dots(b, -7.9, -10.48, 12, 8);
  buildStation(b);
}
