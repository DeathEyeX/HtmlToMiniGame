import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';

export const bridgeSpans = [{ x: 0, deck: 0.52 }, { x: -26, deck: 0.36 }];
export const halfSpan = 3.85;
export const waterLevel = -0.84;
export const riverCenter = (x: number) => 0.65 * Math.sin(x * 0.17) + 0.37 * Math.sin(x * 0.33);
export const riverHalfWidth = (x: number) => 3.05 + 0.28 * Math.cos(x * 0.16);
export const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

export function groundHeight(x: number, z: number) {
  const bank = Math.abs(z - riverCenter(x)) - riverHalfWidth(x);
  const meadow = 0.17 * Math.sin(x * 0.24 + z * 0.16) + 0.21 * Math.cos(z * 0.26 - x * 0.12)
    + MathUtils.smoothstep(bank, 9, 42) * (1.8 + 1.3 * Math.sin(x * 0.16 + z * 0.12));
  return MathUtils.lerp(-1.45, meadow, MathUtils.smoothstep(bank, -0.65, 1.3));
}

// 路面、桥头接坡与落脚点共享高度。过桥时按脚掌的横向偏移取样。
export function walkingHeight(x: number, z: number) {
  const bridge = bridgeSpans.find(span => Math.abs(x - span.x) <= 3.48);
  if (bridge) {
    const offset = Math.abs(z - riverCenter(bridge.x));
    if (offset < halfSpan + 2.25) {
      return MathUtils.lerp(bridge.deck, groundHeight(x, z), MathUtils.smoothstep(offset, halfSpan, halfSpan + 2.25));
    }
  }
  return groundHeight(x, z);
}

export function createRoute() {
  const curve = new CatmullRomCurve3([
    v(0, 0, -12.1), v(0, 0, -6.8), v(0, 0, 0), v(0, 0, 7.2),
    v(-2.8, 0, 15.2), v(-12.7, 0, 19), v(-22.8, 0, 14.7), v(-26, 0, 7.3),
    v(-26, 0, 1), v(-26, 0, -7), v(-23.8, 0, -15.2), v(-13.5, 0, -20.7),
    v(-3.7, 0, -20.2), v(0, 0, -16.1)
  ], true);
  curve.arcLengthDivisions = 1400;
  const length = curve.getLength();
  const fraction = (distance: number) => MathUtils.euclideanModulo(distance, length) / length;
  return {
    length,
    forward: (distance: number) => curve.getTangentAt(fraction(distance)),
    point(distance: number, side = 0, along = 0) {
      const t = fraction(distance);
      const point = curve.getPointAt(t);
      const forward = curve.getTangentAt(t);
      point.x += forward.z * side + forward.x * along;
      point.z += -forward.x * side + forward.z * along;
      point.y = walkingHeight(point.x, point.z);
      return point;
    }
  };
}

export type Route = ReturnType<typeof createRoute>;
