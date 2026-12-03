const assert = require('node:assert/strict');
const test = require('node:test');
const vm = require('node:vm');
const { buildSync } = require('esbuild');

const { outputFiles: [bundle] } = buildSync({
  stdin: {
    contents: `
      export { loadModelGLB } from './src/framework/assets/model/loadModelGLB';
      export { ModelLoadAttempt } from './src/framework/assets/model/ModelLoadAttempt';
      export { WechatPlatform } from './src/framework/platform/wechat/WechatPlatform';
      export { readOceanModel } from './apps/ocean-shelter/src/three/assets';
    `,
    resolveDir: process.cwd()
  },
  bundle: true,
  platform: 'browser',
  format: 'cjs',
  external: ['fs', 'path'],
  write: false
});

function glb(json, binary) {
  const raw = Buffer.from(JSON.stringify(json), 'utf8');
  const jsonSize = Math.ceil(raw.length / 4) * 4;
  const binSize = binary ? 8 + binary.length : 0;
  const buffer = new ArrayBuffer(20 + jsonSize + binSize);
  const view = Buffer.from(buffer);
  view.write('glTF');
  view.writeUInt32LE(2, 4);
  view.writeUInt32LE(view.length, 8);
  view.writeUInt32LE(jsonSize, 12);
  view.write('JSON', 16);
  view.fill(' ', 20, 20 + jsonSize);
  raw.copy(view, 20);
  if (binary) {
    view.writeUInt32LE(binary.length, 20 + jsonSize);
    view.writeUInt32LE(0x004e4942, 24 + jsonSize);
    binary.copy(view, 28 + jsonSize);
  }
  return buffer;
}

const valid = glb({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [] }] });
const dracoExtension = 'KHR_draco_mesh_compression';
const brokenDraco = glb({
  asset: { version: '2.0' },
  extensionsUsed: [dracoExtension],
  extensionsRequired: [dracoExtension],
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ mesh: 0 }],
  meshes: [{ primitives: [{
    attributes: { POSITION: 0 },
    extensions: { [dracoExtension]: { bufferView: 0, attributes: { POSITION: 0 } } }
  }] }],
  accessors: [{ componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 1] }],
  buffers: [{ byteLength: 16 }],
  bufferViews: [{ buffer: 0, byteLength: 16 }]
}, Buffer.alloc(16));
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jX9sAAAAASUVORK5CYII=', 'base64');
const texturedModel = glb({
  asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
  meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }],
  accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [0, 0, 0] }],
  materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }],
  textures: [{ source: 0 }], images: [{ bufferView: 1, mimeType: 'image/png' }],
  buffers: [{ byteLength: 36 + png.length }],
  bufferViews: [{ buffer: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: png.length }]
}, Buffer.concat([Buffer.alloc(36), png]));

const mesh = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer;
function modelWithBuffer(uri) {
  return glb({
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }],
    buffers: [{ byteLength: mesh.byteLength, uri }],
    bufferViews: [{ buffer: 0, byteLength: mesh.byteLength }]
  });
}

function fixture({ cached, downloadBytes = valid, statusCode = 200, offline = false, delayed = false,
  unlinkFails = false, delayBuffer = false } = {}) {
  const folder = '/wx-user/three-model-cache';
  const cachePath = folder + '/littlest-tokyo-network-test-v3.glb';
  const files = new Map([['/tmp/model.glb', downloadBytes]]);
  files.set('/tmp/mesh.bin', mesh);
  const subpackage = 'dist/resources/ocean-shelter/';
  files.set(subpackage + 'models/room/sample.glb', modelWithBuffer('../mesh%20data.bin'));
  files.set(subpackage + 'models/mesh data.bin', mesh);
  if (cached) files.set(cachePath, cached);
  let download;
  let requests = 0;
  let aborts = 0;
  let removals = 0;
  let saves = 0;
  const errors = [];
  const urls = [];
  const wx = {
    env: { USER_DATA_PATH: '/wx-user' },
    getSystemInfoSync: () => ({ platform: 'devtools', windowWidth: 320, windowHeight: 568 }),
    onTouchStart() {},
    onTouchMove() {},
    onTouchEnd() {},
    loadSubpackage({ name, success }) {
      assert.equal(name, 'ocean-shelter');
      success();
    },
    createImage() {
      return {
        width: 1, height: 1,
        set src(url) {
          this.url = url;
          queueMicrotask(() => this.onload?.({ type: 'load' }));
        }
      };
    },
    getFileSystemManager: () => ({
      access({ path, success, fail }) { return path === folder || files.has(path) ? success() : fail(); },
      readFile({ filePath, success, fail }) {
        if (files.has(filePath)) success({ data: files.get(filePath) });
        else fail({ errMsg: 'missing ' + filePath });
      },
      copyFile({ srcPath, destPath, success }) {
        saves++;
        files.set(destPath, files.get(srcPath));
        success();
      },
      unlink({ filePath, success, fail }) {
        removals++;
        if (unlinkFails) return fail();
        files.delete(filePath);
        success();
      }
    }),
    downloadFile(options) {
      download = options;
      requests++;
      urls.push(options.url);
      const isBuffer = options.url.endsWith('/mesh.bin');
      if (offline) options.fail({ errMsg: 'network offline' });
      else if (!delayed && !(isBuffer && delayBuffer)) {
        options.success({ statusCode, tempFilePath: isBuffer ? '/tmp/mesh.bin' : '/tmp/model.glb' });
      }
      return { abort() { aborts++; } };
    }
  };
  const entry = { exports: {} };
  vm.runInNewContext(bundle.text, {
    wx, module: entry, require, ArrayBuffer, TextDecoder, setTimeout, clearTimeout,
    requestAnimationFrame() {}, cancelAnimationFrame() {},
    console: { log() {}, warn() {}, error(...args) { errors.push(args); } }
  });
  const { loadModelGLB, ModelLoadAttempt, WechatPlatform, readOceanModel } = entry.exports;
  new WechatPlatform({ width: 320, height: 568 });
  return {
    errors,
    urls,
    readOceanModel,
    newAttempt: () => new ModelLoadAttempt(),
    load(attempt = new ModelLoadAttempt()) {
      return loadModelGLB({ url: 'https://assets.invalid/models/model.glb?v=3', cacheKey: 'littlest-tokyo', version: 'network-test-v3' }, attempt, () => {});
    },
    counters: () => ({ requests, aborts, removals, saves }),
    lateDownload() { download.success({ statusCode: 200, tempFilePath: '/tmp/model.glb' }); }
  };
}

