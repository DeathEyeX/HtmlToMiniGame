import { Group, type Material } from 'three';
import type { AircraftId } from '../../game/flight';
import { aircraft } from '../../game/fleet';
import { PaperGeometry } from './paperGeometry';

type Point = readonly [number, number];
const ink = 0x354957;
const mintWing = [[0,-1.68],[0.37,-0.77],[1.03,0.02],[1.63,0.65],[1.42,1.0],[0.45,0.69],[0.12,1.23],[0,0.96]] as const;
const leafWing = [[0,-1.81],[0.54,-1.33],[1.14,-1.04],[1.76,-0.62],[1.91,-0.15],[1.59,0.30],
  [1.09,0.62],[0.49,0.66],[0.22,0.97],[0.075,1.60],[0,1.42]] as const;
const raceWings = {
  dart: { outline: [[0,-2.18],[0.44,-0.52],[1.28,0.45],[1.18,0.77],[0.52,0.62],[0.37,1.35],[0,1.03]], color: 0xdfad51, fold: 0xab6344 },
  skiff: { outline: [[0,-1.45],[0.69,-1.47],[1.14,-1.01],[1.51,0.63],[1.57,1.12],[0.54,1.02],[0,0.86]], color: 0x76b5c9, fold: 0x456e9b },
  kite: { outline: [[0,-1.47],[0.67,-1.10],[2.04,-0.07],[1.38,0.51],[0.47,0.84],[0.21,1.65],[0,1.21]], color: 0xc798c8, fold: 0x805981 }
} satisfies Record<'dart' | 'skiff' | 'kite', { outline: readonly Point[]; color: number; fold: number }>;

const craftOutlines: readonly (readonly Point[])[] = [
  [[0,-1.7],[0.64,-1.45],[1.4,-0.83],[1.8,0.15],[1.22,0.61],[0.45,0.58],[0.25,1.49],[0,1.3]],
  [[0,-1.9],[0.45,-1.87],[0.83,-0.55],[1.66,-0.32],[1.88,0.39],[1.02,0.61],[0.43,1.31],[0,1.1]],
  [[0,-1.55],[0.57,-1.49],[1.24,-1.01],[1.78,-0.48],[1.72,0.37],[0.87,1.26],[0.21,1.45],[0,1.45]],
  [[0,-1.42],[0.71,-1.17],[1.15,-0.83],[1.83,-1.06],[1.66,0.45],[1.17,0.51],[0.49,1.59],[0,1.42]],
  [[0,-1.64],[0.51,-1.41],[0.59,-0.91],[1.40,-0.76],[1.85,0.12],[1.34,0.76],[0.61,0.71],[0.43,1.42],[0,1.42]],
  [[0,-1.68],[0.48,-1.4],[1.02,-0.92],[1.70,-0.26],[1.32,0.11],[1.44,0.88],[0.65,0.64],[0.12,1.73],[0,1.44]],
  [[0,-1.62],[0.77,-1.46],[1.28,-1.04],[1.38,1.16],[0.98,1.37],[0.32,1.55],[0,1.42]]
];
const pages = [[0xe0a955, 0xac6847], [0x6db9b3, 0x416a7d], [0xcf91a6, 0x88557c], [0xcab86e, 0x7b7947],
  [0xb6a1d0, 0x655e94], [0x82a7d7, 0x426389], [0xdf9779, 0xa1584f]] as const;

export function paperAircraftDesign(id: AircraftId) {
  if (id === 'mint') return { outline: mintWing, color: 0xf2dbb2, fold: 0xbb5d59 };
  if (id === 'leaf') return { outline: leafWing, color: 0xa4c492, fold: 0x4e8980 };
  if (id === 'dart' || id === 'skiff' || id === 'kite') return raceWings[id];
  const index = aircraft[id].design - 5;
  const source = craftOutlines[index % craftOutlines.length];
  const [color, fold] = pages[(Math.floor(index / craftOutlines.length) * 3 + index) % pages.length];
  const wide = 0.86 + (index % 5) * 0.105;
  const long = 0.88 + (Math.floor(index / 5) % 5) * 0.067;
  const outline = source.map(([x, z], j): Point => [x * wide, z * long + (j === 4 ? (index % 3 - 1) * 0.19 : 0)]);
  return { outline, color, fold };
}

function mirror(points: readonly Point[], side: -1 | 1): Point[] {
  return points.map(([x, z]) => [side * x, z]);
}

