// 会话状态机：钟摆吊装、平抛落点、判定计分、稳定度与坍塌、模式推进。
// 纯逻辑无渲染依赖；场景每帧读 state 渲染，HUD 按 revision 刷新，事件用 drainEvents 取走。
import { stageHeight, stageOf, stages } from '../content';
import {
  collapseSeconds, dangerLine, fall, missSettleSeconds, settleSeconds, swing
} from './config';
import {
  geometricStability, judgeDrop, scoreFor, shouldCollapse, stabilityAfter, towerCog,
  type Judgment, type StackModule
} from './evaluate';
import { loadRecords, saveRecords, type Records } from './save';

export type Phase = 'menu' | 'swing' | 'drop' | 'settle' | 'collapse' | 'result';

export interface PlacedModule extends StackModule {
  stage: number;
}

export interface HangingHouse {
  stage: number;
  x: number;
  y: number;
}

export interface FallingHouse extends HangingHouse {
  vx: number;
  vy: number;
  /** 翻滚角（弧度）与角速度：滑落时视觉翻下平台 */
  angle: number;
  spin: number;
  missed: boolean;
}

export type SessionEvent =
  | { kind: 'landed'; judgment: Judgment; points: number; combo: number; floors: number }
  | { kind: 'missed' }
  | { kind: 'stageUp'; stage: number }
  | { kind: 'collapsed' }
  | { kind: 'result' };

export interface RunResult {
  score: number;
  floors: number;
  stability: number;
  bestCombo: number;
}

export interface SessionState {
  phase: Phase;
  paused: boolean;
  score: number;
  combo: number;
  bestCombo: number;
  /** 已建成层数 = placed.length */
  floors: number;
  /** 示意图十格稳定度条，0..1，由判定增减 */
  stability: number;
  /** 重心余量 0..1，任一承重面归零即坍塌 */
  geo: number;
  danger: boolean;
  /** 当前吊装/下一层房屋的阶段序号 */
  stage: number;
  placed: PlacedModule[];
  hanging: HangingHouse | undefined;
  falling: FallingHouse | undefined;
  /** 钟摆参数与当前摆角，场景据此画吊绳与弧线 */
  pivotX: number;
  pivotY: number;
  theta: number;
  /** 承接面（当前顶面）中心与高度 */
  targetX: number;
  deckY: number;
  /** 预判落点：path 为世界坐标点对 [x,y,...]，场景画虚线轨迹与准星 */
  prediction: { x: number; path: number[] } | undefined;
  collapseT: number;
  collapseDir: number;
  result: RunResult | undefined;
  /** HUD 刷新节流用：score/combo/floors/stability/phase 变化时自增 */
  revision: number;
}

const STEP = fall.step;
const OMEGA = (Math.PI * 2) / swing.period;
const MAX_PREDICT_STEPS = 960;

function thetaAt(time: number): number {
  // 起摆于左极端（sin(-π/2)=-1），θ'=0，随后自然摆向右侧
  return swing.amplitude * Math.sin(OMEGA * time - Math.PI / 2);
}

function thetaDotAt(time: number): number {
  return swing.amplitude * OMEGA * Math.cos(OMEGA * time - Math.PI / 2);
}

/** 预判与实际下落共用同一积分器，准星才不会和真实落点打架。 */
function integrate(
  body: { x: number; y: number; vx: number; vy: number },
  deckY: number,
  maxSteps: number,
  onStep?: (step: number) => void
): number {
  let step = 0;
  while (body.y > deckY && step < maxSteps) {
    body.vy -= fall.gravity * STEP;
    body.x += body.vx * STEP;
    body.y += body.vy * STEP;
    body.vx *= 1 - fall.drag * STEP;
    step++;
    onStep?.(step);
  }
  return step;
}

/** 主菜单演示塔：六阶各一栋，按示意图「从草屋到云上城」展示完整进化。 */
function buildDemoTower(): PlacedModule[] {
  const offsets = [0, 0.15, -0.1, 0.2, -0.15, 0.1];
  let y = 0;
  return stages.map((stage, index) => {
    const module: PlacedModule = { stage: index, x: offsets[index], y };
    y += stageHeight(stage);
    return module;
  });
}