test('corrupt Draco settles the real GLTF loader and retry skips the failed cache', { timeout: 3000 }, async () => {
  const api = fixture({ cached: brokenDraco, unlinkFails: true });
  await assert.rejects(api.load(), /Draco/);
  assert.deepEqual(api.counters(), { requests: 0, aborts: 0, removals: 1, saves: 0 });

  const recovered = await api.load();
  assert.ok(recovered.gltf.scene);
  assert.equal(api.counters().saves, 0);
  await recovered.save();
  const warm = await api.load();
  assert.ok(warm.gltf.scene);
  assert.equal(warm.save, undefined);
  assert.deepEqual(api.counters(), { requests: 1, aborts: 0, removals: 1, saves: 1 });
});

test('embedded GLB textures decode through wx Image without browser globals', { timeout: 3000 }, async () => {
  const api = fixture({ downloadBytes: texturedModel });
  const { gltf } = await api.load();
  assert.deepEqual(api.errors, []);
  const image = gltf.scene.children[0].material.map.image;
  assert.equal(image.url, 'data:image/png;base64,' + png.toString('base64'));
});

test('external GLB buffers use wx downloads for remote models and file reads for subpackages', async () => {
  const api = fixture({ cached: modelWithBuffer('mesh.bin') });
  const { gltf } = await api.load();
  const local = await api.readOceanModel('models/room/sample.glb');
  for (const model of [gltf, local]) {
    assert.deepEqual(Array.from(model.scene.children[0].geometry.getAttribute('position').array),
      Array.from(new Float32Array(mesh)));
  }
  assert.deepEqual(api.urls, ['https://assets.invalid/models/mesh.bin']);
});

test('data-URI model buffers decode without invoking a dependency download', async () => {
  const uri = 'data:application/octet-stream;base64,' + Buffer.from(mesh).toString('base64');
  const api = fixture({ cached: modelWithBuffer(uri) });
  const { gltf } = await api.load();
  assert.equal(gltf.scene.children[0].geometry.getAttribute('position').count, 3);
  assert.deepEqual(api.urls, []);
});

test('leaving during an external buffer download aborts it and never saves the incomplete model', async () => {
  const api = fixture({ downloadBytes: modelWithBuffer('mesh.bin'), delayBuffer: true });
  const attempt = api.newAttempt();
  const pending = api.load(attempt);
  const failure = assert.rejects(pending, /cancelled/);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(api.urls, ['https://assets.invalid/models/model.glb?v=3', 'https://assets.invalid/models/mesh.bin']);
  attempt.cancel();
  await failure;
  assert.deepEqual(api.counters(), { requests: 2, aborts: 1, removals: 0, saves: 0 });
});

test('invalid headers, corrupt downloads and network failures never enter the cache', { timeout: 3000 }, async () => {
  for (const [options, message] of [
    [{ downloadBytes: new ArrayBuffer(20) }, /Invalid GLB magic/],
    [{ downloadBytes: brokenDraco }, /Draco/],
    [{ statusCode: 404 }, /Download HTTP 404/],
    [{ offline: true }, /network offline/]
  ]) {
    const api = fixture(options);
    await assert.rejects(api.load(), message);
    assert.equal(api.counters().saves, 0);
  }
});

test('leaving during download aborts once and ignores a late success', { timeout: 3000 }, async () => {
  const api = fixture({ delayed: true });
  const attempt = api.newAttempt();
  const pending = api.load(attempt);
  await new Promise((resolve) => setImmediate(resolve));
  const failure = assert.rejects(pending, /cancelled/);
  attempt.cancel();
  attempt.cancel();
  api.lateDownload();
  await failure;
  assert.deepEqual(api.counters(), { requests: 1, aborts: 1, removals: 0, saves: 0 });
});
