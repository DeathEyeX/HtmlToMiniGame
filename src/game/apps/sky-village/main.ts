import { createResourceLoader } from '../../../framework/assets/createResourceLoader';
import { startGame } from '../../../framework/runtime/startGame';
import { reportStartupError } from '../../common/ui/reportStartupError';
import { createSkyVillage } from './three/SkyVillage';

const tag = '[Sky Village]';
const resources = createResourceLoader({ kind: 'package', root: 'dist/resources/packaged/sky-village' });

async function startSkyVillage() {
  // 先解码 HUD 字形图集，避免首帧编译 Shader 时推迟图像回调。
  const glyphs = await resources.loadImage('ui/glyphs.png');
  let village: ReturnType<typeof createSkyVillage>;
  let view: ReturnType<typeof import('./hud/SkyVillageHud').createSkyVillageHud> | undefined;

  await startGame((scene, renderer) => {
    village = createSkyVillage(scene, renderer, () => view?.refresh());
    return village;
  }, {
    tag,
    hudReadyMessage: 'HUD ready',
    showHudErrorModal: true
  }, async () => {
    const { createSkyVillageHud } = await import('./hud/SkyVillageHud');
    return (stage, width, height) => {
      view = createSkyVillageHud(stage, width, height, village.session, glyphs);
      return view;
    };
  });
}

void startSkyVillage().catch((error: unknown) => reportStartupError(tag, '云端筑村启动失败', error));
