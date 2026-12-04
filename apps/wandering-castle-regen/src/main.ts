import { startGame } from '../../../src/framework/runtime/startGame';
import { reportStartupError } from '../../../src/game/common/ui/reportStartupError';
import { createScene } from './three/scene';

const tag = '[WanderingCastleRegen]';
void startGame(createScene, { tag, hudReadyMessage: 'Scene ready' })
  .catch(error => reportStartupError(tag, '移动城堡对照版启动失败', error));
