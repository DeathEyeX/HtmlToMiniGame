import { Color, MathUtils, type DirectionalLight, type Fog, type HemisphereLight } from 'three';

interface DayLightingKeyframe {
  background: number;
  sun: number;
  sunIntensity: number;
  sky: number;
  ground: number;
  ambientIntensity: number;
  fogNear: number;
  fogFar: number;
}

export function createDayLighting(
  keyframes: readonly DayLightingKeyframe[],
  { background, fog, daylight, ambient }: {
    background: Color; fog: Fog; daylight: DirectionalLight; ambient: HemisphereLight
  }
) {
  if (keyframes.length < 2) throw new RangeError('Day lighting needs at least two keyframes');
  // 将 sRGB 配色转换到 Three.js 的线性工作空间后再插值。
  const frames = keyframes.map(frame => ({
    ...frame, background: new Color(frame.background), sun: new Color(frame.sun),
    sky: new Color(frame.sky), ground: new Color(frame.ground)
  }));

  return function apply(progress: number) {
    const position = MathUtils.euclideanModulo(progress, 1) * frames.length;
    const index = Math.floor(position);
    const first = frames[index];
    const second = frames[(index + 1) % frames.length];
    const fraction = position - index;
    background.lerpColors(first.background, second.background, fraction);
    fog.color.copy(background);
    fog.near = MathUtils.lerp(first.fogNear, second.fogNear, fraction);
    fog.far = MathUtils.lerp(first.fogFar, second.fogFar, fraction);
    daylight.color.lerpColors(first.sun, second.sun, fraction);
    daylight.intensity = MathUtils.lerp(first.sunIntensity, second.sunIntensity, fraction);
    ambient.color.lerpColors(first.sky, second.sky, fraction);
    ambient.groundColor.lerpColors(first.ground, second.ground, fraction);
    ambient.intensity = MathUtils.lerp(first.ambientIntensity, second.ambientIntensity, fraction);
  };
}
