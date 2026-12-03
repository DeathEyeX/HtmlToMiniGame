import { CylinderGeometry, Path, type Group } from 'three';
import { palette as p } from '../content';
import type { TownBatch } from './batch';
import { lettering, store } from './buildings';
import { bench, cactus, lamp, scrub } from './props';

function createBusRoute() {
  const west = 11.45, east = 23.05, north = 14.45, south = 18.90, radius = 2;
  const route = new Path();
  // Both ends meet on the straight at the loading bay so the bus can stop without turning.
  route.moveTo(18.4, north)
    .lineTo(east - radius, north).quadraticCurveTo(east, north, east, north + radius)
    .lineTo(east, south - radius).quadraticCurveTo(east, south, east - radius, south)
    .lineTo(west + radius, south).quadraticCurveTo(west, south, west, south - radius)
    .lineTo(west, north + radius).quadraticCurveTo(west, north, west + radius, north)
    .lineTo(18.4, north);
  return route;
}

const busRoute = createBusRoute();
const asphaltHeight = 0.068;
const halfLane = 1.31;
const stopTime = 1.5;
const driveTime = busRoute.getLength() / 4.1;
type Point = [number, number];

function acrossRoute(progress: number, offset: number): Point {
  const center = busRoute.getPoint(progress);
  const tangent = busRoute.getTangent(progress);
  return [center.x - tangent.y * offset, center.y + tangent.x * offset];
}

function laneStrip(b: TownBatch, start: number, end: number, halfWidth: number, y: number, color: number) {
  b.ground([acrossRoute(start, -halfWidth), acrossRoute(end, -halfWidth),
    acrossRoute(end, halfWidth), acrossRoute(start, halfWidth)], y, color);
}

function buildTrailhead(b: TownBatch) {
  // The low shelter balances the foreground depot and leaves the original diner visible.
  b.ground([[-4.95, 10.06], [-3.78, 10.06], [-5.38, 12.22], [-10.8, 13.08], [-11.17, 14.45],
    [-12.4, 14.45], [-11.81, 12.04], [-6.0, 11.12]], 0.04, p.paper);
  b.ground([[-16.35, 15.08], [-15.46, 14.32], [-9.46, 14.32], [-8.59, 15.24], [-8.59, 17.79],
    [-9.44, 18.56], [-15.46, 18.56], [-16.35, 17.69]], 0.046, p.rim);
  b.ground([[-16.15, 15.17], [-15.37, 14.50], [-9.54, 14.50], [-8.79, 15.30], [-8.79, 17.68],
    [-9.52, 18.37], [-15.37, 18.37], [-16.15, 17.6]], 0.078, p.paper);
  const x = -12.8, z = 16.13;
  b.ground([[-14.55, 16.97], [-11.17, 16.97], [-10.56, 16.16], [-10.56, 15.16], [-13.81, 15.16]], 0.106, p.curb);
  for (const side of [-1, 1]) {
    for (const depth of [-1, 1]) b.box(x + side * 1.68, 0.08, z + depth * 0.66, 0.13, 2.12, 0.13, p.ink);
  }
  b.box(x, 2.12, z, 3.96, 0.23, 1.74, p.ink, true);
  for (let i = 0; i < 6; i++) {
    b.box(x - 1.63 + i * 0.65, 2.35, z, 0.64, 0.18, 1.72, i % 2 ? p.paper : p.red);
  }
  bench(b, x, z + 0.23, p.teal);
  cactus(b, -15.43, 17.37, 0.76);
  cactus(b, -9.75, 17.42, 0.63);
  for (let i = 0; i < 5; i++) b.box(-14.47 + i * 0.76, 0.092, 17.79, 0.045, 0.017, 1.0, p.curb);
}

