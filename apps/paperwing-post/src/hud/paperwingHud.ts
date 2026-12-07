import { BitmapText, Container, Graphics } from 'pixi.js';
import type { HudGesture } from '../../../../src/framework/platform/wechat/WechatPlatform';
import type { HudControlBounds, HudView } from '../../../../src/framework/ui/PixiHud';
import { availableAircraft, modes, supplies, type Supply } from '../game/dispatch';
import { eventLists, gustAt, raceEvents } from '../game/events';
import { aircraftIds } from '../game/fleet';
import { aircraft, flightProfileHeight, launchDistance, launchRange, routes, startFlight, stepFlight, type AircraftId } from '../game/flight';
import { departureDuration, type Phase, type Session } from '../game/session';
import { paperAircraftDesign } from '../three/model/aircraft';
import type { PaperwingScene } from '../three/scene';
import { paperwingFonts } from './fonts';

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
  let meter: { needle: Graphics; reading: BitmapText } | undefined;
  let hintLabel: BitmapText | undefined;
  let targetTab: { panel: Container; badge: Graphics; distance: BitmapText; y: number; top: number } | undefined;
  let armory = false;
  let cardIndex = 0;
  let cardSlide: Container | undefined;
  let cardAt = -1;
  let cardSide = 1;
  let flyingCue: Graphics | undefined;
  let gustCue: Container | undefined;
  let resultStamps: Graphics[] = [];
  let packOpenedAt = -1;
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
    const view = new BitmapText({
      text: value, roundPixels: true,
      style: { fontFamily: title ? paperwingFonts.title : strong ? paperwingFonts.bold : paperwingFonts.regular, fontSize, fill }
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

  function trajectory(parent: Container, id: AircraftId, x: number, y: number, w: number, h: number, color: number) {
    const plot = new Graphics().moveTo(x, y + h).lineTo(x + w, y + h).stroke({ color: 0xb99f85, width: 1 });
    const route = { ...state.route, boat: false, branch: undefined, station: { ...state.route.station, x: 1000 },
      event: state.route.event && { ...state.route.event, wind: 0, gust: 0 } };
    const sample = startFlight(id, { power: 0.55, angle: 0 }, route);
    const max = launchDistance(id, 0.55, route);
    plot.moveTo(x, y + h * (1 - flightProfileHeight(id, route, 0) / 7));
    while (!sample.ended) {
      stepFlight(sample, id, route);
      if (sample.tick % 8 === 0 || sample.ended) plot.lineTo(x + w * sample.s / max, y + h * (1 - sample.h / 7));
    }
    parent.addChild(plot.stroke({ color, width: 2 }).circle(x + w, y + h, 2.4).fill(color));
  }

  function portrait(parent: Container, id: AircraftId, x: number, y: number, size: number) {
    const { outline: line, color, fold } = paperAircraftDesign(id);
    const drawing = new Graphics();
    drawing.ellipse(x + 3, y + size * 0.57, size * 1.54, size * 0.96).fill({ color: 0x243350, alpha: 0.21 });
    for (const direction of [-1, 1]) {
      drawing.poly(line.flatMap(([u, v]) => [x + u * size * direction, y + v * size]))
        .fill(direction < 0 ? color : fold).stroke({ color: outline, width: 1.2 });
    }
    drawing.poly([x,y-size*1.33, x-size*0.37,y+size*0.53, x,y+size*1.25, x+size*0.35,y+size*0.53])
      .fill(light).stroke({ color: outline, width: 1.05 });
    drawing.moveTo(x - size * 0.21, y - size * 0.48).lineTo(x - size * 0.88, y + size * 0.23)
      .moveTo(x + size * 0.21, y - size * 0.48).lineTo(x + size * 0.88, y + size * 0.23).stroke({ color: light, width: 1.7 });
    parent.addChild(drawing);
  }

  function stepCard(delta: number) {
    const count = state.route.dispatch ? aircraftIds.length : 2;
    cardIndex = (cardIndex + count + delta) % count;
    cardSide = Math.sign(delta);
    cardAt = state.phaseTime;
    revision = -1;
  }

  function openArmory() {
    cardIndex = aircraftIds.indexOf(state.plane);
    cardAt = -1;
    armory = true;
    revision = -1;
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
    if (phase !== 'briefing') armory = false;
    if (phase !== 'result') packOpenedAt = -1;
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
    cardSlide = undefined;
    hintLabel = undefined;
    targetTab = undefined;
    flyingCue = undefined;
    gustCue = undefined;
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
      const tint = item.dispatch ? 0x8b618f : item.horizon ? 0xa96c68 : item.branch ? 0x4f8469 : 0x4b6b99;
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

    const hasTarget = Boolean(route.horizon || route.dispatch);
    const top = safeTop + (hasTarget ? 49 : 8);
    card(draw, left, top, 46, 45, light, 13);
    arrow(draw, left + 23, top + 23, teal, true);
    if (phase !== 'entering') controls.push({ id: 'map', label: '返回邮路', x: left, y: top, width: 46, height: 45, panel: draw, run: state.goMap });
    const topCardWidth = Math.min(w - 58, 151);
    card(draw, left + 55, top, topCardWidth, 45, light, 13);
    type(draw, route.event?.name ?? route.name, left + 68, top + 5, 16, ink, true);
    const attempts = Math.max(0, state.attemptLimit - state.attempts);
    const dispatch = state.dispatch;
    const cardSlots: (Supply | undefined)[] = [undefined, ...(['tailwind', 'wide', 'bonus'] as const).filter(id => dispatch.progress.stock[id] > 0)];
    const chosen = dispatch.supply && supplies[dispatch.supply];
    const cycleSupply = () => state.setSupply(cardSlots[(cardSlots.indexOf(dispatch.supply) + 1) % cardSlots.length]);
    const stationCount = dispatch.event.stations.length;
    const primaryStatus = route.dispatch ? `已投 ${dispatch.stationIndex}/${stationCount} · ${dispatch.score} 分` :
      phase === 'flying' && route.branch ? (shownBeacon ? '已过低位信标' : '目标为浮动邮站') : route.type;
    type(draw, primaryStatus, left + 68, top + 27, 11, muted);
    type(draw, '余 ' + attempts + ' 发', left + 55 + topCardWidth - 11, top + 14, 13, teal, true, false, 1);
    if (route.event?.gust && phase === 'flying') {
      gustCue = group();
      card(gustCue, left, top + 54, 70, 28, teal, 12, gold);
      type(gustCue, '阵风', left + 35, top + 58, 13, light, true, false, 0.5);
    }
    if (hasTarget) {
      const panel = group();
      const y = safeTop + 22;
      const target = new Graphics().circle(0, 0, 15).fill(teal).stroke({ color: light, width: 1.5 })
        .circle(0, 0, 9.5).stroke({ color: gold, width: 2 }).circle(0, 0, 3.2).fill(light)
        .rect(-1, -17, 2, 6).rect(-1, 11, 2, 6).rect(-17, -1, 6, 2).rect(11, -1, 6, 2).fill(light);
      const badge = tile(new Graphics(), 0, -13, 62, 26, 3).fill(teal).stroke({ color: outline, width: 1.5 });
      panel.addChild(badge, target);
      targetTab = { panel, badge, distance: type(panel, '', 51, -11, 15, light, true, false, 0.5), y, top };
    }

    if (phase === 'ready' || phase === 'aiming' || phase === 'flying') {
      const craft = aircraft[state.plane];
      const [near, far] = launchRange(state.plane, route, state.rangeFactor);
      const ix = left + w - 107;
      const iy = top + 55;
      card(draw, ix, iy, 107, 89, paper, 13);
      type(draw, craft.name, ix + 8, iy + 5, 12, ink, true);
      type(draw, `${Math.round(near)}–${Math.round(far)} m`, ix + 8, iy + 23, 13, teal, true);
      type(draw, `原卡 ${craft.referenceRange.join('–')} m`, ix + 8, iy + 42, 9, muted);
      trajectory(draw, state.plane, ix + 8, iy + 55, 88, 23, teal);
    }

    if (armory && phase === 'briefing') {
      shade = new Graphics().rect(frame.left, 0, frame.width, height).fill({ color: 0x283657, alpha: 0.26 });
      draw.addChildAt(shade, 0);
      slide = group();
      const y = safeBottom - 321;
      card(slide, left, y, w, 305, paper, 20);
      const id = aircraftIds[cardIndex];
      const craft = aircraft[id];
      const ready = availableAircraft(dispatch.progress).includes(id);
      type(slide, '纸翼机库', left + 17, y + 14, 21, ink, true, true);
      type(slide, `${cardIndex + 1}/${route.dispatch ? aircraftIds.length : 2}`, left + w - 17, y + 20, 13, teal, true, false, 1);
      const cardW = Math.round((w - 43) * 0.49);
      const bodyX = left + 16;
      cardSlide = new Container();
      slide.addChild(cardSlide);
      card(cardSlide, bodyX, y + 51, cardW, 129, paperAircraftDesign(id).color, 17);
      portrait(cardSlide, id, bodyX + cardW / 2, y + 104, 20);
      type(cardSlide, craft.name, bodyX + cardW / 2, y + 146, 14, ink, true, false, 0.5);
      controls.push({ id: 'card-track', label: craft.name, x: bodyX, y: y + 51, width: cardW, height: 129, panel: slide, run() {} });
      const infoX = bodyX + cardW + 10;
      const infoW = left + w - 16 - infoX;
      card(slide, infoX, y + 51, infoW, 129, light, 13);
      type(slide, `${craft.quality} · ${ready ? '已收录' : '可试飞'}`, infoX + 8, y + 58, 11, muted, true);
      type(slide, `航程 ${launchRange(id, route).join('–')} m`, infoX + 8, y + 77, 12, teal, true);
      type(slide, `原卡 ${craft.referenceRange.join('–')} m`, infoX + 8, y + 97, 10, muted);
      type(slide, `操控 ${craft.referenceControl}/5`, infoX + 8, y + 112, 10, muted);
      trajectory(slide, id, infoX + 8, y + 129, infoW - 16, 22, teal);
      type(slide, craft.profile, infoX + 8, y + 155, 11, ink, true);
      const jump = (w - 48) / 3;
      button(slide, 'card-prev', '上一张', left + 16, y + 196, jump, 38, () => stepCard(-1));
      if (route.dispatch) button(slide, 'card-group', '跳八张', left + 24 + jump, y + 196, jump, 38, () => stepCard(8));
      button(slide, 'card-next', '下一张', left + 32 + jump * 2, y + 196, jump, 38, () => stepCard(1));
      button(slide, 'close-armory', '返回简报', left + 16, y + 245, (w - 42) / 2, 43, () => { armory = false; revision = -1; });
      button(slide, 'play-card', '出牌换机', left + (w + 10) / 2, y + 245, (w - 42) / 2, 43, () => {
        state.choose(id);
        armory = false;
        revision = -1;
      }, true);
      return;
    }

    if (route.dispatch && (phase === 'briefing' || phase === 'entering')) {
      shade = new Graphics().rect(frame.left, 0, frame.width, height).fill({ color: 0x283657, alpha: 0.18 });
      draw.addChildAt(shade, 0);
      slide = group();
      const y = safeBottom - 373;
      const active = phase === 'briefing';
      card(slide, left, y, w, 357, paper, 20);
      type(slide, '潮汐邮差赛', left + 18, y + 12, 23, ink, true, true);
      type(slide, `事件 ${Object.keys(dispatch.progress.events).length}/${raceEvents.length}`, left + w - 16, y + 21, 12, muted, true, false, 1);
      const tab = (w - 48) / 3;
      for (const [index, id] of (['score', 'quota', 'relay'] as const).entries()) {
        button(slide, `mode-${id}`, modes[id].name, left + 16 + index * (tab + 8), y + 49, tab, 39,
          () => state.setMode(id), id === dispatch.mode, active);
      }
      const mode = modes[dispatch.mode];
      button(slide, 'event-prev', '前', left + 16, y + 96, 40, 34, () => state.shiftEvent(-1), false, active);
      button(slide, 'event-next', '后', left + w - 56, y + 96, 40, 34, () => state.shiftEvent(1), false, active);
      type(slide, `${dispatch.event.name}  ${dispatch.eventIndex + 1}/${eventLists[dispatch.mode].length}`,
        left + w / 2, y + 102, 14, ink, true, false, 0.5);
      type(slide, dispatch.event.rule, left + 17, y + 135, 12, muted);
      const record = dispatch.progress.events[dispatch.event.id];
      type(slide, dispatch.reward ? `已解锁${aircraft[dispatch.reward].name}` :
        record === undefined ? (dispatch.event.goal ? `目标 ${dispatch.event.goal} 分` : `首通奖励 ${aircraft[mode.reward].name}与补给`) : `最高纪录 ${record} 分`,
        left + 17, y + 154, 11, teal, true);
      if (dispatch.pendingPack) button(slide, 'claim-pack', '拆首通邮袋', left + w - 119, y + 145, 103, 32, state.claimPack, true, active);

      button(slide, 'race-plane', `选飞行卡 · ${aircraft[state.plane].name}`, left + 16, y + 181, w - 32, 39, openArmory, false, active);
      type(slide, aircraft[state.plane].profile, left + 18, y + 225, 12, muted);
      button(slide, 'race-supply', chosen ? `${chosen.name} × ${dispatch.progress.stock[dispatch.supply!]}` : '本次不带补给',
        left + 16, y + 244, w - 32, 39, cycleSupply,
        false, active && cardSlots.length > 1);
      type(slide, chosen ? `${chosen.help}，发射时消耗一张。` : '轻点切换补给，每发可带一张。', left + 18, y + 289, 11, muted);
      button(slide, 'start', '开始赛事', left + 16, y + 309, w - 32, 36, state.start, true, active);
      return;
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
        button(slide, 'race-plane', `选飞行卡 · ${aircraft[state.plane].name}`, left + 17, y + 107, w - 34, 39, openArmory, false, active);
      } else {
        envelope(slide, left + 19, y + 121, 1.15, gold, teal);
        type(slide, route.horizon ? '薄荷信翼  ·  远程弹射' : '薄荷信翼  ·  短程滑翔', left + 48, y + 117, 13, teal, true);
      }
      button(slide, 'start', '开始投递', left + 17, y + 154, w - 34, 44, state.start, true, active);
      return;
    }

    if (phase === 'result' && state.outcome && route.dispatch) {
      shade = new Graphics().rect(frame.left, 0, frame.width, height).fill({ color: 0x212e51, alpha: 0.20 });
      draw.addChildAt(shade, 0);
      slide = group();
      const y = safeBottom - 206;
      card(slide, left, y, w, 190, paper, 21);
      const headline = dispatch.finished ? (dispatch.passed ? '邮路达成' : '赛事结束') : (state.outcome.delivered ? '本站送达' : '本次未送达');
      type(slide, headline, left + 17, y + 15, 23, ink, true, true);
      if (dispatch.reward) stamps(slide, left + w - 86, y + 34, 3, 13, true);
      else if (dispatch.passed && dispatch.pendingPack) envelope(slide, left + w - 54, y + 25, 1.35, gold, teal);
      type(slide, `送达 ${dispatch.stationIndex}/${stationCount} 站 · 累计 ${dispatch.score} 分`, left + 18, y + 57, 14, muted);
      const detail = dispatch.reward ? `已解锁${aircraft[dispatch.reward].name}，获三张补给。` :
        dispatch.passed && dispatch.pendingPack ? '首通邮袋待拆，内有新机与补给。' :
        dispatch.finished && !dispatch.passed && dispatch.stationIndex === stationCount ? '已送齐邮站，累计分数未达标。' : state.outcome.reason;
      type(slide, detail, left + 18, y + 84, 13, teal, true);
      if (state.outcome.points > 0) type(slide, `本站 +${state.outcome.points} 分`, left + 18, y + 106, 12, muted);
      const nextLabel = dispatch.finished ? '再跑一轮' : state.outcome.delivered ? '飞往下一站' : '再试一发';
      if (!dispatch.finished && cardSlots.length > 1) {
        button(slide, 'race-supply', chosen ? chosen.name : '带补给', left + w - 106, y + 91, 90, 34, cycleSupply);
      }
      if (dispatch.passed && dispatch.pendingPack) {
        button(slide, 'claim-pack', '拆首通邮袋', left + 16, y + 133, (w - 42) / 2, 44, () => {
          packOpenedAt = state.phaseTime;
          state.claimPack();
        }, true);
      } else button(slide, 'retry', nextLabel, left + 16, y + 133, (w - 42) / 2, 44, state.retry, true);
      button(slide, 'back', '返回邮路', left + (w + 10) / 2, y + 133, (w - 42) / 2, 44, state.goMap);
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
      const next = route.id === 'first' ? 'reeds' : route.id === 'reeds' ? 'horizon' : route.id === 'horizon' ? 'dispatch' : undefined;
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
      if (phase === 'ready') {
        card(hint, hintLeft, y, hintWidth, 46, light, 14);
        hintLabel = type(hint, '', width / 2, y + 13, 15, teal, true, false, 0.5);
      } else {
        const cx = width / 2;
        const cy = safeBottom - 38;
        const radius = Math.min(87, hintWidth * 0.32);
        const [near, far] = launchRange(state.plane, route, state.rangeFactor);
        card(hint, cx - radius - 33, cy - radius - 13, radius * 2 + 66, radius + 37, 0xf4dfae, 17);
        const arc = new Graphics().arc(cx, cy, radius, Math.PI, Math.PI * 2).stroke({ color: teal, width: 5 });
        for (let i = 0; i <= 10; i++) {
          const angle = Math.PI * (1 + i / 10);
          const dx = Math.cos(angle), dy = Math.sin(angle);
          const a = radius - (i % 5 === 0 ? 12 : 8);
          arc.moveTo(cx + dx * a, cy + dy * a).lineTo(cx + dx * (radius + 2), cy + dy * (radius + 2));
        }
        hint.addChild(arc.stroke({ color: outline, width: 1.5 }));
        const needle = new Graphics().poly([22,-2.1, radius - 1,0, 22,2.1]).fill(coral);
        needle.position.set(cx, cy);
        hint.addChild(needle);
        type(hint, `${Math.round(near)} m`, cx - radius, cy + 3, 11, teal, true, false, 0.5);
        type(hint, `${Math.round(far)} m`, cx + radius, cy + 3, 11, teal, true, false, 0.5);
        const reading = type(hint, '', cx, cy - 48, 21, ink, true, false, 0.5);
        type(hint, '松手发射', cx, cy - 15, 11, teal, true, false, 0.5);
        meter = { needle, reading };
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
    if (phase === 'flying' && route.dispatch && route.event?.steer !== 0) {
      button(draw, 'steer-left', '左修', hintLeft, y, 60, 46, () => {});
      button(draw, 'steer-right', '右修', hintLeft + hintWidth - 60, y, 60, 46, () => {});
      type(draw, '按住微调航向', width / 2, y + 15, 12, light, true, false, 0.5);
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
        const age = packOpenedAt < 0 ? phaseTime : phaseTime - packOpenedAt;
        const t = progress(age - 0.13 - index * 0.08, 0.18);
        stamp.alpha = progress(t, 0.42);
        stamp.scale.set(1 + 0.52 * (1 - t) ** 2 - 0.14 * Math.sin(Math.PI * t));
      });
    }
    if (meter) {
      const power = state.aim?.power ?? 0;
      meter.needle.rotation = (1 + power ** 1.1) * Math.PI;
      meter.reading.text = `${Math.round(launchDistance(state.plane, power, state.route, state.rangeFactor))} m`;
    }
    if (cardSlide && cardAt >= 0) {
      const t = easeOut(progress(phaseTime - cardAt, 0.19));
      cardSlide.x = (1 - t) * 17 * cardSide;
      cardSlide.alpha = 0.6 + t * 0.4;
    }
    if (phase === 'ready') {
      arrive(hint, progress(phaseTime, 0.22), 18);
      if (hintLabel) hintLabel.text = !world.canAim ? '正在返回发射台' :
        state.route.horizon ? '看路标，向后拉动纸翼蓄力' : '按住纸翼，向后拉再松手';
    }
    if (targetTab) {
      const cue = world.targetCue(targetTab.top, targetTab.y);
      targetTab.panel.visible = Boolean(cue);
      if (cue && cue.x !== undefined) {
        targetTab.panel.position.set(cue.x, targetTab.y);
        const room = world.frame.left + world.frame.width - cue.x;
        targetTab.badge.x = room < 85 ? -82 : 20;
        targetTab.distance.position.x = targetTab.badge.x + 31;
        targetTab.distance.text = `${cue.distance} m`;
      }
    }
    if (phase === 'entering' && slide && shade) {
      const t = progress(phaseTime, departureDuration);
      slide.y = Math.round(departureStart.y * (1 - t) + 232 * t ** 2);
      slide.alpha = departureStart.alpha * (1 - t);
      shade.alpha = departureStart.shade * (1 - easeOut(t));
    }
    if (flyingCue) flyingCue.alpha = 0.75 + 0.25 * Math.sin(phaseTime * 23);
    if (gustCue) gustCue.alpha = gustAt(state.flight?.elapsedTicks ?? 0);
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
        if (buttonAtStart.id === 'card-track') {
          const x = point.x;
          return { move() {}, cancel() {}, release(end) {
            if (Math.abs(end.x - x) >= 25) stepCard(end.x < x ? 1 : -1);
          } };
        }
        const mark = tile(new Graphics(), 2, 2, buttonAtStart.width - 4, buttonAtStart.height - 4, 3)
          .fill({ color: teal, alpha: 0.19 }).stroke({ color: gold, alpha: 0.88, width: 2 });
        const bounds = liveBounds(buttonAtStart);
        mark.position.set(bounds.x, bounds.y);
        draw.addChild(mark);
        pressed = { button: buttonAtStart, mark };
        const steer = buttonAtStart.id === 'steer-left' ? -1 : buttonAtStart.id === 'steer-right' ? 1 : 0;
        if (steer) state.setSteer(steer);
        return {
          move(end) {
            const inButton = inside(end, liveBounds(buttonAtStart));
            if (pressed?.button === buttonAtStart) pressed.mark.visible = inButton;
            if (steer) state.setSteer(inButton ? steer : 0);
          },
          cancel() { if (steer) state.setSteer(0); endPress(); },
          release(end) {
            if (steer) state.setSteer(0);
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
