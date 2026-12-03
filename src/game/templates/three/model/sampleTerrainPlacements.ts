interface TerrainPlacements {
  limit: number;
  maxAttempts: number;
  candidate(accepted: number): readonly [x: number, z: number];
  density(x: number, z: number): number;
  blocked?(x: number, z: number): boolean;
  random(): number;
}

export function* sampleTerrainPlacements({ limit, maxAttempts, candidate, density, blocked, random }: TerrainPlacements) {
  let accepted = 0;
  // 稀疏区和禁植区可能填不足目标数量，采样次数仍有上限。
  for (let attempts = 0; accepted < limit && attempts < maxAttempts; attempts++) {
    const [x, z] = candidate(accepted);
    if (!blocked?.(x, z) && random() < density(x, z)) {
      yield { index: accepted, x, z };
      accepted++;
    }
  }
}
