import { startGame } from '../../../src/framework/runtime/startGame';
import { createCubeScene } from '../../../src/game/common/three/Cube';
import { reportStartupError } from '../../../src/game/common/ui/reportStartupError';

function startPixiUI() {
  // The HUD callback imports Pixi after the runtime installs the WeChat shims.
  return startGame((scene, _renderer, canvas) => createCubeScene(scene, canvas), {
    tag: '[PixiUI]',
    hudReadyMessage: 'Three and Pixi initialized'
  }, async () => (await import('./hud/pixiUI')).createPixiUIDiagnostics);
}

void startPixiUI().catch((error: unknown) => reportStartupError('[PixiUI]', 'Initialization failed', error));
