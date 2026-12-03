import { type Container, Graphics, ImageSource, Rectangle, Sprite, Texture } from 'pixi.js';
import type { HudControlBounds, HudView } from '../../../../src/framework/ui/PixiHud';
import type { PlanetView } from '../three/scene';

type Point = Parameters<HudView['beginGesture']>[0];
const palette = { navy: 0x18384b, cream: 0xfff1ce, mint: 0xa4e3da };
const controls = [{ id: 'globe', label: '全景' }, { id: 'city', label: '城区' }] as const;
const contains = (p: Point, r: HudControlBounds) => p.x >= r.x && p.x < r.x + r.width && p.y >= r.y && p.y < r.y + r.height;

export function createPlanetHud(stage: Container, width: number, height: number, atlas: WechatMinigame.Image,
  select: (view: PlanetView) => void): HudView {
  const source = new ImageSource({ resource: atlas as unknown as HTMLImageElement, resolution: 1 });
  const graphics = new Graphics();
  stage.addChild(graphics);
  function sprite(x: number, y: number, w: number, h: number) {
    const label = new Sprite(new Texture({ source, frame: new Rectangle(x, y, w, h) }));
    label.anchor.set(.5);
    stage.addChild(label);
    return label;
  }
  const title = sprite(0, 0, 720, 100);
  const subtitle = sprite(0, 100, 360, 34);
  const hint = sprite(0, 178, 360, 34);
  const labels = controls.map((_, i) => sprite(i * 160, 134, 160, 44));
  let selected: PlanetView = 'globe';
  let bounds: HudControlBounds[] = [];

  function draw() {
    const safeArea = wx.getSystemInfoSync().safeArea;
    const capsule = wx.getMenuButtonBoundingClientRect?.();
    const top = Math.max(safeArea?.top ?? 0, capsule?.height ? capsule.bottom + 8 : 0, 23);
    const size = Math.min(.60, (width - 22) / 720, height / 835);
    title.scale.set(size);
    title.position.set(width / 2, top + 50 * size);
    title.visible = selected === 'globe';
    subtitle.scale.set(.48);
    subtitle.position.set(width / 2, title.visible ? top + 100 * size + 13 : top + 10);
    subtitle.visible = title.visible;

    const bottom = Math.min(height, safeArea?.bottom ?? height) - 22;
    const buttonWidth = 102, gap = 8, buttonHeight = 46;
    const dockX = (width - 2 * buttonWidth - gap) / 2;
    const buttonY = bottom - buttonHeight;
    hint.scale.set(.45);
    hint.position.set(width / 2, buttonY - 20);
    graphics.clear()
      .roundRect(dockX - 6, buttonY - 6, 2 * buttonWidth + gap + 12, buttonHeight + 12, 17)
      .fill(palette.navy).stroke({ color: palette.mint, alpha: .55, width: 1 });
    bounds = controls.map(({ id, label }, i) => {
      const x = dockX + i * (buttonWidth + gap);
      graphics.roundRect(x, buttonY, buttonWidth, buttonHeight, 11).fill(id === selected ? palette.mint : palette.cream);
      labels[i].scale.set(.58);
      labels[i].position.set(x + buttonWidth / 2, buttonY + buttonHeight / 2);
      return { id, label, x, y: buttonY, width: buttonWidth, height: buttonHeight };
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
      const index = bounds.findIndex(button => contains(point, button));
      if (index < 0) return undefined;
      let inside = true;
      return {
        move(next) { inside &&= contains(next, bounds[index]); },
        release(next) {
          if (!inside || !contains(next, bounds[index])) return;
          selected = controls[index].id;
          select(selected);
          draw();
        },
        cancel() {}
      };
    },
    inspectControls: () => bounds
  };
}
