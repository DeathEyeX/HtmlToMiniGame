const assert = require('node:assert/strict');
const test = require('node:test');
const vm = require('node:vm');
const path = require('node:path');
const { build, buildSync } = require('esbuild');
const { targetBuildOptions } = require('../scripts/build.cjs');

test('Folio modals settle and switch without a CSS transition in the canvas host', async () => {
  const { outputFiles: [bundle] } = await build({
    stdin: {
      contents: `
        export { Modals } from './Game/Modals';
        export { setFolioEnvironment } from './host/Environment';
        export { parseHTML } from 'linkedom/worker';
      `,
      resolveDir: path.resolve('src/game/apps/webcard/folio')
    },
    bundle: true, format: 'iife', globalName: 'folioModals', write: false,
    plugins: [{
      name: 'folio-state-fixture',
      setup(plugin) {
        plugin.onResolve({ filter: /^\.\/Game\.js$/ }, () => ({ path: 'game', namespace: 'fixture' }));
        plugin.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({
          contents: 'export const Game = { getInstance: () => globalThis.folioGame };'
        }));
      }
    }]
  });
  const game = { host: {}, debug: { active: false }, audio: { groups: new Map() }, inputs: { filters: new Set(['wandering']) } };
  const { Modals, setFolioEnvironment, parseHTML } = vm.runInNewContext(`${bundle.text}\nfolioModals`, {
    folioGame: game, atob, requestAnimationFrame() { assert.fail('canvas host does not need CSS frames'); }
  });
  const { document } = parseHTML('<div class="js-modals"><div class="js-modal" data-name="map"><button class="js-close">Close</button></div>'
    + '<div class="js-modal" data-name="discord"><button class="js-close">Close</button></div></div>');
  setFolioEnvironment({ document });
  const modals = new Modals();
  const events = [];
  modals.events.on('opened', () => events.push(`open ${modals.current.name}`));
  modals.events.on('closed', () => events.push(`close ${modals.current.name}`));
  modals.open('map');
  assert.equal(modals.state, Modals.OPEN);
  assert.ok(game.inputs.filters.has('modal'));
  modals.open('discord');
  assert.equal(modals.current.name, 'discord');
  assert.equal(modals.pending, null);
  modals.current.element.querySelector('.js-close').click();
  assert.equal(modals.state, Modals.CLOSED);
  assert.equal(modals.current, null);
  assert.deepEqual(events, ['open map', 'close map', 'open discord', 'close discord']);
});

test('Folio exhibit navigation works with the case images omitted', () => {
  const { outputFiles: [bundle] } = buildSync({
    stdin: {
      contents: `
        export { ProjectsArea } from './Game/World/Areas/ProjectsArea';
        export { LabArea } from './Game/World/Areas/LabArea';
      `,
      resolveDir: path.resolve('src/game/apps/webcard/folio')
    },
    define: { 'import.meta.env': '{}' },
    bundle: true, format: 'iife', globalName: 'folioExhibits', write: false
  });
  const { ProjectsArea, LabArea } = vm.runInNewContext(`${bundle.text}\nfolioExhibits`, {
    console, URL, TextDecoder, TextEncoder, atob, setTimeout, clearTimeout
  });

  const game = { host: { portfolioImages: false } };
  const projects = Object.assign(Object.create(ProjectsArea.prototype), {
    game,
    navigation: { current: { images: ['one.ktx', 'two.ktx'] } },
    images: { index: 1, update() { assert.fail('projects should omit image loading'); } },
    previousProject() { this.navigation.index = 0; },
    nextProject() { this.navigation.index = 1; }
  });
  projects.previous();
  assert.equal(projects.navigation.index, 0);
  projects.images.index = 0;
  projects.next();
  assert.equal(projects.navigation.index, 1);
  projects.changeImage(1);
  assert.equal(projects.images.index, 0);

  projects.game = {};
  projects.nextImage = () => { projects.images.index += 1; };
  projects.next();
  assert.equal(projects.images.index, 1);

  const lab = Object.assign(Object.create(LabArea.prototype), {
    game,
    references: { items: new Map([['images', [{}]]]) }
  });
  lab.setImages();
  lab.images.update();
  assert.equal(lab.images.mesh.visible, false);
});

