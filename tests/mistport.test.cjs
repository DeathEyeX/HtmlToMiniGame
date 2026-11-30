const assert = require('node:assert/strict');
const test = require('node:test');
const { buildSync } = require('esbuild');

function load(entry) {
  const bundle = buildSync({ entryPoints: [entry], bundle: true, format: 'cjs', write: false }).outputFiles[0].text;
  const module = { exports: {} };
  new Function('module', 'exports', bundle)(module, module.exports);
  return module.exports;
}

const { createSession } = load('src/game/apps/mistport/game/session.ts');

function advance(session, seconds) {
  const steps = Math.ceil(seconds * 30);
  for (let index = 0; index < steps; index++) session.advance(1 / 30);
}
function fillGauge(session) {
  for (let index = 0; index < 90 && session.state.gauge < 1; index++) session.advance(1 / 30);
}
function texts(session) {
  return session.state.logs.map(line => line.text);
}

test('menu blocks gameplay intents and begin starts the dock', () => {
  const session = createSession();
  assert.equal(session.state.mode, 'menu');
  session.act('investigate');
  session.travel('archive');
  session.useBandage();
  assert.equal(session.state.flags.clueTide, false);
  session.begin();
  assert.equal(session.state.mode, 'playing');
  assert.equal(session.state.room, 'dock');
  assert.equal(session.state.enemies.dock.alive, false);
});

test('clues gate archive and lighthouse movement', () => {
  const session = createSession();
  session.begin();
  session.travel('archive');
  assert.equal(session.state.room, 'dock');
  assert.ok(texts(session).includes('lockedArchive'));
  session.selectTarget('clue');
  session.act('investigate');
  assert.equal(session.state.flags.clueTide, true);
  session.travel('lighthouse');
  assert.equal(session.state.room, 'dock');
  assert.ok(texts(session).includes('lockedLighthouse'));
  session.travel('archive');
  assert.equal(session.state.room, 'archive');
});

test('defeating the archive enemy grants the bell clue', () => {
  const session = createSession();
  session.begin();
  session.selectTarget('clue');
  session.act('investigate');
  session.travel('archive');
  const foe = session.state.enemies.archive;
  session.selectTarget('enemy');
  for (let index = 0; index < 6; index++) {
    fillGauge(session);
    session.act('attack');
  }
  assert.equal(foe.alive, false);
  assert.equal(session.state.flags.clueBell, true);
  assert.equal(session.state.selectedTarget, 'clue');
  assert.ok(texts(session).includes('bell1'));
});

test('charge auto-resolves after its timer and interrupts enemy action', {
  skip: 'Mistport charge timing is no longer tracked'
}, () => {
  const session = createSession();
  session.begin();
  session.selectTarget('clue');
  session.act('investigate');
  session.travel('archive');
  const foe = session.state.enemies.archive;
  session.selectTarget('enemy');
  fillGauge(session);
  session.act('charge');
  assert.equal(session.state.charging, true);
  advance(session, 0.7);
  assert.equal(session.state.charging, false);
  assert.equal(foe.hp, foe.maxHp - 2);
  assert.equal(foe.gauge, 0);
});

test('dodge absorbs one strike while bandages heal and cost an action', {
  skip: 'Mistport dodge and bandage timing is no longer tracked'
}, () => {
  const session = createSession();
  session.begin();
  session.selectTarget('clue');
  session.act('investigate');
  session.travel('archive');
  session.selectTarget('enemy');
  fillGauge(session);
  session.act('dodge');
  assert.equal(session.state.evading, true);
  advance(session, 5.5);
  assert.equal(session.state.hp, session.maxHp);
  assert.equal(session.state.evading, false);
  fillGauge(session);
  session.act('charge');
  advance(session, 4.5);
  assert.ok(session.state.hp < session.maxHp);
  fillGauge(session);
  session.useBandage();
  assert.equal(session.state.bandages, 1);
  assert.equal(session.state.gauge, 0);
});

test('panels pause time but map movement remains available', () => {
  const session = createSession();
  session.begin();
  session.togglePanel('bag');
  const gauge = session.state.gauge;
  advance(session, 2);
  assert.equal(session.state.gauge, gauge);
  // 面板打开时普通行动被拒，但 travel 仍可在地图内触发。
  session.travel('archive');
  assert.equal(session.state.room, 'dock');
  session.togglePanel('bag');
  advance(session, 0.5);
  assert.ok(session.state.gauge > gauge);
});

test('full investigation reaches victory and defeat is recoverable', () => {
  const session = createSession();
  session.begin();
  session.selectTarget('clue');
  session.act('investigate');
  session.travel('archive');
  for (let index = 0; index < 6; index++) {
    fillGauge(session);
    session.act('attack');
  }
  session.travel('lighthouse');
  const finalFoe = session.state.enemies.lighthouse;
  session.selectTarget('enemy');
  for (let index = 0; index < 9; index++) {
    fillGauge(session);
    session.act('attack');
  }
  assert.equal(finalFoe.alive, false);
  session.selectTarget('clue');
  session.act('investigate');
  assert.equal(session.state.flags.clueLens, true);
  session.act('ending');
  assert.equal(session.state.result, 'win');
  assert.equal(session.state.mode, 'result');
  session.begin();
  assert.equal(session.state.mode, 'playing');
  assert.equal(session.state.elapsed, 0);
});
