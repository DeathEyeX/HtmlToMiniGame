const assert = require('node:assert/strict');
const test = require('node:test');
const { buildSync } = require('esbuild');
const { BoxGeometry, Color, DataTexture, DirectionalLight, Fog, Group, HemisphereLight, Mesh, MeshBasicMaterial,
  Object3D, RepeatWrapping, Vector2, Vector3 } = require('three');

const { outputFiles: [bundle] } = buildSync({
  stdin: {
    contents: [
      'export { createTerrainField } from "./src/framework/rendering/world/createTerrainField";',
      'export { createWindField } from "./src/framework/rendering/world/createWindField";',
      'export { createWorldLabel } from "./src/framework/rendering/world/createWorldLabel";',
      'export { createRibbonGeometry } from "./src/game/templates/three/model/createRibbonGeometry";',
      'export { createShorelineWaterMaterial } from "./src/game/templates/three/render/createShorelineWaterMaterial";',
      'export { getAnchoredMeshParts } from "./src/game/templates/three/model/getAnchoredMeshParts";',
      'export { sampleTerrainPlacements } from "./src/game/templates/three/model/sampleTerrainPlacements";',
      'export { createDayLighting } from "./src/game/templates/three/render/createDayLighting";'
    ].join('\n'),
    resolveDir: process.cwd()
  },
  write: false, bundle: true, platform: 'node', format: 'cjs', external: ['three']
});
const moduleResult = { exports: {} };
new Function('require', 'module', bundle.text)(require, moduleResult);
const { createTerrainField, createWindField, createWorldLabel, createRibbonGeometry, createShorelineWaterMaterial,
  getAnchoredMeshParts, sampleTerrainPlacements, createDayLighting } = moduleResult.exports;

test('terrain placements obey density masks, exclusion and the sampling budget', () => {
  let attempts = 0;
  const placements = sampleTerrainPlacements({
    limit: 4, maxAttempts: 3, candidate: () => [attempts++, 0],
    density: x => x === 1 ? 0 : 1,
    blocked: x => x === 0,
    random: () => 0.5
  });
  assert.deepEqual([...placements], [{ index: 0, x: 2, z: 0 }]);
  assert.equal(attempts, 3);
});

test('anchored mesh parts retain nested offsets, rotation and scale in layout space', () => {
  const layout = new Group();
  layout.position.set(40, 20, 10);
  const parent = new Group();
  parent.position.x = 3;
  parent.rotation.z = Math.PI / 2;
  layout.add(parent);
  const anchor = new Object3D();
  anchor.name = 'lamp-1';
  anchor.position.y = 1;
  anchor.scale.setScalar(2);
  parent.add(anchor);

  const model = new Group();
  model.position.y = 6;
  const geometry = new BoxGeometry();
  const material = new MeshBasicMaterial();
  const stem = new Mesh(geometry, material);
  stem.position.x = 1;
  const cap = new Mesh(geometry, material);
  cap.position.y = 1;
  stem.add(cap);
  model.add(stem);
  const parts = getAnchoredMeshParts(layout, 'lamp-', model);
  assert.deepEqual(parts.map(part => part.mesh), [stem, cap]);
  const origin = new Vector3().setFromMatrixPosition(parts[1].matrices[0]);
  assert.ok(origin.distanceTo(new Vector3(0, 2, 0)) < 1e-9);
  assert.equal(new Vector3().setFromMatrixScale(parts[1].matrices[0]).x, 2);
  assert.deepEqual(getAnchoredMeshParts(layout, 'tree-', model), []);
  geometry.dispose();
  material.dispose();
});

test('day lighting blends in linear space and wraps to the first preset', () => {
  const background = new Color();
  const fog = new Fog();
  const daylight = new DirectionalLight();
  const ambient = new HemisphereLight();
  const day = { background: 0xffffff, sun: 0xffffff, sunIntensity: 2, sky: 0xffffff, ground: 0,
    ambientIntensity: 1, fogNear: 10, fogFar: 40 };
  const night = { ...day, background: 0, sun: 0, sunIntensity: 1, fogNear: 20 };
  const apply = createDayLighting([day, night], { background, fog, daylight, ambient });
  for (const time of [0.25, 0.75, -0.25]) {
    apply(time);
    assert.deepEqual(background.toArray(), [0.5, 0.5, 0.5]);
    assert.ok(fog.color.equals(background));
    assert.equal(fog.near, 15);
    assert.equal(daylight.intensity, 1.5);
  }
  apply(1);
  assert.equal(daylight.intensity, 2);
  assert.equal(background.getHex(), 0xffffff);
});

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
