// 云端筑村的共享内容：示意图色板、房屋进化阶段与叠层几何口径。
// Three 场景与 Pixi HUD 都从这里取值，保证两侧对同一批房屋的尺寸、颜色理解一致。

/** 参考图视觉体系色板：灰阶水墨 + 香槟金点缀，金色只用于 Perfect、纪录与强调。 */
export const palette = {
  paper: 0xf4f2ed,
  card: 0xfbfaf6,
  warm: 0xd9d7d0,
  light: 0xb7b7b1,
  mid: 0x82847f,
  deep: 0x454744,
  ink: 0x242624,
  gold: 0xb79a60,
  lamp: 0xf6e3b0
} as const;

export interface StageDef {
  /** 阶段名用于 HUD 展示与素材命名 */
  readonly name: string;
  /** 进化区间来自示意图「房屋进化序列」，按已建成层数推进 */
  readonly from: number;
  readonly to: number;
  /** 地基高；房屋地基与屋顶平台同宽，落点判定因此只有一个水平口径 */
  readonly foundation: number;
  readonly body: number;
  readonly roof: number;
}

export const stages: readonly StageDef[] = [
  { name: '草屋', from: 1, to: 5, foundation: 0.35, body: 2.0, roof: 1.1 },
  { name: '木屋', from: 6, to: 10, foundation: 0.35, body: 2.1, roof: 1.05 },
  { name: '石屋', from: 11, to: 15, foundation: 0.4, body: 2.2, roof: 1.0 },
  { name: '砖屋', from: 16, to: 20, foundation: 0.4, body: 2.3, roof: 0.95 },
  { name: '瓦房', from: 21, to: 30, foundation: 0.4, body: 2.4, roof: 1.15 },
  { name: '楼阁', from: 31, to: 999, foundation: 0.45, body: 4.3, roof: 1.35 }
];

/** 屋顶平台（下一层落点）在屋脊上的支座与台板厚度，平台顶面即下一层的地基底面。 */
export const platform = { pedestal: 0.3, deck: 0.18 };

/** 屋脚（地基）宽度：塔身模块的水平口径。 */
export const HOUSE_FOOT = 3.0;
/** 屋顶平台（承接面）比屋脚略宽，落点误差超过它的一半时重心越出平台。 */
export const DECK_WIDTH = 3.4;
/** 岩崖顶台半宽：整体重心越界即坍塌，比单层平台宽，给偏移堆叠留出累积空间。 */
export const BASE_HALF = 3.0;

export function stageOf(floor: number): number {
  for (let index = stages.length - 1; index >= 0; index--) {
    if (floor >= stages[index].from) return index;
  }
  return 0;
}

/** 单层模块总高：地基 + 墙体 + 屋脊起坡 + 平台支座 + 平台台板，与 three/houses.ts 的构造一致。 */
export function stageHeight(stage: StageDef): number {
  return stage.foundation + stage.body + stage.roof + platform.pedestal + platform.deck;
}
