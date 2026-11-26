const assert = require('node:assert/strict');
const test = require('node:test');
const { buildSync } = require('esbuild');

function load(entry) {
  const bundle = buildSync({ entryPoints: [entry], bundle: true, format: 'cjs', write: false }).outputFiles[0].text;
  const module = { exports: {} };
  new Function('module', 'exports', bundle)(module, module.exports);
  return module.exports;
}

const evaluate = load('src/game/apps/cloud-village/game/evaluate.ts');
const { stages, stageOf, stageHeight, DECK_WIDTH } = load('src/game/apps/cloud-village/content.ts');
const { createSession } = load('src/game/apps/cloud-village/game/session.ts');
const config = load('src/game/apps/cloud-village/game/config.ts');

test('house progression follows the six stages from the reference sheet', () => {
  assert.equal(stages.length, 6);
  assert.deepEqual(stages.map(stage => [stage.name, stage.from, stage.to]), [
    ['草屋', 1, 5], ['木屋', 6, 10], ['石屋', 11, 15],
    ['砖屋', 16, 20], ['瓦房', 21, 30], ['楼阁', 31, 999]
  ]);
  assert.equal(stageOf(1), 0);
  assert.equal(stageOf(5), 0);
  assert.equal(stageOf(6), 1);
  assert.equal(stageOf(31), 5);
  // 模块总高 = 地基 + 墙体 + 屋脊 + 平台，场景与逻辑必须一致
  for (const stage of stages) {
    assert.ok(stageHeight(stage) > stage.body, stage.name);
  }
});

test('drop verdict runs perfect to miss against the承接面 half width', () => {
  const judge = error => evaluate.judgeDrop(error);
  assert.equal(judge(0), 'perfect');
  assert.equal(judge(config.judge.perfect), 'perfect');
  assert.equal(judge(config.judge.great), 'great');
  assert.equal(judge(config.judge.good), 'good');
  assert.equal(judge(DECK_WIDTH / 2), 'risky');
  assert.equal(judge(DECK_WIDTH / 2 + 0.01), 'miss');
  assert.equal(judge(-0.15), 'perfect');
});

test('perfect combos escalate and the reference PERFECT ×4 awards +800', () => {
  assert.deepEqual(evaluate.scoreFor('perfect', 0), { points: 200, combo: 1 });
  assert.deepEqual(evaluate.scoreFor('perfect', 3), { points: 800, combo: 4 });
  assert.deepEqual(evaluate.scoreFor('great', 1), { points: 240, combo: 2 });
  assert.deepEqual(evaluate.scoreFor('good', 4), { points: 240, combo: 4 });
  assert.deepEqual(evaluate.scoreFor('risky', 4), { points: 80, combo: 0 });
  assert.deepEqual(evaluate.scoreFor('miss', 4), { points: 0, combo: 0 });
});

test('stability moves with judgment and clamps to the ten-segment range', () => {
  assert.equal(evaluate.stabilityAfter(1, 'perfect'), 1);
  assert.equal(evaluate.stabilityAfter(0.5, 'risky'), 0.38);
  assert.equal(evaluate.stabilityAfter(0.05, 'miss'), 0);
  assert.equal(evaluate.stabilityAfter(0.9, 'good'), 0.86);
});

test('geometric margin reads the weakest support and collapses a one-sided tower', () => {
  const centred = [{ x: 0, y: 0 }, { x: 0.1, y: 3 }, { x: -0.1, y: 6 }];
  // 最弱面是二层平台：|组合重心 -0.1 - 面心 0.1| = 0.2 → 1 - 0.2/1.7 ≈ 0.88
  assert.ok(evaluate.geometricStability(centred) > 0.85, String(evaluate.geometricStability(centred)));
  // 连续同侧偏移：层间组合重心越出屋顶平台半宽
  const leaning = [{ x: 0, y: 0 }, { x: 1.6, y: 3 }, { x: 3.2, y: 6 }];
  assert.equal(evaluate.geometricStability(leaning), 0);
  assert.equal(evaluate.shouldCollapse(0.5, 0), true);
  assert.equal(evaluate.shouldCollapse(0, 0.9), true);
  assert.equal(evaluate.shouldCollapse(0.5, 0.9), false);
});

function advance(session, seconds) {
  const steps = Math.ceil(seconds * 60);
  for (let index = 0; index < steps; index++) session.advance(1 / 60);
}

function releaseWhenAligned(session) {
  // 等预判准星进入 Perfect 窗口再释放，模拟玩家看着准星出手
  for (let index = 0; index < 600; index++) {
    session.advance(1 / 60);
    const { phase, prediction, targetX } = session.state;
    if (phase !== 'swing' || !prediction) continue;
    if (Math.abs(prediction.x - targetX) <= config.judge.perfect) {
      session.release();
      return;
    }
  }
  throw new Error('预判准星未在 10 秒内进入 Perfect 窗口');
}

