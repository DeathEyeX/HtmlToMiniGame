import type { LoadingManager } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function createRuntimeGLTFLoader(readBuffer?: (uri: string) => Promise<ArrayBuffer>, manager?: LoadingManager) {
  const loader = new GLTFLoader(manager);
  if (!readBuffer) return loader;

  loader.register(parser => {
    // 只接管解析器的外部缓冲区，GLB 内嵌块和贴图继续走各自的加载路径。
    parser.fileLoader.load = (uri, onLoad, _onProgress, onError) => {
      const url = loader.manager.resolveURL(uri);
      loader.manager.itemStart(url);
      void Promise.resolve().then(() => {
        const embedded = /^data:[^,]*;base64,(.+)$/iu.exec(url);
        if (!embedded) return readBuffer(url);
        const bytes = globalThis.atob(embedded[1]);
        if (bytes === null) throw new Error('Invalid base64 model buffer');
        return Uint8Array.from(bytes, char => char.charCodeAt(0)).buffer;
      }).then(
        bytes => onLoad?.(bytes),
        error => {
          loader.manager.itemError(url);
          onError?.(error);
        }
      ).finally(() => loader.manager.itemEnd(url));
    };
    return { name: 'MiniGameExternalBuffers' };
  });
  return loader;
}
