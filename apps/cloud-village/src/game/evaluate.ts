// 落点判定、计分、稳定度与重心余量：纯函数，供 session 驱动，也便于单独回归。
import { BASE_HALF, DECK_WIDTH } from '../content';
import { judge, scoring, stabilityDelta } from './config';

export type Judgment = 'perfect' | 'great' | 'good' | 'risky' | 'miss';

/** 叠层模块的最小几何口径：x 为模块中心，y 为模块底面。 */
export interface StackModule {
  x: number;
  y: number;
}

/** 误差按对齐程度分级；超过承接面半宽表示重心越出平台，会滑落而不是堆叠。 */
export function judgeDrop(error: number): Judgment {
  const distance = Math.abs(error);
  if (distance <= judge.perfect) return 'perfect';
  if (distance <= judge.great) return 'great';
  if (distance <= judge.good) return 'good';
  if (distance <= judge.missLimit) return 'risky';
  return 'miss';
}

/**
 * 计分与连击：Perfect/Great 推高连击再乘基础分（Perfect ×4 时 +800，与示意图一致）；
 * Good 保持连击但不增长，Risky/Miss 清零，让「只求稳不求准」拿不到高分。
 */
export function scoreFor(judgment: Judgment, combo: number): { points: number; combo: number } {
  if (judgment === 'perfect' || judgment === 'great') {
    const next = combo + 1;
    const base = judgment === 'perfect' ? scoring.perfect : scoring.great;
    return { points: base * next, combo: next };
  }
  if (judgment === 'good') return { points: scoring.good * Math.max(combo, 1), combo };
  if (judgment === 'risky') return { points: scoring.risky * Math.max(combo, 1), combo: 0 };
  return { points: 0, combo: 0 };
}

export function stabilityAfter(current: number, judgment: Judgment): number {
  return Math.min(1, Math.max(0, current + stabilityDelta[judgment]));
}

/** 整塔水平重心：各层等重（质量差异不进 v1 手感），取落点平均值。 */
export function towerCog(modules: readonly StackModule[]): number {
  if (!modules.length) return 0;
  let sum = 0;
  for (const module of modules) sum += module.x;
  return sum / modules.length;
}

/**
 * 重心余量：每个承重面单独算「余量 / 半宽」再取最小值，落在 0..1。
 * - 底层承接面是岩崖顶台（半宽 BASE_HALF），压整塔组合重心；
 * - 层间接力面是屋顶平台（半宽 DECK_WIDTH/2），压它上方所有模块的组合重心。
 * 余量 ≤ 0 表示重心越出支撑边，对应示意图④「重心过度偏移导致倒塌」——
 * 它让「一直往同一侧偏」在稳定度还很高时也会倒，结算里 92% 稳定度仍坍塌即此路径。
 */
export function geometricStability(modules: readonly StackModule[]): number {
  if (!modules.length) return 1;
  const deckHalf = DECK_WIDTH / 2;
  let worst = (BASE_HALF - Math.abs(towerCog(modules))) / BASE_HALF;
  for (let index = 0; index < modules.length - 1; index++) {
    let sum = 0;
    for (let above = index + 1; above < modules.length; above++) sum += modules[above].x;
    const cog = sum / (modules.length - index - 1);
    worst = Math.min(worst, (deckHalf - Math.abs(cog - modules[index].x)) / deckHalf);
  }
  return Math.max(0, Math.min(1, worst));
}

/**
 * 两条独立的坍塌条件，对应示意图②③④：
 * 稳定度被偏移耗尽（失稳），或任一承重面的重心余量归零（歪斜倾倒）。
 */
export function shouldCollapse(stability: number, geo: number): boolean {
  return stability <= 0 || geo <= 0;
}