function buildDepot(b: TownBatch) {
  const x = 21.03, z = 9.25, front = 10.85;
  b.shadow(x, z, 4.61, 3.2);
  b.box(x, 0.12, z, 4.61, 3.0, 3.2, p.brick, true);
  b.box(x, 3.12, z, 4.95, 0.17, 3.46, p.ink, true);
  b.box(x, 3.29, z, 4.88, 0.20, 3.43, p.teal, true);
  b.box(22.24, 3.49, 8.45, 0.62, 0.41, 0.57, p.brick, true);
  b.box(22.24, 3.90, 8.45, 0.71, 0.11, 0.66, p.paper);
  // Put the lettering on the roof fascia so the canopy cannot hide it in the overhead view.
  b.box(x, 3.08, front + 0.19, 3.94, 0.54, 0.15, p.ink, true);
  b.box(x, 3.15, front + 0.30, 3.74, 0.40, 0.06, p.paper);
  lettering(b, 'DEPOT', x, 3.19, front + 0.35, 0.043, p.ink);

  const shutterX = x - 0.76;
  b.box(shutterX, 0.17, front + 0.036, 2.83, 2.34, 0.13, p.ink, true);
  b.box(shutterX, 0.25, front + 0.122, 2.62, 2.11, 0.052, p.teal);
  for (let row = 0; row < 7; row++) b.box(shutterX, 0.40 + row * 0.27, front + 0.17, 2.59, 0.055, 0.018, p.jade);
  b.box(shutterX, 0.27, front + 0.16, 2.61, 0.16, 0.08, p.yellow);
  const doorX = x + 1.34;
  b.box(doorX, 0.15, front + 0.05, 1.04, 2.08, 0.13, p.paper, true);
  b.box(doorX, 0.23, front + 0.135, 0.81, 1.82, 0.05, p.ink);
  b.box(doorX, 0.86, front + 0.186, 0.65, 1.02, 0.04, p.glass);
  b.box(doorX, 0.3, front + 0.186, 0.65, 0.47, 0.04, p.teal);
  b.box(doorX + 0.23, 0.91, front + 0.235, 0.09, 0.12, 0.06, p.yellow);
  b.box(x + 2.33, 1.44, 9.16, 0.09, 0.82, 1.4, p.ink);
  b.box(x + 2.404, 1.55, 9.16, 0.065, 0.6, 1.17, p.glass);
  b.box(x + 2.449, 1.56, 9.16, 0.048, 0.59, 0.092, p.ink);
}

function buildWaitingArea(b: TownBatch) {
  const x = 18.30, z = 12.02;
  b.ground([[17.16, 12.51], [19.51, 12.51], [19.87, 12.15], [19.87, 11.50], [17.32, 11.50]], 0.182, p.curb);
  for (const dx of [-1.02, 1.02]) {
    b.box(x + dx, 0.154, z - 0.27, 0.093, 1.89, 0.12, p.ink);
    b.box(x + dx, 0.154, z + 0.34, 0.09, 1.76, 0.12, p.ink);
  }
  b.box(x, 1.92, z, 2.37, 0.14, 1.0, p.ink, true);
  b.box(x, 2.06, z, 2.32, 0.18, 0.98, p.teal, true);
  b.box(x, 2.24, z - 0.055, 2.16, 0.06, 0.80, p.jade);
  bench(b, x, z, p.red);

  const stopX = 17.05, stopZ = 12.78;
  b.box(stopX, 0.1, stopZ, 0.12, 1.95, 0.12, p.ink);
  b.box(stopX, 1.64, stopZ, 0.56, 0.62, 0.10, p.ink, true);
  b.box(stopX, 1.69, stopZ + 0.075, 0.47, 0.52, 0.045, p.yellow);
  b.box(stopX, 1.81, stopZ + 0.12, 0.31, 0.25, 0.026, p.ink);
  b.box(stopX, 1.93, stopZ + 0.15, 0.235, 0.09, 0.022, p.paper);
  for (const dx of [-0.095, 0.095]) b.box(stopX + dx, 1.835, stopZ + 0.15, 0.055, 0.052, 0.025, p.paper);
  // Contrasting curb tiles mark the boarding edge on the same platform as the shelter.
  for (let i = 0; i < 9; i++) b.box(17.82 + i * 0.43, 0.154, 12.93, 0.25, 0.024, 0.18, p.yellow);
}

