import { MathUtils, Mesh, type Material } from 'three';
import { createTerrainField } from '../../../../../src/framework/rendering/world/createTerrainField';
import { createRibbonGeometry } from '../../../../../src/game/templates/three/model/createRibbonGeometry';

export const bankEdge = (z: number) => -2.85 + Math.sin(z * 0.53) * 0.83 + Math.sin(z * 1.04) * 0.21;
export const pathCenter = (z: number) => 3.55 + Math.sin(z * 0.34) * 0.68;
const bankLimit = 29;

export function createRiverTerrain() {
  const extent = bankLimit * 2;
  return createTerrainField({ minX: -bankLimit, minZ: -bankLimit, width: extent, depth: extent }, 192, (x, z) => {
    const bank = x - bankEdge(z);
    const paving = 1 - MathUtils.smoothstep(Math.abs(x - pathCenter(z)), 1.04, 1.45);
    const growth = 0.78 + 0.22 * Math.sin(x * 0.74 + z * 0.54) * Math.cos(z * 0.93);
    const grassy = MathUtils.smoothstep(bank, 0.4, 0.8) * (1 - paving) * growth;
    const waterDepth = MathUtils.smoothstep(-bank, 0, 2.25);
    return [paving, grassy, waterDepth];
  });
}

export function createRiverRibbon(left: (z: number) => number, right: (z: number) => number, low: number, high: number) {
  return createRibbonGeometry({
    minZ: -bankLimit, maxZ: bankLimit, segments: 148,
    left: { xAt: left, height: low }, right: { xAt: right, height: high }
  });
}

export function createBank(land: Material, gravel: Material) {
  const shore = createRiverRibbon(bankEdge, z => bankEdge(z) + 0.46, -0.02, 0.19);
  const lawn = createRiverRibbon(z => bankEdge(z) + 0.46, () => 28, 0.19, 0.19);
  shore.computeVertexNormals();
  lawn.computeVertexNormals();
  return [new Mesh(shore, gravel), new Mesh(lawn, land)];
}
