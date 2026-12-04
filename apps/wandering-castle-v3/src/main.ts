import { startGame } from '../../../src/framework/runtime/startGame';
import { reportStartupError } from '../../../src/game/common/ui/reportStartupError';
import { createCastleValley } from './three/scene';

const tag = '[WanderingCastleV3]';
void startGame(createCastleValley, { tag, hudReadyMessage: 'Scene ready' })
  .catch(error => reportStartupError(tag, '大型移动城堡启动失败', error));
