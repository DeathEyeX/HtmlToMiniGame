import { Group, type Material } from 'three';
import type { AircraftId } from '../../game/flight';
import { PaperGeometry } from './paperGeometry';

type Point = readonly [number, number];
const ink = 0x354957;
const mintWing = [[0,-1.68],[0.37,-0.77],[1.03,0.02],[1.63,0.65],[1.42,1.0],[0.45,0.69],[0.12,1.23],[0,0.96]] as const;
const leafWing = [[0,-1.81],[0.54,-1.33],[1.14,-1.04],[1.76,-0.62],[1.91,-0.15],[1.59,0.30],
  [1.09,0.62],[0.49,0.66],[0.22,0.97],[0.075,1.60],[0,1.42]] as const;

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
  const makeWing = mint ? makeMintWing : makeLeafWing;
  const leftWing = makeWing(-1, paper);
  const rightWing = makeWing(1, paper);
  body.add(leftWing, rightWing, core.mesh(paper));

  // 触地阴影沿用同一翼形，倒影使用实际的机体和折翼姿态。
  const silhouette = new PaperGeometry();
  const outline = mint ? mintWing : leafWing;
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