test('LinkeDOM initializes without atob, Buffer or Intl', () => {
  const options = targetBuildOptions('webcard');
  const { outputFiles: [bundle] } = buildSync({
    stdin: {
      contents: `
        export { parseHTML } from 'linkedom/worker';
        export function formatCSSNumber(value) {
          return new Intl.NumberFormat('en-US', {
            useGrouping: false, minimumFractionDigits: 0, maximumFractionDigits: 6
          }).format(value);
        }
      `,
      resolveDir: path.dirname(path.resolve(options.absWorkingDir, options.entryPoints[0]))
    },
    inject: options.inject,
    define: options.define,
    bundle: true,
    format: 'iife',
    globalName: 'folioDom',
    write: false
  });
  const scope = { Intl: undefined };
  const { parseHTML, formatCSSNumber } = vm.runInNewContext(`${bundle.text}\nfolioDom`, scope);
  assert.equal(parseHTML('<p>&lt;&amp;&nbsp;&copy;</p>').document.querySelector('p').textContent, '<&\u00a0©');
  assert.equal(scope.atob, undefined);
  assert.equal(scope.Buffer, undefined);
  assert.equal(scope.Intl, undefined);
  assert.equal(formatCSSNumber(1000.625), '1000.625');
  assert.equal(formatCSSNumber(12.3456789), '12.345679');
  assert.equal(formatCSSNumber(10), '10');
});

test('Rapier glue initializes in a host without TextDecoder and decodes UTF-8', () => {
  const options = targetBuildOptions('webcard');
  const { outputFiles: [bundle] } = buildSync({
    stdin: {
      contents: `
        export { __wbg_set_wasm } from '@dimforge/rapier3d/rapier_wasm3d_bg.js';
        export function decodeText(bytes, options) { return new TextDecoder('utf-8', options).decode(bytes); }
      `,
      resolveDir: options.absWorkingDir
    },
    inject: options.inject,
    bundle: true,
    globalName: 'rapierText',
    format: 'iife',
    write: false
  });
  const scope = {};
  const { decodeText, __wbg_set_wasm } = vm.runInNewContext(`${bundle.text}\nrapierText`, scope);
  assert.equal(typeof __wbg_set_wasm, 'function');
  assert.equal(decodeText(), '');
  const data = new TextEncoder().encode('\uFEFF海岸🚗');
  assert.equal(decodeText(data), '海岸🚗');
  assert.equal(decodeText(new DataView(data.buffer, 3)), '海岸🚗');
  assert.equal(decodeText(data, { ignoreBOM: true }), '\uFEFF海岸🚗');
  const invalid = Uint8Array.of(0xe2, 0x82, 0x41, 0xff);
  assert.equal(decodeText(invalid), '\uFFFDA\uFFFD');
  assert.throws(() => decodeText(invalid, { fatal: true }), /Invalid UTF-8/);
  assert.equal(scope.TextDecoder, undefined);
});

test('webcard uses its own document and storage on a host with read-only browser globals', async () => {
  const { outputFiles: [bundle] } = buildSync({
    stdin: {
      contents: `
        export { createWechatFolioHost } from './src/game/apps/webcard/folio/host/Wechat';
        export { folioDocument, folioWindow, folioStorage, createFolioImage } from './src/game/apps/webcard/folio/host/Environment';
      `,
      resolveDir: process.cwd()
    },
    bundle: true,
    format: 'iife',
    external: ['fs', 'path'],
    globalName: 'folioHost',
    write: false
  });
  const hostDocument = Object.freeze({});
  const hostWindow = Object.freeze({ document: hostDocument });
  const storage = new Map();
  let onResize;
  const canvas = {};
  const image = {};
  const scope = {
    atob,
    setTimeout,
    wx: {
      getSystemInfoSync: () => ({ platform: 'devtools', windowWidth: 390, windowHeight: 620, pixelRatio: 2 }),
      onWindowResize: listener => { onResize = listener; },
      onHide() {},
      onShow() {},
      createCanvas: () => canvas,
      createImage: () => image,
      getStorageSync: key => storage.get(key),
      setStorageSync: (key, value) => storage.set(key, value)
    }
  };
  Object.defineProperties(scope, {
    document: { get: () => hostDocument },
    window: { get: () => hostWindow },
    localStorage: { get() { throw new Error('Host browser storage touched'); } }
  });
  const folio = vm.runInNewContext(`${bundle.text}\nfolioHost`, scope);
  const host = await folio.createWechatFolioHost(canvas, {}, '<html><body><div class="game"></div></body></html>');

  assert.equal(scope.document, hostDocument);
  assert.equal(scope.window, hostWindow);
  assert.equal(folio.folioDocument.querySelector('.game'), host.domElement);
  assert.equal(folio.folioDocument.createElement('canvas'), canvas);
  assert.equal(folio.createFolioImage(), image);
  assert.equal(folio.folioWindow.devicePixelRatio, 2);
  const events = [];
  folio.folioWindow.addEventListener('resize', event => events.push(event.type));
  onResize();
  assert.deepEqual(events, ['resize']);
  folio.folioStorage.setItem('quality', '1');
  assert.equal(folio.folioStorage.getItem('quality'), '1');
  assert.equal(storage.get('folio/quality'), '1');
});

