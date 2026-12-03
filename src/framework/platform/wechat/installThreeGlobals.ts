import { AbortController, AbortSignal } from 'abort-controller/dist/abort-controller.js';
import type { WechatGamePlatform } from 'three-platformize/src/WechatGamePlatform';
import { createWechatTextureCanvas, createWechatTextureImage } from '../../rendering/webgl2/miniGameTextureSources';

export function installThreeGlobals(platform: WechatGamePlatform) {
  // r187 构造 GLTFLoader 的内部 FileLoader 时就会创建 AbortController。
  if (typeof globalThis.AbortController === 'undefined') {
    Object.assign(globalThis, { AbortController, AbortSignal });
  }
  if (typeof document !== 'undefined') return;

  const legacy = platform.getGlobals();
  const legacyWindow = legacy.window as typeof globalThis;
  // 原适配层的 Blob 和 URL 配合，把 GLB 内嵌贴图转换为微信 Image 可读的数据地址。
  const hasSelf = typeof self !== 'undefined';
  const scope = hasSelf ? self : legacyWindow;
  if (!hasSelf) Object.assign(globalThis, { self: scope });
  if (!hasSelf || typeof scope.URL?.createObjectURL !== 'function' || typeof Blob === 'undefined') {
    Object.assign(scope, { URL: legacyWindow.URL });
    Object.assign(globalThis, { Blob: legacy.Blob });
  }
  Object.assign(globalThis, {
    atob: globalThis.atob ?? legacy.atob,
    TextDecoder: globalThis.TextDecoder ?? legacyWindow.TextDecoder,
    document: {
      createElementNS(_namespace: string, tag: string) {
        // Three 需要临时 Canvas 来缩放贴图，上屏 Canvas 已由框架管理。
        if (tag === 'canvas') return createWechatTextureCanvas();
        if (tag !== 'img') throw new Error('Unsupported Three.js element: ' + tag);
        const image = createWechatTextureImage() as unknown as HTMLImageElement;
        if (typeof image.addEventListener !== 'function') {
          Object.assign(image, {
            addEventListener(type: 'load' | 'error', listener: EventListener) {
              const handler = (event: Event) => listener.call(image, event);
              if (type === 'load') image.onload = handler;
              else image.onerror = (event) => listener.call(image, event as Event);
            },
            removeEventListener(type: 'load' | 'error') {
              if (type === 'load') image.onload = null;
              else image.onerror = null;
            }
          });
        }
        return image;
      }
    }
  });
}
