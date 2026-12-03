// Pixi HUD：顶栏数值、稳定度条、判定反馈、主菜单/暂停/结算三套面板。
// 手势规则：面板打开时吞掉全部触摸（防止误释放吊钩），游戏中只有暂停按钮被认领，
// 其余触摸交还给场景作为释放手势。
import { Container, Graphics, ImageSource, Rectangle, Sprite, Texture } from 'pixi.js';
import type { HudGesture } from '../../../../src/framework/platform/wechat/WechatPlatform';
import type { HudControlBounds, HudView } from '../../../../src/framework/ui/PixiHud';
import { palette, stages } from '../content';
import type { Judgment } from '../game/evaluate';
import type { Session, SessionEvent } from '../game/session';
import { copy, type CopyKey } from './copy';
import { glyphFrames, type GlyphKey } from './glyphs';
import { playCollapse, playLand, playMiss, setSoundEnabled, vibrate } from './sfx';

type Point = Parameters<HudGesture['move']>[0];
type Align = 'left' | 'center' | 'right';

/** 危险态示警用朱砂，参考图色板之外仅出现在稳定度告警。 */
const DANGER = 0xc8503c;
const LABEL_TINT = palette.mid;
const GAP = 1;

interface UIButton {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  action(): void;
}

export interface CloudHudView extends HudView {
  onFrame(delta: number): void;
}

