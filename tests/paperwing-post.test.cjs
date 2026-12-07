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
const { availableAircraft, boatPoint, dispatchPoints, dispatchStations, newDispatchProgress, relayFlight } = load('apps/paperwing-post/src/game/dispatch.ts');
const { eventLists, raceEvents } = load('apps/paperwing-post/src/game/events.ts');
const { paperAircraftDesign } = load('apps/paperwing-post/src/three/model/aircraft.ts');
const { assessFlight, canBounce, previewFlight, routes, startFlight, stepFlight } = logic;

test('the packaged HUD atlas covers the route copy and dynamic readings', () => {
  const { atlasSize, faces } = load('apps/paperwing-post/src/hud/glyphs.ts');
  const required = new Set(' 0123456789./+-m');
  for (const file of ['hud/paperwingHud.ts', 'game/flight.ts', 'game/dispatch.ts', 'game/events.ts', 'game/fleet.ts', 'game/referenceAircraft.ts']) {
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

function launchDispatch(session, target = session.route.station) {
  const [near, far] = logic.aircraft.mint.range;
  const length = Math.hypot(target.x, target.s) / session.rangeFactor;
  const angle = Math.atan2(target.x, target.s);
  const power = ((length - near) / (far + 18 - near)) ** (1 / 1.1);
  const drag = 0.55 + power * 6.15;
  session.beginAim();
  session.moveAim(-Math.sin(angle) * drag, Math.cos(angle) * drag);
  session.releaseAim();
}

function untilResult(session, timeStep = 1 / 60) {
  for (let i = 0; i < Math.ceil(20 / timeStep) && session.phase !== 'result'; i++) session.update(timeStep);
  assert.equal(session.phase, 'result');
}

test('dispatch score includes both ring boundaries, and crafts have five continuous profiles', () => {
  const station = dispatchStations[0];
  assert.equal(dispatchPoints(station.core, station), 300);
  assert.equal(dispatchPoints(station.radius, station), 105);
  assert.equal(dispatchPoints(station.radius + 0.001, station), 0);
  assert.equal(dispatchPoints(station.core, station, 70), 370);
  const signature = Object.keys(logic.aircraft).map(id => {
    const samples = Array.from({ length: 251 }, (_, tick) => logic.dispatchHeight(id, tick / 250));
    assert.ok(samples.every(height => Number.isFinite(height) && height >= 0));
    assert.ok(samples.slice(1).every((height, tick) => Math.abs(height - samples[tick]) < 0.22));
    assert.ok(Math.abs(samples.at(-1)) < 0.00001);
    return samples.join(',');
  });
  assert.equal(new Set(Object.values(logic.aircraft).map(craft => craft.curve)).size, 5);
  assert.ok(new Set(signature).size > 5);
});

test('all forty coefficient profiles accelerate and integrate to the same travel shown by the gauge', () => {
  const entries = Object.entries(logic.aircraft);
  assert.equal(entries.length, 40);
  assert.equal(new Set(entries.map(([, craft]) => craft.referenceId)).size, 40);
  assert.equal(new Set(entries.map(([id]) => JSON.stringify(paperAircraftDesign(id)))).size, 40);
  const route = { ...routes.dispatch, station: { x: 100, s: 64, radius: 1, core: 0.1 } };
  for (const [id] of entries) {
    for (const power of [0, 0.5, 1]) {
      const flight = startFlight(id, { power, angle: 0 }, route);
      stepFlight(flight, id, route);
      const first = flight.speed;
      for (let tick = 0; tick < 8; tick++) stepFlight(flight, id, route);
      assert.notEqual(first, flight.speed, id);
      while (!flight.ended) stepFlight(flight, id, route);
      assert.ok(Math.abs(flight.s - logic.launchDistance(id, power, route)) < 1e-8, id);
    }
  }
});

test('all thirty-five event configurations can be cleared at the paperwing river scale', () => {
  assert.deepEqual(Object.values(eventLists).map(events => events.length), [13, 12, 10]);
  assert.equal(new Set(raceEvents.map(event => event.id)).size, 35);
  const id = 'mint';
  const course = (event, station) => ({ ...routes.dispatch, event, station, boat: event.boats.length !== 0 });
  const routeOptions = (event, first) => {
    const [near, far] = logic.launchRange(id, course(event, first));
    const targetAngle = Math.atan2(first.x, first.s);
    const fraction = Math.max(0, Math.min(1, (Math.hypot(first.x, first.s) - near) / (far - near)));
    const power = fraction ** (1 / 1.1);
    const candidates = [];
    for (const yaw of [0, -0.035, 0.035, -0.08, 0.08]) {
      for (const extra of [0, 0.02, -0.02, 0.045, -0.045]) {
        candidates.push({ angle: targetAngle + yaw, power: Math.max(0, Math.min(1, power + extra)) });
      }
    }
    return candidates;
  };
  for (const event of raceEvents) {
    if (event.mode === 'relay') {
      const result = routeOptions(event, event.stations[0]).some(launch => {
        let flight = startFlight(id, launch, course(event, event.stations[0]));
        for (const [index, station] of event.stations.entries()) {
          const route = course(event, station);
          if (index > 0) flight = relayFlight(flight, station, id, logic.stepSeconds);
          while (!flight.ended) stepFlight(flight, id, route);
          if (!assessFlight(flight, route, 1).delivered) return false;
        }
        return true;
      });
      assert.equal(result, true, event.id);
    } else {
      let points = 0;
      for (const station of event.stations) {
        const route = course(event, station);
        const high = Math.max(...routeOptions(event, station).map(launch =>
          assessFlight(previewFlight(id, route, launch).flight, route, 1).points));
        assert.ok(high > 0, `${event.id}, station at ${station.s} m`);
        points += high;
      }
      assert.ok(points >= event.goal, event.id);
    }
  }
});

test('three station modes unlock their own craft; a relay uses one launch across rendering steps', () => {
  const runs = [];
  for (const tick of [1 / 30, 1 / 60, 1 / 120]) {
    const progress = newDispatchProgress();
    for (const [mode, reward, attempts] of [['score', 'dart', 3], ['quota', 'skiff', 3], ['relay', 'kite', 1]]) {
      const session = createSession(() => {}, progress);
      session.open('dispatch');
      session.setMode(mode);
      session.start();
      session.update(0.32);
      for (let shot = 0; shot < attempts; shot++) {
        launchDispatch(session);
        untilResult(session, tick);
        assert.equal(session.outcome.delivered, true, mode);
        if (shot + 1 < attempts) session.retry();
      }
      assert.equal(session.attempts, attempts);
      assert.equal(session.dispatch.stationIndex, 3);
      assert.equal(session.dispatch.passed, true);
      assert.equal(session.dispatch.pendingPack, true);
      assert.equal(availableAircraft(progress).includes(reward), false);
      if (mode === 'quota') {
        session.goMap();
        session.open('dispatch');
        session.setMode('quota');
        assert.equal(session.dispatch.pendingPack, true);
      }
      session.claimPack();
      assert.equal(session.dispatch.reward, reward);
      assert.ok(availableAircraft(progress).includes(reward));
      assert.equal(session.dispatch.pendingPack, false);
      const stock = progress.stock.bonus;
      session.claimPack();
      assert.equal(progress.stock.bonus, stock);
      if (tick === 1 / 60 && mode === 'relay') {
        session.retry();
        launchDispatch(session);
        untilResult(session);
        assert.equal(session.dispatch.reward, undefined);
        assert.equal(progress.stock.bonus, 4);
      }
    }
    runs.push(progress.completed);
  }
  assert.deepEqual(runs[0], runs[1]);
  assert.deepEqual(runs[2], runs[1]);
});

test('reserving a supply is free, a valid launch spends it once, and quota failures stop at four', () => {
  const progress = newDispatchProgress();
  let saves = 0;
  const session = createSession(() => {}, progress, () => { saves++; });
  session.open('dispatch');
  session.setMode('quota');
  session.setSupply('wide');
  assert.equal(session.route.station.radius, dispatchStations[0].radius + 0.9);
  session.start();
  session.update(0.32);
  session.beginAim();
  session.cancelAim();
  assert.equal(progress.stock.wide, 1);
  for (let shot = 1; shot <= 4; shot++) {
    launchDispatch(session, { x: 0, s: 14 });
    untilResult(session);
    assert.equal(session.outcome.delivered, false);
    assert.equal(session.dispatch.finished, shot === 4);
    if (shot < 4) session.retry();
  }
  assert.equal(progress.stock.wide, 0);
  assert.equal(saves, 1);
  assert.equal(session.dispatch.stationIndex, 0);
  assert.equal(session.dispatch.passed, false);
});

test('boat follows a deterministic path and the kite only forgives the first contact', () => {
  assert.notDeepEqual(boatPoint(0), boatPoint(100));
  const course = { ...routes.dispatch, boat: true };
  for (const id of ['mint', 'kite']) {
    const flight = startFlight(id, { power: 0.5, angle: 0 }, course);
    Object.assign(flight, boatPoint(1), { tick: 94, durationTicks: 100, speed: 0 });
    stepFlight(flight, id, course);
    assert.equal(flight.hitPost, id === 'mint');
    if (id === 'kite') {
      assert.equal(flight.shieldUsed, true);
      stepFlight(flight, id, course);
      assert.equal(flight.hitPost, false);
      flight.x = 0;
      stepFlight(flight, id, course);
      Object.assign(flight, boatPoint(4));
      stepFlight(flight, id, course);
      assert.equal(flight.hitPost, true);
    }
  }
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
