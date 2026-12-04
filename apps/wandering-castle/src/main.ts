import { startGame } from '../../../src/framework/runtime/startGame';
import { reportStartupError } from '../../../src/game/common/ui/reportStartupError';
import { createWanderingCastleScenery } from './three/castleScenery';

const tag = '[WanderingCastle]';

async function main() {
  await startGame((scene) => {
    return createWanderingCastleScenery(scene);
  }, { tag, hudReadyMessage: 'Scene ready' });
}

void main().catch(error => reportStartupError(tag, '移动城堡场景启动失败', error));