test('WeChat texture uploads use a valid source overload or flip and premultiply raw bytes', () => {
  const { outputFiles: [bundle] } = buildSync({
    entryPoints: ['src/framework/rendering/installWechatTextureUpload.ts'],
    bundle: true, format: 'iife', globalName: 'textureUpload', write: false
  });
  const { installWechatTextureUpload } = vm.runInNewContext(`${bundle.text}\ntextureUpload`, { console: { log() {} } });
  const image = { width: 1, height: 2 };
  const canvas = { width: 1, height: 2, getContext: () => ({
    getImageData: () => ({ data: Uint8ClampedArray.of(200, 20, 100, 128, 0, 60, 200, 255) })
  }) };
  const calls = [];
  const pixelStore = new Map([[4, 1], [5, 1]]);
  let error = 0;
  const gl = {
    RGBA: 1, UNSIGNED_BYTE: 2, NO_ERROR: 0, UNPACK_FLIP_Y_WEBGL: 4, UNPACK_PREMULTIPLY_ALPHA_WEBGL: 5,
    getError() { const value = error; error = 0; return value; },
    getParameter: key => pixelStore.get(key),
    pixelStorei: (key, value) => pixelStore.set(key, value),
    texSubImage2D(...args) {
      calls.push(args);
      if (args.at(-1) === canvas) error = 0x0501;
      if (ArrayBuffer.isView(args.at(-1))) {
        assert.equal(pixelStore.get(4), 0);
        assert.equal(pixelStore.get(5), 0);
      }
    }
  };
  installWechatTextureUpload(gl);
  const fullUpload = source => gl.texSubImage2D(6, 0, 0, 0, 1, 2, gl.RGBA, gl.UNSIGNED_BYTE, source);
  fullUpload(image);
  fullUpload(canvas);
  fullUpload(canvas);
  assert.deepEqual(calls[0], [6, 0, 0, 0, 1, 2, image]);
  assert.equal(calls.filter(args => args.at(-1) === canvas).length, 1);
  assert.deepEqual(Array.from(calls[2].at(-1)), [0, 60, 200, 255, 100, 10, 50, 128]);
  assert.deepEqual(Array.from(calls[3].at(-1)), [0, 60, 200, 255, 100, 10, 50, 128]);
  assert.equal(pixelStore.get(4), 1);
  assert.equal(pixelStore.get(5), 1);
});

test('Three texture source checks recognize registered native images and canvases without DOM constructors', () => {
  const { outputFiles: [bundle] } = buildSync({
    stdin: {
      contents: `
        export { createWechatTextureImage, createWechatTextureCanvas } from './src/framework/rendering/miniGameTextureSources';
        export function classify(source) {
          return source instanceof HTMLImageElement ? 'image' : source instanceof HTMLCanvasElement ? 'canvas' : 'data';
        }
      `,
      resolveDir: process.cwd()
    },
    inject: [path.resolve('src/framework/rendering/miniGameTextureSources.ts')],
    bundle: true, format: 'iife', globalName: 'textureSources', write: false
  });
  const source = { width: 1, height: 1 };
  const scope = { wx: { createImage: () => ({ ...source }), createCanvas: () => ({ ...source }) } };
  const { createWechatTextureImage, createWechatTextureCanvas, classify } = vm.runInNewContext(
    `${bundle.text}\ntextureSources`, scope);
  assert.equal(classify(createWechatTextureImage()), 'image');
  assert.equal(classify(createWechatTextureCanvas()), 'canvas');
  assert.equal(classify({ ...source, data: new Uint8Array(4) }), 'data');
  assert.equal(scope.HTMLImageElement, undefined);
  assert.equal(scope.HTMLCanvasElement, undefined);
});

function loadFolioServer(serverUrl, globals = {}) {
  const { outputFiles: [bundle] } = buildSync({
    entryPoints: ['src/game/apps/webcard/folio/Game/Server.ts'],
    bundle: true,
    format: 'iife',
    define: { 'import.meta.env.VITE_SERVER_URL': JSON.stringify(serverUrl) },
    globalName: 'folioServer',
    write: false
  });
  const document = { documentElement: { classList: { add() {}, remove() {} } } };
  const { Server } = vm.runInNewContext(`${bundle.text}\nfolioServer`, { document, ...globals });
  return new Server({ ticker: { elapsed: 0 } });
}

test('webcard starts offline with empty storage and no Web Crypto', () => {
  const server = loadFolioServer('', {
    localStorage: { getItem: () => null, setItem: () => assert.fail('Offline mode wrote a network ID') }
  });
  server.start();
  assert.equal(server.send({ type: 'check' }), false);
});

