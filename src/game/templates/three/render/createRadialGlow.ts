import { AdditiveBlending, DataTexture, LinearFilter, RGBAFormat, SpriteMaterial } from 'three';

export function createRadialGlow(color: number, opacity: number) {
  const size = 48;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot((x + 0.5) * 2 / size - 1, (y + 0.5) * 2 / size - 1);
      const i = (y * size + x) * 4;
      pixels[i] = pixels[i + 1] = pixels[i + 2] = 255;
      pixels[i + 3] = Math.round(Math.max(0, 1 - r) ** 2.2 * 255);
    }
  }
  const texture = new DataTexture(pixels, size, size, RGBAFormat);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  // 材质保留深度测试，多个灯具可共用一张遮罩。调用方释放材质和纹理。
  const material = new SpriteMaterial({ map: texture, color, opacity, transparent: true,
    blending: AdditiveBlending, depthWrite: false });
  return { texture, material };
}