export function createSession() {
  const records: Records = loadRecords();
  const events: SessionEvent[] = [];
  let swingTime = 0;
  let hangingHeight = 0;
  let settleT = 0;
  let settleFor = settleSeconds;
  let lastSpawnStage = stageOf(1);
  let lastError = 1;
  let accumulator = 0;

  const state: SessionState = {
    phase: 'menu',
    paused: false,
    score: 0,
    combo: 0,
    bestCombo: 0,
    floors: 0,
    stability: 1,
    geo: 1,
    danger: false,
    stage: 0,
    placed: buildDemoTower(),
    hanging: undefined,
    falling: undefined,
    pivotX: 0,
    pivotY: 0,
    theta: 0,
    targetX: 0,
    deckY: 0,
    prediction: undefined,
    collapseT: 0,
    collapseDir: 1,
    result: undefined,
    revision: 0
  };

  function bump(): void {
    state.revision++;
  }

  function syncDanger(): void {
    state.danger = state.stability < dangerLine || state.geo < dangerLine;
  }

  function refreshPrediction(): void {
    // 菜单与摆动阶段都要画预判弧线，让玩家先理解「看准星、等时机」
    if ((state.phase !== 'swing' && state.phase !== 'menu') || !state.hanging) {
      state.prediction = undefined;
      return;
    }
    const theta = state.theta;
    const thetaDot = thetaDotAt(swingTime);
    const ghost = {
      x: state.hanging.x,
      y: state.hanging.y,
      vx: swing.rope * thetaDot * Math.cos(theta),
      vy: swing.rope * thetaDot * Math.sin(theta)
    };
    const path: number[] = [ghost.x, ghost.y];
    integrate(ghost, state.deckY, MAX_PREDICT_STEPS, (step) => {
      if (step % 8 === 0) path.push(ghost.x, ghost.y);
    });
    path.push(ghost.x, state.deckY);
    state.prediction = { x: ghost.x, path };
  }

  function spawn(): void {
    const last = state.placed[state.placed.length - 1];
    state.deckY = last ? last.y + stageHeight(stages[last.stage]) : 0;
    state.targetX = last ? last.x : 0;
    state.pivotX = state.targetX;
    // 净空按屋脚底面算：θ=0 时屋脚恰在 deckY+clearance 上方
    state.pivotY = state.deckY + swing.clearance + swing.rope;
    swingTime = 0;
    state.theta = thetaAt(0);
    const stage = stageOf(state.floors + 1);
    state.stage = stage;
    const bottomX = state.pivotX + swing.rope * Math.sin(state.theta);
    const bottomY = state.pivotY - swing.rope * Math.cos(state.theta);
    state.hanging = { stage, x: bottomX, y: bottomY };
    state.falling = undefined;
    state.phase = 'swing';
    // 进化横幅在新阶段房屋首次吊装时提示
    if (stage !== lastSpawnStage) {
      lastSpawnStage = stage;
      events.push({ kind: 'stageUp', stage });
    }
    refreshPrediction();
    bump();
  }

  function startCollapse(dir: number): void {
    state.phase = 'collapse';
    state.collapseT = 0;
    state.collapseDir = dir || 1;
    events.push({ kind: 'collapsed' });
    bump();
  }

  function resolveContact(): void {
    const house = state.falling;
    if (!house) return;
    const error = house.x - state.targetX;
    lastError = error;
    const judgment = judgeDrop(error);

    if (judgment === 'miss') {
      // 滑落：不入塔，屋身翻下平台，连击清零、稳定度受挫
      house.missed = true;
      house.spin = Math.sign(error || 1) * 6;
      house.vx = Math.sign(error || 1) * 2 + house.vx * 0.3;
      state.stability = stabilityAfter(state.stability, 'miss');
      state.combo = 0;
      events.push({ kind: 'missed' });
      state.phase = 'settle';
      settleT = 0;
      settleFor = missSettleSeconds;
      syncDanger();
      if (shouldCollapse(state.stability, state.geo)) {
        startCollapse(Math.sign(towerCog(state.placed)) || Math.sign(error) || 1);
      }
      bump();
      return;
    }

    const { points, combo } = scoreFor(judgment, state.combo);
    const stage = house.stage;
    state.placed.push({ stage, x: house.x, y: state.deckY });
    state.falling = undefined;
    state.deckY += stageHeight(stages[stage]);
    state.targetX = house.x;
    state.floors = state.placed.length;
    state.score += points;
    state.combo = combo;
    state.bestCombo = Math.max(state.bestCombo, combo);
    state.stability = stabilityAfter(state.stability, judgment);
    state.geo = geometricStability(state.placed);
    state.stage = stageOf(state.floors + 1);
    events.push({ kind: 'landed', judgment, points, combo, floors: state.floors });
    syncDanger();
    if (shouldCollapse(state.stability, state.geo)) {
      startCollapse(Math.sign(towerCog(state.placed)) || Math.sign(error) || 1);
    } else {
      state.phase = 'settle';
      settleT = 0;
      settleFor = settleSeconds;
    }
    bump();
  }

  function integrateFalling(step: number): void {
    const house = state.falling;
    if (!house) return;
    house.vy -= fall.gravity * step;
    house.x += house.vx * step;
    house.y += house.vy * step;
    house.vx *= 1 - fall.drag * step;
    if (house.missed) {
      house.angle += house.spin * step;
      return;
    }
    if (house.y <= state.deckY) resolveContact();
  }

  function tick(step: number): void {
    switch (state.phase) {
      case 'menu':
      case 'swing': {
        swingTime += step;
        state.theta = thetaAt(swingTime);
        if (state.hanging) {
          state.hanging.x = state.pivotX + swing.rope * Math.sin(state.theta);
          state.hanging.y = state.pivotY - swing.rope * Math.cos(state.theta);
        }
        break;
      }
      case 'drop':
        integrateFalling(step);
        break;
      case 'settle': {
        settleT += step;
        if (state.falling) {
          integrateFalling(step);
          // 滑落屋掉出承接面下方后不再渲染，避免穿到崖底
          if (state.falling.y < state.deckY - 12) state.falling = undefined;
        }
        if (settleT >= settleFor && !state.falling) spawn();
        break;
      }
      case 'collapse': {
        state.collapseT += step;
        if (state.falling) integrateFalling(step);
        if (state.collapseT >= collapseSeconds) finish();
        break;
      }
      case 'result':
        break;
    }
  }

  function finish(): void {
    state.phase = 'result';
    state.result = {
      score: state.score,
      floors: state.floors,
      stability: state.stability,
      bestCombo: state.bestCombo
    };
    records.bestScore = Math.max(records.bestScore, state.score);
    records.bestFloors = Math.max(records.bestFloors, state.floors);
    records.bestCombo = Math.max(records.bestCombo, state.bestCombo);
    saveRecords(records);
    events.push({ kind: 'result' });
    bump();
  }

  function begin(): void {
    state.score = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.floors = 0;
    state.stability = 1;
    state.geo = 1;
    state.placed = [];
    state.falling = undefined;
    state.prediction = undefined;
    state.result = undefined;
    state.collapseT = 0;
    state.paused = false;
    lastSpawnStage = stageOf(1);
    lastError = 1;
    syncDanger();
    spawn();
  }

  function enterMenu(): void {
    state.phase = 'menu';
    state.floors = 0;
    state.score = 0;
    state.combo = 0;
    state.stability = 1;
    state.geo = 1;
    state.placed = buildDemoTower();
    state.falling = undefined;
    state.result = undefined;
    state.paused = false;
    lastSpawnStage = stageOf(1);
    syncDanger();
    spawn();
    // spawn 把 phase 置为 swing，菜单只需要吊装演示与预判弧线
    state.phase = 'menu';
    bump();
  }

  // 构造即进入菜单吊装演示，首帧就有完整的塔与预判弧线
  enterMenu();

  return {
    state,
    records,
    /** 主菜单 → 开始建造；结算 → 再来一局；暂停 → 重新开始，都走这里。 */
    begin,
    beginMenu: enterMenu,
    /** 释放吊钩：仅摆动阶段有效，HUD 按钮与暂停态由调用方先拦截。 */
    release(): void {
      if (state.phase !== 'swing' || state.paused || !state.hanging) return;
      const theta = state.theta;
      const thetaDot = thetaDotAt(swingTime);
      state.falling = {
        stage: state.hanging.stage,
        x: state.hanging.x,
        y: state.hanging.y,
        vx: swing.rope * thetaDot * Math.cos(theta),
        vy: swing.rope * thetaDot * Math.sin(theta),
        angle: 0,
        spin: 0,
        missed: false
      };
      state.hanging = undefined;
      state.prediction = undefined;
      state.phase = 'drop';
      bump();
    },
    /** 仅摆动/下落/落定期间可暂停；坍塌与结算不可打断。 */
    togglePause(): void {
      if (!['swing', 'drop', 'settle'].includes(state.phase)) return;
      state.paused = !state.paused;
      bump();
    },
    advance(dt: number): void {
      if (state.paused) return;
      // 单帧最多推进 0.05s（12 个定步），切后台回来不跳变
      accumulator += Math.min(dt, 0.05);
      let guard = 0;
      while (accumulator >= STEP && guard < 16) {
        accumulator -= STEP;
        tick(STEP);
        guard++;
      }
      if (state.phase === 'swing' || state.phase === 'menu') refreshPrediction();
    },
    drainEvents(): SessionEvent[] {
      if (!events.length) return [];
      return events.splice(0, events.length);
    },
    setSound(on: boolean): void {
      records.sound = on;
      saveRecords(records);
      bump();
    },
    setVibration(on: boolean): void {
      records.vibration = on;
      saveRecords(records);
      bump();
    }
  };
}

export type Session = ReturnType<typeof createSession>;
