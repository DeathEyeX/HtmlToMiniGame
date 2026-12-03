import * as Rapier from '@dimforge/rapier3d';
import * as wasmGlue from '@dimforge/rapier3d/rapier_wasm3d_bg.js';
import { mountResourceSubpackage } from '../assets/createResourceLoader';
import { installPerformanceClock } from '../platform/wechat/installPerformanceClock';

declare const GAME_WEB_BUILD: boolean;
const wasmPath = 'dist/resources/physics/rapier3d.wasm';

let ready: Promise<typeof Rapier> | undefined;

function wechatExports(exports: WXWebAssembly.Exports): WebAssembly.Exports {
  const memory = exports.memory as WXWebAssembly.Memory;
  let lastBuffer: ArrayBuffer | undefined;
  const memoryView = {
    get buffer() {
      const buffer = memory.buffer;
      if (buffer !== lastBuffer) {
        // 微信扩容后，旧缓冲的 detached 标志可能仍为 false，使 wasm-bindgen 跳过缓存更新。
        Object.defineProperty(buffer, 'detached', {
          configurable: true,
          get: () => buffer.byteLength === 0 || buffer !== memory.buffer
        });
        lastBuffer = buffer;
      }
      return buffer;
    }
  };
  return Object.create(exports, { memory: { value: memoryView } });
}

// 固定版本的 wasm-bindgen 胶水由构建打包。只有加载实际的导出后才能创建物理世界。
export function loadRapier() {
  ready ??= (async () => {
    if (typeof GAME_WEB_BUILD !== 'undefined' && GAME_WEB_BUILD) {
      const response = await fetch(wasmPath);
      if (!response.ok) throw new Error(`Rapier WASM download failed (${response.status})`);
      const { instance } = await WebAssembly.instantiate(await response.arrayBuffer(), {
        './rapier_wasm3d_bg.js': wasmGlue
      });
      wasmGlue.__wbg_set_wasm(instance.exports);
    } else {
      if (typeof WXWebAssembly === 'undefined') throw new Error('当前微信环境不支持 WXWebAssembly');
      installPerformanceClock();
      const imports = {
        './rapier_wasm3d_bg.js': {
          ...wasmGlue,
          // Rapier 0.21 优先探测 self/window。微信上的这些对象可能没有框架安装到 globalThis 的时钟。
          __wbg_performance_3fcf6e32a7e1ed0a() {
            const globalRef = wasmGlue.__wbg_static_accessor_GLOBAL_THIS_10fb7dc1ae063179();
            try {
              return wasmGlue.__wbg_performance_3fcf6e32a7e1ed0a(globalRef);
            } finally {
              wasmGlue.__wbindgen_object_drop_ref(globalRef);
            }
          }
        }
      };
      // 微信在代码分包挂载后通过路径加载 Brotli 文件，无需转成 JS 字节数组。
      await mountResourceSubpackage('rapier3d-wasm');
      const loaded = await WXWebAssembly.instantiate(`${wasmPath}.br`, imports) as
        WXWebAssembly.Instance | { instance: WXWebAssembly.Instance };
      const instance = 'instance' in loaded ? loaded.instance : loaded;
      wasmGlue.__wbg_set_wasm(wechatExports(instance.exports));
    }
    return Rapier;
  })().catch(error => {
    ready = undefined;
    throw error;
  });
  return ready;
}
