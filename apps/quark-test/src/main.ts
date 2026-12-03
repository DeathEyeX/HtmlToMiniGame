import { loadPackagedImage } from '../../../src/framework/assets/loadPackagedImage';
import { startGame } from '../../../src/framework/runtime/startGame';
import { reportStartupError } from '../../../src/game/common/ui/reportStartupError';
import { createLab } from './three/lab';

declare const GAME_BROWSER_CHECK: boolean;
const tag = '[Quark Test]';

async function main() {
  let lab: ReturnType<typeof createLab>;
  let updateHud: (() => void) | undefined;
  await startGame((scene, renderer) => {
    lab = createLab(scene, renderer);
    if (typeof GAME_BROWSER_CHECK !== 'undefined' && GAME_BROWSER_CHECK) {
      Object.assign(globalThis, { __particleLab: () => ({
        ...lab.read(), glError: renderer.getContext().getError(), camera: lab.camera.position.toArray(),
        geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures
      }) });
    }
    return { ...lab, afterRender: () => updateHud?.() };
  }, { tag, hudReadyMessage: 'HUD ready' }, async () => {
    const [{ createLabHud }, image] = await Promise.all([
      import('./hud/labHud'), loadPackagedImage('dist/resources/packaged/quark-test/ui/labels.png')
    ]);
    return (stage, width, height) => {
      const hud = createLabHud(stage, width, height, image, lab);
      updateHud = hud.updateStats;
      return hud;
    };
  });
}

void main().catch(error => reportStartupError(tag, '粒子实验室启动失败', error));
