import { type Container, Graphics, ImageSource, Rectangle, Sprite, Texture } from 'pixi.js';
import type { HudControlBounds, HudView } from '../../../../src/framework/ui/PixiHud';
import { hasSidePanel, renderChoices, type createDominoLab } from '../three/dominoLab';
import { trackChoices } from '../three/tracks';

type Point = Parameters<HudView['beginGesture']>[0];
const contains = (p: Point, r: HudControlBounds) =>
  p.x >= r.x && p.x < r.x + r.width && p.y >= r.y && p.y < r.y + r.height;

export function createDominoHud(
  stage: Container, width: number, height: number, image: WechatMinigame.Image, lab: ReturnType<typeof createDominoLab>
) {
  const source = new ImageSource({ resource: image as unknown as HTMLImageElement, width: image.width, height: image.height });
  const texture = (x: number, y: number, w: number, h: number) => new Texture({ source, frame: new Rectangle(x, y, w, h) });
  const background = new Graphics();
  stage.addChild(background);
  function label(frame: Texture, scale: number, tint = 0xffffff) {
    const sprite = new Sprite(frame);
    sprite.anchor.set(0.5);
    sprite.scale.set(scale);
    sprite.tint = tint;
    stage.addChild(sprite);
    return sprite;
  }

  const title = label(texture(0, 0, 300, 70), 0.66, 0xecf5fb);
  const rowNames = [0, 1].map(index => label(texture(300 + index * 110, 0, 110, 46), 0.54, 0x9eb7c9));
  const digitFrames = [...'0123456789/'].map((char, index) => [char, texture(index * 32, 208, 32, 46)] as const);
  const digits = new Map(digitFrames);
  const meters = [0, 1, 2].map(index => ({
    label: label(texture(index * 110, 162, 110, 46), 0.58, 0xb9cdd9),
    digits: Array.from({ length: 6 }, () => label(digitFrames[0][1], 0.65, 0xeff7fb)),
    center: 0
  }));
  const actions = [
    ...trackChoices.map((id, i) => ({ id, text: ['直线', '弯道', '双轨'][i], hit: () => lab.selectTrack(id) })),
    ...renderChoices.map((id, i) => ({ id, text: ['逐件', '合批', '实例'][i], hit: () => lab.selectRender(id) })),
    { id: 'push', text: '推倒', hit: lab.push },
    { id: 'reset', text: '重置', hit: lab.reset },
    { id: 'colliders', text: '碰撞体', hit: lab.toggleColliders }
  ];
  const actionLabels = actions.map((_, index) =>
    label(texture((index % 5) * 110, 70 + Math.floor(index / 5) * 46, 110, 46), 0.65)
  );

  let bounds: HudControlBounds[] = [];
  let lastSample = -Infinity;
  function refreshStats(force = false) {
    const now = performance.now();
    if (!force && now - lastSample < 160) return;
    lastSample = now;
    const { count, fallen, calls, triangles } = lab.read();
    [`${fallen}/${count}`, String(calls), String(triangles)].forEach((value, index) => {
      const meter = meters[index];
      const visible = value.slice(-meter.digits.length);
      meter.digits.forEach((sprite, n) => {
        sprite.visible = n < visible.length;
        if (!sprite.visible) return;
        sprite.texture = digits.get(visible[n])!;
        sprite.x = meter.center + (n - (visible.length - 1) / 2) * 12;
      });
    });
  }

  function draw() {
    const { safeArea } = wx.getSystemInfoSync();
    const capsule = wx.getMenuButtonBoundingClientRect?.();
    const wide = hasSidePanel(width, height);
    const panelWidth = wide ? 318 : Math.min(480, width - 24);
    const left = wide ? Math.max(24, safeArea?.left ?? 0) : (width - panelWidth) / 2;
    const safeTop = Math.max(12, safeArea?.top ?? 0, capsule?.height && !wide ? capsule.bottom + 4 : 0);
    const safeBottom = Math.min(height, safeArea?.bottom ?? height) - 12;
    const top = wide ? Math.max(safeTop, (height - 260) / 2) : safeTop;
    const bottom = wide ? Math.min(safeBottom, top + 260) : safeBottom;
    const { track, renderMode, showColliders, runStarted } = lab.read();
    const choiceWidth = (panelWidth - 68) / 3;
    const actionWidth = (panelWidth - 34) / 3;
    title.position.set(left + panelWidth / 2, top + 18);
    background.clear()
      .roundRect(left, top + 42, panelWidth, 60, 12).fill(0x162633).stroke({ color: 0x35586a, width: 1 })
      .roundRect(left, bottom - 146, panelWidth, 146, 12).fill(0x162633).stroke({ color: 0x35586a, width: 1 });
    meters.forEach((meter, index) => {
      meter.center = left + (index + 0.5) * panelWidth / 3;
      meter.label.position.set(meter.center, top + 56);
      meter.digits.forEach(digit => { digit.y = top + 80; });
    });
    rowNames.forEach((name, index) => name.position.set(left + 27, bottom - 117 + index * 40));
    bounds = actions.map(({ id, text }, index) => {
      const isChoice = index < 6;
      const buttonWidth = isChoice ? choiceWidth : actionWidth;
      const x = left + (isChoice ? 46 : 11) + (index % 3) * (buttonWidth + 6);
      const y = bottom - 135 + Math.floor(index / 3) * 40;
      const selected = id === track || id === renderMode || (id === 'colliders' && showColliders);
      const highlighted = selected || (id === 'push' && !runStarted);
      background.roundRect(x, y, buttonWidth, 36, 8).fill(selected ? 0x9fe0dc : highlighted ? 0xf3ba65 : 0x263c4b);
      actionLabels[index].position.set(x + buttonWidth / 2, y + 18);
      actionLabels[index].tint = highlighted ? 0x132432 : 0xe8f3f8;
      return { id, label: text, x, y, width: buttonWidth, height: 36 };
    });
    refreshStats(true);
  }

  draw();
  return {
    refreshStats,
    resize(nextWidth: number, nextHeight: number) {
      width = nextWidth;
      height = nextHeight;
      draw();
    },
    beginGesture(point: Point) {
      const index = bounds.findIndex(button => contains(point, button));
      if (index < 0) return undefined;
      const target = bounds[index];
      let inside = true;
      return {
        move(next) { inside &&= contains(next, target); },
        release(next) {
          if (!inside || !contains(next, target)) return;
          actions[index].hit();
          draw();
        },
        cancel() {}
      };
    },
    inspectControls: () => bounds
  } satisfies HudView & { refreshStats(force?: boolean): void };
}