export function createCloudVillageHud(
  stage: Container,
  width: number,
  height: number,
  session: Session,
  image: WechatMinigame.Image
): CloudHudView {
  const source = new ImageSource({
    resource: image as unknown as HTMLImageElement,
    width: image.width,
    height: image.height
  });

  const staticGraphics = new Graphics();
  const staticSprites = new Container();
  const popupLayer = new Container();
  const dangerGraphics = new Graphics();
  stage.addChild(staticGraphics, staticSprites, popupLayer, dangerGraphics);

  const textures = new Map<GlyphKey, Texture>();
  // 阶段名键：与 copy.ts 的 stage0..stage5 对应，按层数推进取用
  const stageKeys: CopyKey[] = ['stage0', 'stage1', 'stage2', 'stage3', 'stage4', 'stage5'];
  let buttons: UIButton[] = [];
  let pressedId: string | undefined;
  let drawnRevision = -1;
  let drawnWidth = 0;
  let drawnHeight = 0;
  let flashOn = false;
  let flashTimer = 0;

  // 反馈弹层：同一时间只保留一个，新反馈顶掉旧的
  let popup: { container: Container; age: number } | undefined;

  function texture(key: GlyphKey): Texture {
    const cached = textures.get(key);
    if (cached) return cached;
    const [x, y, w, h] = glyphFrames[key];
    const created = new Texture({ source, frame: new Rectangle(x, y, w, h) });
    textures.set(key, created);
    return created;
  }

  function hasKey(key: string): key is GlyphKey {
    return Boolean((glyphFrames as Record<string, unknown>)[key]);
  }

  function digitKey(size: number, char: string): GlyphKey | undefined {
    const key = `d${size}_${char}`;
    return hasKey(key) ? key : undefined;
  }

  function placeLabel(
    parent: Container, key: GlyphKey, x: number, y: number, align: Align, tint: number
  ): number {
    const sprite = new Sprite(texture(key));
    sprite.scale.set(0.5);
    sprite.tint = tint;
    const w = sprite.width;
    sprite.x = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
    sprite.y = y;
    parent.addChild(sprite);
    return w;
  }

  /** 数字/符号串按烘焙字号排版，返回总宽；align 决定 x 是左缘、中心还是右缘。 */
  function placeNumber(
    parent: Container, value: string, size: number, x: number, y: number, align: Align, tint: number
  ): number {
    const sprites: Sprite[] = [];
    let cursor = 0;
    for (const char of value) {
      const key = digitKey(size, char);
      if (!key) continue;
      const sprite = new Sprite(texture(key));
      sprite.scale.set(0.5);
      sprite.tint = tint;
      sprite.x = cursor;
      sprite.y = y;
      parent.addChild(sprite);
      sprites.push(sprite);
      cursor += sprite.width + GAP;
    }
    const total = Math.max(0, cursor - GAP);
    const offset = align === 'left' ? x : align === 'right' ? x - total : x - total / 2;
    for (const sprite of sprites) sprite.x += offset;
    return total;
  }

  function numberWidth(value: string, size: number): number {
    let cursor = 0;
    for (const char of value) {
      const key = digitKey(size, char);
      if (!key) continue;
      cursor += glyphFrames[key][2] * 0.5 + GAP;
    }
    return Math.max(0, cursor - GAP);
  }

  function layout() {
    const info = wx.getSystemInfoSync();
    const safe = info.safeArea;
    const menu = wx.getMenuButtonBoundingClientRect?.();
    const marginLeft = Math.max(14, (safe?.left ?? 0) + 10);
    const marginRight = width - Math.max(14, info.screenWidth - (safe?.right ?? info.screenWidth) + 10);
    const topInset = Math.max(12, (safe?.top ?? 0) + 4, (menu?.bottom ?? 0) + 6);
    // 微信胶囊占据右上角：浏览器检查用的模拟胶囊底边在 50，右侧列一律从 54 起
    const rightTop = Math.max(topInset, 54);
    return { marginLeft, marginRight, topInset, rightTop };
  }

  function button(
    id: string, label: string, x: number, y: number, w: number, h: number, action: () => void
  ): UIButton {
    return { id, label, x, y, width: w, height: h, action };
  }

  function drawButton(g: Graphics, item: UIButton, primary: boolean): void {
    const pressed = pressedId === item.id;
    const fill = primary ? (pressed ? 0x3a3c3a : palette.ink) : (pressed ? palette.warm : palette.card);
    g.roundRect(item.x, item.y, item.width, item.height, 10).fill({ color: fill, alpha: 0.98 });
    if (!primary) g.roundRect(item.x, item.y, item.width, item.height, 10).stroke({ color: palette.ink, width: 1.5 });
  }

  function clearStatic(): void {
    staticGraphics.clear();
    for (const child of [...staticSprites.children]) child.destroy();
  }

  function drawGameplay(): void {
    const g = staticGraphics;
    const { marginLeft, marginRight, topInset, rightTop } = layout();

    // 左上：分数与连击
    placeLabel(staticSprites, 'scoreLabel', marginLeft, topInset, 'left', LABEL_TINT);
    placeNumber(staticSprites, String(session.state.score), 34, marginLeft, topInset + 18, 'left', palette.ink);
    placeLabel(staticSprites, 'comboLabel', marginLeft, topInset + 66, 'left', LABEL_TINT);
    placeNumber(staticSprites, `×${session.state.combo}`, 24, marginLeft, topInset + 84, 'left', palette.ink);

    // 右上：暂停按钮、层数、当前阶段、稳定度
    const showPause = ['swing', 'drop', 'settle'].includes(session.state.phase) && !session.state.paused;
    if (showPause) {
      const pause = button('pause', '暂停', marginRight - 44, rightTop, 44, 44, () => session.togglePause());
      buttons.push(pause);
      drawButton(g, pause, true);
      // 双竖线图标
      g.rect(pause.x + 15, pause.y + 13, 5, 18).fill(palette.card)
        .rect(pause.x + 24, pause.y + 13, 5, 18).fill(palette.card);
    }

    placeLabel(staticSprites, 'heightLabel', marginRight, rightTop + 54, 'right', LABEL_TINT);
    placeNumber(
      staticSprites, String(session.state.floors), 24, marginRight, rightTop + 70, 'right', palette.ink
    );
    placeLabel(
      staticSprites, stageKeys[Math.min(session.state.stage, stageKeys.length - 1)],
      marginRight, rightTop + 102, 'right', LABEL_TINT
    );
    placeLabel(staticSprites, 'stabilityLabel', marginRight, rightTop + 124, 'right', LABEL_TINT);

    // 十格稳定度：满格墨色、空格暖灰、危险态朱砂
    const segmentWidth = 14;
    const segmentHeight = 10;
    const gap = 3;
    const filledCount = Math.round(session.state.stability * 10);
    const barWidth = 10 * segmentWidth + 9 * gap;
    const barX = marginRight - barWidth;
    const barY = rightTop + 144;
    for (let index = 0; index < 10; index++) {
      const x = barX + index * (segmentWidth + gap);
      const filled = index < filledCount;
      const color = filled ? (session.state.danger ? DANGER : palette.ink) : palette.warm;
      g.roundRect(x, barY, segmentWidth, segmentHeight, 2).fill(color);
    }
  }

  function drawCard(g: Graphics, cardW: number, cardH: number): { x: number; y: number } {
    const x = (width - cardW) / 2;
    const y = (height - cardH) / 2;
    // 纸白遮罩压住场景，卡片月白浮起
    g.rect(0, 0, width, height).fill({ color: palette.paper, alpha: 0.72 });
    g.roundRect(x, y, cardW, cardH, 16).fill({ color: palette.card, alpha: 0.98 })
      .stroke({ color: palette.warm, width: 1.5 });
    return { x, y };
  }

  function drawMenu(): void {
    const g = staticGraphics;
    const cardW = Math.min(320, width - 40);
    const cardH = 330;
    const { x, y } = drawCard(g, cardW, cardH);
    const centerX = x + cardW / 2;

    placeLabel(staticSprites, 'title', centerX, y + 36, 'center', palette.ink);
    placeLabel(staticSprites, 'titleEn', centerX, y + 92, 'center', LABEL_TINT);
    placeLabel(staticSprites, 'tagline', centerX, y + 118, 'center', palette.deep);

    const start = button('start', copy.start[0], centerX - 100, y + 165, 200, 50, () => session.begin());
    buttons.push(start);
    drawButton(g, start, true);
    placeLabel(staticSprites, 'start', centerX, y + 178, 'center', palette.card);

    // 最高纪录：文案在左、纪录分数紧随其后，整体居中
    const bestLabelWidth = glyphFrames.best[2] * 0.5;
    const bestValue = String(session.records.bestScore);
    const bestValueWidth = numberWidth(bestValue, 20);
    const bestLeft = centerX - (bestLabelWidth + 8 + bestValueWidth) / 2;
    placeLabel(staticSprites, 'best', bestLeft, y + 250, 'left', LABEL_TINT);
    placeNumber(staticSprites, bestValue, 20, bestLeft + bestLabelWidth + 8, y + 248, 'left', palette.gold);
  }

  function drawPause(): void {
    const g = staticGraphics;
    const cardW = Math.min(300, width - 40);
    const cardH = 340;
    const { x, y } = drawCard(g, cardW, cardH);
    const centerX = x + cardW / 2;

    placeLabel(staticSprites, 'pauseTitle', centerX, y + 34, 'center', palette.ink);

    const resume = button('resume', copy.resume[0], centerX - 110, y + 92, 220, 48, () => session.togglePause());
    const restart = button('restart', copy.restart[0], centerX - 110, y + 152, 220, 48, () => session.begin());
    const sound = button('sound', copy.sound[0], x + 24, y + 224, cardW - 48, 40, () =>
      session.setSound(!session.records.sound));
    const vibration = button('vibration', copy.vibration[0], x + 24, y + 276, cardW - 48, 40, () =>
      session.setVibration(!session.records.vibration));
    buttons.push(resume, restart, sound, vibration);

    drawButton(g, resume, true);
    placeLabel(staticSprites, 'resume', centerX, y + 104, 'center', palette.card);
    drawButton(g, restart, false);
    placeLabel(staticSprites, 'restart', centerX, y + 164, 'center', palette.ink);

    // 开关行：左侧文案、右侧滑钮，整行都可点
    for (const [item, key, on] of [
      [sound, 'sound', session.records.sound],
      [vibration, 'vibration', session.records.vibration]
    ] as const) {
      drawButton(g, item, false);
      placeLabel(staticSprites, key, item.x + 14, item.y + 10, 'left', palette.ink);
      const switchX = item.x + item.width - 54;
      const switchY = item.y + 9;
      g.roundRect(switchX, switchY, 40, 22, 11).fill(on ? palette.gold : palette.warm);
      g.circle(on ? switchX + 29 : switchX + 11, switchY + 11, 8).fill(palette.card);
    }
  }

  function drawResult(): void {
    const g = staticGraphics;
    const result = session.state.result;
    if (!result) return;
    const cardW = Math.min(310, width - 40);
    const cardH = 366;
    const { x, y } = drawCard(g, cardW, cardH);
    const centerX = x + cardW / 2;

    placeLabel(staticSprites, 'resultTitle', centerX, y + 30, 'center', palette.ink);
    placeLabel(staticSprites, 'resultEn', centerX, y + 70, 'center', LABEL_TINT);

    const rows: [CopyKey, string][] = [
      ['rowHeight', String(result.floors)],
      ['rowScore', String(result.score)],
      ['rowStable', `${Math.round(result.stability * 100)}%`],
      ['rowCombo', `×${result.bestCombo}`]
    ];
    for (const [index, [key, value]] of rows.entries()) {
      const rowY = y + 112 + index * 40;
      placeLabel(staticSprites, key, x + 30, rowY, 'left', LABEL_TINT);
      placeNumber(staticSprites, value, 20, x + cardW - 30, rowY - 4, 'right', palette.ink);
      g.moveTo(x + 30, rowY + 30).lineTo(x + cardW - 30, rowY + 30)
        .stroke({ color: palette.warm, width: 1, alpha: 0.7 });
    }

    const again = button('again', copy.again[0], centerX - 105, y + 292, 210, 50, () => session.begin());
    buttons.push(again);
    drawButton(g, again, true);
    placeLabel(staticSprites, 'again', centerX, y + 305, 'center', palette.card);
  }

  function drawStatic(): void {
    clearStatic();
    buttons = [];
    setSoundEnabled(session.records.sound);

    const phase = session.state.phase;
    if (phase !== 'menu') drawGameplay();
    if (session.state.paused) drawPause();
    else if (phase === 'menu') drawMenu();
    else if (phase === 'result') drawResult();
  }

  function destroyPopup(): void {
    popup?.container.destroy({ children: true });
    popup = undefined;
  }

  function spawnPopup(build: (container: Container) => void): void {
    destroyPopup();
    const container = new Container();
    container.position.set(width / 2, height * 0.36);
    build(container);
    popupLayer.addChild(container);
    popup = { container, age: 0 };
  }

  function feedbackPopup(judgment: Judgment, points: number, combo: number): void {
    // 判定词与 copy.ts 的 perfect/great/good/risky/miss 同名，直接作为字形键
    const wordKey = judgment;
    const tint = judgment === 'perfect' || judgment === 'great' ? palette.gold
      : judgment === 'miss' ? DANGER : palette.ink;
    spawnPopup(container => {
      placeLabel(container, wordKey, 0, -26, 'center', tint);
      if (points > 0) placeNumber(container, `+${points}`, 34, 0, 6, 'center', tint);
      if (combo > 1) {
        const comboWidth = numberWidth(String(combo), 24) + 6 + glyphFrames.comboWord[2] * 0.5;
        let cursor = -comboWidth / 2;
        cursor += placeLabel(container, 'comboWord', cursor, 44, 'left', LABEL_TINT) + 6;
        placeNumber(container, `×${combo}`, 24, cursor, 40, 'left', tint);
      }
    });
  }

  function handleEvent(event: SessionEvent): void {
    switch (event.kind) {
      case 'landed':
        feedbackPopup(event.judgment, event.points, event.combo);
        playLand(event.judgment === 'perfect' || event.judgment === 'great');
        if (session.records.vibration && (event.judgment === 'perfect' || event.judgment === 'great')) {
          vibrate('light');
        }
        break;
      case 'missed':
        feedbackPopup('miss', 0, 0);
        playMiss();
        if (session.records.vibration) vibrate('medium');
        break;
      case 'stageUp':
        spawnPopup(container => {
          placeLabel(container, stageKeys[Math.min(event.stage, stageKeys.length - 1)], 0, -12, 'center', palette.gold);
        });
        break;
      case 'collapsed':
        playCollapse();
        if (session.records.vibration) vibrate('heavy');
        break;
      case 'result':
        destroyPopup();
        break;
    }
  }

  function updatePopup(delta: number): void {
    if (!popup) return;
    popup.age += delta;
    const life = 1.1;
    const ratio = popup.age / life;
    if (ratio >= 1) {
      destroyPopup();
      return;
    }
    // 前 15% 弹出，随后上浮，尾段淡出
    const rise = Math.min(1, ratio / 0.15);
    popup.container.y = height * 0.36 - 46 * (rise + (ratio - 0.15) * 0.5);
    popup.container.alpha = ratio < 0.65 ? 1 : 1 - (ratio - 0.65) / 0.35;
    const scale = 0.86 + 0.14 * (1 - Math.pow(1 - rise, 3));
    popup.container.scale.set(scale);
  }

  function updateDanger(delta: number): void {
    dangerGraphics.clear();
    const active = session.state.danger
      && ['swing', 'drop', 'settle', 'collapse'].includes(session.state.phase);
    if (!active) {
      flashOn = false;
      return;
    }
    flashTimer += delta;
    if (flashTimer >= 0.28) {
      flashTimer = 0;
      flashOn = !flashOn;
    }
    if (flashOn) {
      dangerGraphics.rect(3, 3, width - 6, height - 6)
        .stroke({ color: DANGER, width: 3, alpha: 0.9 });
    }
  }

  function contains(item: UIButton, point: Point): boolean {
    return point.x >= item.x && point.x < item.x + item.width
      && point.y >= item.y && point.y < item.y + item.height;
  }

  function modalOpen(): boolean {
    return session.state.phase === 'menu' || session.state.phase === 'result' || session.state.paused;
  }

  // 初始尺寸即入参，直接画首帧；后续尺寸变化走 resize
  drawnWidth = width;
  drawnHeight = height;
  drawStatic();

  return {
    resize(nextWidth: number, nextHeight: number) {
      width = nextWidth;
      height = nextHeight;
      drawnWidth = nextWidth;
      drawnHeight = nextHeight;
      destroyPopup();
      drawStatic();
    },
    onFrame(delta: number) {
      // 事件先取走，反馈与音效只触发一次
      for (const event of session.drainEvents()) handleEvent(event);
      if (session.state.revision !== drawnRevision || width !== drawnWidth || height !== drawnHeight) {
        drawnRevision = session.state.revision;
        drawnWidth = width;
        drawnHeight = height;
        drawStatic();
      }
      updatePopup(delta);
      updateDanger(delta);
    },
    beginGesture(point: Point) {
      const target = buttons.find(item => contains(item, point));
      if (target) {
        pressedId = target.id;
        drawStatic();
        return {
          move(next: Point) {
            const inside = contains(target, next);
            if (inside !== (pressedId === target.id)) {
              pressedId = inside ? target.id : undefined;
              drawStatic();
            }
          },
          release(next: Point) {
            const fire = contains(target, next);
            pressedId = undefined;
            if (fire) target.action();
            else drawStatic();
          },
          cancel() {
            pressedId = undefined;
            drawStatic();
          }
        };
      }
      // 面板打开时吞掉触摸，避免穿透到场景误释放
      if (modalOpen()) return { move() {}, release() {}, cancel() {} };
      return undefined;
    },
    inspectControls(): readonly HudControlBounds[] {
      return buttons.map(item => ({
        id: item.id, label: item.label,
        x: item.x, y: item.y, width: item.width, height: item.height
      }));
    }
  };
}
