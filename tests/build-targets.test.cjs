const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');
const { execFileSync } = require('node:child_process');
const { compileTarget, readAssets, targetConfig } = require('../scripts/build.cjs');
const targets = require('../scripts/targets.json');
const webgl2Renderer = 'src/framework/rendering/webgl2/createWebGL2Renderer.ts';

test('application, common and framework imports follow the ownership boundaries', () => {
  const webOutputs = Object.values(targets).filter(target => target.viteProject)
    .flatMap(({ viteProject }) => ['node_modules', 'dist', 'resources', 'static']
      .map(directory => path.posix.join(viteProject, directory)));
  for (const file of fs.globSync(['src/**/*.{ts,js}', 'apps/**/*.{ts,js}'], { exclude: webOutputs })) {
    const source = file.replaceAll('\\', '/');
    const owner = source.match(/^apps\/([^/]+)\//)?.[1];
    const { importedFiles } = ts.preProcessFile(fs.readFileSync(source, 'utf8'), true, true);
    for (const { fileName } of importedFiles.filter((entry) => entry.fileName.startsWith('.'))) {
      const dependency = path.posix.join(path.posix.dirname(source), fileName);
      const dependencyOwner = dependency.match(/^apps\/([^/]+)\//)?.[1];
      assert(!dependencyOwner || owner === dependencyOwner, `${source} imports application code from ${dependency}`);
      if (source.startsWith('src/framework/')) {
        assert(!dependency.startsWith('src/game/'), `${source} imports business code from ${dependency}`);
      }
    }
  }
});

test('each target bundles one application and only its selected modules and packaged assets', () => {
  const shippedTargets = new Set([
    'controls', 'model-viewer', 'showcase', 'showcase-model', 'webgl2', 'webgl2-model', 'pixi-ui', 'workbench', 'color-match'
  ]);
  const modelTargets = new Set(['model-viewer', 'showcase-model', 'webgl2-model']);
  const atlasTargets = new Set(['showcase', 'showcase-model', 'pixi-ui', 'workbench', 'color-match']);
  for (const [name, { entry, assets = [], viteProject }] of Object.entries(targets)) {
    if (viteProject && entry.endsWith('.html')) continue;
    const { metafile } = compileTarget(name);
    const { entryPoint, inputs } = metafile.outputs['dist/game.bundle.js'];
    assert.equal(entryPoint, entry, name);
    const app = entry.match(/^apps\/[^/]+\//)?.[0];
    assert(app, `${name} must point to an application entry`);
    for (const file of Object.keys(inputs).filter((file) => file.startsWith('apps/'))) {
      assert(file.startsWith(app), `${name} unexpectedly includes ${file}`);
    }
    const packaged = readAssets(name).map(({ file }) => file);
    assert.deepEqual(packaged.slice(0, assets.length), assets, name);
    const ocean = name === 'ocean-shelter';
    assert.equal(Object.hasOwn(inputs, 'apps/ocean-shelter/src/three/OceanShelter.ts'), ocean, name);
    assert.equal(Object.hasOwn(inputs, 'apps/ocean-shelter/src/hud/OceanShelterHud.ts'), ocean, name);
    assert.equal(packaged.includes('ocean-shelter/models/galley/range.glb'), ocean, name);
    assert.equal(packaged.includes('ocean-shelter/models/galley/range-0.png'), ocean, name);
    assert.equal(packaged.includes('packaged/ocean-shelter/ui/ui-glyphs.png'), ocean, name);
    assert.equal(packaged.includes('ocean-shelter/environment/overcast-hdr.bin'), ocean, name);
    assert(Object.hasOwn(inputs, webgl2Renderer), name);
    assert(Object.keys(inputs).some(file => /^node_modules\/three\//.test(file)), name);
    assert(!Object.keys(inputs).some(file => /^node_modules\/three-platformize\/build\//.test(file)), name);
    const particles = name === 'quark-test' || name === 'mad-water-haven';
    assert.equal(Object.hasOwn(inputs, 'src/framework/rendering/createParticleLayer.ts'), particles, name);
    assert.equal(Object.keys(inputs).some(file => /^node_modules\/three\.quarks\//.test(file)), particles, name);
    assert.equal(packaged.includes('packaged/quark-test/ui/labels.png'), name === 'quark-test', name);

    const templateInputs = Object.keys(inputs).filter(file => file.startsWith('src/game/templates/'));
    if (name === 'render-template-lab') {
      const localTemplates = [
        'model/getAnchoredMeshParts.ts',
        'model/createRibbonGeometry.ts',
        'model/sampleTerrainPlacements.ts',
        'render/createDayLighting.ts',
        'render/createRadialGlow.ts',
        'render/createShorelineWaterMaterial.ts',
        'render/createTerrainSurfaceMaterial.ts',
        'render/createWindBentMaterial.ts'
      ];
      for (const file of localTemplates) assert(templateInputs.includes(`src/game/templates/three/${file}`), file);
    }
    if (name === 'controls') assert.deepEqual(templateInputs, [], name);

    if (!shippedTargets.has(name)) continue;
    assert.deepEqual(packaged, assets, name);
    const has = (file) => Object.hasOwn(inputs, file);
    assert.equal(has('src/framework/assets/model/draco/draco_decoder.js'), modelTargets.has(name), name);
    assert.equal(has('apps/showcase/src/hud/ModelHud.ts'), name === 'showcase-model', name);
    assert.equal(has('src/game/common/ui/packagedUIAtlas.ts'), atlasTargets.has(name), name);
    assert.equal(has('src/game/common/workbench/Workbench.ts'), name === 'workbench' || name.startsWith('showcase'), name);
    assert.equal(has('src/game/common/color-match/ColorMatch.ts'), name === 'color-match' || name.startsWith('showcase'), name);
    assert.deepEqual(assets, atlasTargets.has(name) ? ['pixi-ui-probe.png'] : [], name);
  }
});

test('webcard uses separate platform entries and a shared Three instance within the native bundle', () => {
  const { entry, webEntry, viteProject } = targetConfig('webcard');
  assert.equal(viteProject, 'apps/webcard');
  assert.equal(entry, `${viteProject}/main.ts`);
  assert.equal(webEntry, `${viteProject}/sources/index.html`);
  for (const file of [entry, webEntry, `${viteProject}/folio/Game/Game.ts`, `${viteProject}/static/vehicle/default.glb`]) {
    assert(fs.statSync(file).isFile(), file);
  }
  assert.match(execFileSync(process.execPath, ['scripts/build-platform.cjs', 'list'], { encoding: 'utf8' }),
    /webcard\s+webgl2 \/ web \(Vite\) · apps\/webcard\/main.ts/u);
  const { metafile } = compileTarget('webcard');
  const inputs = Object.keys(metafile.inputs);
  assert(inputs.some(file => file.startsWith('node_modules/three/')));
  assert(!inputs.some(file => file.startsWith(`${viteProject}/node_modules/three/`)));
  for (const file of ['Game', 'Rendering', 'Physics/PhysicsVehicle', 'World/Areas/CircuitArea']) {
    assert(inputs.includes(`${viteProject}/folio/Game/${file}.ts`), file);
  }
  assert(!inputs.some(file => file.startsWith(`${viteProject}/sources/Game/`)));
  const assets = readAssets('webcard').map(({ file }) => file);
  assert(assets.includes('webcard/vehicle/default.glb'));
  assert(!assets.some(file => /^webcard\/(projects|lab)\/images\//u.test(file)));
  assert(assets.includes('webcard/ui/map/map-day.jpg'));
  assert(assets.includes('webcard/ui/previews/home.jpg'));
  for (const name of ['arrow', 'close', 'open']) {
    assert(assets.includes(`webcard/ui/actions/actions-icon-${name}.png`));
  }
  assert(!assets.some(file => file.endsWith('.webp')));
  assert(assets.includes('physics/rapier3d.wasm.br'));
});

test('a remote runtime source keeps only the app bootstrap resources in the package', () => {
  const url = 'https://assets.example.com/ocean-shelter/v1';
  const { outputFiles: [bundle] } = compileTarget('ocean-shelter', url);
  assert.ok(bundle.text.includes(url + '/'));
  const local = readAssets('ocean-shelter').map(({ file }) => file);
  const remote = readAssets('ocean-shelter', url).map(({ file }) => file);
  assert.ok(remote.includes('packaged/ocean-shelter/ui/ui-glyphs.png'));
  assert.deepEqual(remote, local.filter(file => file.startsWith('packaged/ocean-shelter/')));
  assert.ok(local.some(file => file.startsWith('ocean-shelter/models/')));
  assert.throws(() => compileTarget('ocean-shelter', 'file:///resources'), /HTTP/);
  assert.throws(() => compileTarget('controls', url), /未声明运行时资源/);
});

test('renderer selections are rejected now that the targets share WebGL2', () => {
  const original = targets.showcase;
  try {
    const { metafile } = compileTarget('showcase');
    const { entryPoint, inputs } = metafile.outputs['dist/game.bundle.js'];
    assert.equal(entryPoint, original.entry);
    assert(Object.hasOwn(inputs, webgl2Renderer));
    assert(!Object.hasOwn(inputs, 'src/framework/assets/model/draco/draco_decoder.js'));

    for (const obsolete of [{ renderer: 'webgl1' }, { renderer: 'webgl2' }, { webgl2: true }]) {
      targets.showcase = { ...original, ...obsolete };
      assert.throws(() => compileTarget('showcase'), /请删除旧的 renderer 或 webgl2 配置/);
    }
  } finally {
    targets.showcase = original;
  }
});
