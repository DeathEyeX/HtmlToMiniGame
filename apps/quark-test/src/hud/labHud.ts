import { type Container, Graphics, ImageSource, Rectangle, Sprite, Texture } from 'pixi.js';
import type { HudControlBounds, HudView } from '../../../../src/framework/ui/PixiHud';
import { particleCases, type ParticleCase } from '../cases';
import type { createLab } from '../three/lab';

type Lab = ReturnType<typeof createLab>;
type Point = Parameters<HudView['beginGesture']>[0];
const contains = (p: Point, r: HudControlBounds) => p.x >= r.x && p.x < r.x + r.width && p.y >= r.y && p.y < r.y + r.height;

export function createLabHud(stage: Container, width: number, height: number, image: WechatMinigame.Image, lab: Lab) {
  const source = new ImageSource({ resource: image as unknown as HTMLImageElement, width: image.width, height: image.height });
  const texture = (x: number, y: number, w: number, h: number) => new Texture({ source, frame: new Rectangle(x, y, w, h) });
  const chrome = new Graphics();
  stage.addChild(chrome);
  function sprite(frame: Texture, scale: number, tint = 0xffffff) {
    const label = new Sprite(frame);
    label.anchor.set(.5);
    label.scale.set(scale);
    label.tint = tint;
    stage.addChild(label);
    return label;
  }
  const title = sprite(texture(0, 0, 300, 74), .66, 0xe9f4ff);
  const hint = sprite(texture(0, 592, 160, 50), .51, 0xa5b1cb);
  const captions = particleCases.map((_, i) => texture(136, 74 + i * 48, 464, 48));
  const caption = sprite(captions[0], .57);
  const labels = particleCases.map((_, i) => sprite(texture(0, 74 + i * 48, 136, 48), .58));
  const commands = Array.from({ length: 6 }, (_, i) => texture(i * 100, 506, 100, 44));
  const pause = sprite(commands[0], .56);
  const replay = sprite(commands[2], .56);
  const digitFrames = Array.from({ length: 10 }, (_, n) => texture(n * 30, 550, 30, 42));
  const meters = commands.slice(3).map(frame => ({
    label: sprite(frame, .50, 0xa5b1cb),
    digits: Array.from({ length: 5 }, () => sprite(digitFrames[0], .53, 0xe9f4ff))
  }));
  let bounds: HudControlBounds[] = [];

  function draw() {
    const { safeArea } = wx.getSystemInfoSync();
    const capsule = wx.getMenuButtonBoundingClientRect?.();
    const top = Math.max(15, safeArea?.top ?? 0, capsule?.height ? capsule.bottom + 6 : 0);
    const maxBottom = Math.min(height, safeArea?.bottom ?? height) - 12;
    const { selected, paused } = lab.read();
    const choice = particleCases.findIndex(entry => entry.id === selected);
    const color = particleCases[choice].color;
    const panelWidth = Math.min(478, width - 28);
    const left = (width - panelWidth) / 2;
    title.position.set(width / 2, top + 23);
    caption.texture = captions[choice];
    caption.scale.set(Math.min(.59, (width - 22) / 464));
    caption.position.set(width / 2, top + 60);
    caption.tint = color;
    hint.position.set(width / 2, maxBottom - 155);
    chrome.clear()
      .roundRect(left, top + 81, panelWidth, 35, 9).fill(0x151f37).stroke({ color: 0x34415e, width: 1 })
      .roundRect(left - 5, maxBottom - 136, panelWidth + 10, 143, 12).fill(0x111a2d);
    meters.forEach(({ label, digits }, i) => {
      const center = left + (i + .5) * panelWidth / 3;
      label.position.set(center - 25, top + 98);
      digits.forEach((digit, index) => digit.position.set(center + 12 + index * 10, top + 98));
    });

    const columns = 3, gap = 6, w = (panelWidth - 2 * gap) / columns, h = 28;
    bounds = particleCases.map(({ id, label, color }, i) => {
      const x = left + (i % columns) * (w + gap);
      const y = maxBottom - 130 + Math.floor(i / columns) * 33;
      chrome.roundRect(x, y, w, h, 7).fill(i === choice ? color : 0x263551);
      labels[i].position.set(x + w / 2, y + h / 2);
      labels[i].tint = i === choice ? 0x10182c : 0xe1edff;
      return { id, label, x, y, width: w, height: h };
    });
    const w2 = (panelWidth - gap) / 2;
    pause.texture = commands[paused ? 1 : 0];
    [pause, replay].forEach((label, index) => {
      const x = left + index * (w2 + gap), y = maxBottom - 30;
      chrome.roundRect(x, y, w2, h, 7).fill(0x304362);
      label.position.set(x + w2 / 2, y + h / 2);
      bounds.push({ id: index ? 'replay' : 'pause', label: index ? '重播' : paused ? '继续' : '暂停', x, y, width: w2, height: h });
    });
  }

  draw();
  let frame = 0;
  return {
    updateStats() {
      if (frame++ % 10) return;
      const { particles, batches, calls } = lab.read();
      [particles, batches, calls].forEach((count, i) => {
        const digits = String(count).slice(-5);
        meters[i].digits.forEach((label, n) => {
          label.visible = n < digits.length;
          if (label.visible) label.texture = digitFrames[Number(digits[n])];
        });
      });
    },
    resize(nextWidth: number, nextHeight: number) {
      width = nextWidth;
      height = nextHeight;
      draw();
    },
    beginGesture(point: Point) {
      const target = bounds.find(button => contains(point, button));
      if (!target) return undefined;
      let inside = true;
      return {
        move(next) { inside &&= contains(next, target); },
        release(next) {
          if (!inside || !contains(next, target)) return;
          if (target.id === 'pause') lab.togglePause();
          else if (target.id === 'replay') lab.replay();
          else lab.select(target.id as ParticleCase);
          draw();
        },
        cancel() {}
      };
    },
    inspectControls: () => bounds
  } satisfies HudView & { updateStats(): void };
}
