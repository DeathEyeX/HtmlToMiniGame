import { Color, DirectionalLight, Fog, HemisphereLight } from 'three';
import { createDayLighting } from '../../../../../src/game/templates/three/render/createDayLighting';

const keyframes = [
  { background: 0xc1d8cf, sun: 0xffdab3, sunIntensity: 2.65, sky: 0xe7f2d7, ground: 0xa5966d, ambientIntensity: 1.65, fogNear: 18, fogFar: 46 },
  { background: 0xaa87ad, sun: 0xffae87, sunIntensity: 2.2, sky: 0xd0bded, ground: 0x9e7f81, ambientIntensity: 1.68, fogNear: 17, fogFar: 48 },
  { background: 0x302c57, sun: 0x9da8fe, sunIntensity: 1.54, sky: 0xa4abeb, ground: 0x846ca2, ambientIntensity: 1.7, fogNear: 18, fogFar: 46 },
  { background: 0xaa9bad, sun: 0xffc6a1, sunIntensity: 1.95, sky: 0xd5c4e4, ground: 0x95898d, ambientIntensity: 1.66, fogNear: 17, fogFar: 47 }
];

export function createRiverLighting() {
  const background = new Color();
  const fog = new Fog(0x302c57, 18, 46);
  const daylight = new DirectionalLight();
  daylight.position.set(-5.5, 8, 3);
  daylight.castShadow = true;
  daylight.shadow.camera.left = daylight.shadow.camera.bottom = -9;
  daylight.shadow.camera.right = daylight.shadow.camera.top = 9;
  daylight.shadow.camera.far = 25;
  daylight.shadow.mapSize.set(1024, 1024);
  daylight.shadow.normalBias = 0.035;
  const ambient = new HemisphereLight();
  const apply = createDayLighting(keyframes, { background, fog, daylight, ambient });

  return {
    background, fog, daylight, ambient,
    setNight(night: boolean) {
      apply(night ? 0.5 : 0);
    }
  };
}
