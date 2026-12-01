const assert = require('node:assert/strict');
const test = require('node:test');
const { buildSync } = require('esbuild');
const { Group, MeshBasicMaterial, Scene } = require('three');
const { ConstantValue, ParticleSystem, PointEmitter } = require('three.quarks');

const { outputFiles: [bundle] } = buildSync({
  entryPoints: ['src/framework/rendering/createParticleLayer.ts'],
  write: false, bundle: true, platform: 'node', format: 'cjs', external: ['three', 'three.quarks']
});
const moduleResult = { exports: {} };
new Function('require', 'module', bundle.text)(require, moduleResult);
const { createParticleLayer } = moduleResult.exports;

test('particle layer batches compatible emitters, updates moving parents, and releases its own GPU objects', () => {
  const scene = new Scene();
  const parent = new Group();
  scene.add(parent);
  const layer = createParticleLayer(scene);
  const material = new MeshBasicMaterial();
  const make = () => new ParticleSystem({
    material, shape: new PointEmitter(), worldSpace: true, startSpeed: new ConstantValue(0),
    emissionOverTime: new ConstantValue(0), emissionOverDistance: new ConstantValue(20)
  });
  const first = layer.add(make(), parent);
  const second = layer.add(make(), parent);
  assert.deepEqual(layer.stats(), { particles: 0, systems: 2, batches: 1 });

  layer.update(1 / 60);
  parent.position.x = 3;
  layer.update(1 / 60);
  layer.update(1 / 60);
  assert.ok(first.particleNum >= 60);
  assert.equal(first.particles[0].position.x, 3);
  assert.equal(first.particleNum, second.particleNum);

  const batch = scene.children.find(child => child.type === 'BatchedRenderer').children[0];
  const disposed = new Set();
  for (const resource of [batch.geometry, batch.material, batch.settings.material, material]) {
    resource.addEventListener('dispose', () => disposed.add(resource));
  }
  layer.dispose();
  layer.dispose();
  assert.deepEqual(disposed, new Set([batch.geometry, batch.material, batch.settings.material]));
  assert.deepEqual(layer.stats(), { particles: 0, systems: 0, batches: 0 });
  assert.deepEqual(scene.children, [parent]);
  assert.deepEqual(parent.children, []);
  material.dispose();
});
