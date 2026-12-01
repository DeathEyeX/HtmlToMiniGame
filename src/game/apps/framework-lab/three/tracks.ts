import { CatmullRomCurve3, Vector3 } from 'three';

export const trackChoices = ['straight', 'curve', 'twin'] as const;
export type TrackChoice = typeof trackChoices[number];

export interface DominoPlacement {
  x: number;
  z: number;
  yaw: number;
}

function track(points: [number, number][], count: number): DominoPlacement[] {
  const path = new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, 0, z)));
  return Array.from({ length: count }, (_, index) => {
    const progress = index / (count - 1);
    const point = path.getPointAt(progress);
    const tangent = path.getTangentAt(progress);
    // 沿弧长等距采样，弯道上的间距也能保持在可推倒下一张牌的范围内。
    return { x: point.x, z: point.z, yaw: Math.atan2(tangent.x, tangent.z) };
  });
}

export function createTracks(choice: TrackChoice): DominoPlacement[][] {
  switch (choice) {
    case 'straight':
      return [track([[-2.6, 3.4], [0, 0], [2.6, -3.4]], 19)];
    case 'curve':
      return [track([[-2.7, 3.5], [-2.7, -0.6], [-1.9, -2.9], [0, -3.6], [1.9, -2.9], [2.7, -0.6], [2.7, 3.5]], 35)];
    case 'twin': {
      const points: [number, number][] = [[0, 4.1], [-0.8, 2.2], [0.7, 0.3], [-0.7, -1.7], [0, -4.1]];
      return [-1, 1].map(side => track(points.map(([x, z]) => [side * (1.8 + x), z]), 25));
    }
  }
}
