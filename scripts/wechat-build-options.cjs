const fs = require('node:fs');
const path = require('node:path');
const root = fs.realpathSync(path.resolve(__dirname, '..'));
const { miniGameTargetConfig, runtimeUrlFor } = require('./target-config.cjs');

const platformDefines = Object.freeze({
  performance: 'globalThis.performance',
  Intl: 'globalThis.Intl'
});

function targetBuildOptions(name, runtimeUrl) {
  const { entry, rapier3d, wechatCompat } = miniGameTargetConfig(name);
  const options = entryBuildOptions(entry, runtimeUrlFor(name, runtimeUrl));
  // 双入口 App 的 Vite 依赖独立安装。小游戏中的 GLTFLoader 和场景须使用同一个 Three 实例。
  if (wechatCompat) {
    options.alias = { three: 'three' };
    options.loader = { '.html': 'text' };
    options.inject.push(path.join(root, 'src/framework/platform/wechat/miniGameDOMRect.ts'));
    options.inject.push(path.join(root, 'src/framework/platform/wechat/miniGameIntl.ts'));
    options.inject.push(path.join(root, 'src/framework/rendering/webgl2/miniGameTextureSources.ts'));
    options.define.Intl = 'miniGameIntl';
    // Folio 的游戏开关与浏览器 Vite 共用源码。
    options.define['import.meta.env'] = JSON.stringify({});
  }
  // wasm-bindgen 默认由 bundler 导入 WASM。选用 Rapier 的目标改由两端各自实例化，再注入导出。
  if (rapier3d) options.loader = { ...options.loader, '.wasm': 'empty' };
  return options;
}

function entryBuildOptions(entry, url) {
  return {
    absWorkingDir: root,
    entryPoints: [entry],
    bundle: true,
    minify: true,
    platform: 'browser',
    format: 'iife',
    target: 'es2019',
    external: ['fs', 'path'],
    // 在依赖求值前提供兼容实现，注入仅作用于当前 bundle。
    inject: [
      path.join(root, 'src/framework/rendering/webgl2/threeWebGLReferences.js'),
      path.join(root, 'src/framework/platform/wechat/miniGameTextDecoder.ts'),
      path.join(root, 'src/framework/platform/wechat/miniGameBase64.js')
    ],
    define: {
      ...platformDefines,
      WeakRef: 'threeWebGLWeakRef',
      FinalizationRegistry: 'threeWebGLFinalizationRegistry',
      GAME_BROWSER_CHECK: 'false',
      GAME_WEB_BUILD: 'false',
      GAME_RUNTIME_ASSET_URL: url ? JSON.stringify(url) : 'undefined'
    },
    metafile: true,
    write: false
  };
}

module.exports = { targetBuildOptions, entryBuildOptions, platformDefines };
