const assert = require('node:assert/strict');
const test = require('node:test');
const { buildSync } = require('esbuild');

function load(entry) {
  const bundle = buildSync({ entryPoints: [entry], bundle: true, format: 'cjs', write: false }).outputFiles[0].text;
  const module = { exports: {} };
  new Function('module', 'exports', bundle)(module, module.exports);
  return module.exports;
}

const evaluate = load('src/game/apps/sky-village/game/evaluate.ts');
const templates = load('src/game/apps/sky-village/game/templates.ts');
const { stages } = load('src/game/apps/sky-village/game/config.ts');
const { createSession } = load('src/game/apps/sky-village/game/session.ts');

function moduleAt(x, options = {}) {
  return {
    id: 1,
    x,
    jointAngle: options.jointAngle ?? 0,
    jointVelocity: 0,
    moduleHeight: options.moduleHeight ?? 3,
    mass: options.mass ?? 100,
    connector: { supportWidth: 3.4 }
  };
}

test('drop verdict falls off from perfect to failed with the支撑 interval', () => {
  const judge = (error) => evaluate.judgeDrop(error, 3.2, 3.4).judgment;
  assert.equal(judge(0), 'perfect');
  assert.equal(judge(0.1), 'perfect');
  assert.equal(judge(0.2), 'great');
  assert.equal(judge(1.0), 'good');
  assert.equal(judge(1.6), 'risky');
  assert.equal(judge(2.4), 'failed');
  assert.equal(evaluate.overlapRatio(0, 3.2, 0.4, 3.4) > 0.9, true);
});

test('perfect combos escalate and non-perfect drops reset the combo', () => {
  assert.deepEqual(evaluate.scoreFor('perfect', 0), { points: 100, combo: 1 });
  assert.deepEqual(evaluate.scoreFor('perfect', 1), { points: 125, combo: 2 });
  assert.deepEqual(evaluate.scoreFor('perfect', 9), { points: 250, combo: 10 });
  assert.deepEqual(evaluate.scoreFor('great', 4), { points: 60, combo: 0 });
  assert.deepEqual(evaluate.scoreFor('failed', 4), { points: 0, combo: 0 });
});

test('tower transforms accumulate landing offsets and joint tilt', () => {
  const tower = [moduleAt(0), moduleAt(0.4, { jointAngle: 0.1 })];
  const transforms = evaluate.computeTower(tower, 0);
  assert.equal(transforms[0].baseX, 0);
  assert.equal(transforms[0].topY, 3);
  assert.equal(transforms[1].baseX, 0.4);
  assert.equal(transforms[1].baseY, 3);
  assert.ok(Math.abs(transforms[1].topX - (0.4 - Math.sin(0.1) * 3)) < 1e-9);
});

test('a centred first house stays upright instead of tilting on the foundation', () => {
  const session = createSession(5);
  session.begin('endless');
  let tapped = false;
  for (let frame = 0; frame < 3000 && !tapped; frame++) {
    session.update(1 / 60);
    if (session.snapshot().phase === 'swinging' && session.frame().predicted.judgment === 'perfect') {
      session.tap();
      tapped = true;
    }
  }
  assert.equal(tapped, true);
  for (let frame = 0; frame < 600 && session.snapshot().houses === 0; frame++) session.update(1 / 60);
  assert.equal(session.snapshot().houses, 1);
  for (let frame = 0; frame < 90; frame++) session.update(1 / 60);
  const transform = session.frame().transforms[0];
  assert.ok(Math.abs(transform.angle) < 0.02, `第一层不应因为微小偏差就倾斜，实际 ${transform.angle}`);
});

test('a global tilt is no longer part of the model: transforms stay rigid', () => {
  const tower = [moduleAt(0), moduleAt(1.2)];
  const transforms = evaluate.computeTower(tower, 0);
  assert.equal(transforms[1].baseX, 1.2);
  assert.equal(transforms[1].baseY, 3);
  assert.equal(transforms[1].angle, 0);
  assert.equal(transforms[1].topX, 1.2);
});

test('an off-centre upper house keeps the tower rigid instead of swaying', () => {
  const session = createSession(77);
  session.begin('endless');
  const tapWhen = (judgment) => {
    for (let frame = 0; frame < 4000; frame++) {
      session.update(1 / 60);
      if (session.snapshot().phase === 'swinging' && session.frame().predicted.judgment === judgment) {
        session.tap();
        return true;
      }
    }
    return false;
  };
  assert.equal(tapWhen('perfect'), true);
  for (let frame = 0; frame < 600 && session.snapshot().houses === 0; frame++) session.update(1 / 60);
  assert.equal(tapWhen('risky'), true);
  for (let frame = 0; frame < 600 && session.snapshot().houses === 1; frame++) session.update(1 / 60);
  assert.equal(session.snapshot().houses, 2);
  const before = session.frame().transforms.map((transform) => [transform.baseX, transform.topX]);
  for (let frame = 0; frame < 120; frame++) session.update(1 / 60);
  const after = session.frame().transforms;
  for (const transform of after) assert.equal(transform.angle, 0);
  after.forEach((transform, index) => {
    assert.ok(Math.abs(transform.baseX - before[index][0]) < 1e-9);
    assert.ok(Math.abs(transform.topX - before[index][1]) < 1e-9);
  });
  assert.equal(session.snapshot().phase !== 'result', true);
});

