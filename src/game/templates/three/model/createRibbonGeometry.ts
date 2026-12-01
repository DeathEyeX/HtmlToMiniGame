import { BufferGeometry, Float32BufferAttribute } from 'three';

interface RibbonEdge {
  xAt(z: number): number;
  height: number;
}

interface RibbonOptions {
  minZ: number;
  maxZ: number;
  segments: number;
  left: RibbonEdge;
  right: RibbonEdge;
}

export function createRibbonGeometry({ minZ, maxZ, segments, left, right }: RibbonOptions) {
  if (!Number.isInteger(segments) || segments < 1 || !(maxZ > minZ)) {
    throw new RangeError('Ribbon geometry requires a positive Z range and at least one segment');
  }
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const progress = i / segments;
    const z = minZ + (maxZ - minZ) * progress;
    positions.push(left.xAt(z), left.height, z, right.xAt(z), right.height, z);
    // U 横跨两条边，V 沿带长增长。地表和水面可共用同一条边线采样。
    uvs.push(0, progress, 1, progress);
    const n = i * 2;
    if (i < segments) indices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
  }
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(positions, 3))
    .setAttribute('uv', new Float32BufferAttribute(uvs, 2))
    .setIndex(indices);
}
