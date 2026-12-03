const assert = require('node:assert/strict');
const test = require('node:test');
const vm = require('node:vm');
const { buildSync } = require('esbuild');
const { entryBuildOptions } = require('../scripts/build.cjs');

const { outputFiles: [bundle] } = buildSync({
  entryPoints: ['src/framework/rendering/webgl2/createWebGL2Renderer.ts'],
  bundle: true,
  format: 'cjs',
  external: ['three'],
  define: { WebGL2RenderingContext: 'globalThis.WebGL2RenderingContext' },
  write: false
});

function fixture(pixel = [0, 255, 0, 255]) {
  const calls = [];
  const context = {
    VERSION: 1, SHADING_LANGUAGE_VERSION: 2, NO_ERROR: 0,
    COMPILE_STATUS: 3, LINK_STATUS: 4, TRIANGLES: 5, RGBA: 6, UNSIGNED_BYTE: 7,
    VERTEX_SHADER: 8, FRAGMENT_SHADER: 9,
    getParameter: (name) => name === 1 ? 'WebGL 2.0' : 'WebGL GLSL ES 3.00',
    getContextAttributes: () => ({ stencil: true }),
    createShader: (type) => ({ type }),
    shaderSource(_shader, source) { assert.match(source, /^#version 300 es/); },
    compileShader() {},
    getShaderParameter: () => true,
    createProgram: () => ({}),
    attachShader() {},
    linkProgram() {},
    getProgramParameter: () => true,
    createVertexArray: () => ({}),
    bindVertexArray() {},
    useProgram() {},
    viewport() {},
    drawArrays(mode, first, count) { calls.push(['draw', mode, first, count]); },
    readPixels(_x, _y, _width, _height, _format, _type, buffer) { buffer.set(pixel); },
    getError: () => 0,
    deleteShader(shader) { calls.push(['release shader', shader.type]); },
    deleteVertexArray() { calls.push(['release vao']); },
    deleteProgram() { calls.push(['release program']); }
  };
  const sandbox = {
    module: { exports: {} },
    wx: { getSystemInfoSync: () => ({ platform: 'devtools' }) },
    console: { log() {} }
  };
  sandbox.require = () => ({
    REVISION: '187',
    WebGLRenderer: class {
      constructor(options) {
        assert.equal(options.context, context);
        assert.deepEqual(calls.at(-1), ['release program']);
        calls.push(['Three']);
        this.getContext = () => options.context;
      }
    }
  });
  vm.runInNewContext(bundle.text, sandbox);
  return { context, calls, createRenderer: sandbox.module.exports.createWebGL2Renderer };
}

test('the diagnostic verifies a native draw and hands Three the exact same context', () => {
  const { context, calls, createRenderer } = fixture();
  const requests = [];
  const canvas = {
    getContext(type, options) {
      requests.push(type);
      assert.equal(options.stencil, true);
      return context;
    }
  };
  const verified = createRenderer(canvas);
  assert.equal(verified.context, context);
  assert.equal(verified.renderer.getContext(), context);
  assert.deepEqual(requests, ['webgl2']);
  assert.deepEqual(calls, [
    ['draw', 5, 0, 3], ['release vao'], ['release shader', 8],
    ['release shader', 9], ['release program'], ['Three']
  ]);
});

test('a missing or non-drawing WebGL2 context stops the diagnostic before Three', () => {
  const { context, calls, createRenderer } = fixture([0, 0, 0, 0]);
  assert.throws(() => createRenderer({ getContext(type) {
    assert.equal(type, 'webgl2');
    return null;
  } }), /did not provide a WebGL2 context/);
  assert.throws(() => createRenderer({ getContext: () => context }), /draw\/readPixels failed/);
  assert.deepEqual(calls.at(-1), ['release program']);
  assert.ok(!calls.some(([action]) => action === 'Three'));
});

test('the Three bundle uses explicit GPU disposal references when either weak API is absent', () => {
  const { outputFiles: [probe] } = buildSync({
    ...entryBuildOptions(),
    entryPoints: [],
    stdin: { contents: 'module.exports = { WeakRef, FinalizationRegistry };' },
    format: 'cjs'
  });
  for (const native of [{ WeakRef, FinalizationRegistry }, { WeakRef }, { FinalizationRegistry }, {}]) {
    const sandbox = { WeakRef: undefined, FinalizationRegistry: undefined, ...native, module: { exports: {} } };
    vm.runInNewContext(probe.text, sandbox);
    const { WeakRef: Reference, FinalizationRegistry: Registry } = sandbox.module.exports;
    assert.equal(sandbox.WeakRef, native.WeakRef);
    assert.equal(sandbox.FinalizationRegistry, native.FinalizationRegistry);
    if (native.WeakRef && native.FinalizationRegistry) {
      assert.equal(Reference, WeakRef);
      assert.equal(Registry, FinalizationRegistry);
    } else {
      const resource = {};
      const reference = new Reference(resource);
      const registry = new Registry(() => assert.fail('the fallback uses explicit disposal'));
      registry.register(resource, reference, reference);
      assert.equal(reference.deref(), resource);
      assert.equal(registry.unregister(reference), false);
    }
  }
});
