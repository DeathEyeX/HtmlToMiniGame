import { Container, Graphics, ImageSource, Rectangle, Sprite, Texture } from 'pixi.js';
import type { HudGesture } from '../../../../src/framework/platform/wechat/WechatPlatform';
import { palette } from '../game/config';
import type { Session, Snapshot } from '../game/session';
import type { Judgment } from '../game/types';
import { uiCopy } from './copy';
import { cell, columns, glyphs } from './glyphs';

type Point = Parameters<HudGesture['move']>[0];

interface Control {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const ink = palette.ink;
const paper = palette.paper;
const warm = palette.warm;
const mid = palette.mid;
const deep = palette.deep;
const gold = palette.gold;

function isNarrow(char: string) {
  return char.charCodeAt(0) < 128;
}

function advanceFor(char: string) {
  if (char === ' ') return 0.4;
  return isNarrow(char) ? 0.55 : 1.02;
}

function formatNumber(value: number) {
  return Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

const judgmentCopy: Record<Judgment, string> = {
  perfect: uiCopy.perfect,
  great: uiCopy.great,
  good: uiCopy.good,
  risky: uiCopy.risky,
  failed: uiCopy.failed
};

export function createSkyVillageHud(
  stage: Container, width: number, height: number, session: Session, image: WechatMinigame.Image
) {
  const art = new Graphics();
  const labels = new Container();
  stage.addChild(art, labels);

  const source = new ImageSource({
    resource: image as unknown as HTMLImageElement,
    width: image.width,
    height: image.height
  });
  const textures = new Map(Array.from(glyphs, (char, index) => [char, new Texture({
    source,
    frame: new Rectangle(index % columns * cell, Math.floor(index / columns) * cell, cell, cell)
  })]));

  const pool: Sprite[] = [];
  let poolIndex = 0;
  const controls: Control[] = [];
  let unit = 1;
  let margin = 16;
  let top = 20;
  let bottom = 600;

  function resetPool() {
    poolIndex = 0;
  }

  function flushPool() {
    for (let index = poolIndex; index < pool.length; index++) pool[index].visible = false;
  }

  function label(
    copy: string, x: number, y: number, size: number, tint: number,
    align: 'left' | 'center' | 'right' = 'left', alpha = 1
  ) {
    const chars = Array.from(copy);
    const advances = chars.map(advanceFor);
    const total = advances.reduce((sum, value) => sum + value, 0) * size;
    let cursor = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    chars.forEach((char, index) => {
      const advance = advances[index] * size;
      const texture = textures.get(char);
      if (texture) {
        let sprite = pool[poolIndex];
        if (!sprite) {
          sprite = new Sprite(texture);
          sprite.anchor.set(0.5);
          pool.push(sprite);
          labels.addChild(sprite);
        }
        sprite.texture = texture;
        sprite.visible = true;
        sprite.tint = tint;
        sprite.alpha = alpha;
        sprite.setSize(size);
        sprite.position.set(cursor + advance / 2, y);
        poolIndex += 1;
      }
      cursor += advance;
    });
    return total;
  }

  function measure() {
    unit = Math.min(width / 390, height / 720);
    margin = 16 * unit;
    let safeTop = 0;
    let screenHeight = height;
    let safeBottom = 0;
    if (typeof wx !== 'undefined' && wx.getSystemInfoSync) {
      const info = wx.getSystemInfoSync();
      safeTop = info.safeArea?.top ?? 0;
      screenHeight = info.screenHeight ?? height;
      safeBottom = Math.max(0, screenHeight - (info.safeArea?.bottom ?? screenHeight));
    }
    top = safeTop + 14 * unit;
    bottom = height - safeBottom - 20 * unit;
  }

  function card(x: number, y: number, w: number, h: number, alpha = 0.9, radius = 10) {
    art.roundRect(x, y, w, h, radius * unit).fill({ color: paper, alpha }).stroke({ color: warm, width: 1, alpha: 0.9 });
  }

  function houseIcon(x: number, y: number, size: number, filled: boolean) {
    const roof = [x, y + size * 0.55, x + size * 0.5, y + size * 0.06, x + size, y + size * 0.55];
    art.poly(roof).fill({ color: filled ? ink : paper, alpha: filled ? 0.88 : 0.6 }).stroke({ color: ink, width: 1, alpha: 0.75 });
    art.rect(x + size * 0.14, y + size * 0.5, size * 0.72, size * 0.44)
      .fill({ color: filled ? ink : paper, alpha: filled ? 0.88 : 0.6 }).stroke({ color: ink, width: 1, alpha: 0.75 });
  }

  function button(id: string, x: number, y: number, w: number, h: number, caption: string, primary = false, sub = '') {
    art.roundRect(x, y, w, h, 9 * unit)
      .fill({ color: primary ? ink : paper, alpha: primary ? 0.94 : 0.92 })
      .stroke({ color: primary ? ink : warm, width: 1, alpha: primary ? 0.9 : 1 });
    if (sub) {
      label(caption, x + w / 2, y + h / 2 - 7 * unit, 14 * unit, primary ? paper : ink, 'center');
      label(sub, x + w / 2, y + h / 2 + 10 * unit, 8.5 * unit, primary ? warm : mid, 'center');
    } else {
      label(caption, x + w / 2, y + h / 2, 14 * unit, primary ? paper : ink, 'center');
    }
    controls.push({ id, x, y, w, h });
  }

  function drawFeedback(snapshot: Snapshot) {
    const feedback = session.feedback();
    if (!feedback || snapshot.phase === 'menu' || snapshot.phase === 'result') return;
    const age = snapshot.elapsed - feedback.at;
    if (age < 0 || age > 1.2) return;
    const alpha = Math.min(1, 1 - age / 1.2);
    const y = height * 0.44 - age * 18 * unit;
    const perfect = feedback.judgment === 'perfect';
    if (perfect) {
      label(`${uiCopy.perfect}! +${feedback.points}`, width / 2, y, 26 * unit, gold, 'center', alpha);
      label(`${uiCopy.combo} ×${feedback.combo}`, width / 2, y + 27 * unit, 12 * unit, gold, 'center', alpha);
      art.moveTo(width / 2 - 62 * unit, y - 22 * unit).lineTo(width / 2 + 62 * unit, y - 22 * unit)
        .stroke({ color: gold, width: 1, alpha: alpha * 0.75 });
    } else if (feedback.judgment === 'failed') {
      label(judgmentCopy.failed, width / 2, y, 18 * unit, deep, 'center', alpha);
    } else {
      label(`${judgmentCopy[feedback.judgment]} +${feedback.points}`, width / 2, y, 18 * unit, deep, 'center', alpha);
    }
  }

  function drawBanner(snapshot: Snapshot) {
    const banner = session.banner();
    if (!banner || snapshot.phase === 'menu') return;
    const age = snapshot.elapsed - banner.at;
    if (age < 0 || age > 2.6) return;
    const alpha = age > 1.9 ? Math.max(0, 1 - (age - 1.9) / 0.7) : Math.min(1, age / 0.25);
    const y = top + 78 * unit;
    label(banner.label, width / 2, y, 21 * unit, ink, 'center', alpha);
    label(banner.subtitle, width / 2, y + 21 * unit, 9 * unit, mid, 'center', alpha);
    art.moveTo(width / 2 - 26 * unit, y + 32 * unit).lineTo(width / 2 + 26 * unit, y + 32 * unit)
      .stroke({ color: gold, width: 1, alpha: alpha * 0.8 });
  }

  function drawSaved(snapshot: Snapshot) {
    const stamp = session.savedAt();
    if (stamp === undefined) return;
    const age = snapshot.elapsed - stamp;
    if (age < 0 || age > 1.6) return;
    label(uiCopy.balanceSaved, width / 2, height * 0.52, 12 * unit, deep, 'center', Math.max(0, 1 - age / 1.6));
  }

  function drawPlay(snapshot: Snapshot) {
    const scoreWidth = 118 * unit;
    const scoreHeight = 54 * unit;
    card(margin, top, scoreWidth, scoreHeight);
    label(uiCopy.score, margin + 12 * unit, top + 13 * unit, 8 * unit, mid);
    label(formatNumber(snapshot.score), margin + 12 * unit, top + 34 * unit, 23 * unit, ink);

    if (snapshot.combo > 1) {
      const chipY = top + scoreHeight + 8 * unit;
      card(margin, chipY, 92 * unit, 22 * unit, 0.92, 6);
      label(`${uiCopy.combo} ×${snapshot.combo}`, margin + 46 * unit, chipY + 11 * unit, 8.5 * unit, gold, 'center');
    }

    const pauseSize = 32 * unit;
    const pauseX = width - margin - pauseSize;
    art.roundRect(pauseX, top, pauseSize, pauseSize, 9 * unit).fill({ color: paper, alpha: 0.92 })
      .stroke({ color: warm, width: 1 });
    art.rect(pauseX + 11 * unit, top + 9 * unit, 4 * unit, pauseSize - 18 * unit).fill({ color: ink, alpha: 0.9 });
    art.rect(pauseX + 17 * unit, top + 9 * unit, 4 * unit, pauseSize - 18 * unit).fill({ color: ink, alpha: 0.9 });
    controls.push({ id: 'pause', x: pauseX, y: top, w: pauseSize, h: pauseSize });

    const rightWidth = 100 * unit;
    const rightX = width - margin - rightWidth;
    const rightY = top + pauseSize + 8 * unit;
    card(rightX, rightY, rightWidth, 56 * unit);
    label(uiCopy.houses, rightX + 12 * unit, rightY + 13 * unit, 8 * unit, mid);
    label(String(snapshot.houses).padStart(2, '0'), rightX + rightWidth - 12 * unit, rightY + 32 * unit, 21 * unit, ink, 'right');
    for (let index = 0; index < 3; index++) {
      houseIcon(rightX + 12 * unit + index * 15 * unit, rightY + 40 * unit, 10 * unit, index < snapshot.lives);
    }

    const stabHeight = 54 * unit;
    const stabY = bottom - stabHeight;
    card(margin, stabY, width - margin * 2, stabHeight);
    label(uiCopy.stability, margin + 12 * unit, stabY + 14 * unit, 8 * unit, mid);
    label(snapshot.stageLabel, width - margin - 12 * unit, stabY + 14 * unit, 8.5 * unit, deep, 'right');
    if (snapshot.connectorBuilding) label(uiCopy.building, width / 2, stabY + 14 * unit, 8 * unit, gold, 'center');

    const segments = 10;
    const gap = 4 * unit;
    const segmentY = stabY + 28 * unit;
    const segmentHeight = 9 * unit;
    const usable = width - margin * 2 - 24 * unit - gap * (segments - 1);
    const segmentWidth = usable / segments;
    const filled = Math.round(Math.max(0, Math.min(1, snapshot.stability)) * segments);
    for (let index = 0; index < segments; index++) {
      art.roundRect(margin + 12 * unit + index * (segmentWidth + gap), segmentY, segmentWidth, segmentHeight, 2 * unit)
        .fill({ color: index < filled ? ink : warm, alpha: index < filled ? 0.86 : 0.9 });
    }

    if (snapshot.danger) {
      const pulse = 0.45 + 0.35 * Math.sin(snapshot.elapsed * 9);
      art.rect(1, 1, width - 2, height - 2).stroke({ color: ink, width: 3 * unit, alpha: pulse * 0.6 });
      label(uiCopy.danger, width / 2, bottom - 70 * unit, 11 * unit, ink, 'center', pulse);
    } else if (snapshot.showHint) {
      const hintWidth = 148 * unit;
      const hintX = width / 2 - hintWidth / 2;
      const hintY = bottom - 82 * unit;
      art.roundRect(hintX, hintY, hintWidth, 24 * unit, 12 * unit)
        .fill({ color: paper, alpha: 0.94 }).stroke({ color: warm, width: 1, alpha: 0.9 });
      label(uiCopy.hint, width / 2, hintY + 12 * unit, 10 * unit, deep, 'center', 0.95);
    }

    drawFeedback(snapshot);
    drawBanner(snapshot);
    drawSaved(snapshot);
  }

  function drawMenu(snapshot: Snapshot) {
    const cardWidth = width - margin * 6;
    const cardX = (width - cardWidth) / 2;
    card(cardX, top, cardWidth, 92 * unit, 0.92, 12);
    label(uiCopy.title, width / 2, top + 32 * unit, 27 * unit, ink, 'center');
    label(uiCopy.subtitle, width / 2, top + 54 * unit, 8 * unit, mid, 'center');
    art.moveTo(width / 2 - 26 * unit, top + 66 * unit).lineTo(width / 2 + 26 * unit, top + 66 * unit)
      .stroke({ color: gold, width: 1, alpha: 0.9 });
    label(uiCopy.tagline, width / 2, top + 80 * unit, 8 * unit, deep, 'center');

    const buttonWidth = Math.min(width - margin * 4, 250 * unit);
    const buttonX = (width - buttonWidth) / 2;
    const firstY = height * 0.78;
    button('classic', buttonX, firstY, buttonWidth, 44 * unit, uiCopy.classic, true, uiCopy.classicSub);
    button('endless', buttonX, firstY + 54 * unit, buttonWidth, 44 * unit, uiCopy.endless, false, uiCopy.endlessSub);
    label(`${uiCopy.best} ${formatNumber(snapshot.best)}`, width / 2, firstY + 116 * unit, 9 * unit, deep, 'center');
  }

  function overlay(heightUnits: number) {
    art.rect(0, 0, width, height).fill({ color: paper, alpha: 0.82 });
    const cardHeight = heightUnits * unit;
    const cardWidth = width - margin * 3;
    const cardX = (width - cardWidth) / 2;
    const cardY = (height - cardHeight) / 2;
    card(cardX, cardY, cardWidth, cardHeight, 0.97, 12);
    return { cardX, cardY, cardWidth, cardHeight };
  }

  function drawPause() {
    const panel = overlay(232);
    const centerX = width / 2;
    label(uiCopy.paused, centerX, panel.cardY + 34 * unit, 20 * unit, ink, 'center');
    art.moveTo(centerX - 24 * unit, panel.cardY + 50 * unit).lineTo(centerX + 24 * unit, panel.cardY + 50 * unit)
      .stroke({ color: gold, width: 1, alpha: 0.9 });
    const buttonWidth = panel.cardWidth - 40 * unit;
    const buttonX = panel.cardX + 20 * unit;
    button('resume', buttonX, panel.cardY + 72 * unit, buttonWidth, 42 * unit, uiCopy.resume, true);
    button('restart', buttonX, panel.cardY + 124 * unit, buttonWidth, 42 * unit, uiCopy.restart);
    button('home', buttonX, panel.cardY + 176 * unit, buttonWidth, 42 * unit, uiCopy.home);
  }

  function drawResult(snapshot: Snapshot) {
    const result = snapshot.result;
    if (!result) return;
    const panel = overlay(300);
    const centerX = width / 2;
    label(result.success ? uiCopy.complete : uiCopy.terminated, centerX, panel.cardY + 34 * unit, 21 * unit, ink, 'center');
    label(uiCopy.subtitle, centerX, panel.cardY + 52 * unit, 8 * unit, mid, 'center');
    if (result.newBest) label(uiCopy.newRecord, centerX, panel.cardY + 70 * unit, 9 * unit, gold, 'center');

    const rows: [string, string][] = [
      [uiCopy.housesRow, String(result.houses)],
      [uiCopy.height, `${result.height.toFixed(1)} ${uiCopy.meter}`],
      [uiCopy.score, formatNumber(result.score)],
      [uiCopy.accuracy, `${result.houses ? Math.round(result.perfect / result.houses * 100) : 0}%`],
      [uiCopy.maxComboRow, `×${result.maxCombo}`]
    ];
    rows.forEach(([key, value], index) => {
      const y = panel.cardY + 92 * unit + index * 22 * unit;
      label(key, panel.cardX + 24 * unit, y, 9 * unit, mid);
      label(value, panel.cardX + panel.cardWidth - 24 * unit, y, 10 * unit, ink, 'right');
      if (index < rows.length - 1) {
        art.moveTo(panel.cardX + 24 * unit, y + 11 * unit).lineTo(panel.cardX + panel.cardWidth - 24 * unit, y + 11 * unit)
          .stroke({ color: warm, width: 1, alpha: 0.7 });
      }
    });
    label(`${uiCopy.best} ${formatNumber(result.best)}`, centerX, panel.cardY + 218 * unit, 9 * unit, deep, 'center');

    const buttonWidth = (panel.cardWidth - 56 * unit) / 2;
    const buttonX = panel.cardX + 20 * unit;
    button('again', buttonX, panel.cardY + 240 * unit, buttonWidth, 42 * unit, uiCopy.again, true);
    button('home', buttonX + buttonWidth + 16 * unit, panel.cardY + 240 * unit, buttonWidth, 42 * unit, uiCopy.home);
  }

  function draw() {
    art.clear();
    resetPool();
    controls.length = 0;
    const snapshot = session.snapshot();
    if (snapshot.phase === 'menu') {
      drawMenu(snapshot);
    } else {
      drawPlay(snapshot);
      if (snapshot.phase === 'paused') drawPause();
      if (snapshot.phase === 'result') drawResult(snapshot);
    }
    flushPool();
  }

  function inside(control: Control, point: Point) {
    return point.x >= control.x && point.x <= control.x + control.w
      && point.y >= control.y && point.y <= control.y + control.h;
  }

  function run(id: string) {
    if (id === 'pause') session.pause();
    else if (id === 'resume') session.resume();
    else if (id === 'restart' || id === 'again') session.restart();
    else if (id === 'home') session.toMenu();
    else if (id === 'classic') session.begin('classic');
    else if (id === 'endless') session.begin('endless');
    draw();
  }

  function resize(viewWidth: number, viewHeight: number) {
    width = viewWidth;
    height = viewHeight;
    measure();
    draw();
  }

  measure();
  draw();

  return {
    resize,
    refresh: draw,
    dispose() {
      pool.length = 0;
      for (const texture of textures.values()) texture.destroy(false);
      art.destroy();
      labels.destroy({ children: true });
    },
    beginGesture(point: Point): HudGesture | undefined {
      const control = controls.find(item => inside(item, point));
      if (!control) return undefined;
      let valid = true;
      return {
        move(next) {
          if (!inside(control, next)) valid = false;
        },
        release(next) {
          if (valid && inside(control, next)) run(control.id);
        },
        cancel() {
          valid = false;
        }
      };
    }
  };
}
