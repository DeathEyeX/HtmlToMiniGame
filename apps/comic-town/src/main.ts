import { createResourceLoader } from '../../../src/framework/assets/createResourceLoader';
import { startGame } from '../../../src/framework/runtime/startGame';
import { reportStartupError } from '../../../src/game/common/ui/reportStartupError';
import { createTown } from './three/scene';

const tag = '[Palm Junction]';

async function main() {
  const source = createResourceLoader({ kind: 'package', root: 'dist/resources/packaged/comic-town' });
  const labels = await source.loadImage('ui/labels.png');
  let town: ReturnType<typeof createTown>;
  await startGame(scene => {
    town = createTown(scene);
    return town;
  }, { tag, hudReadyMessage: 'HUD ready' }, async () => {
    const { createTownHud } = await import('./hud/townHud');
    return (stage, width, height) => createTownHud(stage, width, height, labels, town.select, town.setDepotFocus);
  });
}

void main().catch((error: unknown) => reportStartupError(tag, 'Palm Junction 启动失败', error));
