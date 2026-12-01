const assert = require('node:assert/strict');
const test = require('node:test');
const { buildSync } = require('esbuild');
const { DataTexture, RepeatWrapping, Vector2 } = require('three');

const { outputFiles: [bundle] } = buildSync({
  stdin: {
    contents: [
      'export { createTerrainField } from "./src/framework/rendering/world/createTerrainField";',
      'export { createWindField } from "./src/framework/rendering/world/createWindField";',
      'export { createWorldLabel } from "./src/framework/rendering/world/createWorldLabel";',
      'export { createRibbonGeometry } from "./src/game/templates/three/model/createRibbonGeometry";',
      'export { createShorelineWaterMaterial } from "./src/game/templates/three/render/createShorelineWaterMaterial";'
    ].join('\n'),
    resolveDir: process.cwd()
  },
  write: false, bundle: true, platform: 'node', format: 'cjs', external: ['three']
});
const moduleResult = { exports: {} };
new Function('require', 'module', bundle.text)(require, moduleResult);
const { createTerrainField, createWindField, createWorldLabel, createRibbonGeometry, createShorelineWaterMaterial } = moduleResult.exports;

test('terrain weights are packed at texel centers and interpolated in world coordinates', () => {
  const field = createTerrainField({ minX: -4, minZ: 2, width: 8, depth: 4 }, 2,
    (x, z) => [x > 0 ? 1 : 0, z > 4 ? 1 : 0, 0.25]);
  const texture = field.uniforms.uTerrainField.value;
  assert.deepEqual([...texture.image.data], [
    0, 0, 64, 255, 255, 0, 64, 255,
    0, 255, 64, 255, 255, 255, 64, 255
  ]);
  assert.equal(field.sample(0, 4, 0), 0.5);
  assert.equal(field.sample(0, 4, 1), 0.5);
  assert.equal(field.sample(0, 4, 2), 64 / 255);
  assert.equal(field.sample(-20, 8, 1), 1);
  let released = 0;
  texture.addEventListener('dispose', () => { released++; });
  field.dispose();
  assert.equal(released, 1);
});

test('wind uniforms share each field clock without sharing mutable state between scenes', () => {
  const direction = new Vector2(3, 4);
  const first = createWindField(direction, 0.7);
  const second = createWindField(direction, 0.3);
  const texture = first.uniforms.uWindNoise.value;
  assert.deepEqual(direction.toArray(), [3, 4]);
  assert.ok(Math.abs(first.uniforms.uWindDirection.value.length() - 1) < 1e-12);
  assert.equal(texture.wrapS, RepeatWrapping);
  first.time.value = 2;
  first.strength.value = 0;
  assert.equal(first.uniforms.uWindTime.value, 2);
  assert.equal(first.uniforms.uWindStrength.value, 0);
  assert.equal(second.uniforms.uWindTime.value, 0);
  assert.equal(second.uniforms.uWindStrength.value, 0.3);
  first.dispose();
  second.dispose();
});

test('world label shares mask and reveal between the depth-writing face and additive halo', () => {
  const mask = new DataTexture(new Uint8Array(4), 1, 1);
  const label = createWorldLabel({ mask, width: 3, height: 0.5, foreground: 0xffffff, backing: 0, glow: 0xff00ff });
  const [face, halo] = label.group.children;
  assert.equal(face.geometry, halo.geometry);
  assert.equal(face.material.uniforms.uMask.value, mask);
  assert.equal(halo.material.uniforms.uMask.value, mask);
  assert.equal(face.material.depthWrite, true);
  assert.equal(halo.material.depthWrite, false);
  label.reveal.value = 0.4;
  assert.equal(face.material.uniforms.uReveal.value, 0.4);
  assert.equal(halo.material.uniforms.uReveal.value, 0.4);
  label.setIntensity(1.7);
  assert.equal(face.material.uniforms.uIntensity.value, 1.7);
  face.geometry.dispose();
  face.material.dispose();
  halo.material.dispose();
  mask.dispose();
});

test('ribbons share seam positions and preserve length and cross-section UVs', () => {
  const along = { minZ: -2, maxZ: 2, segments: 2 };
  const seam = { xAt: z => z * 0.5, height: 0.2 };
  const water = createRibbonGeometry({ ...along, left: { xAt: () => -3, height: 0 }, right: seam });
  const bank = createRibbonGeometry({ ...along, left: seam, right: { xAt: () => 3, height: 0.5 } });
  const waterPosition = water.getAttribute('position');
  const bankPosition = bank.getAttribute('position');
  for (let row = 0; row <= along.segments; row++) {
    assert.deepEqual([...waterPosition.array.slice(row * 6 + 3, row * 6 + 6)], [...bankPosition.array.slice(row * 6, row * 6 + 3)]);
    assert.equal(water.getAttribute('uv').getX(row * 2 + 1), 1);
    assert.equal(bank.getAttribute('uv').getX(row * 2), 0);
  }
  assert.deepEqual([...water.index.array], [0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]);
  water.dispose();
  bank.dispose();
});

test('shoreline material reads the live field clock and accepts a palette without replacing uniforms', () => {
  const terrain = createTerrainField({ minX: 0, minZ: 0, width: 2, depth: 2 }, 2, () => [0, 0, 0.5]);
  const time = { value: 0 };
  const windStrength = { value: 0.5 };
  const water = createShorelineWaterMaterial({ time, windStrength, terrain, shoreSpan: 5 });
  const uniforms = water.material.uniforms;
  time.value = 3;
  assert.equal(uniforms.uTime.value, 3);
  assert.equal(uniforms.uWind, windStrength);
  assert.equal(uniforms.uTerrainField, terrain.uniforms.uTerrainField);
  water.setPalette(0x123456, 0x234567, 0x345678);
  const shallow = uniforms.uShallow.value;
  water.setPalette(0x456789, 0x56789a, 0x6789ab);
  assert.equal(uniforms.uShallow.value, shallow);
  assert.equal(shallow.getHex(), 0x56789a);
  water.material.dispose();
  terrain.dispose();
});
