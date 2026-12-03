import { LoadingManager, Texture, TextureLoader } from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { createResourceLoader } from '../../../../src/framework/assets/createResourceLoader';
import { createRuntimeGLTFLoader } from '../../../../src/framework/assets/model/createRuntimeGLTFLoader';

declare const GAME_RUNTIME_ASSET_URL: string | undefined;

const runtimeUrl = typeof GAME_RUNTIME_ASSET_URL === 'undefined' ? undefined : GAME_RUNTIME_ASSET_URL;
const runtimeResources = createResourceLoader(runtimeUrl ? {
  kind: 'remote',
  baseUrl: runtimeUrl
} : {
  kind: 'subpackage',
  name: 'ocean-shelter',
  root: 'dist/resources/ocean-shelter'
});

export function createTextureCanvas() {
  return wx.createCanvas() as unknown as HTMLCanvasElement;
}

export const readOceanFile = runtimeResources.readBinary;

export async function loadOceanTexture(file: string) {
  const image = await runtimeResources.loadImage(file);
  const texture = new Texture(image as unknown as HTMLImageElement);
  texture.needsUpdate = true;
  return texture;
}

// Feed the glTF relative texture URI to the same resource source as its GLB.
class RuntimeTextureLoader extends TextureLoader {
  override load(url: string, onLoad?: (texture: Texture<HTMLImageElement>) => void, _progress?: unknown, onError?: (error: unknown) => void) {
    const texture = new Texture<HTMLImageElement>();
    void runtimeResources.loadImage(url).then(image => {
      texture.image = image as unknown as HTMLImageElement;
      texture.needsUpdate = true;
      onLoad?.(texture);
    }, onError);
    return texture;
  }
}

function readOceanBuffer(uri: string) {
  const path: string[] = [];
  for (const encoded of uri.split('/')) {
    const part = decodeURIComponent(encoded);
    if (!part || /[\\/:?#]/u.test(part)) throw new Error('Invalid model buffer path: ' + uri);
    if (part === '.') continue;
    if (part === '..') {
      // 相对依赖可跨模型子目录，仍须留在该目标的资源根目录内。
      if (!path.length) throw new Error('Model buffer escapes its resource root: ' + uri);
      path.pop();
    } else path.push(part);
  }
  return readOceanFile(path.join('/'));
}

export async function readOceanModel(file: string) {
  const source = await readOceanFile(file);
  const directory = file.slice(0, file.lastIndexOf('/') + 1);
  const manager = new LoadingManager();
  manager.addHandler(/\.(png|jpg)$/, new RuntimeTextureLoader(manager));
  const loader = createRuntimeGLTFLoader(readOceanBuffer, manager);
  return new Promise<GLTF>((resolve, reject) => loader.parse(source, directory, resolve, reject));
}
