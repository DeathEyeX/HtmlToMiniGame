import { DataTexture, LinearFilter, MathUtils, RGBAFormat, UnsignedByteType, Vector2 } from 'three';

interface TerrainBounds {
  minX: number;
  minZ: number;
  width: number;
  depth: number;
}

// R 表示铺装，G 表示植被覆盖，B 表示低洼或水深。通道按线性数据采样。
type TerrainWeights = readonly [paving: number, vegetation: number, depression: number];

export const terrainFieldGLSL = `
  uniform sampler2D uTerrainField;
  uniform vec2 uTerrainOrigin;
  uniform vec2 uTerrainExtent;

  vec3 sampleTerrainField(vec2 positionXZ) {
    vec2 uv = clamp((positionXZ - uTerrainOrigin) / uTerrainExtent, 0.0, 1.0);
    return texture2D(uTerrainField, uv).rgb;
  }
`;

export function createTerrainField(
  { minX, minZ, width, depth }: TerrainBounds,
  resolution: number,
  weightsAt: (x: number, z: number) => TerrainWeights
) {
  const data = new Uint8Array(resolution * resolution * 4);
  for (let row = 0; row < resolution; row++) {
    const z = minZ + (row + 0.5) * depth / resolution;
    for (let col = 0; col < resolution; col++) {
      const x = minX + (col + 0.5) * width / resolution;
      const weights = weightsAt(x, z);
      const offset = (row * resolution + col) * 4;
      for (let channel = 0; channel < 3; channel++) {
        data[offset + channel] = Math.round(MathUtils.clamp(weights[channel], 0, 1) * 255);
      }
      data[offset + 3] = 255;
    }
  }
  const texture = new DataTexture(data, resolution, resolution, RGBAFormat, UnsignedByteType);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;

  return {
    uniforms: {
      uTerrainField: { value: texture },
      uTerrainOrigin: { value: new Vector2(minX, minZ) },
      uTerrainExtent: { value: new Vector2(width, depth) }
    },
    sample(x: number, z: number, channel: 0 | 1 | 2) {
      // 在 CPU 上按 GPU 的 texel 中心和线性过滤规则取样，布草密度与地表着色共用一张图。
      const col = MathUtils.clamp((x - minX) / width * resolution - 0.5, 0, resolution - 1);
      const row = MathUtils.clamp((z - minZ) / depth * resolution - 0.5, 0, resolution - 1);
      const col0 = Math.floor(col), row0 = Math.floor(row);
      const col1 = Math.min(col0 + 1, resolution - 1), row1 = Math.min(row0 + 1, resolution - 1);
      const top = MathUtils.lerp(data[(row0 * resolution + col0) * 4 + channel], data[(row0 * resolution + col1) * 4 + channel], col - col0);
      const bottom = MathUtils.lerp(data[(row1 * resolution + col0) * 4 + channel], data[(row1 * resolution + col1) * 4 + channel], col - col0);
      return MathUtils.lerp(top, bottom, row - row0) / 255;
    },
    dispose() { texture.dispose(); }
  };
}
