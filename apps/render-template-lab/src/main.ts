import { createResourceLoader } from '../../../src/framework/assets/createResourceLoader';
import { startGame } from '../../../src/framework/runtime/startGame';
import { reportStartupError } from '../../../src/game/common/ui/reportStartupError';
import { createRiverLab } from './three/riverLab';

declare const GAME_BROWSER_CHECK: boolean;
const tag = '[RenderTemplateLab]';
const resources = createResourceLoader({ kind: 'package', root: 'dist/resources/packaged/render-template-lab' });

async function main() {
  let lab: ReturnType<typeof createRiverLab>;
  await startGame(async (scene, renderer) => {
    lab = createRiverLab(scene, renderer, await resources.loadImage('art/station-sign.png'));
    if (typeof GAME_BROWSER_CHECK !== 'undefined' && GAME_BROWSER_CHECK) {
      Object.assign(globalThis, { __renderTemplateLab: lab.read });
    }
    return lab;
  }, { tag, hudReadyMessage: 'HUD ready' }, async () => {
    const [{ createTemplateHud }, image] = await Promise.all([
      import('./hud/templateHud'), resources.loadImage('art/hud.png')
    ]);
    return (stage, width, height) => createTemplateHud(stage, width, height, image, lab);
  });
}

void main().catch(error => reportStartupError(tag, '渲染样板台启动失败', error));
