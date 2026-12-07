import { startGame } from '../../../src/framework/runtime/startGame';
import { reportStartupError } from '../../../src/game/common/ui/reportStartupError';
import { createSession } from './game/session';
import { readDispatchProgress, writeDispatchProgress } from './game/save';
import { createCues } from './sound/cues';
import { createPaperwingScene, type PaperwingScene } from './three/scene';

declare const GAME_BROWSER_CHECK: boolean;
const tag = '[PaperwingPost]';

async function main() {
  const session = createSession(createCues(), readDispatchProgress(), writeDispatchProgress);
  let world: PaperwingScene;
  wx.onHide(session.suspend);
  await startGame((scene, renderer) => {
    world = createPaperwingScene(scene, renderer, session);
    if (typeof GAME_BROWSER_CHECK !== 'undefined' && GAME_BROWSER_CHECK) {
      Object.assign(globalThis, {
        __paperwingCheck: () => ({
          ...session.read(), reflectionDraws: world.reflectionDraws, mainDraws: world.sceneDraws,
          frame: world.frame, pixelSize: world.pixelSize, pixelsPerMeter: world.pixelsPerMeter,
          motion: world.motion, phaseTime: session.phaseTime,
          guide: { launch: world.project({ x: 0, s: 0 }), target: world.project(session.route.station), marker: world.targetCue(95, 68) },
          targetCue: world.targetCue(104) ?? null, showPrediction: world.showPrediction, canAim: world.canAim
        })
      });
    }
    return world;
  }, { tag, hudReadyMessage: 'HUD ready' }, async () => {
    const [{ createPaperwingHud }, { loadPaperwingFonts }] = await Promise.all([
      import('./hud/paperwingHud'), import('./hud/fonts')
    ]);
    return async (stage, width, height) => {
      await loadPaperwingFonts();
      return createPaperwingHud(stage, width, height, session, world);
    };
  });
}

void main().catch(error => reportStartupError(tag, '纸翼航邮启动失败', error));