test('webcard generates an ID on an online start and reuses the stored ID', () => {
  const uuid = 'f22e9577-fa1f-42f1-994f-7c5862ffcc3d';
  const url = 'wss://example.test';
  const storage = new Map();
  let socket;
  let generated = 0;
  const globals = {
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    setInterval() {},
    WebSocket: class {
      constructor(endpoint) {
        assert.equal(endpoint, url);
        socket = this;
      }
      addEventListener(type, callback) {
        if (type === 'open') this.open = callback;
      }
      send(bytes) { this.sent = bytes; }
    }
  };
  const first = loadFolioServer(url, {
    ...globals,
    crypto: { randomUUID() { generated++; return uuid; } }
  });
  assert.equal(generated, 0);
  first.start();
  assert.equal(generated, 1);
  assert.equal(storage.get('uuid'), uuid);
  socket.open();
  first.send({ type: 'check' });
  assert.equal(first.decode(socket.sent).uuid, uuid);

  const reopened = loadFolioServer(url, globals);
  reopened.start();
  socket.open();
  reopened.send({ type: 'check' });
  assert.equal(reopened.decode(socket.sent).uuid, uuid);
});

test('webcard uses the original free camera on a host without DOMRect', () => {
  const options = targetBuildOptions('webcard');
  const { outputFiles: [bundle] } = buildSync({
    absWorkingDir: options.absWorkingDir,
    stdin: {
      contents: `
        import CameraControls from 'camera-controls';
        import * as THREE from 'three';
        export function createControls(element) {
          CameraControls.install({ THREE });
          return new CameraControls(new THREE.PerspectiveCamera(), element);
        }
      `,
      resolveDir: path.dirname(path.resolve(options.absWorkingDir, options.entryPoints[0]))
    },
    inject: options.inject,
    define: options.define,
    bundle: true,
    globalName: 'folioCamera',
    format: 'iife',
    write: false
  });
  const scope = { atob, performance };
  const { createControls } = vm.runInNewContext(`${bundle.text}\nfolioCamera`, scope);
  const controls = createControls({
    style: {},
    setAttribute() {},
    addEventListener() {},
    getBoundingClientRect: () => ({ left: 20, top: 30, width: 320, height: 540 })
  });
  const rect = controls._getClientRect(controls._elementRect);
  assert.deepEqual({ ...rect.toJSON() }, {
    x: 20, y: 30, width: 320, height: 540, left: 20, right: 340, top: 30, bottom: 570
  });
  assert.equal(controls._interactiveArea.right, 1);
  assert.equal(controls._interactiveArea.bottom, 1);
  assert.equal(scope.DOMRect, undefined);
});

test('embedded GLB textures use native image decoding and release their temporary files', async () => {
  const { outputFiles: [bundle] } = buildSync({
    entryPoints: ['src/framework/assets/model/installWechatGLTFTextures.ts'],
    bundle: true, format: 'iife', globalName: 'gltfTextures', write: false
  });
  const files = new Set();
  let imageFails = false;
  const bytes = new ArrayBuffer(12);
  const { installWechatGLTFTextures } = vm.runInNewContext(`${bundle.text}\ngltfTextures`, {
    atob, setTimeout, clearTimeout,
    wx: {
      env: { USER_DATA_PATH: 'wxfile://usr' },
      getFileSystemManager: () => ({
        writeFile({ filePath, data, success }) {
          assert.match(filePath, /^wxfile:\/\/usr\/gltf-image-.*\.png$/);
          assert.equal(data, bytes);
          files.add(filePath);
          success();
        },
        unlink({ filePath }) { files.delete(filePath); }
      }),
      createImage() {
        return {
          width: 4, height: 4,
          set src(file) {
            assert(files.has(file));
            if (imageFails) this.onerror();
            else this.onload();
          }
        };
      }
    }
  });
  let plugin;
  installWechatGLTFTextures({
    register(callback) {
      plugin = callback({
        json: { textures: [{ source: 0 }, { source: 1 }], images: [
          { name: 'circuitBrand', bufferView: 786, mimeType: 'image/png' },
          { uri: 'exterior.png' }
        ] },
        loadTextureImage(textureIndex, sourceIndex, loader) {
          assert.equal(textureIndex, 0);
          assert.equal(sourceIndex, 0);
          assert.equal(loader.isKTX2Loader, true);
          return new Promise((resolve, reject) => loader.parse(bytes, resolve, reject)).catch(() => null);
        }
      });
    }
  });
  assert.equal(plugin.loadTexture(1), null);
  assert.equal((await plugin.loadTexture(0)).image.width, 4);
  assert.equal(files.size, 0);
  imageFails = true;
  await assert.rejects(plugin.loadTexture(0), /Cannot load embedded GLB texture circuitBrand/);
  assert.equal(files.size, 0);
});
