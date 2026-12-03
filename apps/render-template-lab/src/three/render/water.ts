import { Mesh } from 'three';
import { createShorelineWaterMaterial } from '../../../../../src/game/templates/three/render/createShorelineWaterMaterial';
import { bankEdge, createRiverRibbon, type createRiverTerrain } from '../model/terrain';

export function createWater(time: { value: number }, windStrength: { value: number }, terrain: ReturnType<typeof createRiverTerrain>) {
  const water = createShorelineWaterMaterial({ time, windStrength, terrain, shoreSpan: 24 });
  const geometry = createRiverRibbon(() => -28, z => bankEdge(z) + 0.1, 0, 0);
  return {
    mesh: new Mesh(geometry, water.material),
    setNight(night: boolean) {
      if (night) water.setPalette(0x161b61, 0x304cc1, 0x6988f4);
      else water.setPalette(0x28788e, 0x66bab0, 0xb5e7cd);
    }
  };
}
