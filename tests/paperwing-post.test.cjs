const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const { buildSync } = require('esbuild');
const { listTargetAssets } = require('../scripts/target-assets.cjs');

function load(entry) {
  const code = buildSync({ entryPoints: [entry], bundle: true, format: 'cjs', write: false }).outputFiles[0].text;
  const module = { exports: {} };
  new Function('module', 'exports', code)(module, module.exports);
  return module.exports;
}

const logic = load('apps/paperwing-post/src/game/flight.ts');
const { createSession } = load('apps/paperwing-post/src/game/session.ts');
const { assessFlight, canBounce, previewFlight, routes, startFlight, stepFlight } = logic;

test('the packaged HUD atlas covers the route copy and dynamic readings', () => {
  const { atlasSize, faces } = load('apps/paperwing-post/src/hud/glyphs.ts');
  const required = new Set(' 0123456789./-m');
  for (const file of ['hud/paperwingHud.ts', 'game/flight.ts']) {
    const source = fs.readFileSync(`apps/paperwing-post/src/${file}`, 'utf8');
    for (const literal of source.matchAll(/'[^'\n]*'|"[^"\n]*"|`[^`\n]*`/gu)) {
      for (const char of literal[0]) if (char.codePointAt(0) > 127) required.add(char);
    }
  }
  for (const [name, face] of Object.entries(faces)) {
    const chars = new Set(face.characters.map(([letter]) => letter));
    assert.deepEqual([...required].filter(char => !chars.has(char)), [], `missing packaged ${name} glyphs`);
  }
  const asset = listTargetAssets('paperwing-post').find(({ file }) => file === 'packaged/paperwing-post/hud-glyphs.png');
  assert.ok(asset, 'the atlas is in the main package');
  const png = fs.readFileSync(asset.source);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], atlasSize);
});

test('precision and direct delivery work with the starting aircraft', () => {
  const first = previewFlight('mint', routes.first, { power: 0.49, angle: 0.096 });
  assert.equal(assessFlight(first.flight, routes.first, 1).stamps, 3);
  const direct = previewFlight('mint', routes.reeds, { power: 0.718, angle: 0.117 });
  assert.equal(assessFlight(direct.flight, routes.reeds, 1).delivered, true);
  assert.equal(assessFlight(direct.flight, routes.reeds, 1).branch, false);
});

test('the distant route uses its own launch range and distinguishes short and long misses', () => {
  const route = routes.horizon;
  const { x, s } = route.station;
  const angle = Math.atan2(x, s);
  const power = ((Math.hypot(x,s) - 20) / 50) ** (1 / 1.1);
  const target = previewFlight('mint', route, { power, angle }).flight;
  assert.equal(assessFlight(target, route, 1).stamps, 3);
  assert.equal(assessFlight(previewFlight('mint', route, { power: 0.2, angle }).flight, route, 1).reason, '落点偏短');
  assert.equal(assessFlight(previewFlight('mint', route, { power: 1, angle }).flight, route, 1).reason, '飞过邮站');

  const session = createSession(() => {});
  session.open('horizon');
  session.start();
  session.update(0.33);
  session.beginAim();
  const drag = 0.55 + power * 6.15;
  session.moveAim(-Math.sin(angle) * drag, Math.cos(angle) * drag);
  session.releaseAim();
  for (let frame = 0; frame < 420; frame++) session.update(1 / 60);
  assert.equal(session.phase, 'result');
  assert.equal(session.outcome.stamps, 3);
  assert.equal(session.best.horizon, 3);
});

test('the same branch input hits the beacon, takes one bounce and matches the preview', () => {
  const launch = { power: 0.78, angle: -0.254 };
  const route = routes.reeds;
  const preview = previewFlight('leaf', route, launch, true);
  assert.ok(preview.bounceAt);
  assert.equal(assessFlight(preview.flight, route, 1).branch, true);
  assert.equal(assessFlight(previewFlight('leaf', route, launch).flight, route, 1).delivered, false);
  const flight = startFlight('leaf', launch);
  while (!flight.ended) {
    const press = flight.s >= (route.branch.water.from + route.branch.water.to) / 2;
    stepFlight(flight, 'leaf', route, press);
    if (flight.startedBounce !== undefined) assert.equal(canBounce(flight, 'leaf', route), false);
  }
  assert.deepEqual(flight, preview.flight);
});

test('entering and cancelled drags do not consume launches', () => {
  const session = createSession(() => {});
  session.open('first');
  session.start();
  session.beginAim();
  session.moveAim(-0.3, 4);
  session.releaseAim();
  assert.equal(session.attempts, 0);
  session.update(0.33);
  session.beginAim();
  session.moveAim(0, 0.1);
  session.releaseAim();
  assert.equal(session.phase, 'ready');
  session.beginAim();
  session.moveAim(0, 4);
  session.suspend();
  session.releaseAim();
  assert.equal(session.attempts, 0);
});

test('different render intervals produce the same result and submit once', () => {
  const outcomes = [30, 60, 120].map(fps => {
    const cues = [];
    const session = createSession(cue => cues.push(cue));
    session.open('first');
    session.start();
    session.update(0.33);
    session.beginAim();
    session.moveAim(-0.34, 3.55);
    session.releaseAim();
    for (let frame = 0; frame < fps * 6; frame++) session.update(1 / fps);
    assert.equal(session.phase, 'result');
    assert.equal(session.attempts, 1);
    assert.deepEqual(cues, ['launch', 'delivered']);
    return session.outcome;
  });
  assert.deepEqual(outcomes[0], outcomes[1]);
  assert.deepEqual(outcomes[1], outcomes[2]);
});
