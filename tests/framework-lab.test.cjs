const assert = require('node:assert/strict');
const test = require('node:test');
const { buildSync } = require('esbuild');
const { readFileSync } = require('node:fs');
const { brotliDecompressSync } = require('node:zlib');
const { BoxGeometry, Color, Matrix4, MeshBasicMaterial, Object3D, Scene } = require('three');
const { listTargetAssets, packageConfig, readAssets, targetOutputs } = require('../scripts/build.cjs');

const { outputFiles: [bundle] } = buildSync({
  stdin: {
    contents: [
      'export * from "./src/framework/physics/createFixedStepper";',
      'export * from "./src/framework/physics/createRapierPhysics";',
      'export * from "./src/framework/physics/loadRapier";',
      'export * from "./src/framework/rendering/staticMeshes";',
      'export * from "./src/framework/runtime/createGameLoop";',
      'export * from "./src/game/apps/framework-lab/three/dominoLab";'
    ].join('\n'),
    resolveDir: process.cwd()
  },
  write: false, bundle: true, platform: 'node', format: 'cjs', external: ['three'], loader: { '.wasm': 'empty' }
});
const moduleResult = { exports: {} };
// 真机的 self 可以与 globalThis 分离，并且缺少 performance。
new Function('require', 'module', 'self', bundle.text)(require, moduleResult, Object.freeze({}));
const { createFixedStepper, createRapierPhysics, createGameLoop, loadRapier, createMergedStaticMesh, createStaticInstances, createDominoLab } = moduleResult.exports;
let rapier;
let wasmMemory;

test('the shared game loop excludes time spent hidden and resets delta on resume', () => {
  let nextFrame = null;
  const frames = [];
  const loop = createGameLoop({ setAnimationLoop(callback) { nextFrame = callback; } },
    (time, delta) => frames.push({ time, delta }));
  loop.start();
  nextFrame(100);
  nextFrame(116);
  loop.stop();
  assert.equal(nextFrame, null);
  loop.start();
  nextFrame(5116);
  nextFrame(5132);
  loop.resetDelta();
  nextFrame(5232);
  assert.deepEqual(frames, [
    { time: 100, delta: undefined },
    { time: 116, delta: 0.016 },
    { time: 116, delta: undefined },
    { time: 132, delta: 0.016 },
    { time: 232, delta: undefined }
  ]);
});

test('an opted-in frame failure reports once and prevents visibility from resuming the loop', () => {
  const failure = new Error('physics frame failed');
  const errors = [];
  let nextFrame;
  let frames = 0;
  const loop = createGameLoop({ setAnimationLoop(callback) { nextFrame = callback; } }, () => {
    frames++;
    throw failure;
  }, error => errors.push(error));
  loop.start();
  const staleFrame = nextFrame;
  staleFrame(100);
  assert.equal(nextFrame, null);
  loop.start();
  staleFrame(116);
  assert.equal(frames, 1);
  assert.deepEqual(errors, [failure]);
});

test('the opt-in WASM asset is reversible and the WeChat loader retries and shares initialization', async () => {
  const source = listTargetAssets('framework-lab').find(({ file }) => file === 'physics/rapier3d.wasm');
  const assets = readAssets('framework-lab');
  const output = assets.find(({ file }) => file === 'physics/rapier3d.wasm.br');
  const wasm = brotliDecompressSync(output.bytes);
  assert.deepEqual(wasm, readFileSync(source.source));
  assert.ok(!listTargetAssets('controls').some(({ file }) => file.endsWith('.wasm')));
  const { subpackages } = targetOutputs('framework-lab', '', assets);
  assert.deepEqual(subpackages, [{ name: 'rapier3d-wasm', root: 'dist/resources/physics' }]);
  const config = packageConfig(Buffer.from('{}'), subpackages);
  assert.deepEqual(JSON.parse(config).subpackages, subpackages);
  assert.deepEqual(JSON.parse(packageConfig(config, targetOutputs('controls', '', []).subpackages)), {});
  let mounts = 0;
  let attempts = 0;
  globalThis.wx = {
    loadSubpackage({ name, success }) {
      assert.equal(name, 'rapier3d-wasm');
      mounts++;
      success();
    }
  };
  globalThis.WXWebAssembly = {
    async instantiate(path, imports) {
      assert.equal(path, 'dist/resources/physics/rapier3d.wasm.br');
      assert.equal(mounts, 1);
      if (++attempts === 1) throw new Error('simulated host failure');
      const { instance } = await WebAssembly.instantiate(wasm, imports);
      wasmMemory = instance.exports.memory;
      let lastBuffer;
      return { exports: {
        ...instance.exports,
        memory: {
          get buffer() {
            const buffer = wasmMemory.buffer;
            if (lastBuffer !== buffer) {
              // 模拟旧缓冲已失效，宿主却仍返回 detached === false。
              Object.defineProperty(buffer, 'detached', { value: false, configurable: true });
              lastBuffer = buffer;
            }
            return buffer;
          }
        }
      } };
    }
  };
  try {
    await assert.rejects(loadRapier(), /simulated host failure/);
    const pending = loadRapier();
    assert.equal(loadRapier(), pending);
    rapier = await pending;
    assert.equal(rapier.version(), '0.21.0');
    assert.equal(attempts, 2);
  } finally {
    delete globalThis.wx;
    delete globalThis.WXWebAssembly;
  }
});

