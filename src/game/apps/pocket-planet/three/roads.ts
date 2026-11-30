import { CatmullRomCurve3, Color, Group, Vector3 } from 'three';
import { ColoredGeometry, ground, smooth, surface, type MapPoint } from './landscape';
import { Parts } from './parts';

type Road = { points: MapPoint[]; halfWidth: number; boulevard?: true };
const roads: Road[] = [
  { halfWidth: 0.22, boulevard: true, points: [
    [-6.12, -1.70], [-4.70, -1.80], [-3.20, -1.66], [-1.70, -1.38], [-0.32, -1.53],
    [1.06, -1.75], [2.60, -1.65], [3.92, -1.48], [5.30, -1.16], [6.25, -0.35],
  ] },
  { halfWidth: 0.16, points: [[-4.70, -1.80], [-4.55, -2.94], [-3.70, -3.60], [-2.65, -3.39], [-1.70, -2.91], [-1.70, -1.38]] },
  { halfWidth: 0.15, points: [[-3.20, -1.66], [-3.03, -2.44], [-2.65, -3.39]] },
  { halfWidth: 0.17, points: [
    [-6.12, -1.70], [-6.12, -0.62], [-5.64, 0.24], [-4.78, 0.63], [-3.35, 0.44],
    [-1.90, 0.43], [-0.35, 0.43], [0.94, 0.60], [1.65, 0.90],
  ] },
  { halfWidth: 0.15, points: [[-1.70, -1.38], [-1.76, -0.64], [-1.90, 0.43]] },
  { halfWidth: 0.14, points: [
    [-4.78, 0.63], [-4.42, 1.38], [-3.73, 2.51], [-2.49, 3.05], [-1.05, 3.17],
    [0.38, 2.93], [1.34, 2.09], [1.65, 0.90],
  ] },
  { halfWidth: 0.15, points: [[-4.42, 1.38], [-3.20, 1.65], [-0.42, 1.72], [1.34, 2.09]] },
  { halfWidth: 0.14, points: [[-3.35, 0.44], [-3.20, 1.65], [-2.49, 3.05]] },
  { halfWidth: 0.14, points: [[-0.35, 0.43], [-0.42, 1.72], [-1.05, 3.17]] },
  { halfWidth: 0.16, points: [[3.92, -1.48], [4.07, -2.61], [4.82, -3.42], [5.73, -2.64], [6.20, -1.62], [6.25, -0.35]] },
  { halfWidth: 0.15, points: [[5.30, -1.16], [5.17, -0.13], [4.70, 0.76], [3.90, 1.12], [3.22, 1.55], [2.69, 1.44], [1.65, 0.90]] },
  { halfWidth: 0.13, points: [[4.70, 0.76], [5.54, 1.45], [5.82, 2.10], [5.22, 2.75]] },
  { halfWidth: 0.12, points: [[-3.73, 2.51], [-3.46, 3.20], [-2.92, 3.65], [-1.89, 3.70], [-1.05, 3.17]] },
  { halfWidth: 0.13, points: [[-1.70, -2.91], [-0.82, -3.15], [0.10, -3.48], [0.78, -3.24], [1.03, -2.64], [1.06, -1.75]] },
];

const asphalt = new Color('#3c5061');
const curb = new Color('#d4ccb1');
const paint = new Color('#ffe3a0');
const crossing = new Color('#fff2d0');

const junctions = roads.flatMap(({ points }, roadIndex) => points.filter(([u, v]) =>
  roads.slice(0, roadIndex).some((road) => road.points.some(([x, z]) => x === u && z === v)),
));

function curveFor({ points }: Road): CatmullRomCurve3 {
  return new CatmullRomCurve3(points.map(([u, v]) => new Vector3(u, 0, v)));
}

const roadCurves = roads.map(curveFor);
const roadSamples = roadCurves.map((road) => road.getSpacedPoints(Math.ceil(road.getLength() * 6)));
const boulevard = roadCurves[0];

export function distanceToRoad(u: number, v: number): number {
  let distance = Infinity;
  for (const road of roadSamples) {
    for (const point of road) distance = Math.min(distance, Math.hypot(u - point.x, v - point.z));
  }
  return distance;
}

function bridgeHeight(u: number): number {
  return 0.14 + 0.60 * (1 - smooth(0.58, 1.56, Math.abs(u - 2.49)));
}

function heightFor(u: number, v: number, elevated: boolean): number {
  const base = ground(u, v) + 0.038;
  return elevated && u > 0.94 && u < 4.05 ? Math.max(base, bridgeHeight(u)) : base;
}

function sample(curve: CatmullRomCurve3, t: number, offset: number): MapPoint {
  const point = curve.getPointAt(t);
  const tangent = curve.getTangentAt(t);
  return [point.x - tangent.z * offset, point.z + tangent.x * offset];
}

function roadPoint(curve: CatmullRomCurve3, t: number, offset: number, height: number, elevated: boolean): Vector3 {
  const [u, v] = sample(curve, t, offset);
  return surface(u, v, heightFor(u, v, elevated) + height);
}

function strip(
  shape: ColoredGeometry, curve: CatmullRomCurve3, from: number, to: number,
  min: number, max: number, lift: number, color: Color, elevated: boolean,
): void {
  const pieces = Math.max(1, Math.ceil((to - from) * curve.getLength() / 0.09));
  for (let i = 0; i < pieces; i++) {
    const t = from + (to - from) * i / pieces;
    const next = from + (to - from) * (i + 1) / pieces;
    const a = roadPoint(curve, t, min, lift, elevated);
    const b = roadPoint(curve, next, min, lift, elevated);
    const c = roadPoint(curve, t, max, lift, elevated);
    const d = roadPoint(curve, next, max, lift, elevated);
    shape.triangle(a, b, c, color);
    shape.triangle(b, d, c, color);
  }
}

