import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { createResourceLoader } from '../../../src/framework/assets/createResourceLoader';
import { createRuntimeGLTFLoader } from '../../../src/framework/assets/model/createRuntimeGLTFLoader';

declare const GAME_RUNTIME_ASSET_URL: string | undefined;

export async function loadPlanetAssets() {
  const hud = createResourceLoader({ kind: 'package', root: 'dist/resources/packaged/pocket-planet' });
  const url = typeof GAME_RUNTIME_ASSET_URL === 'undefined' ? undefined : GAME_RUNTIME_ASSET_URL;
  const terrain = createResourceLoader(url ? { kind: 'remote', baseUrl: url } : {
    kind: 'subpackage', name: 'pocket-planet', root: 'dist/resources/pocket-planet'
  });
  const [labels, bytes] = await Promise.all([hud.loadImage('ui/labels.png'), terrain.readBinary('landmark.glb')]);
  const loader = createRuntimeGLTFLoader(terrain.readBinary);
  const landmark = await new Promise<GLTF>((resolve, reject) => loader.parse(bytes, '', resolve, reject));
  return { labels, landmark };
}
