import { loadPackagedImage } from '../../../src/framework/assets/loadPackagedImage';
import { loadRapier } from '../../../src/framework/physics/loadRapier';
import { startGame } from '../../../src/framework/runtime/startGame';
import { reportStartupError } from '../../../src/game/common/ui/reportStartupError';
import { createDominoLab } from './three/dominoLab';

declare const GAME_BROWSER_CHECK: boolean;
const tag = '[FrameworkLab]';

async function main() {
  let lab: ReturnType<typeof createDominoLab>;
  let refreshHud: (() => void) | undefined;
  await startGame(async (scene, renderer) => {
    lab = createDominoLab(scene, renderer, await loadRapier());
    if (typeof GAME_BROWSER_CHECK !== 'undefined' && GAME_BROWSER_CHECK) {
      Object.assign(globalThis, { __dominoLab: lab.read });
    }
    return { ...lab, afterRender: () => refreshHud?.() };
  }, { tag, hudReadyMessage: 'HUD ready' }, async () => {
    const [{ createDominoHud }, image] = await Promise.all([
      import('./hud/dominoHud'),
      loadPackagedImage('dist/resources/packaged/framework-lab/ui/labels.png')
    ]);
    return (stage, width, height) => {
      const hud = createDominoHud(stage, width, height, image, lab);
      refreshHud = hud.refreshStats;
      return hud;
    };
  });
}

void main().catch(error => reportStartupError(tag, '多米诺实验台启动失败', error));
