import type { GameMode, PlatformMetrics, PlatformType, StageId } from './types';

// 参考图与美术重构提示词约定的色板：水墨灰阶 + 青色系，UI 用亮色拉对比。
export const palette = {
  paper: 0xf4f2ed,
  moon: 0xfbf8f0,
  warm: 0xd9d7d0,
  light: 0xb7b7b1,
  slate: 0x8fa9a6,
  slateDeep: 0x4e7a78,
  jade: 0x5e9e8f,
  mid: 0x82847f,
  deep: 0x454744,
  ink: 0x242624,
  gold: 0xc9a227,
  vermilion: 0xc8503c,
  glowPaper: 0xf6e3b0
} as const;

export const tuning = {
  // 房屋占地正方形，承接宽度略大于落地接触面，确保 Perfect 对齐时重叠率为 100%。
  moduleWidth: 4,
  contactWidth: 3.2,
  foundationWidth: 4.4,
  foundationTopY: 0,
  // 重力与下垂速度按手感调过：释放时垂直速度归零，只保留横向惯性。
  gravity: 26,
  swingAmplitudeDeg: 21,
  swingAmplitudeMaxDeg: 33,
  swingPeriod: 2.7,
  swingPeriodMin: 1.9,
  ropeLength: 7.6,
  // 悬挂底面与承接面的距离，决定下落时间与预判空间。
  dropLead: 3.2,
  hookClearance: 0.95,
  // 释放继承横向惯性的比例与下落段空气阻尼：保留预判压力，又不至于让落点完全脱离手感。
  releaseInherit: 0.5,
  airDrag: 2,
  perfectRatio: 0.05,
  greatRatio: 0.85,
  goodRatio: 0.65,
  riskyRatio: 0.4,
  lives: 3,
  classicTarget: 10,
  connectorBuildSeconds: 0.24,
  connectorSettleSeconds: 0.12,
  settleSeconds: 0.45,
  failSettleSeconds: 0.9,
  collapseSeconds: 2.2,
  dangerStability: 0.42,
  collapseStability: 0.12,
  collapseSustain: 1,
  balanceSavedGain: 60,
  maxSubSteps: 4
} as const;

export const platformMetrics: Record<PlatformType, PlatformMetrics> = {
  stone: { type: 'stone', label: '石头', thickness: 0.46, supportWidth: 3.4, mass: 46 },
  wood: { type: 'wood', label: '木架', thickness: 0.42, supportWidth: 3.4, mass: 34 },
  steel: { type: 'steel', label: '钢构', thickness: 0.34, supportWidth: 3.4, mass: 28 },
  floating: { type: 'floating', label: '悬浮', thickness: 0.38, supportWidth: 3.4, mass: 24 }
};

export interface StageConfig {
  id: StageId;
  label: string;
  subtitle: string;
  from: number;
  to: number;
  templates: readonly string[];
}

// 文明推进按成功建造数计算；阶段区间与任务书一致，超出后停留在最后阶段。
export const stages: readonly StageConfig[] = [
  { id: 'straw', label: '草屋', subtitle: '茅草与绳结', from: 1, to: 5, templates: ['straw-hut', 'straw-bamboo'] },
  { id: 'wood', label: '木屋', subtitle: '外露梁柱', from: 6, to: 10, templates: ['wood-plank', 'wood-porch'] },
  { id: 'stone', label: '石屋', subtitle: '石砌墙与深窗', from: 11, to: 15, templates: ['stone-keep'] },
  { id: 'brick', label: '砖屋', subtitle: '砖石与门楼', from: 16, to: 20, templates: ['brick-house'] },
  { id: 'tile', label: '瓦房', subtitle: '白墙灰瓦', from: 21, to: 30, templates: ['tile-court'] },
  { id: 'pavilion', label: '楼阁', subtitle: '飞檐与回廊', from: 31, to: 45, templates: ['pavilion-tower'] },
  { id: 'workshop', label: '云上工坊', subtitle: '钢架金属托架', from: 46, to: 60, templates: ['steel-workshop'] },
  { id: 'wonder', label: '云上奇观', subtitle: '浮石托台', from: 61, to: Number.POSITIVE_INFINITY, templates: ['cloud-wonder'] }
];

export function stageIndexFor(nextHouse: number) {
  for (let index = stages.length - 1; index >= 0; index--) {
    if (nextHouse >= stages[index].from) return index;
  }
  return 0;
}

export const modeTargets: Record<GameMode, number> = {
  classic: tuning.classicTarget,
  endless: 0
};