function stock(p: PaperGeometry, points: readonly Point[], y: number, tone: number) {
  for (let j = 0; j < points.length; j++) {
    const [x, z] = points[j];
    const [u, v] = points[(j + 1) % points.length];
    p.triangle([x, z, 0], [u, v, 0], [u, v, y], tone);
    p.triangle([x, z, 0], [u, v, y], [x, z, y], tone);
  }
}

function makeMintWing(side: -1 | 1, paper: Material) {
  const p = new PaperGeometry();
  const base = mirror(mintWing, side);
  stock(p, base, 0.105, side < 0 ? 0xa2836d : 0x795c55);
  p.shape(base, 0.105, ink, 0, 0.014, 1.025);
  p.face([[0,-1.65,0.24],[side*0.38,-0.77,0.19],[side*1.01,0.015,0.151],[side*1.60,0.65,0.119],
    [side*1.41,0.97,0.117],[side*0.45,0.68,0.168],[side*0.12,1.17,0.18],[0,0.96,0.31]], side < 0 ? 0xffefd0 : 0xe2d7b8);
  p.shape(mirror([[0.24,-0.91],[0.49,-0.60],[1.41,0.56],[1.56,0.68],[1.42,0.89],[0.73,0.62],[0.53,0.39]], side),
    0.191, side < 0 ? 0xc55f58 : 0xaf554f);
  p.shape(mirror([[0.43,-0.64],[0.58,-0.48],[1.44,0.56],[1.48,0.70],[1.34,0.77],[0.68,0.59]], side),
    0.197, side < 0 ? 0xe28b71 : 0xcb7564);
  p.line(side * 0.23, -1.01, side * 1.42, 0.56, 0.055, 0.219, side < 0 ? 0xfff4d7 : 0xf8e6c6);
  p.line(side * 0.51, 0.56, side * 1.28, 0.80, 0.041, 0.22, 0xa97062);
  p.shape(mirror([[0.54,0.18],[0.83,0.27],[0.78,0.55],[0.49,0.45]], side), 0.24, side < 0 ? 0xe2aa67 : 0xbb915d);
  p.line(side * 0.56, 0.25, side * 0.75, 0.34, 0.055, 0.251, 0xffe9b4);
  return p.mesh(paper);
}

function makeLeafWing(side: -1 | 1, paper: Material) {
  const p = new PaperGeometry();
  const base = mirror(leafWing, side);
  stock(p, base, 0.11, side < 0 ? 0x5e8a6e : 0x3c695c);
  p.shape(base, 0.11, 0x285257, 0, 0.012, 1.032);
  p.face([[0,-1.77,0.35],[side*0.55,-1.30,0.238],[side*1.12,-1.00,0.17],[side*1.74,-0.61,0.13],
    [side*1.87,-0.16,0.122],[side*1.56,0.28,0.14],[side*1.08,0.59,0.17],
    [side*0.5,0.64,0.25],[0,1.02,0.35]], side < 0 ? 0xa8c98e : 0x4e9683);
  p.shape(mirror([[0.52,-1.24],[1.15,-0.94],[1.71,-0.61],[1.86,-0.17],[1.56,0.27],[1.03,0.57],
    [1.37,0.17],[1.56,-0.27],[1.44,-0.56],[0.72,-1.02]], side), 0.181, side < 0 ? 0xc4d29a : 0x80b08c);
  p.shape(mirror([[0.02,0.42],[0.50,0.62],[0.23,1.01],[0.09,1.58],[0,1.42]], side), 0.26,
    side < 0 ? 0xe9b87e : 0xc98766);
  for (const [from, to, far] of [[-0.68,-1.1,0.86], [-0.31,-0.74,1.40], [0.09,-0.29,1.67], [0.40,0.14,1.42], [0.64,0.41,1.02]]) {
    p.line(side * 0.065, from, side * far, to, 0.045, 0.37, side < 0 ? 0x648b6b : 0xb9cfa3);
    p.line(side * far * 0.62, to + 0.116, side * far * 0.86, to + 0.233, 0.027, 0.372, 0xe3d6a2);
  }
  p.disk(side * 1.43, -0.54, 0.075, 0.38, 0xf3e2a6, 7);
  return p.mesh(paper);
}