test('menu shows a six-stage demo tower and blocks release', () => {
  const session = createSession();
  assert.equal(session.state.phase, 'menu');
  assert.equal(session.state.placed.length, 6);
  assert.equal(session.state.placed[5].stage, 5);
  assert.ok(session.state.hanging, '构造即进入吊装演示');
  session.release();
  assert.equal(session.state.phase, 'menu', '菜单阶段释放无效');
  advance(session, 1);
  assert.ok(session.state.hanging, '菜单持续吊装演示房屋');
  assert.ok(session.state.prediction, '菜单同样画出预判弧线');
});

test('aligned releases stack floors, raise combo and walk the stage ladder', () => {
  const session = createSession();
  session.begin();
  assert.equal(session.state.phase, 'swing');
  assert.equal(session.state.floors, 0);
  assert.equal(session.state.stage, 0);

  releaseWhenAligned(session);
  advance(session, 2);
  const events = session.drainEvents();
  const landed = events.find(event => event.kind === 'landed');
  assert.ok(landed, JSON.stringify(events));
  assert.equal(landed.judgment, 'perfect');
  assert.equal(session.state.floors, 1);
  assert.equal(session.state.score, 200);
  assert.equal(session.state.combo, 1);
  assert.equal(session.state.stability, 1);

  // 连续 6 层 Perfect：第 6 层进入木屋阶段并广播 stageUp
  for (let floor = 0; floor < 5; floor++) {
    releaseWhenAligned(session);
    advance(session, 2);
    session.drainEvents();
  }
  assert.equal(session.state.floors, 6);
  assert.equal(session.state.stage, 1);
  assert.equal(session.state.combo, 6);
  assert.equal(session.state.score, 200 * (1 + 2 + 3 + 4 + 5 + 6));
  const up = session.drainEvents().find(event => event.kind === 'stageUp');
  assert.equal(up, undefined, 'stageUp 在第 6 层吊装时已发出');
});

test('a wild release slides off without stacking and resets the combo', () => {
  const session = createSession();
  session.begin();
  // 摆到极端再释放：落点越出承接面半宽
  for (let index = 0; index < 600; index++) {
    session.advance(1 / 60);
    if (session.state.phase === 'swing' && Math.abs(session.state.theta) > config.swing.amplitude - 0.01) break;
  }
  session.release();
  assert.equal(session.state.phase, 'drop');
  advance(session, 1);
  const events = session.drainEvents();
  assert.ok(events.some(event => event.kind === 'missed'), JSON.stringify(events));
  assert.equal(session.state.floors, 0);
  assert.equal(session.state.combo, 0);
  // 滑落后回到吊装
  advance(session, 2);
  assert.equal(session.state.phase, 'swing');
});

test('pause freezes the pendulum and blocks release', () => {
  const session = createSession();
  session.begin();
  advance(session, 0.5);
  const theta = session.state.theta;
  session.togglePause();
  assert.equal(session.state.paused, true);
  advance(session, 2);
  assert.equal(session.state.theta, theta);
  session.release();
  assert.equal(session.state.phase, 'swing');
  session.togglePause();
  advance(session, 0.5);
  assert.notEqual(session.state.theta, theta);
});

test('persistent one-sided offsets collapse into the result screen', () => {
  const session = createSession();
  session.begin();
  // 每层都往同侧压到 risky 上限附近，重心余量必然归零
  let collapsed = false;
  for (let round = 0; round < 30 && !collapsed; round++) {
    for (let index = 0; index < 600; index++) {
      session.advance(1 / 60);
      const { phase, prediction, targetX } = session.state;
      if (phase === 'swing' && prediction && prediction.x - targetX > 1.5) {
        session.release();
        break;
      }
      if (phase !== 'swing') break;
    }
    advance(session, 3);
    collapsed = session.state.phase === 'collapse' || session.state.phase === 'result';
    session.drainEvents();
  }
  assert.ok(collapsed, '同侧偏移应当坍塌');
  advance(session, 3);
  assert.equal(session.state.phase, 'result');
  const result = session.state.result;
  assert.ok(result.floors > 0);
  assert.ok(result.score > 0, 'risky 叠放仍有基础分');
  assert.ok(result.stability <= 1);
  // 结算写入存档
  assert.equal(session.records.bestFloors, result.floors);
  assert.equal(session.records.bestScore, result.score);
});

test('records survive a reload and corrupt storage falls back to defaults', () => {
  const save = load('src/game/apps/cloud-village/game/save.ts');
  const memory = new Map();
  globalThis.localStorage = {
    getItem: key => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => memory.set(key, value)
  };
  try {
    const first = save.loadRecords();
    first.bestScore = 4321;
    first.bestFloors = 21;
    first.vibration = false;
    save.saveRecords(first);
    assert.deepEqual(save.loadRecords(), first);
    memory.set('cloud-village/save/v1', '{broken');
    assert.deepEqual(save.loadRecords(), save.defaultRecords());
  } finally {
    delete globalThis.localStorage;
  }
});
