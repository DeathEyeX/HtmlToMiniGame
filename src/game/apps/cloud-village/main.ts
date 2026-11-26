import { createResourceLoader } from '../../../framework/assets/createResourceLoader';
import { startGame } from '../../../framework/runtime/startGame';
import { reportStartupError } from '../../common/ui/reportStartupError';
import type { createCloudVillageHud } from './hud/CloudVillageHud';
import { createSession } from './game/session';
import { createCloudVillageScene } from './three/CloudVillageScene';

const tag = '[CloudVillage]';
// 字形图集走主包：目标声明了 packagedResources，构建后落在 dist/resources/packaged/cloud-village/
const resources = createResourceLoader({ kind: 'package', root: 'dist/resources/packaged/cloud-village' });

async function startCloudVillage() {
  const session = createSession();
  let hud: ReturnType<typeof createCloudVillageHud> | undefined;
  await startGame(scene => createCloudVillageScene(scene, session, delta => hud?.onFrame(delta)), {
    tag, hudReadyMessage: 'Ready', showHudErrorModal: true
  }, async () => {
    const [{ createCloudVillageHud }, glyphs] = await Promise.all([
      import('./hud/CloudVillageHud'),
      resources.loadImage('ui/glyphs.png')
    ]);
    return (stage, width, height) => {
      hud = createCloudVillageHud(stage, width, height, session, glyphs);
      return hud;
    };
  });
}

void startCloudVillage().catch((error: unknown) => reportStartupError(tag, '云端筑村启动失败', error));