function addCrossing(shape: ColoredGeometry, curve: CatmullRomCurve3, at: number, width: number): void {
  const length = curve.getLength();
  for (let offset = -width + 0.04; offset < width - 0.022; offset += 0.066) {
    strip(shape, curve, at - 0.09 / length, at + 0.09 / length, offset, offset + 0.032, 0.023, crossing, curve === boulevard);
  }
}

function addVehicle(parts: Parts, curve: CatmullRomCurve3, t: number, direction: number, color: string): void {
  const [u, v] = sample(curve, t, direction * 0.11);
  const tangent = curve.getTangentAt(t);
  const heading = Math.atan2(tangent.z, tangent.x) + (direction < 0 ? Math.PI : 0);
  const h = heightFor(u, v, curve === boulevard) + 0.033;
  parts.put('box', u, v, h + 0.048, 0.235, 0.085, 0.13, color, heading);
  parts.put('box', u, v, h + 0.101, 0.112, 0.057, 0.108, '#d5f3f5', heading);
  parts.put('box', u, v, h + 0.131, 0.11, 0.017, 0.11, color, heading);
}

function addBridge(parts: Parts): void {
  const supportColor = '#9c5848';
  const railColor = '#eb6b4e';
  const archColor = '#f38a59';
  // Ramps meet the boulevard at both banks. The supports stop below the driving deck.
  const start = 0.59;
  const end = 0.78;
  for (const side of [-0.27, 0.27]) {
    for (let index = 0; index < 16; index++) {
      const from = start + (end - start) * index / 16;
      const to = start + (end - start) * (index + 1) / 16;
      const archFrom = 0.12 + 0.63 * Math.sin(Math.PI * index / 16);
      const archTo = 0.12 + 0.63 * Math.sin(Math.PI * (index + 1) / 16);
      parts.beam(roadPoint(boulevard, from, side, -0.037, true), roadPoint(boulevard, to, side, -0.037, true), 0.14, supportColor);
      parts.beam(roadPoint(boulevard, from, side, 0.12, true), roadPoint(boulevard, to, side, 0.12, true), 0.045, railColor);
      parts.beam(roadPoint(boulevard, from, side, archFrom, true), roadPoint(boulevard, to, side, archTo, true), 0.079, archColor);
      if (index % 2 === 0) {
        parts.beam(roadPoint(boulevard, from, side, 0.04, true), roadPoint(boulevard, from, side, archFrom, true), 0.035, railColor);
      }
    }
  }
  for (const t of [0.631, 0.731]) {
    const [u, v] = sample(boulevard, t, 0);
    const base = Math.min(-0.07, ground(u, v) - 0.03);
    const deck = heightFor(u, v, true);
    parts.put('box', u, v, (base + deck) / 2 - 0.042, 0.19, deck - base - 0.084, 0.46, '#af7762');
    parts.put('box', u, v, deck - 0.12, 0.24, 0.13, 0.62, '#f6cb9f');
  }
}

export function addRoads(world: Group, parts: Parts): void {
  const pavement = new ColoredGeometry();
  for (const [index, road] of roads.entries()) {
    const curve = roadCurves[index];
    const width = road.halfWidth;
    const length = curve.getLength();
    const elevated = road.boulevard === true;
    strip(pavement, curve, 0, 1, -width - 0.055, width + 0.055, index * 0.0002, curb, elevated);
    strip(pavement, curve, 0, 1, -width, width, 0.014 + index * 0.0002, asphalt, elevated);
    if (index < 4 || index === 6 || index === 9 || index === 10) {
      for (let distance = 0.25; distance < length - 0.25; distance += elevated ? 0.46 : 0.62) {
        const t = distance / length;
        const point = curve.getPointAt(t);
        if (junctions.some(([u, v]) => Math.hypot(u - point.x, v - point.z) < 0.39)) continue;
        strip(pavement, curve, t, t + 0.20 / length, -0.020, 0.020, 0.022, paint, elevated);
      }
    }
  }
  for (const [u, v] of junctions) {
    const radius = 0.30;
    const center = surface(u, v, ground(u, v) + 0.055);
    for (let index = 0; index < 16; index++) {
      const a = index * Math.PI / 8;
      const b = (index + 1) * Math.PI / 8;
      const edge = (angle: number) => {
        const x = u + Math.cos(angle) * radius;
        const z = v + Math.sin(angle) * radius;
        return surface(x, z, ground(x, z) + 0.055);
      };
      pavement.triangle(center, edge(a), edge(b), asphalt);
    }
  }
  for (const [roadIndex, t] of [[0, 0.225], [0, 0.406], [0, 0.493], [0, 0.856], [3, 0.425], [6, 0.84], [9, 0.26]]) {
    addCrossing(pavement, roadCurves[roadIndex], t, roads[roadIndex].halfWidth);
  }
  for (const [roadIndex, t, side, color] of [
    [0, 0.13, 1, '#f19955'], [0, 0.38, -1, '#fff0ae'], [0, 0.69, 1, '#7ad7cd'],
    [0, 0.84, -1, '#f9e3b7'], [1, 0.41, 1, '#67bce4'], [3, 0.65, -1, '#e48666'],
    [6, 0.38, -1, '#edb75a'], [9, 0.48, -1, '#f19170'], [10, 0.27, 1, '#f6dc95'],
  ] as const) addVehicle(parts, roadCurves[roadIndex], t, side, color);
  addBridge(parts);
  world.add(pavement.mesh('Connected boulevard, branching streets and painted intersections'));
}
