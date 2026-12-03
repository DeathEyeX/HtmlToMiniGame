import { startGame } from '../../../src/framework/runtime/startGame';
import { reportStartupError } from '../../../src/game/common/ui/reportStartupError';
import { createSession } from './game/session';
import { createMistportScene } from './three/MistportScene';
import type { createMistportHud } from './hud/MistportHud';

const tag = '[Mistport]';

async function startMistport() {
  const session = createSession();
  let hud: ReturnType<typeof createMistportHud> | undefined;
  await startGame(scene => createMistportScene(scene, session, delta => hud?.onFrame(delta)), {
    tag, hudReadyMessage: 'Mistport ready'
  }, async () => {
    const { createMistportHud } = await import('./hud/MistportHud');
    return (stage, width, height) => {
      hud = createMistportHud(stage, width, height, session);
      return hud;
    };
  });
}

void startMistport().catch((error: unknown) => reportStartupError(tag, '雾港轶闻启动失败', error));