test('a leaning tower reports lower local stability at its weakest joint', () => {
  const straight = evaluate.stabilityReport([moduleAt(0)], evaluate.computeTower([moduleAt(0)], 0));
  assert.equal(straight.stability, 1);
  const offset = moduleAt(1.5);
  const leaning = evaluate.stabilityReport([offset], evaluate.computeTower([offset], 0));
  assert.ok(leaning.stability < 0.7);
  assert.ok(leaning.stability > 0);
  const twoStorey = [moduleAt(0), moduleAt(1.2)];
  const report = evaluate.stabilityReport(twoStorey, evaluate.computeTower(twoStorey, 0));
  assert.equal(report.weakest, 1);
});

test('every template binds one or two legal platform types and resolves deterministically', () => {  for (const template of templates.allTemplates()) {
    const { allowedTypes, defaultType, allowedModes, defaultMode } = template.connector;
    assert.ok(allowedTypes.length >= 1 && allowedTypes.length <= 2, template.id);
    assert.ok(allowedTypes.includes(defaultType), template.id);
    assert.ok(allowedModes.length >= 1 && allowedModes.length <= 2, template.id);
    assert.ok(allowedModes.includes(defaultMode), template.id);
    const a = templates.resolveConnector(template, 99);
    const b = templates.resolveConnector(template, 99);
    assert.deepEqual(a, b);
    assert.equal(a.state, a.mode === 'built_in' ? 'ready' : 'planned');
  }
  for (const stage of stages) {
    const first = templates.resolveTemplate(stage, 5);
    assert.equal(first.stage, stage.id);
    assert.equal(templates.resolveTemplate(stage, 5).id, first.id);
  }
});

function step(session, seconds) {
  const frames = Math.round(seconds * 60);
  for (let frame = 0; frame < frames; frame++) session.update(1 / 60);
}

test('a perfect-only run finishes a classic target with combos and civilization progress', () => {
  const session = createSession(7);
  session.begin('classic');
  assert.equal(session.snapshot().phase, 'swinging');

  let taps = 0;
  for (let frame = 0; frame < 30000 && session.snapshot().phase !== 'result'; frame++) {
    session.update(1 / 60);
    const snapshot = session.snapshot();
    if (snapshot.phase === 'swinging' && session.frame().predicted.judgment === 'perfect') {
      assert.equal(session.tap(), true);
      taps += 1;
    }
  }

  const snapshot = session.snapshot();
  assert.equal(snapshot.phase, 'result');
  assert.equal(snapshot.result.success, true);
  assert.equal(snapshot.result.houses, 10);
  assert.equal(taps, 10);
  assert.ok(snapshot.result.score >= 1000);
  assert.ok(snapshot.result.perfect >= 8);
  assert.ok(snapshot.result.best > 0);
  assert.ok(snapshot.result.height > 20);
});

test('missed drops consume容错 and the run ends when容错 is exhausted', () => {
  const session = createSession(11);
  session.begin('endless');
  for (let frame = 0; frame < 40000 && session.snapshot().phase !== 'result'; frame++) {
    session.update(1 / 60);
    const snapshot = session.snapshot();
    if (snapshot.phase === 'swinging' && session.frame().predicted.judgment === 'failed') session.tap();
  }
  const snapshot = session.snapshot();
  assert.equal(snapshot.phase, 'result');
  assert.equal(snapshot.result.success, false);
  assert.equal(snapshot.lives, 0);
  assert.equal(snapshot.result.mode, 'endless');
});

test('landing-generated connectors block the next house until the platform is ready', () => {
  const session = createSession(23);
  session.begin('endless');

  let tapped = false;
  for (let frame = 0; frame < 3000 && !tapped; frame++) {
    session.update(1 / 60);
    if (session.snapshot().phase === 'swinging' && session.frame().predicted.judgment === 'perfect') {
      session.tap();
      tapped = true;
    }
  }
  assert.equal(tapped, true);

  for (let frame = 0; frame < 600 && session.snapshot().houses === 0; frame++) session.update(1 / 60);
  const snapshot = session.snapshot();
  assert.equal(snapshot.houses, 1);
  const connectorMode = session.tower()[0].connector.mode;
  if (connectorMode === 'spawn_on_landing') {
    assert.equal(snapshot.connectorBuilding || snapshot.phase === 'settling', true);
    assert.equal(session.frame().hanging, undefined);
  }
  step(session, 1);
  assert.equal(session.tower()[0].connector.state, 'ready');
  assert.ok(session.frame().hanging);
});

test('pausing freezes the swing and resumes the same phase', () => {
  const session = createSession(31);
  session.begin('classic');
  step(session, 0.4);
  const before = session.frame().hanging.x;
  session.pause();
  assert.equal(session.snapshot().phase, 'paused');
  step(session, 2);
  assert.equal(session.frame().hanging.x, before);
  session.resume();
  assert.equal(session.snapshot().phase, 'swinging');
  assert.equal(session.tap(), true);
  assert.equal(session.snapshot().phase, 'dropping');
});

test('menu preview tower is stacked from resolved templates and can restart into play', () => {
  const session = createSession(41);
  const menu = session.snapshot();
  assert.equal(menu.phase, 'menu');
  assert.equal(session.tower().length, 6);
  for (const module of session.tower()) assert.equal(module.connector.state, 'ready');
  session.begin('endless');
  assert.equal(session.snapshot().phase, 'swinging');
  assert.equal(session.tower().length, 0);
  session.tap();
  session.restart();
  assert.equal(session.snapshot().phase, 'swinging');
  assert.equal(session.snapshot().score, 0);
  assert.equal(session.snapshot().lives, 3);
});
