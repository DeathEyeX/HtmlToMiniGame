import { modeTargets, stages, stageIndexFor, tuning } from './config';
import { computeTower, judgeDrop, scoreFor, stabilityReport, towerHeight } from './evaluate';
import { clamp01 } from './evaluate';
import { sampleSwing, type SwingConfig } from './pendulum';
import { loadSave, submitRecord } from './save';
import { resolveConnector, resolveTemplate, templateById } from './templates';
import type {
  ConnectorState, GameMode, HouseTemplate, Judgment, ModuleInstance, Phase,
  ResolvedConnector, SessionResult, StabilityReport, TowerTransform
} from './types';

export interface Feedback {
  judgment: Judgment;
  points: number;
  combo: number;
  ratio: number;
  at: number;
}

export interface Banner {
  label: string;
  subtitle: string;
  at: number;
}

export interface HangingInfo {
  template: HouseTemplate;
  connector: ResolvedConnector;
  x: number;
  y: number;
  theta: number;
  vx: number;
  vy: number;
  falling: boolean;
}

export interface SupportInfo {
  x: number;
  y: number;
  width: number;
}

export interface CollapseInfo {
  startedAt: number;
  falls: { id: number; vx: number; vy: number; spin: number; delay: number }[];
}

export interface Snapshot {
  phase: Phase;
  mode: GameMode;
  score: number;
  combo: number;
  maxCombo: number;
  houses: number;
  target: number;
  lives: number;
  attempts: number;
  perfect: number;
  height: number;
  elapsed: number;
  stability: number;
  stress: number;
  danger: boolean;
  stageLabel: string;
  stageSubtitle: string;
  stageIndex: number;
  best: number;
  result?: SessionResult;
  nextLabel: string;
  nextPlatform: string;
  nextMode: string;
  connectorBuilding: boolean;
  showHint: boolean;
}

export interface Frame {
  transforms: TowerTransform[];
  hanging?: HangingInfo;
  support: SupportInfo;
  predicted: { x: number; judgment: Judgment };
  focusY: number;
}

export interface Session {
  snapshot(): Snapshot;
  frame(): Frame;
  feedback(): Feedback | undefined;
  banner(): Banner | undefined;
  collapse(): CollapseInfo | undefined;
  savedAt(): number | undefined;
  begin(mode: GameMode): void;
  restart(): void;
  toMenu(): void;
  tap(): boolean;
  pause(): void;
  resume(): void;
  update(delta: number): void;
  version(): number;
  tower(): readonly ModuleInstance[];
}

const previewOrder = ['straw-hut', 'wood-plank', 'stone-keep', 'brick-house', 'tile-court', 'pavilion-tower'];
const previewOffsets = [0, 0.34, -0.28, 0.3, -0.22, 0.16];

