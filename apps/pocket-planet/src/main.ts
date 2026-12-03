import { startGame } from '../../../src/framework/runtime/startGame';
import { reportStartupError } from '../../../src/game/common/ui/reportStartupError';
import { loadPlanetAssets } from './assets';
import { createPlanetScene } from './three/scene';

const tag = '[Pocket Planet]';

async function main() {
  let planet: ReturnType<typeof createPlanetScene>;
  let labels: Awaited<ReturnType<typeof loadPlanetAssets>>['labels'];
  await startGame(async scene => {
    const assets = await loadPlanetAssets();
    labels = assets.labels;
    planet = createPlanetScene(scene, assets.landmark.scene);
    return planet;
  }, { tag, hudReadyMessage: 'HUD ready' }, async () => {
    const { createPlanetHud } = await import('./hud/planetHud');
    return (stage, width, height) => createPlanetHud(stage, width, height, labels, planet.selectView);
  });
}

void main().catch(error => reportStartupError(tag, '微缩星城启动失败', error));
