import { Texture } from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadPackagedImage } from '../loadPackagedImage';

const extensions: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const session = Date.now();
let nextFile = 0;

async function decodeImage(bytes: ArrayBuffer, extension: string) {
  const fs = wx.getFileSystemManager();
  const filePath = `${wx.env.USER_DATA_PATH}/gltf-image-${session}-${nextFile++}.${extension}`;
  await new Promise<void>((resolve, reject) => fs.writeFile({
    filePath,
    data: bytes,
    success: () => resolve(),
    fail: ({ errMsg }) => reject(new Error(errMsg))
  }));
  try {
    const image = await loadPackagedImage(filePath);
    const texture = new Texture(image as unknown as HTMLImageElement);
    texture.needsUpdate = true;
    return texture;
  } finally {
    fs.unlink({ filePath });
  }
}

export function installWechatGLTFTextures(loader: GLTFLoader) {
  loader.register(parser => ({
    name: 'MiniGameEmbeddedTextures',
    loadTexture(textureIndex) {
      const sourceIndex = parser.json.textures[textureIndex].source;
      const source = parser.json.images?.[sourceIndex];
      if (source?.bufferView === undefined) return null;
      const extension = extensions[source.mimeType];
      if (!extension) return null;

      let decodeError: unknown;
      // 复用 GLTFLoader 的二进制解码入口，跳过浏览器 Blob URL，保留原贴图采样与缓存。
      const binaryLoader = {
        isKTX2Loader: true,
        parse(bytes: ArrayBuffer, onLoad: (texture: Texture) => void, onError: (error: unknown) => void) {
          void decodeImage(bytes, extension).then(onLoad, error => {
            decodeError = error;
            onError(error);
          });
        }
      };
      return parser.loadTextureImage(textureIndex, sourceIndex,
        binaryLoader as unknown as Parameters<typeof parser.loadTextureImage>[2]).then(texture => {
        if (!texture) {
          throw new Error(`Cannot load embedded GLB texture ${source.name ?? sourceIndex}: ${String(decodeError ?? 'decode failed')}`);
        }
        return texture;
      });
    }
  }));
}
