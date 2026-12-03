import { tuning } from './config';
import type { Judgment, ModuleInstance, StabilityReport, TowerTransform } from './types';

export function clamp01(value: number) {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

// 主玩法只沿左右轴判定，用区间交集近似有效支撑比例。
export function overlapRatio(contactCenter: number, contactWidth: number, supportCenter: number, supportWidth: number) {
  const left = Math.max(contactCenter - contactWidth / 2, supportCenter - supportWidth / 2);
  const right = Math.min(contactCenter + contactWidth / 2, supportCenter + supportWidth / 2);
  const overlap = Math.max(0, right - left);
  return clamp01(overlap / contactWidth);
}

export interface DropVerdict {
  judgment: Judgment;
  ratio: number;
  error: number;
}

export function judgeDrop(error: number, contactWidth: number, supportWidth: number): DropVerdict {
  const ratio = overlapRatio(0, contactWidth, error, supportWidth);
  const centered = Math.abs(error) <= contactWidth * tuning.perfectRatio;
  if (centered && ratio > 0.99) return { judgment: 'perfect', ratio, error };
  if (ratio >= tuning.greatRatio) return { judgment: 'great', ratio, error };
  if (ratio >= tuning.goodRatio) return { judgment: 'good', ratio, error };
  if (ratio >= tuning.riskyRatio) return { judgment: 'risky', ratio, error };
  return { judgment: 'failed', ratio, error };
}

export interface ScoreGain {
  points: number;
  combo: number;
}

// 只有 Perfect 累加连击；连续 Perfect 依次增加 25 分奖励，上限 150。
export function scoreFor(judgment: Judgment, previousCombo: number): ScoreGain {
  if (judgment === 'failed') return { points: 0, combo: 0 };
  if (judgment === 'perfect') {
    const combo = previousCombo + 1;
    return { points: 100 + Math.min(150, 25 * (combo - 1)), combo };
  }
  const base = judgment === 'great' ? 60 : judgment === 'good' ? 40 : 20;
  return { points: base, combo: 0 };
}

// 从底向上累计姿态。模块底面横向位置就是它的落点，落点偏差逐层累积成塔身偏移。
// 当前版本为刚性叠层：层间不引入摆动角，jointAngle 只在需要恢复摆动物理时才有非零值。
export function computeTower(tower: readonly ModuleInstance[], foundationY: number): TowerTransform[] {
  const transforms: TowerTransform[] = [];
  let baseY = foundationY;
  let angle = 0;
  for (const module of tower) {
    angle += module.jointAngle;
    const baseX = module.x;
    const topX = baseX - Math.sin(angle) * module.moduleHeight;
    const topY = baseY + Math.cos(angle) * module.moduleHeight;
    transforms.push({ baseX, baseY, angle, topX, topY });
    baseY = topY;
  }
  return transforms;
}

// 每个连接面单独评估：上方子结构的组合重心投影到该连接面的有效支撑范围。
export function stabilityReport(
  tower: readonly ModuleInstance[], transforms: readonly TowerTransform[]
): StabilityReport {
  let weakest = 0;
  let staticStability = 1;
  let stress = 0;
  let leanX = 0;
  for (let index = 0; index < tower.length; index++) {
    let mass = 0;
    let moment = 0;
    for (let above = index; above < tower.length; above++) {
      const module = tower[above];
      const transform = transforms[above];
      // 组合重心近似取模块高度 42% 处，平台质量已计入模块质量。
      const height = module.moduleHeight * 0.42;
      const x = transform.baseX - Math.sin(transform.angle) * height;
      mass += module.mass;
      moment += module.mass * x;
    }
    const centerX = moment / mass;
    // 支撑面属于下一层平台（首层为地基），落点偏差因此直接体现为重心外移。
    const supportX = index === 0 ? 0 : transforms[index - 1].topX;
    const half = (index === 0 ? tuning.foundationWidth : tower[index - 1].connector.supportWidth) / 2;
    const margin = half - Math.abs(centerX - supportX);
    // 重心在支撑面内时保持 0.5 以上，越出边缘才快速下降，所以偏移堆叠先警告再摍塌。
    const local = clamp01(0.5 + margin / (half * 2));
    if (local < staticStability) {
      staticStability = local;
      weakest = index;
    }
    stress = Math.max(stress, Math.abs(tower[index].jointAngle) * 1.6 + Math.abs(tower[index].jointVelocity) * 0.18);
    if (index === 0) leanX = centerX - supportX;
  }
  stress = clamp01(stress);
  return {
    stability: clamp01(staticStability - stress * 0.25),
    staticStability,
    stress,
    weakest,
    leanX
  };
}

export function towerHeight(transforms: readonly TowerTransform[], foundationY: number) {
  return transforms.length ? transforms[transforms.length - 1].topY - foundationY : 0;
}
