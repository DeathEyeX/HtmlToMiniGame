// Pixi HUD：烛光手记。目标 → 行动两步式取自《雾港轶闻》定稿，压缩为单人竖屏布局。
// 文字用 Pixi Text 直接排版，不依赖烘焙图集：改文案无需额外素材步骤，两端字形一致。
// 控件只在 revision / 尺寸变化时重建；行动条等连续值随帧刷新。
import { Container, Graphics, Text } from 'pixi.js';
import type { HudGesture } from '../../../../src/framework/platform/wechat/WechatPlatform';
import type { HudControlBounds, HudView } from '../../../../src/framework/ui/PixiHud';
import { text as copy } from '../content';
import type { Clue, Room, TextKey } from '../content';
import type { Action, Session, Target } from '../game/session';
import { playClue, playEnemy, playHit, playWinLose, setSoundEnabled } from './sfx';

type Point = Parameters<HudGesture['move']>[0];
type Align = 'left' | 'center' | 'right';
type Tone = 'amber' | 'dim' | 'danger' | 'ink';

const CARD = 0x1b2629;
const LINE = 0x465b57;
const AMBER = 0xe3b96b;
const INK = 0xefe4c8;
const DIM = 0x8fa097;
const DANGER = 0xc8503c;

interface Button {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  action(): void;
}

const ACTION_LABELS: Record<Action, TextKey> = {
  attack: 'attack', charge: 'charge', dodge: 'dodge', talk: 'talk', investigate: 'investigate', ending: 'ending'
};
const TARGET_LABELS: Record<Target, TextKey> = { enemy: 'enemy', ally: 'ally', clue: 'clue' };
const CLUE_LABELS: Record<Clue, TextKey> = { clueTide: 'clueTide', clueBell: 'clueBell', clueLens: 'clueLens' };

