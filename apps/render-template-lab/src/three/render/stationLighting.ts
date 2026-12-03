import { Group, PointLight, Sprite, Texture } from 'three';
import { createWorldLabel } from '../../../../../src/framework/rendering/world/createWorldLabel';
import { createRadialGlow } from '../../../../../src/game/templates/three/render/createRadialGlow';
import type { createStationModel } from '../model/station';

export function attachStationLighting(station: ReturnType<typeof createStationModel>, image: WechatMinigame.Image) {
  const text = new Texture(image as unknown as HTMLImageElement);
  text.needsUpdate = true;
  const sign = createWorldLabel({
    mask: text, width: 2.98, height: 0.61, foreground: 0xffeac3, backing: 0x191928, glow: 0xf384f6
  });
  station.signAnchor.add(sign.group);

  const halo = createRadialGlow(0xffab66, 0.78);
  const glows = new Group();
  for (const [x, z] of station.bulbs) {
    const sprite = new Sprite(halo.material);
    sprite.position.set(x, 1.35, z + 0.147);
    sprite.scale.set(1.52, 1.52, 1);
    glows.add(sprite);
  }
  const lampLight = new PointLight(0xffae65, 10, 5.4, 2);
  lampLight.position.set(-0.45, 1.72, 1.39);
  station.group.add(glows, lampLight);
  return {
    textures: [text, halo.texture],
    reveal: sign.reveal,
    setLighting(night: boolean, detail: boolean) {
      station.bulb.emissiveIntensity = night ? 3.3 : 0.35;
      station.indicator.emissiveIntensity = night ? 2.4 : 0;
      sign.glyphColor.setHex(night ? 0xffb7f8 : 0xffeac3);
      sign.setIntensity(night ? 1.7 : 1);
      lampLight.intensity = night ? 10 : 0;
      glows.visible = night && detail;
      sign.halo.visible = glows.visible;
    }
  };
}
