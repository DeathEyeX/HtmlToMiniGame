import { DataTexture, LinearFilter, RedFormat, RepeatWrapping, UnsignedByteType, Vector2 } from 'three';

// 风向与两层噪声按世界坐标采样。叶片和草可以用同一组 uniforms，各自控制叶尖幅度。
export const windFieldGLSL = `
  uniform sampler2D uWindNoise;
  uniform vec2 uWindDirection;
  uniform float uWindTime;
  uniform float uWindStrength;

  vec2 sampleWindField(vec2 positionXZ) {
    vec2 travel = uWindDirection * uWindTime * 0.075;
    float nearGust = texture2D(uWindNoise, positionXZ * 0.11 + travel).r - 0.5;
    float farGust = texture2D(uWindNoise, positionXZ * 0.055 + travel * 0.2).r - 0.5;
    return uWindDirection * (nearGust + farGust) * uWindStrength;
  }
`;

export function createWindField(direction: Vector2, initialStrength: number) {
  const size = 16;
  const samples = new Uint8Array(size * size);
  let seed = 1729;
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    samples[i] = seed >>> 24;
  }
  const noise = new DataTexture(samples, size, size, RedFormat, UnsignedByteType);
  noise.wrapS = noise.wrapT = RepeatWrapping;
  noise.minFilter = noise.magFilter = LinearFilter;
  noise.needsUpdate = true;

  const time = { value: 0 };
  const strength = { value: initialStrength };
  return {
    time, strength,
    uniforms: {
      uWindTime: time,
      uWindStrength: strength,
      uWindDirection: { value: direction.clone().normalize() },
      uWindNoise: { value: noise }
    },
    dispose() { noise.dispose(); }
  };
}
