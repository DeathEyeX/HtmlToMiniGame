import { Container, Graphics, Text } from 'pixi.js';
import type { HudGesture } from '../../../../src/framework/platform/wechat/WechatPlatform';
import type { HudControlBounds, HudView } from '../../../../src/framework/ui/PixiHud';
import { aircraft, maxAttempts, routes } from '../game/flight';
import { departureDuration, type Phase, type Session } from '../game/session';
import type { PaperwingScene } from '../three/scene';

type Point = Parameters<HudGesture['move']>[0];
interface Button extends HudControlBounds { panel: Container; run(): void }
const ink = 0x28314e;
const teal = 0x315483;
const muted = 0x585c73;
const paper = 0xf6dfaa;
const light = 0xffefc7;
const coral = 0xd57360;
const gold = 0xf4c66c;
const outline = 0x303652;
const fontFamily = ['Microsoft YaHei', 'PingFang SC', 'sans-serif'];
const progress = (age: number, duration: number) => Math.max(0, Math.min(1, age / duration));
const easeOut = (t: number) => 1 - (1 - t) ** 3;

export function createPaperwingHud(stage: Container, initialWidth: number, initialHeight: number, state: Session, world: PaperwingScene): HudView {
  let width = initialWidth;
  let height = initialHeight;
  let safeTop = 0;
  let safeBottom = height;
  let revision = -1;
  let shownWindow = false;
  let shownBeacon = false;
  let controls: Button[] = [];
  let heroPanel: Container | undefined;
  let slide: Container | undefined;
  let hint: Container | undefined;
  let shade: Graphics | undefined;
  let meter: Graphics | undefined;
  let hintLabel: Text | undefined;
  let targetTab: { panel: Container; pointer: Graphics; distance: Text; direction: Text } | undefined;
  let flyingCue: Graphics | undefined;
  let resultStamps: Graphics[] = [];
  let draw = new Container();
  let outgoing: { view: Container; y: number; alpha: number } | undefined;
  let displayedPhase: Phase | undefined;
  let departureStart = { y: 0, alpha: 1, shade: 1 };
  let pressed: { button: Button; mark: Graphics } | undefined;
  stage.addChild(draw);

  function group() {
    const child = new Container();
    draw.addChild(child);
    return child;
  }

  function type(parent: Container, value: string, x: number, y: number, fontSize: number, fill = ink, strong = false, title = false, align = 0) {
    const view = new Text({
      text: value, resolution: title ? 0.64 : 2, roundPixels: true,
      textureStyle: { scaleMode: title ? 'nearest' : 'linear' },
      style: { fontFamily, fontSize, fill, fontWeight: title ? '800' : strong ? '700' : '400' }
    });
    view.anchor.set(align, 0);
    view.position.set(x, y);
    parent.addChild(view);
    return view;
  }

  function tile(graphic: Graphics, x: number, y: number, w: number, h: number, cut = 4) {
    return graphic.poly([
      x+cut,y, x+w-cut,y, x+w-cut,y+cut, x+w,y+cut, x+w,y+h-cut, x+w-cut,y+h-cut,
      x+w-cut,y+h, x+cut,y+h, x+cut,y+h-cut, x,y+h-cut, x,y+cut, x+cut,y+cut
    ]);
  }

  function card(parent: Container, x: number, y: number, w: number, h: number, fill: number, radius = 16, border = 0xffeaba) {
    const cut = radius >= 18 ? 6 : 4;
    const g = tile(new Graphics(), x, y + 4, w, h, cut).fill({ color: 0x151f3b, alpha: 0.58 });
    tile(g, x, y, w, h, cut).fill(fill).stroke({ color: outline, width: 2 });
    g.rect(x + cut + 1, y + 2, w - (cut + 1) * 2, 2).fill(border);
    parent.addChild(g);
    return g;
  }

  function envelope(parent: Container, x: number, y: number, scale: number, color: number, line: number) {
    const g = new Graphics().rect(0, 0, 20, 14).fill(color)
      .moveTo(2, 3).lineTo(10, 9).lineTo(18, 3).stroke({ color: line, width: 1.6, cap: 'square' });
    g.scale.set(scale);
    g.position.set(x, y);
    parent.addChild(g);
  }

  function arrow(parent: Container, x: number, y: number, color: number, back = false) {
    const sign = back ? -1 : 1;
    const g = new Graphics();
    for (let step = -2; step <= 2; step++) g.rect(x - Math.abs(step) * 2 * sign, y + step * 2, 2, 2);
    parent.addChild(g.fill(color));
  }

  function button(parent: Container, id: string, label: string, x: number, y: number, w: number, h: number, run: () => void, primary = false, visible = true) {
    if (visible) controls.push({ id, label, x, y, width: w, height: h, panel: parent, run });
    card(parent, x, y, w, h, primary ? teal : light, 13, primary ? 0x709bc5 : 0xf9dea7);
    type(parent, label, x + w / 2, y + (h - 19) / 2, 15, primary ? light : ink, true, false, 0.5);
  }

  function stamps(parent: Container, x: number, y: number, count: number, size: number, animate = false) {
    for (let i = 0; i < 3; i++) {
      const g = new Graphics();
      g.position.set(x + i * size * 1.52, y);
      tile(g, -size * 0.53, -size * 0.53, size * 1.06, size * 1.06, 2)
        .fill(i < count ? coral : 0xe0ca9d).stroke({ color: i < count ? outline : 0xb39b80, width: 1 });
      if (i < count) g.moveTo(-size * 0.19, 0).lineTo(-size * 0.03, size * 0.14)
        .lineTo(size * 0.21, -size * 0.14).stroke({ color: light, width: 1.45, cap: 'round', join: 'round' });
      if (animate && i < count) resultStamps.push(g);
      parent.addChild(g);
    }
  }

  function endPress() {
    pressed?.mark.destroy();
    pressed = undefined;
  }

  function removeOutgoing() {
    outgoing?.view.destroy({ children: true, context: true });
    outgoing = undefined;
  }

  function rebuild() {
    const phase = state.phase;
    if (displayedPhase === 'briefing' && phase === 'entering') {
      departureStart = { y: slide?.y ?? 0, alpha: slide?.alpha ?? 1, shade: shade?.alpha ?? 1 };
    }
    revision = state.revision;
    shownWindow = state.wingWindow;
    shownBeacon = !!state.flight?.passedBeacon;
    endPress();
    if (displayedPhase !== phase) removeOutgoing();
    if ((displayedPhase === 'map' && phase === 'briefing') ||
      (displayedPhase === 'briefing' && phase === 'map') ||
      (displayedPhase === 'result' && phase !== 'result')) {
      // 退出层只剩画面。点击范围全部取当前界面，旧按钮不会在淡出时被触发。
      outgoing = { view: draw, y: draw.y, alpha: draw.alpha };
    } else {
      draw.destroy({ children: true, context: true });
    }
    displayedPhase = phase;
    draw = new Container();
    stage.addChild(draw);
    controls = [];
    heroPanel = undefined;
    slide = undefined;
    hint = undefined;
    shade = undefined;
    meter = undefined;
    hintLabel = undefined;
    targetTab = undefined;
    flyingCue = undefined;
    resultStamps = [];
    const frame = world.frame;
    const w = Math.min(418, frame.width - 28);
    const left = (width - w) / 2;
    const route = state.route;

    if (phase === 'map') {
      heroPanel = group();
      const heroY = safeTop + (height < 640 ? 11 : 27);
      card(heroPanel, left, heroY, 127, 33, teal, 13, 0x709bc5);
      envelope(heroPanel, left + 10, heroY + 10, 0.88, gold, teal);
      type(heroPanel, '薄荷湾邮局', left + 36, heroY + 7, 14, light, true);
      const titleSize = frame.width < 350 ? 45 : 52;
      type(heroPanel, '纸翼航邮', left + 3, heroY + 50, titleSize, 0x223052, true, true);
      type(heroPanel, '纸翼航邮', left, heroY + 46, titleSize, light, true, true);

      slide = group();
      const bottom = safeBottom - 16;
      const items = Object.values(routes);
      const rowHeight = height < 640 ? 48 : 57;
      const sheetHeight = 52 + items.length * (rowHeight + 7);
      const sheetTop = bottom - sheetHeight;
      card(slide, left, sheetTop, w, sheetHeight, paper, 21);
      type(slide, '选择邮路', left + 16, sheetTop + 13, 18, ink, true);
      const earned = Object.values(state.best).reduce((sum, count) => sum + count, 0);
      type(slide, `邮章 ${earned}/${items.length * 3}`, left + w - 16, sheetTop + 16, 12, muted, true, false, 1);
      for (const [index, item] of items.entries()) {
        const x = left + 12;
        const y = sheetTop + 43 + index * (rowHeight + 7);
        const rowWidth = w - 24;
        const tint = item.horizon ? 0xa96c68 : item.branch ? 0x4f8469 : 0x4b6b99;
        const row = tile(new Graphics(), x, y, rowWidth, rowHeight).fill(light).stroke({ color: 0xbba178, width: 1 });
        tile(row, x + 8, y + 6, 42, rowHeight - 12, 3).fill(tint);
        slide.addChild(row);
        type(slide, item.number, x + 29, y + (rowHeight - 27) / 2, 22, light, true, true, 0.5);
        type(slide, item.name, x + 61, y + 5, 16, ink, true);
        type(slide, item.type, x + 61, y + 29, 12, muted);
        stamps(slide, x + rowWidth - 73, y + rowHeight / 2, state.best[item.id], 10);
        arrow(slide, x + rowWidth - 15, y + rowHeight / 2, teal);
        controls.push({
          id: 'route-' + item.id, label: item.name, x, y, width: rowWidth, height: rowHeight, panel: slide, run: () => state.open(item.id)
        });
      }
      return;
    }

    const top = safeTop + 8;
    card(draw, left, top, 46, 45, light, 13);
    arrow(draw, left + 23, top + 23, teal, true);
    if (phase !== 'entering') controls.push({ id: 'map', label: '返回邮路', x: left, y: top, width: 46, height: 45, panel: draw, run: state.goMap });
    const topCardWidth = Math.min(w - 58, 151);
    card(draw, left + 55, top, topCardWidth, 45, light, 13);
    type(draw, route.name, left + 68, top + 5, 16, ink, true);
    const attempts = Math.max(0, maxAttempts - state.attempts);
    const primaryStatus = phase === 'flying' && route.branch ? (shownBeacon ? '已过低位信标' : '目标为浮动邮站') : route.type;
    type(draw, primaryStatus, left + 68, top + 27, 11, muted);
    type(draw, '余 ' + attempts + ' 发', left + 55 + topCardWidth - 11, top + 14, 13, teal, true, false, 1);
    if (route.horizon) {
      const panel = group();
      const x = width / 2 - 83;
      const y = top + 52;
      card(panel, x, y, 166, 38, teal, 13, 0x709bc5);
      const pointer = new Graphics()
        .rect(-1, -9, 2, 10).rect(-3, -7, 6, 2).rect(-5, -5, 10, 2).fill(gold)
        .rect(-7, 2, 14, 2).rect(-7, 4, 2, 5).rect(5, 4, 2, 5).rect(-7, 9, 14, 2).fill(light)
        .rect(-1, 5, 2, 3).fill(gold);
      pointer.position.set(x + 21, y + 18);
      panel.addChild(pointer);
      targetTab = {
        panel, pointer,
        distance: type(panel, '', x + 39, y + 6, 18, light, true),
        direction: type(panel, '', x + 109, y + 11, 13, gold, true)
      };
    }

    if (phase === 'briefing' || phase === 'entering') {
      shade = new Graphics().rect(frame.left, 0, frame.width, height).fill({ color: 0x283657, alpha: 0.15 });
      draw.addChildAt(shade, 0);
      slide = group();
      const y = safeBottom - 220;
      const active = phase === 'briefing';
      card(slide, left, y, w, 205, paper, 20);
      slide.addChild(new Graphics().rect(left + 19, y + 15, 26, 3).fill(coral));
      type(slide, '投递简报', left + 20, y + 22, 13, muted, true);
      type(slide, route.name, left + 17, y + 43, 27, ink, true, true);
      const instruction = route.horizon ? route.description :
        route.branch ? '直航可送达。左侧低位信标通往掠水支线。' : '向后拉动纸翼，松手飞向浮动邮站。';
      type(slide, instruction, left + 18, y + 82, frame.width < 350 ? 12 : 14, muted);
      if (route.branch) {
        const pick = (w - 43) / 2;
        for (const [index, id] of (['mint', 'leaf'] as const).entries()) {
          const x = left + 17 + index * (pick + 9);
          const selected = id === state.plane;
          slide.addChild(tile(new Graphics(), x, y + 107, pick, 44, 3)
            .fill(selected ? 0xd1e4cb : light).stroke({ color: selected ? 0x588275 : 0xe2c99d, width: selected ? 1.5 : 1 }));
          type(slide, aircraft[id].name, x + 9, y + 115, 13, ink, true);
          type(slide, selected ? '已选' : aircraft[id].quality, x + pick - 8, y + 121, 10, muted, true, false, 1);
          if (active) controls.push({
            id: 'plane-' + id, label: aircraft[id].name, x, y: y + 107, width: pick, height: 44, panel: slide, run: () => state.choose(id)
          });
        }
      } else {
        envelope(slide, left + 19, y + 121, 1.15, gold, teal);
        type(slide, route.horizon ? '薄荷信翼  ·  远程弹射' : '薄荷信翼  ·  短程滑翔', left + 48, y + 117, 13, teal, true);
      }
      button(slide, 'start', '开始投递', left + 17, y + 154, w - 34, 44, state.start, true, active);
      return;
    }

    if (phase === 'result' && state.outcome) {
      shade = new Graphics().rect(frame.left, 0, frame.width, height).fill({ color: 0x212e51, alpha: 0.20 });
      draw.addChildAt(shade, 0);
      slide = group();
      const y = safeBottom - 190;
      const outcome = state.outcome;
      card(slide, left, y, w, 175, paper, 21);
      envelope(slide, left + 18, y + 23, 1.2, outcome.delivered ? gold : 0xe6ba9e, teal);
      type(slide, outcome.delivered ? '信件已送达' : '这封信未送达', left + 52, y + 16, 23, ink, true, true);
      type(slide, outcome.reason, left + 18, y + 54, 14, muted);
      type(slide, '距邮站中心 ' + outcome.error.toFixed(1) + ' m', left + 18, y + 79, 12, muted);
      stamps(slide, left + w - 82, y + 87, outcome.stamps, 16, true);
      button(slide, 'retry', outcome.delivered ? '再飞一次' : attempts ? '再试一发' : '重开邮路',
        left + 16, y + 116, (w - 42) / 2, 46, state.retry, !outcome.delivered);
      const next = route.id === 'first' ? 'reeds' : route.id === 'reeds' ? 'horizon' : undefined;
      if (next && outcome.delivered) {
        button(slide, 'next', '下一条邮路', left + (w + 10) / 2, y + 116, (w - 42) / 2, 46, () => state.open(next), true);
      } else {
        button(slide, 'back', '返回邮路', left + (w + 10) / 2, y + 116, (w - 42) / 2, 46, state.goMap, outcome.delivered);
      }
      return;
    }

    const hintWidth = Math.min(296, w);
    const hintLeft = (width - hintWidth) / 2;
    const y = safeBottom - 65;
    if (phase === 'ready' || phase === 'aiming') {
      hint = group();
      card(hint, hintLeft, y, hintWidth, 46, light, 14);
      hintLabel = type(hint, phase === 'ready' ? '' : '松手发射',
        width / 2, y + (phase === 'ready' ? 13 : 6), 15, teal, true, false, 0.5);
      if (phase === 'aiming') {
        hint.addChild(new Graphics().rect(hintLeft + 22, y + 30, hintWidth - 44, 5).fill(0xd6bf9a));
        meter = new Graphics().rect(0, 0, hintWidth - 44, 5).fill(coral);
        meter.position.set(hintLeft + 22, y + 30);
        hint.addChild(meter);
      }
    }
    if (phase === 'flying' && route.branch && state.plane === 'leaf') {
      if (shownWindow) {
        button(draw, 'wing', '现在轻点 · 弹水', hintLeft, y - 5, hintWidth, 52, state.pressWing, true);
        flyingCue = tile(new Graphics(), hintLeft - 4, y - 9, hintWidth + 8, 60)
          .stroke({ color: gold, width: 2 });
        draw.addChild(flyingCue);
      } else {
        const bounced = state.flight?.startedBounce !== undefined;
        card(draw, hintLeft, y, hintWidth, 46, light, 14);
        type(draw, bounced ? '已掠水弹起' : '飞入左侧白浪区后轻点弹水', width / 2, y + 13, 14, teal, true, false, 0.5);
      }
    }
  }

  function arrive(panel: Container | undefined, t: number, offset: number) {
    if (!panel) return;
    panel.y = Math.round(offset * (1 - easeOut(t)) - 4 * Math.sin(Math.PI * t) * t);
    panel.alpha = easeOut(t);
  }

  function refresh() {
    if (revision !== state.revision || shownWindow !== state.wingWindow || shownBeacon !== !!state.flight?.passedBeacon) rebuild();
    const { phase, phaseTime } = state;
    if (outgoing) {
      const t = progress(phaseTime, 0.18);
      outgoing.view.y = outgoing.y + Math.round(18 * t);
      outgoing.view.alpha = outgoing.alpha * (1 - t);
      if (t === 1) removeOutgoing();
    }
    if (phase === 'map') {
      arrive(heroPanel, progress(phaseTime, 0.32), -22);
      arrive(slide, progress(phaseTime - 0.06, 0.36), 42);
    }
    if (phase === 'briefing') {
      arrive(slide, progress(phaseTime - 0.06, 0.36), 48);
      if (shade) shade.alpha = easeOut(progress(phaseTime, 0.35));
    }
    if (phase === 'result') {
      arrive(slide, progress(phaseTime, 0.38), 54);
      if (shade) shade.alpha = easeOut(progress(phaseTime, 0.26));
      resultStamps.forEach((stamp, index) => {
        const t = progress(phaseTime - 0.13 - index * 0.08, 0.18);
        stamp.alpha = progress(t, 0.42);
        stamp.scale.set(1 + 0.52 * (1 - t) ** 2 - 0.14 * Math.sin(Math.PI * t));
      });
    }
    if (meter) meter.scale.x = state.aim?.power ?? 0;
    if (phase === 'ready') {
      arrive(hint, progress(phaseTime, 0.22), 18);
      if (hintLabel) hintLabel.text = !world.canAim ? '正在返回发射台' :
        state.route.horizon ? '看路标，向后拉动纸翼蓄力' : '按住纸翼，向后拉再松手';
    }
    if (targetTab) {
      const cue = world.targetCue(safeTop + 58);
      targetTab.panel.visible = Boolean(cue);
      if (cue) {
        targetTab.distance.text = `${cue.distance} m`;
        targetTab.direction.text = cue.bearing < 0 ? '左前方' : cue.bearing > 0 ? '右前方' : '正前方';
        targetTab.pointer.rotation = cue.bearing * 0.35;
      }
    }
    if (phase === 'entering' && slide && shade) {
      const t = progress(phaseTime, departureDuration);
      slide.y = Math.round(departureStart.y * (1 - t) + 232 * t ** 2);
      slide.alpha = departureStart.alpha * (1 - t);
      shade.alpha = departureStart.shade * (1 - easeOut(t));
    }
    if (flyingCue) flyingCue.alpha = 0.75 + 0.25 * Math.sin(phaseTime * 23);
    if (pressed) {
      const { button, mark } = pressed;
      mark.position.set(button.x + button.panel.x, button.y + button.panel.y);
    }
  }

  function resize(w: number, h: number) {
    width = w;
    height = h;
    const safe = wx.getSystemInfoSync().safeArea;
    const capsule = wx.getMenuButtonBoundingClientRect?.();
    safeTop = Math.max(safe?.top ?? 0, capsule?.height ? capsule.bottom + 2 : 0, 46);
    safeBottom = Math.min(height, safe?.bottom ?? height);
    removeOutgoing();
    revision = -1;
    refresh();
  }

  function inside(point: Point, button: HudControlBounds) {
    return point.x >= button.x && point.x <= button.x + button.width &&
      point.y >= button.y && point.y <= button.y + button.height;
  }

  function liveBounds({ panel, run: _run, ...button }: Button): HudControlBounds {
    return { ...button, x: button.x + panel.x, y: button.y + panel.y };
  }

  function available(button: Button) {
    return button.panel.alpha >= 0.82 && Math.abs(button.panel.y) <= 12;
  }

  function aimBounds() {
    const point = world.project({ x: 0, s: 0 });
    const size = Math.max(68, 5.2 * world.pixelsPerMeter);
    return { id: 'launch', label: '拉拽发射', x: point.x - size / 2, y: point.y - size / 2, width: size, height: size };
  }

  stage.onRender = refresh;
  resize(initialWidth, initialHeight);
  return {
    resize,
    inspectControls() {
      refresh();
      const visibleControls = controls.filter(available).map(liveBounds);
      return state.phase === 'ready' && world.canAim ? [...visibleControls, aimBounds()] : visibleControls;
    },
    beginGesture(point) {
      refresh();
      const buttonAtStart = controls.find(candidate => available(candidate) && inside(point, liveBounds(candidate)));
      if (buttonAtStart) {
        const mark = tile(new Graphics(), 2, 2, buttonAtStart.width - 4, buttonAtStart.height - 4, 3)
          .fill({ color: teal, alpha: 0.19 }).stroke({ color: gold, alpha: 0.88, width: 2 });
        const bounds = liveBounds(buttonAtStart);
        mark.position.set(bounds.x, bounds.y);
        draw.addChild(mark);
        pressed = { button: buttonAtStart, mark };
        return {
          move(end) {
            if (pressed?.button === buttonAtStart) pressed.mark.visible = inside(end, liveBounds(buttonAtStart));
          },
          cancel: endPress,
          release(end) {
            endPress();
            refresh();
            if (controls.includes(buttonAtStart) && inside(end, liveBounds(buttonAtStart))) buttonAtStart.run();
          }
        };
      }
      if (state.phase !== 'ready' || !world.canAim || !inside(point, aimBounds())) return undefined;
      const origin = { ...point };
      const ppm = world.pixelsPerMeter;
      state.beginAim();
      const move = (next: Point) => state.moveAim((next.x - origin.x) / ppm, (next.y - origin.y) / ppm);
      return {
        move,
        release(end) { move(end); state.releaseAim(); },
        cancel: state.cancelAim
      };
    }
  };
}