export function createMistportHud(stage: Container, width: number, height: number, session: Session) {
  const shapes = new Graphics();
  const body = new Container();
  const toasts = new Container();
  stage.addChild(shapes, body, toasts);
  let buttons: Button[] = [];
  let pressed: string | undefined;
  let drawnRevision = -1;
  let drawnSize = '';
  let drawCount = 0;
  let toast: { container: Container; age: number } | undefined;
  let soundOn = true;

  function margins() {
    const info = wx.getSystemInfoSync();
    const safe = info.safeArea;
    const top = Math.max(10, (safe?.top ?? 0) + 4, (wx.getMenuButtonBoundingClientRect?.()?.bottom ?? 0) + 6);
    const bottom = height - Math.max(12, info.screenHeight - (safe?.bottom ?? info.screenHeight) + 8);
    return { left: 12, right: width - 12, top, bottom };
  }
  function tintOf(tone: Tone): number {
    return tone === 'amber' ? AMBER : tone === 'danger' ? DANGER : tone === 'dim' ? DIM : INK;
  }
  /** maxWidth 会等比缩小长文案，避免窄屏溢出。返回排版后的宽度。 */
  function write(
    key: TextKey, x: number, y: number, align: Align, tone: Tone, maxWidth?: number, parent = body
  ): number {
    const [value, size] = copy[key];
    const view = new Text({ text: value, style: { fontSize: size, fill: tintOf(tone) } });
    if (maxWidth) view.scale.set(Math.min(1, maxWidth / view.width));
    view.position.set(align === 'left' ? x : align === 'right' ? x - view.width : x - view.width / 2, y);
    parent.addChild(view);
    return view.width;
  }
  function writeRaw(value: string, x: number, y: number, align: Align, tone: Tone, maxWidth?: number): void {
    const view = new Text({ text: value, style: { fontSize: 13, fill: tintOf(tone) } });
    if (maxWidth) view.scale.set(Math.min(1, maxWidth / view.width));
    view.position.set(align === 'left' ? x : align === 'right' ? x - view.width : x - view.width / 2, y);
    body.addChild(view);
  }
  function number(value: string, x: number, y: number, align: Align = 'left', tone: Tone = 'ink'): void {
    writeRaw(value, x, y, align, tone);
  }
  function clear(): void {
    shapes.clear();
    for (const child of [...body.children]) child.destroy({ children: true });
    buttons = [];
  }
  function addButton(
    id: string, label: TextKey, x: number, y: number, w: number, h: number,
    action: () => void, tone: Tone = 'dim'
  ): void {
    buttons.push({ id, label: copy[label][0], x, y, width: w, height: h, action });
    const fill = pressed === id ? 0x53655e : tone === 'danger' ? 0x402a27 : tone === 'amber' ? 0x3b4234 : CARD;
    shapes.roundRect(x, y, w, h, 6).fill(fill).roundRect(x, y, w, h, 6).stroke({ color: tintOf(tone), width: 1 });
    write(label, x + w / 2, y + h / 2 - copy[label][1] * 0.62, 'center', tone, w - 12);
  }

  function drawLog(): void {
    const m = margins();
    const top = m.bottom - 172;
    shapes.roundRect(m.left, top, m.right - m.left, 104, 8).fill({ color: 0x0f1a1d, alpha: 0.8 });
    session.state.logs.slice(-4).forEach((line, index) => {
      const tone: Tone = line.kind === 'system' ? 'amber' : line.kind === 'check' ? 'amber' : 'ink';
      write(line.text, m.left + 10, top + 7 + index * 24, 'left', tone, m.right - m.left - 20);
    });
  }

  function drawPlaying(): void {
    const state = session.state;
    const m = margins();
    const roomKey: TextKey = state.room === 'dock' ? 'dock' : state.room === 'archive' ? 'archive' : 'lighthouse';
    const chapterKey: TextKey = state.room === 'dock' ? 'chapterDock' : state.room === 'archive' ? 'chapterArchive' : 'chapterLighthouse';
    const weatherKey: TextKey = state.room === 'dock' ? 'dockWeather' : state.room === 'archive' ? 'archiveWeather' : 'lighthouseWeather';
    write(chapterKey, m.left, m.top, 'left', 'amber');
    write(roomKey, m.left, m.top + 18, 'left', 'ink');
    write(weatherKey, m.left, m.top + 42, 'left', 'dim');
    addButton('pause', 'pause', m.right - 56, m.top, 56, 30, () => session.togglePause(), 'amber');

    const y = m.top + 66;
    const barWidth = Math.min(110, width * 0.28);
    write('hp', m.left, y, 'left', 'dim');
    write('san', m.left, y + 20, 'left', 'dim');
    shapes.roundRect(m.left + 34, y + 3, barWidth, 9, 3).fill(0x102022)
      .roundRect(m.left + 34, y + 3, barWidth * Math.max(0, state.hp) / session.maxHp, 9, 3).fill(0xb05d50)
      .roundRect(m.left + 34, y + 23, barWidth, 9, 3).fill(0x102022)
      .roundRect(m.left + 34, y + 23, barWidth * Math.max(0, state.san) / session.maxSan, 9, 3).fill(0x5b8a86);
    number(`${state.hp}/${session.maxHp}`, m.right, y - 2, 'right');
    number(`${state.san}/${session.maxSan}`, m.right, y + 18, 'right');

    // 行动条：满条金色，聚势紫色。连续值每帧绘制，不进入按钮重建。
    const gaugeY = y + 46;
    const gaugeWidth = m.right - m.left - 64;
    shapes.roundRect(m.left, gaugeY, gaugeWidth, 7, 3).fill(0x102022)
      .roundRect(m.left, gaugeY, gaugeWidth * (state.charging ? 1 : state.gauge), 7, 3)
      .fill(state.charging ? 0x9b7fd4 : state.gauge >= 1 ? AMBER : 0x58706c);
    write(state.charging ? 'charging' : state.gauge >= 1 ? 'ready' : 'recovering', m.right, gaugeY - 5, 'right', 'dim');

    const foe = state.enemies[state.room];
    if (foe.alive) {
      const enemyY = gaugeY + 14;
      write('enemy', m.left, enemyY, 'left', 'dim');
      shapes.roundRect(m.left + 62, enemyY + 4, gaugeWidth - 62, 6, 3).fill(0x102022)
        .roundRect(m.left + 62, enemyY + 4, (gaugeWidth - 62) * foe.hp / foe.maxHp, 6, 3).fill(0x7f4f48);
      if (foe.charge > 0) {
        shapes.roundRect(m.left, enemyY + 20, gaugeWidth, 6, 3).fill(0x2a2030)
          .roundRect(m.left, enemyY + 20, gaugeWidth * foe.charge, 6, 3).fill(0x9b7fd4);
        addButton('warn', 'warning', m.right - 150, enemyY - 6, 150, 28, () => session.act('charge'), 'danger');
      }
    }

    let cx = m.left;
    write('clues', cx, m.top + 90, 'left', 'dim');
    cx += 34;
    for (const clue of Object.keys(state.flags) as Clue[]) {
      if (!state.flags[clue]) continue;
      cx += write(CLUE_LABELS[clue], cx, m.top + 90, 'left', 'amber') + 8;
    }

    // 底部操作坞：目标在上、行动在下，右侧移动与背包独立。
    const bottom = m.bottom;
    // 三个目标和三个行动按“剩余宽度 / 数量”排版，避免小屏目标条与地图按钮重叠。
    const actionAreaWidth = m.right - m.left - 82;
    const targetTypes = (['enemy', 'ally', 'clue'] as Target[]).filter(target => target !== 'enemy' || foe.alive);
    const targetWidth = Math.min(88, (actionAreaWidth - 6 * (targetTypes.length - 1)) / targetTypes.length);
    let tx = m.left;
    for (const target of targetTypes) {
      addButton(`target-${target}`, TARGET_LABELS[target], tx, bottom - 116, targetWidth, 32,
        () => session.selectTarget(target), state.selectedTarget === target ? 'amber' : 'dim');
      tx += targetWidth + 6;
    }
    const actions: Action[] = state.selectedTarget === 'enemy' ? ['attack', 'charge', 'dodge']
      : state.selectedTarget === 'ally' ? ['talk'] : ['investigate'];
    if (state.room === 'lighthouse' && state.selectedTarget === 'clue' && !foe.alive && state.flags.clueLens) {
      actions.push('ending');
    }
    let ax = m.left;
    const actionWidth = (actionAreaWidth - 6 * (actions.length - 1)) / actions.length;
    for (const action of actions) {
      addButton(`action-${action}`, ACTION_LABELS[action], ax, bottom - 78, actionWidth, 34,
        () => session.act(action), action === 'ending' ? 'amber' : 'dim');
      ax += actionWidth + 6;
    }
    addButton('map', 'move', m.right - 68, bottom - 78, 68, 34, () => session.togglePanel('map'), 'amber');
    addButton('bag', 'bag', m.right - 68, bottom - 116, 68, 32, () => session.togglePanel('bag'));

    // 底部导航条：品牌 + 提示，沉入最底部
    write('brand', m.left, bottom - 20, 'left', 'dim');
    if (state.charging) write('chargeHint', m.left, bottom - 44, 'left', 'dim', m.right - m.left);
    else if (state.gauge < 1) write('recovering', m.left, bottom - 44, 'left', 'dim');
    drawLog();
  }

  function drawMenu(): void {
    const m = margins();
    const cardWidth = Math.min(width - 32, 340);
    const cardHeight = 306;
    const x = (width - cardWidth) / 2;
    const y = Math.max(m.top + 30, (height - cardHeight) / 2 - 30);
    shapes.roundRect(x, y, cardWidth, cardHeight, 14).fill({ color: CARD, alpha: 0.97 })
      .roundRect(x, y, cardWidth, cardHeight, 14).stroke({ color: LINE, width: 1.5 });
    write('brand', width / 2, y + 16, 'center', 'dim');
    write('menuTitle', width / 2, y + 38, 'center', 'amber');
    write('menuEnglish', width / 2, y + 96, 'center', 'dim');
    write('menuQuote', width / 2, y + 124, 'center', 'ink', cardWidth - 40);
    write('menuIntro', width / 2, y + 152, 'center', 'dim', cardWidth - 40);
    write('chapter', width / 2, y + 180, 'center', 'dim');
    addButton('start', 'start', width / 2 - 92, y + 208, 184, 46, () => session.begin(), 'amber');
    write('menuHint', width / 2, y + 272, 'center', 'dim');
  }

  function drawPause(): void {
    const cardWidth = Math.min(290, width - 32);
    const x = (width - cardWidth) / 2;
    const y = (height - 252) / 2;
    shapes.roundRect(x, y, cardWidth, 252, 14).fill({ color: CARD, alpha: 0.98 })
      .roundRect(x, y, cardWidth, 252, 14).stroke({ color: LINE, width: 1.5 });
    write('pauseTitle', width / 2, y + 18, 'center', 'amber');
    write('pauseHint', width / 2, y + 54, 'center', 'dim', cardWidth - 32);
    addButton('resume', 'resume', x + 36, y + 84, cardWidth - 72, 44, () => session.togglePause(), 'amber');
    addButton('restart', 'restart', x + 36, y + 136, cardWidth - 72, 44, () => session.begin());
    addButton('sound', 'sound', x + 36, y + 188, cardWidth - 72, 40,
      () => { soundOn = !soundOn; setSoundEnabled(soundOn); }, soundOn ? 'amber' : 'dim');
  }

  function drawBag(): void {
    const state = session.state;
    const w = Math.min(300, width - 24);
    const x = (width - w) / 2;
    const y = height - 282;
    shapes.rect(0, 0, width, height).fill({ color: 0x0b1214, alpha: 0.5 });
    shapes.roundRect(x, y, w, 224, 12).fill({ color: CARD, alpha: 0.98 })
      .roundRect(x, y, w, 224, 12).stroke({ color: LINE, width: 1.5 });
    write('bagTitle', width / 2, y + 12, 'center', 'amber');
    addButton('close-bag', 'close', x + w - 58, y + 8, 48, 28, () => session.togglePanel('bag'));
    if (state.bandages > 0) {
      addButton('use-bandage', 'useBandage', x + 22, y + 52, w - 44, 40, () => session.useBandage(), 'amber');
      number(`×${state.bandages}`, x + w - 30, y + 62, 'right');
      write('bandageDescription', width / 2, y + 102, 'center', 'dim', w - 40);
    } else {
      write('noItem', width / 2, y + 62, 'center', 'dim');
    }
    write('clues', x + 22, y + 158, 'left', 'dim');
    const keys = (Object.keys(state.flags) as Clue[]).filter(key => state.flags[key]);
    let cx = x + 62;
    for (const key of keys) cx += write(CLUE_LABELS[key], cx, y + 158, 'left', 'amber') + 8;
    if (!keys.length) write('bagEmpty', width / 2, y + 158, 'center', 'dim', w - 40);
  }

  function drawMap(): void {
    const w = Math.min(300, width - 24);
    const x = (width - w) / 2;
    const y = height - 240;
    shapes.rect(0, 0, width, height).fill({ color: 0x0b1214, alpha: 0.5 });
    shapes.roundRect(x, y, w, 178, 12).fill({ color: CARD, alpha: 0.98 })
      .roundRect(x, y, w, 178, 12).stroke({ color: LINE, width: 1.5 });
    write('destinations', width / 2, y + 12, 'center', 'amber');
    addButton('close-map', 'close', x + w - 58, y + 8, 48, 28, () => session.togglePanel('map'));
    const rooms: Room[] = ['dock', 'archive', 'lighthouse'];
    rooms.forEach((room, index) => {
      const label: TextKey = room === 'dock' ? 'dock' : room === 'archive' ? 'archive' : 'lighthouse';
      const unlocked = session.unlocked(room);
      addButton(`room-${room}`, label, x + 22, y + 50 + index * 40, w - 44, 34,
        () => session.travel(room), unlocked ? 'amber' : 'dim');
      if (!unlocked) {
        shapes.roundRect(x + 22, y + 50 + index * 40, w - 44, 34, 6).fill({ color: 0x162022, alpha: 0.68 });
      }
      if (session.state.room === room) shapes.circle(x + 32, y + 67 + index * 40, 3).fill(AMBER);
    });
    write('needClue', width / 2, y + 168, 'center', 'dim', w - 40);
  }

  function drawResult(): void {
    const state = session.state;
    const win = state.result === 'win';
    const w = Math.min(320, width - 32);
    const x = (width - w) / 2;
    const y = Math.max(margins().top + 20, (height - 286) / 2);
    shapes.roundRect(x, y, w, 286, 14).fill({ color: CARD, alpha: 0.98 })
      .roundRect(x, y, w, 286, 14).stroke({ color: win ? AMBER : LINE, width: 2 });
    write(win ? 'winTitle' : 'loseTitle', width / 2, y + 20, 'center', win ? 'amber' : 'dim', w - 40);
    write(win ? 'winText' : 'loseText', width / 2, y + 62, 'center', 'ink', w - 40);
    const rows: [TextKey, string][] = [
      ['resultTime', `${Math.round(state.elapsed)}${copy.seconds[0]}`],
      ['resultClues', `${(Object.keys(state.flags) as Clue[]).filter(key => state.flags[key]).length}${copy.clueCount[0]}`],
      ['resultHp', `${state.hp}/${session.maxHp}`],
      ['resultSan', `${state.san}/${session.maxSan}`]
    ];
    rows.forEach(([key, value], index) => {
      const rowY = y + 110 + index * 32;
      write(key, x + 28, rowY, 'left', 'dim');
      number(value, x + w - 28, rowY - 1, 'right', index === 1 ? 'amber' : 'ink');
      shapes.moveTo(x + 28, rowY + 26).lineTo(x + w - 28, rowY + 26).stroke({ color: LINE, width: 1, alpha: 0.6 });
    });
    addButton('again', 'again', width / 2 - 92, y + 228, 184, 44, () => session.begin(), 'amber');
  }

  function draw(): void {
    clear();
    setSoundEnabled(soundOn);
    if (session.state.mode === 'menu') drawMenu();
    else if (session.state.mode === 'result') drawResult();
    else {
      drawPlaying();
      if (session.state.paused) drawPause();
      else if (session.state.panel === 'bag') drawBag();
      else if (session.state.panel === 'map') drawMap();
    }
    drawnRevision = session.state.revision;
    drawnSize = `${width}x${height}`;
  }
  draw();

  function showToast(key: TextKey): void {
    toast?.container.destroy({ children: true });
    const container = new Container();
    container.position.set(width / 2, height * 0.3);
    const [value, size] = copy[key];
    const view = new Text({ text: value, style: { fontSize: size + 4, fill: AMBER } });
    view.position.set(-view.width / 2, 0);
    container.addChild(view);
    toasts.addChild(container);
    toast = { container, age: 0 };
  }
  function handleEvents(): void {
    for (const event of session.drainEvents()) {
      if (event.kind === 'clue') { showToast('clues'); playClue(); }
      else if (event.kind === 'hit' || event.kind === 'charge') playHit();
      else if (event.kind === 'hurt') playEnemy();
      else if (event.kind === 'win') { playWinLose(true); showToast('winTitle'); }
      else if (event.kind === 'lose') { playWinLose(false); showToast('loseTitle'); }
    }
  }
  function contains(item: Button, point: Point): boolean {
    return point.x >= item.x && point.x < item.x + item.width && point.y >= item.y && point.y < item.y + item.height;
  }

  return {
    resize(nextWidth: number, nextHeight: number) {
      width = nextWidth;
      height = nextHeight;
      toast?.container.destroy({ children: true });
      toast = undefined;
      draw();
    },
    onFrame(delta: number) {
      handleEvents();
      if (session.state.revision !== drawnRevision || `${width}x${height}` !== drawnSize) draw();
      if (toast) {
        toast.age += delta;
        toast.container.y = height * 0.3 - toast.age * 14;
        toast.container.alpha = Math.max(0, 1 - toast.age / 1.6);
        if (toast.age > 1.6) { toast.container.destroy({ children: true }); toast = undefined; }
      }
    },
    beginGesture(point: Point) {
      const target = buttons.find(item => contains(item, point));
      if (!target) {
        // 菜单、暂停、面板打开时吞掉触摸，避免穿透到场景误操作。
        if (session.state.mode === 'menu' || session.state.paused || session.state.panel !== 'none') {
          return { move() {}, release() {}, cancel() {} };
        }
        return undefined;
      }
      pressed = target.id;
      draw();
      return {
        move(next: Point) {
          const nextPressed = contains(target, next) ? target.id : undefined;
          if (nextPressed !== pressed) { pressed = nextPressed; draw(); }
        },
        release(next: Point) {
          pressed = undefined;
          if (contains(target, next)) target.action();
          draw();
        },
        cancel() { pressed = undefined; draw(); }
      };
    },
    inspectControls(): readonly HudControlBounds[] {
      return buttons.map(item => ({ id: item.id, label: item.label, x: item.x, y: item.y, width: item.width, height: item.height }));
    }
  } satisfies HudView & { onFrame(delta: number): void };
}