export function buildDistrict(b: TownBatch) {
  // The entrance meets the existing cross street at its eastern edge, x = 9.975.
  b.ground([[9.975, 15.50], [12.10, 15.55], [12.10, 17.74], [9.975, 17.82]], 0.052, p.road);
  for (let i = 0; i < 76; i++) {
    laneStrip(b, i / 76, (i + 1) / 76, halfLane + 0.14, 0.043, p.curb);
    laneStrip(b, i / 76, (i + 1) / 76, halfLane, asphaltHeight, p.road);
  }
  // The gold marks identify the stop, leaving the return lane clear.
  b.box(18.4, 0.092, 13.45, 4.28, 0.026, 0.09, p.yellow);
  for (const x of [16.35, 20.45]) b.box(x, 0.092, 13.75, 0.09, 0.026, 0.69, p.yellow);
  for (let i = 0; i < 5; i++) {
    b.box(21.4 + i * 0.37, 0.095, 14.75, 0.15, 0.018, 0.90, p.paper);
  }
  b.box(20.25, 0.012, 12.02, 6.37, 0.087, 2.17, p.curb, true);
  b.box(20.25, 0.099, 12.02, 6.06, 0.055, 1.93, p.paper);
  for (let i = 0; i < 7; i++) {
    b.box(17.62 + i * 0.85, 0.154, 12.02, 0.042, 0.024, 1.92, p.curb);
  }
  buildDepot(b);
  buildWaitingArea(b);
  lamp(b, 23.42, 12.37);
  b.box(17.43, 0.023, 11.41, 1.01, 0.074, 0.96, p.paper);
  b.box(16.97, 0.023, 11.07, 0.6, 0.074, 0.31, p.paper);

  b.box(17.4, 0.025, 16.68, 6.65, 0.10, 1.18, p.rim, true);
  b.box(17.4, 0.125, 16.68, 6.45, 0.055, 0.97, p.sand);
  for (const x of [14.75, 16.73, 19.95]) cactus(b, x, 16.65, 0.65);
  lamp(b, 18.74, 16.68);
  cactus(b, 24.67, 17.26, 1.08);
  scrub(b, 25.02, 19.84, 0.33);

  store(b, -18.75, -5.48, 3.32, 2.79, 2.56, p.orange, p.blue, 'MART');
  buildTrailhead(b);
  cactus(b, -19.67, 6.35, 1.32);
  cactus(b, -19.58, -11.69, 1.08);
  scrub(b, -18.73, 13.92, 0.69);
  scrub(b, -8.47, -14.57, 0.69);
  scrub(b, 1.18, 17.85, 0.81);
  for (const z of [15.45, 18.15]) cactus(b, -2.45, z, 0.89);
}

export function buildBus(b: TownBatch) {
  b.disc(0, 0.019, 0, 2.07, 0.87, 0x394650);
  b.box(0, 0.31, 0, 3.76, 0.61, 1.42, p.red, true);
  b.box(0, 0.91, 0, 3.66, 0.76, 1.41, p.ink, true);
  b.box(-0.04, 1.65, 0, 3.77, 0.16, 1.47, p.paper, true);
  b.box(-0.13, 1.81, 0, 1.38, 0.07, 0.92, p.white);
  for (const side of [-1, 1]) {
    for (const x of [-1.37, -0.55, 0.29, 1.13]) {
      b.box(x, 1.04, side * 0.717, 0.66, 0.49, 0.055, p.glass);
    }
    b.box(0, 0.74, side * 0.724, 3.67, 0.13, 0.051, p.paper);
    b.box(1.82, 0.45, side * 0.45, 0.16, 0.20, 0.23, p.yellow);
    b.box(-1.85, 0.48, side * 0.51, 0.14, 0.18, 0.17, p.orange);
    for (const x of [-1.17, 1.18]) {
      b.add(new CylinderGeometry(0.32, 0.32, 0.21, 12).rotateX(Math.PI / 2)
        .translate(x, 0.325, side * 0.68), p.ink, false);
      b.add(new CylinderGeometry(0.158, 0.158, 0.072, 10).rotateX(Math.PI / 2)
        .translate(x, 0.325, side * 0.79), p.paper, false);
    }
  }
  b.box(1.834, 1.01, 0, 0.06, 0.53, 1.14, p.glass);
  b.box(1.883, 1.016, 0, 0.041, 0.52, 0.08, p.ink);
  b.box(-1.84, 1.10, 0, 0.071, 0.35, 0.92, p.glass);
  for (const end of [-1, 1]) b.box(end * 1.86, 0.26, 0, 0.17, 0.15, 1.40, p.paper);
}

export function createBusService(bus: Group) {
  let elapsed = 0;

  function placeBus() {
    const progress = Math.max(0, (elapsed - stopTime) / driveTime);
    // Ease the departure and return to the bay while maintaining forward travel around the loop.
    const distance = progress - Math.sin(2 * Math.PI * progress) / (2 * Math.PI);
    const position = busRoute.getPoint(distance);
    const heading = busRoute.getTangent(distance);
    bus.position.set(position.x, asphaltHeight, position.y);
    bus.rotation.y = -Math.atan2(heading.y, heading.x);
  }

  placeBus();
  return {
    reset() {
      elapsed = 0;
      placeBus();
    },
    update(delta: number) {
      elapsed = (elapsed + delta) % (stopTime + driveTime);
      placeBus();
    }
  };
}
