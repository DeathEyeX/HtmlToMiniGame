const assert = require('node:assert/strict');
const test = require('node:test');
const { buildSync } = require('esbuild');
const { readFileSync } = require('node:fs');
const { brotliDecompressSync } = require('node:zlib');
const { BoxGeometry, Matrix4, MeshBasicMaterial, Object3D, Scene } = require('three');
const { listTargetAssets, packageConfig, readAssets, targetOutputs } = require('../scripts/build.cjs');

const { outputFiles: [bundle] } = buildSync({
  stdin: {
    contents: [
      'export * from "./src/framework/physics/createFixedStepper";',
      'export * from "./src/framework/physics/createRapierPhysics";',
      'export * from "./src/framework/physics/loadRapier";',
      'export * from "./src/framework/rendering/staticMeshes";',
      'export * from "./src/game/apps/framework-lab/three/dominoLab";'
    ].join('\n'),
    resolveDir: process.cwd()
  },
  write: false, bundle: true, platform: 'node', format: 'cjs', external: ['three'], loader: { '.wasm': 'empty' }
});
const moduleResult = { exports: {} };
new Function('require', 'module', bundle.text)(require, moduleResult);
const { createFixedStepper, createRapierPhysics, loadRapier, createMergedStaticMesh, createStaticInstances, createDominoLab } = moduleResult.exports;
let rapier;
let wasmMemory;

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

test('static merge and instancing cover the same bounds without altering source geometry', () => {
  const geometry = new BoxGeometry(2, 2, 2);
  const material = new MeshBasicMaterial();
  const matrices = [new Matrix4(), new Matrix4().makeTranslation(4, 0, 0)];
  const merged = createMergedStaticMesh(matrices.map(matrix => ({ geometry, matrix })), material);
  const instanced = createStaticInstances(geometry, material, matrices);
  assert.equal(merged.geometry.index.count, 2 * geometry.index.count);
  assert.ok(merged.geometry.boundingBox.equals(instanced.boundingBox));
  assert.equal(geometry.boundingBox.max.x, 1);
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
