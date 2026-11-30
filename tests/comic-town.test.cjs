const assert = require('node:assert/strict');
const test = require('node:test');
const { buildSync } = require('esbuild');
const { Scene, Vector3 } = require('three');

const { outputFiles: [bundle] } = buildSync({
  entryPoints: ['src/game/apps/comic-town/three/scene.ts'],
  write: false, bundle: true, platform: 'node', format: 'cjs', external: ['three']
});
const sceneModule = { exports: {} };
new Function('require', 'module', bundle.text)(require, sceneModule);
const stages = ['corner', 'block', 'town', 'district'];

test('comic town stages expand the footprint and keep the diner when switching in either direction', () => {
  const scene = new Scene();
  const town = sceneModule.exports.createTown(scene);
  const content = scene.getObjectByName('town-content');
  const names = () => content.children.filter(group => group.visible).map(group => group.name);
  assert.deepEqual(names(), ['corner-ground', 'corner']);

  let previousArea = 0;
  let previousTriangles = 0;
  for (const [i, stage] of stages.entries()) {
    town.select(i);
    assert.equal(names().filter(name => name.endsWith('-ground')).join(), stage + '-ground');
    assert.deepEqual(names().filter(name => stages.includes(name)), stages.slice(0, i + 1));
    assert.ok(names().includes('corner'));
    const ground = content.getObjectByName(stage + '-ground').children[0].geometry;
    ground.computeBoundingBox();
    const size = ground.boundingBox.getSize(new Vector3());
    const area = size.x * size.z;
    const triangles = content.children.filter(group => group.visible)
      .reduce((sum, group) => sum + group.children[0].geometry.attributes.position.count / 3, 0);
    assert.ok(area > previousArea && triangles > previousTriangles, `${stage} must expand area and detail`);
    previousArea = area;
    previousTriangles = triangles;
  }

  town.select(0);
  assert.deepEqual(names(), ['corner-ground', 'corner']);
  town.dispose();
  assert.equal(scene.children.length, 0);
});

test('comic town framing contains the staged geometry on compact, phone and desktop viewports', () => {
  const scene = new Scene();
  const town = sceneModule.exports.createTown(scene);
  const content = scene.getObjectByName('town-content');
  const projected = new Vector3();
  for (const [width, height] of [[320, 568], [390, 844], [960, 540]]) {
    town.resize(width, height);
    for (const [index] of stages.entries()) {
      town.select(index);
      town.camera.updateMatrixWorld();
      scene.updateMatrixWorld();
      content.traverseVisible(object => {
        const positions = object.geometry?.attributes.position;
        if (!positions) return;
        for (let vertex = 0; vertex < positions.count; vertex++) {
          projected.fromBufferAttribute(positions, vertex).applyMatrix4(object.matrixWorld).project(town.camera);
          if (Math.abs(projected.x) > 0.965 || Math.abs(projected.y) > 0.84 || Math.abs(projected.z) > 1) {
            assert.fail(`${width}x${height} stage ${index} clips ${object.parent.name}: x=${projected.x}, y=${projected.y}`);
          }
        }
      });
    }
  }
  town.dispose();
});

test('district bus waits at the bay, makes the loop and resets after switching away', () => {
  const scene = new Scene();
  const town = sceneModule.exports.createTown(scene);
  const bus = scene.getObjectByName('district-bus');
  const bay = bus.position.clone();
  assert.equal(bus.visible, false);

  town.select(3);
  assert.equal(bus.visible, true);
  town.update(1.4);
  assert.ok(bus.position.equals(bay));
  let reachedReturnLane = false;
  let returnedToBay = false;
  for (let frame = 0; frame < 12 * 60; frame++) {
    town.update(1 / 60);
    assert.ok(bus.position.x >= 11.44 && bus.position.x <= 23.06);
    assert.ok(bus.position.z >= 14.44 && bus.position.z <= 18.91);
    reachedReturnLane ||= bus.position.z > 18.8;
    if (reachedReturnLane && bus.position.equals(bay)) {
      returnedToBay = true;
      break;
    }
  }
  assert.ok(returnedToBay);
  town.update(2.5);
  const running = bus.position.clone();
  assert.ok(!running.equals(bay));
  town.select(2);
  assert.equal(bus.visible, false);
  town.update(3);
  assert.ok(bus.position.equals(running));
  town.select(3);
  assert.ok(bus.visible && bus.position.equals(bay));
  town.dispose();
});

test('depot framing follows the district camera without restarting the bus', () => {
  const scene = new Scene();
  const town = sceneModule.exports.createTown(scene);
  const bus = scene.getObjectByName('district-bus');
  for (const [width, height] of [[320, 568], [390, 844], [960, 540]]) {
    town.resize(width, height);
    town.select(3);
    const overview = town.camera.position.clone();
    const overviewDepth = [town.camera.near, town.camera.far];
    town.update(3);
    const previousBusPosition = bus.position.clone();
    town.setDepotFocus(true);
    assert.ok(bus.position.equals(previousBusPosition));
    town.update(0.23);
    const halfway = town.camera.position.clone();
    assert.ok(!halfway.equals(overview) && !bus.position.equals(previousBusPosition));
    town.update(0.55);
    assert.ok(overview.distanceTo(town.camera.position) > overview.distanceTo(halfway));

    town.camera.updateMatrixWorld();
    for (const point of [[21, 3.9, 9], [18.4, 1.9, 14.45], [23.05, 1.9, 17.7], [12, 1.9, 18.9]]) {
      const { x, y, z } = new Vector3(...point).project(town.camera);
      assert.ok(Math.abs(x) < 0.98 && Math.abs(y) < 0.86 && Math.abs(z) < 1, `focus clips ${point} at ${width}x${height}`);
    }

    town.setDepotFocus(false);
    town.update(0.56);
    assert.ok(town.camera.position.equals(overview));
    assert.deepEqual([town.camera.near, town.camera.far], overviewDepth);
    town.setDepotFocus(true);
    town.update(0.2);
    town.select(2);
    const townView = town.camera.position.clone();
    town.update(1);
    assert.ok(!bus.visible && town.camera.position.equals(townView));
  }
  town.dispose();
});
