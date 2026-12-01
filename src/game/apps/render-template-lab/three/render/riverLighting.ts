import { Color, DirectionalLight, Fog, HemisphereLight } from 'three';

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

  return {
    background, fog, daylight, ambient,
    setNight(night: boolean) {
      background.setHex(night ? 0x302c57 : 0xc1d8cf);
      fog.color.copy(background);
      daylight.color.setHex(night ? 0x9da8fe : 0xffdab3);
      daylight.intensity = night ? 1.54 : 2.65;
      ambient.color.setHex(night ? 0xa4abeb : 0xe7f2d7);
      ambient.groundColor.setHex(night ? 0x846ca2 : 0xa5966d);
      ambient.intensity = night ? 1.7 : 1.65;
    }
  };
}