export function createSession(seedBase = 20261125): Session {
  const save = loadSave();
  let nextId = 1;
  let seedCounter = 0;
  let tower: ModuleInstance[] = [];
  let transforms: TowerTransform[] = [];
  let report: StabilityReport = { stability: 0, staticStability: 0, stress: 0, weakest: 0, leanX: 0 };
  let phase: Phase = 'menu';
  let resumePhase: Phase = 'swinging';
  let mode: GameMode = 'classic';
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let houses = 0;
  let lives: number = tuning.lives;
  let attempts = 0;
  let perfectCount = 0;
  let elapsed = 0;
  let timer = 0;
  let swingTime = 0;
  let stageIndex = 0;
  let danger = false;
  let dangerTimer = 0;
  let wasDanger = false;
  let savedStamp: number | undefined;
  let hintSeen = false;
  let feedback: Feedback | undefined;
  let banner: Banner | undefined;
  let result: SessionResult | undefined;
  let collapseInfo: CollapseInfo | undefined;
  let hanging: HangingInfo | undefined;
  let phaseOffset = 0;
  let pendingEnd: 'none' | 'success' | 'fail' = 'none';
  let version = 0;

  function nextSeed() {
    seedCounter += 1;
    return (seedBase + seedCounter * 7919) >>> 0;
  }

  function touch() {
    version += 1;
  }

  function swingConfig(): SwingConfig {
    const progress = Math.min(1, houses / 18);
    return {
      amplitude: (tuning.swingAmplitudeDeg + (tuning.swingAmplitudeMaxDeg - tuning.swingAmplitudeDeg) * progress) * Math.PI / 180,
      period: tuning.swingPeriod - (tuning.swingPeriod - tuning.swingPeriodMin) * progress,
      rope: tuning.ropeLength
    };
  }

  function supportTop(): SupportInfo {
    if (!transforms.length) {
      return { x: 0, y: tuning.foundationTopY, width: tuning.foundationWidth };
    }
    const last = tower[tower.length - 1];
    const transform = transforms[transforms.length - 1];
    return { x: transform.topX, y: transform.topY, width: last.connector.supportWidth };
  }

  function recompute() {
    transforms = computeTower(tower, tuning.foundationTopY);
    report = stabilityReport(tower, transforms);
    danger = report.stability < tuning.dangerStability;
  }

  function moduleHeight(template: HouseTemplate, connector: ResolvedConnector) {
    // 平台位于屋脊之上，模块高度包含平台厚度，下一栋房屋落在该平台顶面。
    return template.bodyHeight + template.roofHeight + 0.02 + connector.thickness;
  }

  function spawn() {
    const index = stageIndexFor(houses + 1);
    const seed = nextSeed();
    const template = resolveTemplate(stages[index], seed);
    const connector = resolveConnector(template, seed);
    phaseOffset = (seed % 1000) / 1000 * Math.PI * 2;
    swingTime = 0;
    const sample = sampleSwing(swingConfig(), 0, phaseOffset);
    const support = supportTop();
    hanging = {
      template,
      connector,
      x: sample.x,
      y: support.y + tuning.dropLead,
      theta: sample.theta,
      vx: 0,
      vy: 0,
      falling: false
    };
    stageIndex = index;
    phase = 'swinging';
    pendingEnd = 'none';
    touch();
  }

  function setConnectorState(state: ConnectorState) {
    const last = tower[tower.length - 1];
    if (last) last.connector.state = state;
  }

  function resolveDrop(support: SupportInfo) {
    if (!hanging) return;
    const error = hanging.x - support.x;
    const verdict = judgeDrop(error, tuning.contactWidth, support.width);
    if (verdict.judgment === 'failed') {
      lives = Math.max(0, lives - 1);
      combo = 0;
      feedback = { judgment: 'failed', points: 0, combo: 0, ratio: verdict.ratio, at: elapsed };
      hanging.falling = true;
      hanging.vy = -3.4;
      hanging.vx *= 0.45;
      phase = 'settling';
      timer = tuning.failSettleSeconds;
      pendingEnd = lives <= 0 ? 'fail' : 'none';
      touch();
      return;
    }

    const snapped = verdict.judgment === 'perfect';
    const x = snapped ? support.x : hanging.x;
    const connector = hanging.connector;
    connector.state = connector.mode === 'built_in' ? 'ready' : 'building';
    const instance: ModuleInstance = {
      id: nextId++,
      template: hanging.template,
      connector,
      x,
      jointAngle: 0,
      jointVelocity: 0,
      moduleHeight: moduleHeight(hanging.template, connector),
      mass: hanging.template.bodyMass + connector.mass,
      judgment: verdict.judgment,
      error: x - support.x,
      landedAt: elapsed
    };
    // 落地不再引入摆动：房屋保持与塔身一致的刚性姿态。
    instance.jointVelocity = 0;
    tower.push(instance);

    houses += 1;
    const gain = scoreFor(verdict.judgment, combo);
    score += gain.points;
    combo = gain.combo;
    maxCombo = Math.max(maxCombo, combo);
    if (verdict.judgment === 'perfect') perfectCount += 1;
    feedback = { judgment: verdict.judgment, points: gain.points, combo, ratio: verdict.ratio, at: elapsed };

    const previousStage = stageIndex;
    stageIndex = stageIndexFor(houses + 1);
    if (stageIndex !== previousStage) {
      banner = { label: stages[stageIndex].label, subtitle: stages[stageIndex].subtitle, at: elapsed };
    }

    recompute();
    if (mode === 'classic' && houses >= modeTargets.classic) pendingEnd = 'success';
    if (connector.mode === 'spawn_on_landing') {
      phase = 'building_connector';
      timer = tuning.connectorBuildSeconds;
    } else {
      phase = 'settling';
      timer = tuning.settleSeconds;
    }
    hanging = undefined;
    touch();
  }

  function startCollapse() {
    phase = 'collapsing';
    timer = tuning.collapseSeconds;
    pendingEnd = 'none';
    hanging = undefined;
    collapseInfo = {
      startedAt: elapsed,
      falls: tower.map((module, index) => ({
        id: module.id,
        vx: (index % 2 === 0 ? -1 : 1) * (0.5 + 0.14 * (tower.length - index)),
        vy: 0.7 + 0.08 * index,
        spin: (index % 2 === 0 ? -1 : 1) * (0.8 + 0.12 * index),
        delay: (tower.length - 1 - index) * 0.04
      }))
    };
    touch();
  }

  function finish(success: boolean) {
    phase = 'result';
    const height = towerHeight(transforms, tuning.foundationTopY);
    const record = submitRecord(mode, score, houses);
    result = {
      success,
      mode,
      score,
      houses,
      height,
      perfect: perfectCount,
      maxCombo,
      stage: stages[stageIndex].label,
      stability: report.stability,
      best: record.best,
      newBest: record.newBest
    };
    save.best[mode] = record.best;
    touch();
  }

  function updateStability(dt: number) {
    if (!tower.length) {
      danger = false;
      dangerTimer = 0;
      return;
    }
    if (danger) wasDanger = true;
    else if (wasDanger && report.stability > 0.65) {
      // 一次危险过程只奖励一次，避免在阈值附近反复刷分。
      wasDanger = false;
      score += tuning.balanceSavedGain;
      savedStamp = elapsed;
      touch();
    }
    // 刚性叠层下只有重心确实越出有效支撑才累计坍塌计时。
    const collapsing = report.staticStability < tuning.collapseStability;
    dangerTimer = collapsing ? dangerTimer + dt : 0;
    if (phase !== 'collapsing' && collapsing && dangerTimer >= tuning.collapseSustain) startCollapse();
  }

  function tick(dt: number) {
    if (phase === 'result') return;
    elapsed += dt;
    if (phase === 'swinging' || phase === 'dropping') swingTime += dt;
    recompute();
    updateStability(dt);

    if (phase === 'swinging' && hanging) {
      const sample = sampleSwing(swingConfig(), swingTime, phaseOffset);
      hanging.x = sample.x;
      hanging.y = supportTop().y + tuning.dropLead + (sample.y + tuning.ropeLength);
      hanging.theta = sample.theta;
      hanging.vx = sample.vx;
    } else if (phase === 'dropping' && hanging) {
      hanging.vy -= tuning.gravity * dt;
      hanging.y += hanging.vy * dt;
      hanging.x += hanging.vx * dt;
      hanging.vx *= Math.max(0, 1 - tuning.airDrag * dt);
      const support = supportTop();
      if (hanging.y <= support.y) {
        hanging.y = support.y;
        resolveDrop(support);
      }
    } else if (phase === 'building_connector') {
      timer -= dt;
      if (timer <= 0) {
        setConnectorState('ready');
        phase = 'settling';
        timer = tuning.connectorSettleSeconds;
      }
    } else if (phase === 'settling') {
      // 失手的房屋要沿原有运动继续掉落，不能冻结在承接面上。
      if (hanging?.falling) {
        hanging.vy -= tuning.gravity * dt;
        hanging.y += hanging.vy * dt;
        hanging.x += hanging.vx * dt;
      }
      timer -= dt;
      if (timer <= 0) {
        if (pendingEnd === 'success') finish(true);
        else if (pendingEnd === 'fail') finish(false);
        else spawn();
      }
    } else if (phase === 'collapsing') {
      timer -= dt;
      if (timer <= 0) finish(false);
    }
  }

  function reset(nextMode: GameMode) {
    mode = nextMode;
    tower = [];
    transforms = [];
    report = { stability: 0, staticStability: 0, stress: 0, weakest: 0, leanX: 0 };
    score = 0;
    combo = 0;
    maxCombo = 0;
    houses = 0;
    lives = tuning.lives;
    attempts = 0;
    perfectCount = 0;
    elapsed = 0;
    timer = 0;
    swingTime = 0;
    danger = false;
    dangerTimer = 0;
    wasDanger = false;
    savedStamp = undefined;
    feedback = undefined;
    banner = undefined;
    result = undefined;
    collapseInfo = undefined;
    hanging = undefined;
    pendingEnd = 'none';
    stageIndex = 0;
    recompute();
    spawn();
  }

  function toMenu() {
    mode = 'classic';
    tower = [];
    houses = 0;
    score = 0;
    combo = 0;
    maxCombo = 0;
    lives = tuning.lives;
    attempts = 0;
    perfectCount = 0;
    feedback = undefined;
    banner = undefined;
    result = undefined;
    collapseInfo = undefined;
    hanging = undefined;
    danger = false;
    dangerTimer = 0;
    wasDanger = false;
    phase = 'menu';
    previewOrder.forEach((id, index) => {
      const template = templateById(id);
      const connector = resolveConnector(template, 31 + index);
      connector.state = 'ready';
      tower.push({
        id: nextId++,
        template,
        connector,
        x: previewOffsets[index],
        jointAngle: 0,
        jointVelocity: 0,
        moduleHeight: moduleHeight(template, connector),
        mass: template.bodyMass + connector.mass,
        judgment: 'perfect',
        error: 0,
        landedAt: 0
      });
    });
    recompute();
    touch();
  }

  // 落点预判：按与下落段一致的积分估算横向落点，HUD 准星与实际判定因此不会脱节。
  function predictLandingX(support: SupportInfo) {
    if (hanging && phase === 'dropping') return hanging.x;
    const sample = sampleSwing(swingConfig(), swingTime, phaseOffset);
    let x = sample.x;
    let vx = sample.vx * tuning.releaseInherit;
    let y = support.y + tuning.dropLead;
    let vy = 0;
    const step = 1 / 60;
    for (let index = 0; index < 240 && y > support.y; index++) {
      vy -= tuning.gravity * step;
      y += vy * step;
      x += vx * step;
      vx *= Math.max(0, 1 - tuning.airDrag * step);
    }
    return x;
  }

  function frame(): Frame {
    const support = supportTop();
    const predictedX = predictLandingX(support);
    return {
      transforms,
      hanging,
      support,
      predicted: { x: predictedX, judgment: judgeDrop(predictedX - support.x, tuning.contactWidth, support.width).judgment },
      focusY: support.y + 2.4
    };
  }

  function snapshot(): Snapshot {
    const currentStage = stages[stageIndex];
    return {
      phase,
      mode,
      score,
      combo,
      maxCombo,
      houses,
      target: modeTargets[mode],
      lives,
      attempts,
      perfect: perfectCount,
      height: towerHeight(transforms, tuning.foundationTopY),
      elapsed,
      stability: clamp01(report.stability),
      stress: report.stress,
      danger,
      stageLabel: currentStage.label,
      stageSubtitle: currentStage.subtitle,
      stageIndex,
      best: save.best[mode],
      result,
      nextLabel: hanging?.template.label ?? '',
      nextPlatform: hanging?.connector.type ?? '',
      nextMode: hanging?.connector.mode ?? '',
      connectorBuilding: tower.length > 0 && tower[tower.length - 1].connector.state === 'building',
      showHint: !hintSeen && phase === 'swinging'
    };
  }

  function tap() {
    if (phase !== 'swinging' || !hanging) return false;
    hintSeen = true;
    attempts += 1;
    const sample = sampleSwing(swingConfig(), swingTime, phaseOffset);
    // 释放时归零垂直速度，横向惯性按配置比例继承，落点由预判与释放时机共同决定。
    hanging.vx = sample.vx * tuning.releaseInherit;
    hanging.vy = 0;
    phase = 'dropping';
    touch();
    return true;
  }

  toMenu();

  return {
    snapshot,
    frame,
    feedback: () => feedback,
    banner: () => banner,
    collapse: () => collapseInfo,
    savedAt: () => savedStamp,
    begin: mode2 => reset(mode2),
    restart: () => reset(mode),
    toMenu,
    tap,
    pause() {
      if (phase === 'menu' || phase === 'paused' || phase === 'result' || phase === 'collapsing') return;
      resumePhase = phase;
      phase = 'paused';
      touch();
    },
    resume() {
      if (phase !== 'paused') return;
      phase = resumePhase;
      touch();
    },
    update(delta: number) {
      if (phase === 'menu' || phase === 'paused' || phase === 'result') return;
      const clamped = Math.min(delta, 0.1);
      let remaining = clamped;
      let steps = 0;
      while (remaining > 0.0001 && steps < tuning.maxSubSteps) {
        const step = Math.min(1 / 60, remaining);
        tick(step);
        remaining -= step;
        steps += 1;
      }
    },
    version: () => version,
    tower: () => tower
  };
}
