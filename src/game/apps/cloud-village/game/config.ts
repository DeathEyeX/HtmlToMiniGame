// 云端筑村的手感与判定参数。数值集中在这里，浏览器联调时只改本文件。
import { DECK_WIDTH } from '../content';

/** 钟摆吊装：绕吊钩摆动，释放瞬间把角速度换算成平抛初速，落点因此需要预判。 */
export const swing = {
  /** 摆角（弧度）：±0.36 时水平扫幅约 ±1.9，配合平抛漂移正好覆盖「精准到滑落」的整段判定 */
  amplitude: 0.36,
  /** 摆动周期（秒），偏慢的节奏配合水墨画面；周期越长 Perfect 的时机窗口越宽 */
  period: 3.6,
  /** 吊绳长度 */
  rope: 5.5,
  /** 静止时屋脚离承接面的净空，决定下落时间 */
  clearance: 3.0
};

/** 平抛下落：水平方向按纸片屋的空气阻尼衰减，HUD 预判线与实际判定共用同一组参数。 */
export const fall = {
  gravity: 40,
  drag: 3.0,
  /** 固定积分步长：预判模拟与实际下落都用 1/240，保证准星与落点完全一致 */
  step: 1 / 240
};

/**
 * 落点误差分级（相对承接面中心的水平距离）。
 * Perfect ±0.2 在摆速约 3.7 单位/秒下约合 ±110ms 的触屏窗口，配合预判准星可稳定打出。
 */
export const judge = {
  perfect: 0.2,
  great: 0.55,
  good: 1.1,
  /** 承接面半宽：重心越过平台边即滑落（miss），与 DECK_WIDTH 同源 */
  missLimit: DECK_WIDTH / 2
};

/** 各判定的基础分；实际得分再乘连击（见 evaluate.scoreFor）。 */
export const scoring = { perfect: 200, great: 120, good: 60, risky: 20 };

/** 每次落点对稳定度的加减：精准回正、偏移损耗，数值直接来自示意图的核心玩法说明。 */
export const stabilityDelta = {
  perfect: 0.06,
  great: 0.02,
  good: -0.04,
  risky: -0.12,
  miss: -0.08
};
/** 滑落房屋翻下平台的额外停留（秒），让玩家看清失手再进入下一轮。 */
export const missSettleSeconds = 0.8;

/** 落定到下一次吊装的间隔（秒），给 Perfect 反馈留出读数时间。 */
export const settleSeconds = 0.45;
/** 从开始坍塌到进入结算的时长，场景按同一时长播放散落动画。 */
export const collapseSeconds = 2.4;
/** 稳定度低于此线时 HUD 闪烁告警。 */
export const dangerLine = 0.3;
