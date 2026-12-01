const assert = require('node:assert/strict');
const test = require('node:test');
const { buildSync } = require('esbuild');
const { Group, Mesh, Scene } = require('three');

const { outputFiles: [bundle] } = buildSync({
  entryPoints: ['src/game/apps/mad-water-haven/three/night.ts'],
  write: false, bundle: true, platform: 'node', format: 'cjs', external: ['three', 'three.quarks']
});
const loaded = { exports: {} };
new Function('require', 'module', bundle.text)(require, loaded);
const { createNightParticles } = loaded.exports;

test('night effects share batches, pause the other medium, and release their resources', () => {
  const scene = new Scene();
  const modules = Object.fromEntries(['home', 'works', 'tower', 'fish', 'water', 'depths']
    .map(id => [id, new Group()]));
  scene.add(...Object.values(modules));
  const night = createNightParticles(scene, modules);
  const step = reveal => {
    for (let i = 0; i < 90; i++) night.update(1 / 60, i / 60, reveal, 1);
  };
  step(0);
  assert.equal(night.stats().batches, 2);
  assert.ok(night.stats().air > 40);
  assert.equal(night.stats().water, 0);

  step(1);
  assert.equal(night.stats().air, 0);
  assert.ok(night.stats().water > 30);

  const batchRenderer = scene.children.find(child => child.type === 'BatchedRenderer');
  const geometries = batchRenderer.children.map(batch => batch.geometry);
  const maps = new Set(batchRenderer.children.map(batch => batch.settings.material.map));
  assert.equal(maps.size, 1);
  for (const child of modules.works.children) {
    child.traverse(node => { if (node instanceof Mesh) geometries.push(node.geometry); });
  }
  const disposed = new Set();
  for (const object of [...geometries, ...maps]) object.addEventListener('dispose', () => disposed.add(object));
  night.dispose();
  assert.deepEqual(disposed, new Set([...geometries, ...maps]));
  assert.deepEqual(scene.children, Object.values(modules));
  for (const module of Object.values(modules)) assert.equal(module.children.length, 0);
});
