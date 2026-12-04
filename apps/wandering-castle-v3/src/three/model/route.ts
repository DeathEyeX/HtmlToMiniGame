import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';

export const xyz = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const speed = 4;
export const halfSpan = 22;
export const halfDeck = 30;
export const deckY = 2.65;
export const waterY = -5.4;
export const crossings = [0, -135];
export const riverAxis = (x: number) => 3.8 * Math.sin(x * 0.019) + 1.3 * Math.sin(x * 0.052);
export const riverWidth = (x: number) => 17.4 + 1.2 * Math.cos(x * 0.023);

export function terrainY(x: number, z: number) {
  const bank = Math.abs(z - riverAxis(x)) - riverWidth(x);
  const pasture = 0.65 * Math.sin(x * 0.065 + z * 0.041) + 0.45 * Math.cos(z * 0.1 - x * 0.043);
  return MathUtils.lerp(-10, pasture, MathUtils.smoothstep(bank, -3.8, 4.5));
}

// 过桥的步态与实际桥面、接坡共用高度。相机和动画不修改接地平面。
export function supportY(x: number, z: number) {
  const crossing = crossings.find(center => Math.abs(x - center) <= halfDeck);
  const ground = terrainY(x, z);
  if (crossing === undefined) return ground;
  return MathUtils.lerp(deckY, ground, MathUtils.smoothstep(Math.abs(z - riverAxis(crossing)), halfSpan, halfSpan + 17));
}

export function createRoute() {
  const curve = new CatmullRomCurve3([
    xyz(0, 0, -60), xyz(0, 0, -30), xyz(0, 0, 0), xyz(0, 0, 37), xyz(0, 0, 73),
    xyz(-22, 0, 105), xyz(-62, 0, 129), xyz(-106, 0, 118), xyz(-135, 0, 81),
    xyz(-135, 0, 37), xyz(-135, 0, 0), xyz(-135, 0, -39), xyz(-135, 0, -83),
    xyz(-106, 0, -125), xyz(-66, 0, -139), xyz(-21, 0, -126), xyz(0, 0, -99)
  ], true);
  curve.arcLengthDivisions = 2048;
  const length = curve.getLength();
  const u = (distance: number) => MathUtils.euclideanModulo(distance, length) / length;
  const tangent = (distance: number) => curve.getTangentAt(u(distance));
  return {
    length, tangent,
    point(distance: number, lateral = 0, along = 0) {
      const p = curve.getPointAt(u(distance));
      const f = tangent(distance);
      p.x += f.z * lateral + f.x * along;
      p.z += -f.x * lateral + f.z * along;
      p.y = supportY(p.x, p.z);
      return p;
    }
  };
}

export type Route = ReturnType<typeof createRoute>;