test('Rapier can create colliders after WeChat WASM memory replaces the cached buffer', () => {
  const world = new rapier.World({ x: 0, y: -9.81, z: 0 });
  try {
    const createCollider = () => world.createCollider(rapier.ColliderDesc.cuboid(1, 1, 1));
    assert.ok(createCollider().isValid());
    for (let expansion = 0; expansion < 2; expansion++) {
      const oldBuffer = wasmMemory.buffer;
      wasmMemory.grow(1);
      assert.equal(oldBuffer.byteLength, 0);
      assert.ok(createCollider().isValid());
    }
    assert.equal(world.colliders.len(), 3);
  } finally {
    world.free();
  }
});

test('the WeChat Rapier vehicle steps with events, contacts the ground and drives with a separate self', () => {
  const world = new rapier.World({ x: 0, y: -9.81, z: 0 });
  const queue = new rapier.EventQueue(true);
  try {
    world.createCollider(rapier.ColliderDesc.cuboid(30, 0.1, 30).setTranslation(0, -0.1, 0));
    const body = world.createRigidBody(rapier.RigidBodyDesc.dynamic().setTranslation(0, 0.7, 0));
    world.createCollider(rapier.ColliderDesc.cuboid(0.65, 0.2, 1).setMass(5), body);
    const vehicle = world.createVehicleController(body);
    let wheel = 0;
    for (const x of [-0.6, 0.6]) {
      for (const z of [-0.8, 0.8]) {
        vehicle.addWheel({ x, y: -0.1, z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, 0.4, 0.3);
        vehicle.setWheelEngineForce(wheel++, 10);
      }
    }
    wasmMemory.grow(1);
    let touchedGround = false;
    for (let i = 0; i < 120; i++) {
      vehicle.setWheelSteering(0, 0.08);
      vehicle.updateVehicle(1 / 60);
      world.step(queue);
      touchedGround ||= vehicle.wheelIsInContact(0);
    }
    assert.ok(touchedGround);
    assert.ok(Math.abs(body.translation().z) > 0.5);
  } finally {
    queue.free();
    world.free();
  }
});

test('physics takes fixed steps, preserves partial time, and limits catch-up', () => {
  const clock = createFixedStepper();
  const times = [];
  const add = time => times.push(time);
  assert.equal(clock.advance(1 / 120, add), 0);
  assert.equal(clock.advance(1, add), 3);
  assert.equal(clock.advance(1 / 120, add), 1);
  assert.equal(clock.advance(1 / 30, add), 2);
  assert.deepEqual(times, Array(6).fill(1 / 60));
  clock.advance(1 / 120, add);
  clock.reset();
  assert.equal(clock.advance(1 / 120, add), 0);
});

test('body owners can detach visuals and dispose the simulation world', () => {
  const physics = createRapierPhysics(rapier, { x: 0, y: -9.81, z: 0 });
  const desc = rapier.RigidBodyDesc.dynamic().setTranslation(0, 3, 0);
  const visual = new Object3D();
  const body = physics.addBody(desc, visual);
  physics.world.createCollider(rapier.ColliderDesc.cuboid(1, 1, 1), body);
  assert.equal(visual.position.y, 3);
  physics.step(1 / 60);
  assert.equal(visual.position.y, body.translation().y);
  assert.ok(visual.position.y < 3);
  physics.removeBody(body);
  assert.equal(physics.world.bodies.len(), 0);
  assert.equal(physics.world.colliders.len(), 0);
  physics.addBody(desc, visual);
  physics.dispose();
  physics.dispose();
});

test('fixed-step hooks deliver sensor entry and exit in order during one render frame', () => {
  const physics = createRapierPhysics(rapier, { x: 0, y: 0, z: 0 });
  try {
    const { world } = physics;
    const body = physics.addBody(rapier.RigidBodyDesc.dynamic());
    const moving = world.createCollider(rapier.ColliderDesc.ball(0.25), body);
    const sensor = world.createCollider(rapier.ColliderDesc.ball(1).setSensor(true)
      .setActiveEvents(rapier.ActiveEvents.COLLISION_EVENTS));
    const order = [];
    let tick = 0;
    const hooks = {
      beforeStep(seconds) {
        assert.equal(seconds, 1 / 60);
        order.push('input');
        if (++tick === 2) body.setTranslation({ x: 5, y: 0, z: 0 }, true);
      },
      onCollision(first, second, entered) {
        assert.deepEqual(new Set([first, second]), new Set([sensor.handle, moving.handle]));
        order.push(entered ? 'enter' : 'leave');
      },
      afterStep() { order.push('rules'); }
    };
    assert.equal(physics.step(1 / 120, hooks), 0);
    assert.deepEqual(order, []);
    assert.equal(physics.step(1 / 24, hooks), 3);
    assert.deepEqual(order, ['input', 'enter', 'rules', 'input', 'leave', 'rules', 'input', 'rules']);
  } finally {
    physics.dispose();
  }
});

test('interpolated visuals advance on substep-free frames and snap after teleport', () => {
  const physics = createRapierPhysics(rapier, { x: 0, y: 0, z: 0 });
  try {
    const visual = new Object3D();
    const body = physics.addBody(rapier.RigidBodyDesc.dynamic().setLinvel(6, 0, 0), visual, true);
    physics.world.createCollider(rapier.ColliderDesc.ball(0.25), body);
    physics.step(1 / 60);
    assert.equal(visual.position.x, 0);
    const latestX = body.translation().x;
    assert.ok(latestX > 0);
    assert.equal(physics.step(1 / 120), 0);
    assert.equal(visual.position.x, latestX / 2);
    body.setTranslation({ x: 10, y: 0, z: 0 }, true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setRotation({ x: 0, y: 1, z: 0, w: 0 }, true);
    physics.snapVisual(body);
    physics.step(1 / 120);
    assert.equal(visual.position.x, 10);
    assert.equal(visual.quaternion.y, 1);
    physics.removeBody(body);
    physics.step(1 / 60);
  } finally {
    physics.dispose();
  }
});

test('static merge and instancing cover the same bounds without altering source geometry', () => {
  const geometry = new BoxGeometry(2, 2, 2);
  const material = new MeshBasicMaterial();
  const matrices = [new Matrix4(), new Matrix4().makeTranslation(4, 0, 0)];
  const colors = [new Color(0xf6b759), new Color(0x60d4c4)];
  const merged = createMergedStaticMesh(matrices.map(matrix => ({ geometry, matrix })), material);
  const instanced = createStaticInstances(geometry, material, matrices, colors);
  assert.equal(merged.geometry.index.count, 2 * geometry.index.count);
  assert.ok(merged.geometry.boundingBox.equals(instanced.boundingBox));
  assert.equal(geometry.boundingBox.max.x, 1);
  assert.throws(() => createStaticInstances(geometry, material, matrices, colors.slice(0, 1)), RangeError);
  const instanceColor = new Color();
  colors.forEach((color, index) => {
    instanced.getColorAt(index, instanceColor);
    assert.equal(instanceColor.getHex(), color.getHex());
  });
  assert.equal(merged.geometry.boundingBox.max.x, 5);
  merged.geometry.dispose();
  instanced.dispose();
  geometry.dispose();
  material.dispose();
});

test('all three domino tracks cascade and reset while render modes leave physics running', () => {
  const scene = new Scene();
  const lab = createDominoLab(scene, { info: { render: { calls: 0, triangles: 0 } } }, rapier);
  for (const [track, count] of [['straight', 19], ['curve', 35], ['twin', 50]]) {
    lab.selectTrack(track);
    for (let i = 0; i < 60; i++) lab.update(1 / 60);
    assert.equal(lab.read().fallen, 0);
    assert.equal(lab.read().count, count);
    lab.push();
    for (let i = 0; i < 60; i++) lab.update(1 / 60);
    assert.ok(lab.read().fallen > 0);
    const before = lab.read();
    lab.selectRender('merged');
    assert.equal(lab.read().steps, before.steps);
    lab.selectRender('instanced');
    for (let i = 0; i < 540; i++) lab.update(1 / 60);
    assert.equal(lab.read().fallen, count, track);
    lab.reset();
    lab.selectRender('individual');
    assert.equal(lab.read().fallen, 0);
    assert.equal(lab.read().steps, 0);
    assert.equal(lab.read().count, count);
  }
  lab.dispose();
  assert.equal(scene.children.length, 0);
});
