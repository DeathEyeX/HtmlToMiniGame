const assert = require('node:assert/strict');
const test = require('node:test');
const { buildSync } = require('esbuild');
const { PerspectiveCamera, Vector3 } = require('three');

const { outputFiles: [bundle] } = buildSync({
  entryPoints: ['src/game/apps/ocean-shelter/three/OceanCamera.ts'],
  bundle: true, platform: 'node', format: 'cjs', write: false, external: ['three']
});
const cameraModule = { exports: {} };
new Function('require', 'module', bundle.text)(require, cameraModule);
const { createOceanCamera } = cameraModule.exports;

test('galley portrait framing updates on resize and restores the overview without changing other room zoom', () => {
  const camera = new PerspectiveCamera(42, 1, .12, 480);
  const rooms = [
    { id: '03A', anchor: new Vector3(-2.4, 7.09, 1.63), side: -1 },
    { id: '03B', anchor: new Vector3(2.4, 7.09, 1.63), side: 1 }
  ];
  const orbit = createOceanCamera(camera, rooms, 10.24, new Vector3(), new Vector3(.67, 1.46, .91), [], () => {});
  const galley = { kind: 'room', roomId: '03A' };
  const overview = { kind: 'overview' };

  for (const [width, height] of [[320, 568], [390, 844]]) {
    orbit.resize(width, height);
    orbit.setView(overview);
    orbit.update(1);
    const original = [...camera.position.toArray(), ...camera.quaternion.toArray(), camera.zoom];
    orbit.setView(galley);
    orbit.update(1);
    const aspect = width / height;
    const roomZoom = Math.min(6.2, Math.max(24.15, 11.10 / aspect) * aspect / 4.22);
    assert.ok(camera.zoom >= roomZoom * 1.15);

    orbit.resize(960, 540);
    orbit.update(1);
    assert.equal(camera.zoom, 24.15 / 4.22);
    orbit.resize(width, height);
    orbit.setView({ kind: 'room', roomId: '03B' });
    orbit.update(1);
    assert.equal(camera.zoom, roomZoom);
    orbit.setView(overview);
    orbit.update(1);
    const restored = [...camera.position.toArray(), ...camera.quaternion.toArray(), camera.zoom];
    assert.ok(restored.every((value, i) => Math.abs(value - original[i]) < 1e-9));
  }
});
