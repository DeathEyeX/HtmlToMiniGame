import { type Container, Graphics, ImageSource, Rectangle, Sprite, Texture } from 'pixi.js';
import type { HudControlBounds, HudView } from '../../../../src/framework/ui/PixiHud';
import type { createRiverLab } from '../three/riverLab';

type Point = Parameters<HudView['beginGesture']>[0];
const contains = ({ x, y }: Point, rect: HudControlBounds) =>
  x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;

export function createTemplateHud(
  stage: Container, width: number, height: number, image: WechatMinigame.Image, lab: ReturnType<typeof createRiverLab>
): HudView {
  const source = new ImageSource({ resource: image as unknown as HTMLImageElement, width: image.width, height: image.height });
  const frame = (x: number, y: number, w: number, h: number) =>
    new Texture({ source, frame: new Rectangle(x, y, w, h) });
  const chrome = new Graphics();
  stage.addChild(chrome);

  function label(texture: Texture, scale: number) {
    const sprite = new Sprite(texture);
    sprite.anchor.set(0.5);
    sprite.scale.set(scale);
    stage.addChild(sprite);
    return sprite;
  }

  const title = label(frame(0, 0, 336, 72), 0.62);
  const pairs = [['暮色', '日景'], ['有风', '静风'], ['标准', '轻量']];
  const textures = pairs.map((_, index) => [frame(index * 112, 72, 112, 52), frame(index * 112, 124, 112, 52)]);
  const captions = textures.map(pair => label(pair[0], 0.67));
  const actions = [
    { id: 'lighting', run: lab.toggleNight },
    { id: 'wind', run: lab.toggleWind },
    { id: 'detail', run: lab.toggleDetail }
  ];
  let controls: HudControlBounds[] = [];

  function draw() {
    const { safeArea } = wx.getSystemInfoSync();
    const capsule = wx.getMenuButtonBoundingClientRect?.();
    const panelWidth = Math.min(432, width - 28);
    const left = (width - panelWidth) / 2;
    const top = Math.max(13, safeArea?.top ?? 0, capsule?.height ? capsule.bottom + 5 : 0);
    const bottom = Math.min(height, safeArea?.bottom ?? height) - 12;
    const { night, blowing, detail } = lab.read();
    title.position.set(width / 2, top + 21);
    title.tint = night ? 0xeff7e8 : 0x183c3e;
    chrome.clear().roundRect(left, bottom - 62, panelWidth, 62, 14)
      .fill({ color: 0x12282d, alpha: 0.94 }).stroke({ color: 0x52746e, width: 1 });
    const w = (panelWidth - 36) / 3;
    controls = [night, blowing, detail].map((active, index) => {
      const x = left + 10 + index * (w + 8);
      const y = bottom - 51;
      const state = Number(!active);
      chrome.roundRect(x, y, w, 40, 8).fill(active ? 0xbddbb4 : 0x2d4d50);
      captions[index].position.set(x + w / 2, y + 20);
      captions[index].texture = textures[index][state];
      captions[index].tint = active ? 0x162e32 : 0xe6f0e8;
      return { id: actions[index].id, label: pairs[index][state], x, y, width: w, height: 40 };
    });
  }

  draw();
  return {
    resize(nextWidth, nextHeight) {
      width = nextWidth;
      height = nextHeight;
      draw();
    },
    beginGesture(point) {
      const index = controls.findIndex(button => contains(point, button));
      if (index < 0) return undefined;
      const button = controls[index];
      let inside = true;
      return {
        move(next) { inside &&= contains(next, button); },
        release(next) {
          if (!inside || !contains(next, button)) return;
          actions[index].run();
          draw();
        },
        cancel() {}
      };
    },
    inspectControls: () => controls
  };
}
