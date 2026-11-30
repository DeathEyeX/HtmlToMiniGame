const assert = require('node:assert/strict');
const test = require('node:test');
const { buildSync } = require('esbuild');
const { Group, Scene, Vector3 } = require('three');

const { outputFiles: [bundle] } = buildSync({
  entryPoints: ['src/game/apps/pocket-planet/three/scene.ts'],
  write: false, bundle: true, platform: 'node', format: 'cjs', external: ['three']
});
const moduleResult = { exports: {} };
new Function('require', 'module', bundle.text)(require, moduleResult);
const { createPlanetScene } = moduleResult.exports;

function settle(planet) {
  for (let frame = 0; frame < 90; frame++) planet.update(1 / 60);
  planet.camera.updateMatrixWorld();
}

test('globe framing fits the limb and returns to the same overview after focusing the city', () => {
  const scene = new Scene();
  const planet = createPlanetScene(scene, new Group());
  const point = new Vector3();
  for (const [width, height] of [[320, 568], [390, 844], [960, 540]]) {
    planet.resize(width, height);
    planet.camera.updateMatrixWorld();
    const overview = planet.camera.position.clone();
    for (let lat = -Math.PI / 2; lat <= Math.PI / 2; lat += Math.PI / 12) {
      for (let lon = 0; lon < 2 * Math.PI; lon += Math.PI / 16) {
        point.set(Math.cos(lon) * Math.cos(lat), Math.sin(lat), Math.sin(lon) * Math.cos(lat))
          .multiplyScalar(10.29).project(planet.camera);
        assert.ok(Math.abs(point.x) < .97 && Math.abs(point.y) < .88 && Math.abs(point.z) < 1);
      }
    }
    planet.selectView('city');
    settle(planet);
    assert.equal(planet.view(), 'city');
    assert.ok(planet.camera.position.length() > 11);
    assert.ok(planet.camera.position.distanceTo(planet.focus) < overview.distanceTo(planet.focus) * .8);
    point.copy(planet.focus).project(planet.camera);
    assert.ok(Math.abs(point.x) < .25 && Math.abs(point.y) < .25 && Math.abs(point.z) < 1);
    planet.selectView('globe');
    settle(planet);
    assert.ok(planet.camera.position.distanceTo(overview) < .001);
  }
  planet.dispose();
  assert.deepEqual(scene.children, []);
});

test('drag orbits the planet and releasing the gesture stops applying motion', () => {
  const planet = createPlanetScene(new Scene(), new Group());
  const initial = planet.camera.position.clone();
  const touch = (type, x, y, touches = true) => planet.touch({
    type, touches: touches ? [{ identifier: 1, clientX: x, clientY: y }] : []
  });
  touch('touchstart', 120, 314);
  touch('touchmove', 173, 298);
  touch('touchend', 173, 298, false);
  settle(planet);
  const rotated = planet.camera.position.clone();
  assert.ok(initial.distanceTo(rotated) > 5);
  touch('touchmove', 240, 200);
  settle(planet);
  assert.ok(rotated.distanceTo(planet.camera.position) < .001);
  planet.dispose();
});
