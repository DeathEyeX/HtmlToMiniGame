import { Container, Graphics, ImageSource, Rectangle, Sprite, Texture } from 'pixi.js';
import type { HudControlBounds, HudView } from '../../../../src/framework/ui/PixiHud';
import { palette, stages } from '../content';

type Point = Parameters<HudView['beginGesture']>[0];

const contains = (point: Point, bounds: HudControlBounds) =>
  point.x >= bounds.x && point.x < bounds.x + bounds.width
  && point.y >= bounds.y && point.y < bounds.y + bounds.height;

export function createTownHud(stage: Container, width: number, height: number, atlas: WechatMinigame.Image,
  select: (index: number) => void, setDepotFocus: (focused: boolean) => void): HudView {
  const textureSource = new ImageSource({ resource: atlas as unknown as HTMLImageElement, resolution: 1 });
  const frame = new Graphics();
  const controls = new Graphics();
  stage.addChild(frame, controls);
  function label(x: number, y: number, w: number, h: number) {
    const sprite = new Sprite(new Texture({ source: textureSource, frame: new Rectangle(x, y, w, h) }));
    stage.addChild(sprite);
    return sprite;
  }
  const marker = label(0, 104, 232, 38);
  const title = label(0, 0, 720, 104);
  const names = stages.map((_, index) => label(index * 180, 142, 180, 46));
  const captions = stages.map((_, index) => label(0, 188 + index * 32, 360, 32));
  const depotLabel = label(0, 320, 220, 40);
  const overviewLabel = label(220, 320, 220, 40);
  let selected = 0;
  let depotFocused = false;
  let hitboxes: HudControlBounds[] = [];

  function draw() {
    const left = width < 360 ? 18 : 24;
    const right = width - left;
    const safeBottom = wx.getSystemInfoSync().safeArea?.bottom ?? height;
    const bottom = Math.min(height, safeBottom) - 21;
    const controlWidth = Math.min(right - left, 398);
    const controlsX = Math.round((width - controlWidth) / 2);
    const gap = 7;
    const buttonWidth = (controlWidth - gap * (stages.length - 1)) / stages.length;
    const buttonTop = bottom - 46;
    const badgeTop = 24;
    frame.clear()
      .rect(8, 8, width - 16, height - 16).stroke({ color: palette.ink, width: 2, alpha: 0.89 })
      .poly([left + 2, badgeTop + 3, left + 118, badgeTop + 3, left + 114, badgeTop + 24, left - 2, badgeTop + 24]).fill(palette.ink)
      .poly([left, badgeTop, left + 116, badgeTop, left + 112, badgeTop + 21, left - 4, badgeTop + 21]).fill(palette.yellow);
    marker.position.set(left - 4, badgeTop + 1);
    marker.scale.set(0.5);
    marker.visible = !depotFocused;
    title.scale.set(Math.min((right - left) / 720, 0.64));
    title.position.set(left - 5, 48);
    // The overview masthead crosses the buildings at the closer camera distance.
    title.visible = !depotFocused;

    controls.clear();
    const tones: number[] = [palette.paper, palette.jade, palette.red, palette.blue];
    hitboxes = stages.map(({ id, label: text }, i) => {
      const x = controlsX + i * (buttonWidth + gap);
      const active = i === selected;
      controls.rect(x + 2, buttonTop + 3, buttonWidth, 44).fill(palette.ink)
        .rect(x, buttonTop, buttonWidth, 44).fill(active ? tones[i] : 0xffe5ae)
        .stroke({ color: palette.ink, width: 2 });
      if (active) controls.rect(x + 8, buttonTop + 36, buttonWidth - 16, 2).fill(palette.ink);
      names[i].scale.set(0.46);
      names[i].position.set(x + (buttonWidth - names[i].width) / 2, buttonTop + 8);
      captions[i].position.set(controlsX, buttonTop - 26);
      captions[i].scale.set(0.5);
      captions[i].visible = active;
      return { id, label: text, x, y: buttonTop, width: buttonWidth, height: 44 };
    });
    const district = stages[selected].id === 'district';
    depotLabel.visible = district;
    overviewLabel.visible = district && depotFocused;
    if (district) {
      const width = 112, height = 36, x = controlsX + controlWidth - width, y = buttonTop - height - 8;
      controls.rect(x + 2, y + 2, width, height).fill(palette.ink)
        .rect(x, y, width, height).fill(depotFocused ? palette.blue : palette.paper)
        .stroke({ color: palette.ink, width: 2 });
      const label = depotFocused ? overviewLabel : depotLabel;
      label.scale.set(0.5);
      label.position.set(x + 1, y + 8);
      if (depotFocused) {
        depotLabel.scale.set(0.5);
        depotLabel.position.set(left + 1, badgeTop + 1);
      }
      hitboxes.push({ id: 'depot-view', label: depotFocused ? 'Overview' : 'Depot view', x, y, width, height });
    }
  }

  draw();
  return {
    resize(viewWidth, viewHeight) {
      width = viewWidth;
      height = viewHeight;
      draw();
    },
    beginGesture(point) {
      const index = hitboxes.findIndex(bounds => contains(point, bounds));
      if (index < 0) return undefined;
      const id = hitboxes[index].id;
      return {
        move() {},
        release(next) {
          const bounds = hitboxes[index];
          if (!bounds || bounds.id !== id || !contains(next, bounds)) return;
          if (id === 'depot-view') {
            depotFocused = !depotFocused;
            setDepotFocus(depotFocused);
          } else if (index !== selected) {
            selected = index;
            depotFocused = false;
            select(index);
          }
          draw();
        },
        cancel() {}
      };
    },
    inspectControls: () => hitboxes
  };
}
