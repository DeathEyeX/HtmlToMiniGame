import { createResourceLoader } from '../../../src/framework/assets/createResourceLoader';
import { startGame } from '../../../src/framework/runtime/startGame';
import { reportStartupError } from '../../../src/game/common/ui/reportStartupError';
import { createHaven } from './three/scene';

declare const GAME_BROWSER_CHECK: boolean;
const tag = '[Mad Water Haven]';
const assets = createResourceLoader({ kind: 'package', root: 'dist/resources/packaged/mad-water-haven' });

async function startHaven() {
  // 先解码小字形图集，避免首帧编译 Shader 时推迟图像的加载回调。
  const glyphs = await assets.loadImage('ui/glyphs.png');
  let haven: ReturnType<typeof createHaven>;
  await startGame((scene, renderer) => {
    haven = createHaven(scene, renderer);
    if (typeof GAME_BROWSER_CHECK !== 'undefined' && GAME_BROWSER_CHECK) {
      Object.assign(globalThis, { __havenNight: () => ({
        ...haven.inspectNight(),
        calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, points: renderer.info.render.points,
        geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures,
        particleLayers: scene.children.filter(child => child.type === 'BatchedRenderer').length,
        camera: haven.camera.position.toArray(), glError: renderer.getContext().getError()
      }) });
    }
    return haven;
  }, { tag, hudReadyMessage: 'HUD ready' }, async () => {
    const { createHavenHud } = await import('./hud/havenHud');
    return (stage, width, height) => createHavenHud(stage, width, height, glyphs, haven.view, haven.changeZoom, haven.setNight);
  });
}

void startHaven().catch((error: unknown) => reportStartupError(tag, '海上庇护所启动失败', error));