export function createPaperAircraft(id: AircraftId, paper: Material, shaded: Material) {
  const mint = id === 'mint';
  const body = new Group();
  const core = new PaperGeometry();
  const nose = mint ? -1.70 : -1.85;
  const ridge = mint ? 0.52 : 0.59;
  const tail = mint ? 1.23 : 1.58;
  const crease = mint ? 0x537a78 : 0x346d67;
  core.face([[0,nose,0.23],[-0.24,0.35,0.29],[-0.11,tail,0.20],[0,0.81,ridge]], mint ? 0xa7b8a2 : 0xe2d39b);
  core.face([[0,nose,0.23],[0.25,0.3,0.24],[0.12,tail,0.24],[0,0.81,ridge]], crease);
  core.triangle([0,nose,0.23],[0,0.81,ridge],[-0.069,0.89,0.41], mint ? 0xfff4d8 : 0xffe6ab);
  core.shape([[-0.07,0.68],[0.055,0.58],[0.104,1.20],[-0.1,1.18]], 0.49, mint ? 0x577c74 : 0xebba79);
  if (!mint) {
    core.line(-0.12, 0.33, 0.10, 0.39, 0.084, 0.61, 0xf0bf80);
    core.line(-0.10, 0.43, 0.10, 0.49, 0.069, 0.60, 0xe0aa72);
  }
  if (aircraft[id].design >= 5) {
    const { color, fold } = paperAircraftDesign(id);
    const theme = aircraft[id].design % 7;
    if (theme === 0 || theme === 3) {
      core.disk(0, -0.28, 0.58, 0.43, fold, 11);
      core.disk(0, -0.28, 0.44, 0.49, color, 11);
      core.disk(0.12, -0.31, 0.23, 0.53, 0xffe7b5, 9);
    } else if (theme === 1 || theme === 5) {
      core.rect(-0.39, -0.57, 0.78, 0.83, 0.44, fold);
      core.rect(-0.32, -0.54, 0.64, 0.67, 0.50, color);
      core.line(-0.30, -0.46, 0.0, -0.23, 0.08, 0.54, 0xffe7b5);
      core.line(0.0, -0.23, 0.30, -0.46, 0.08, 0.54, 0xffe7b5);
    } else {
      for (const side of [-1, 1]) {
        core.disk(side * 0.42, 0.58, 0.23, 0.42, fold, 8);
        core.disk(side * 0.42, 0.56, 0.12, 0.46, 0xffd9a1, 7);
      }
      core.disk(0, -0.51, 0.2, 0.47, color, 8);
    }
  }
  const design = paperAircraftDesign(id);
  const makeWing = id !== 'mint' && id !== 'leaf' ? (side: -1 | 1) => {
    const p = new PaperGeometry();
    const shape = mirror(design.outline, side);
    stock(p, shape, 0.14, design.fold);
    p.shape(shape, 0.14, ink, 0, 0, 1.025);
    p.shape(shape, 0.18, design.color);
    p.shape(mirror([[0.14,-1.12],[0.42,-0.43],[0.70,0.4],[0.23,0.70]], side), 0.19, design.fold);
    p.line(side * 0.16, -0.94, side * 0.68, 0.49, 0.055, 0.21, 0xffebc7);
    const motif = aircraft[id].design % 4;
    if (motif === 0) p.disk(side * 0.68, -0.22, 0.16, 0.23, 0xffe7a1, 8);
    if (motif === 1) p.line(side * 0.33, -0.54, side * 0.61, 0.60, 0.14, 0.235, 0xf0d4b2);
    if (motif === 2) p.shape(mirror([[0.40,-0.12],[0.83,-0.20],[0.78,0.46],[0.44,0.33]], side), 0.22, 0xfdecbd);
    if (motif === 3) p.rect(side * 0.48 - 0.11, -0.46, 0.22, 0.51, 0.22, 0x393f61);
    return p.mesh(paper);
  } : mint ? makeMintWing : makeLeafWing;
  const leftWing = makeWing(-1, paper);
  const rightWing = makeWing(1, paper);
  body.add(leftWing, rightWing, core.mesh(paper));

  // 触地阴影沿用同一翼形，倒影使用实际的机体和折翼姿态。
  const silhouette = new PaperGeometry();
  const outline = design.outline;
  silhouette.shape(mirror(outline, -1), 0, 0xffffff);
  silhouette.shape(mirror(outline, 1), 0, 0xffffff);
  return {
    body,
    shadow: silhouette.mesh(shaded),
    flex(amount: number) {
      leftWing.rotation.z = amount;
      rightWing.rotation.z = -amount;
    }
  };
}
