import markup from '../../sources/index.html';
import { createWechatGameScreen } from '../../../../src/framework/runtime/createWechatGameScreen';
import { createWebGL2Context } from '../../../../src/framework/rendering/webgl2/createWebGL2Renderer';
import { installWechatTextureUpload } from '../../../../src/framework/rendering/webgl2/installWechatTextureUpload';
import { loadRapier } from '../../../../src/framework/physics/loadRapier';
import { reportStartupError } from '../../../../src/game/common/ui/reportStartupError';
import { createWechatFolioHost } from './Wechat';
import { createTouchControls } from './TouchControls';

declare const GAME_BROWSER_CHECK: boolean;

async function main() {
  const { element: canvas, platform } = createWechatGameScreen();
  const context = createWebGL2Context(canvas);
  installWechatTextureUpload(context);
  const host = await createWechatFolioHost(canvas, context, markup);
  // Folio 模块启动时会读取 App 的逻辑 DOM，先完成宿主装配。
  await import('../threejs-override');
  const { Game } = await import('../Game/Game');
  const game = new Game({
    host,
    decoders: host,
    audio: host.audio,
    loadPhysics: loadRapier as unknown as ConstructorParameters<typeof Game>[0]['loadPhysics']
  });
  platform.sceneTouch = ({ type, touches }) => {
    if ((game.modals?.current?.isOpen || game.menu?.current?.isOpen) && (type === 'touchstart' || type === 'touchmove')) return;
    // 保留原版 Pointer、RayCursor 和地面摇杆。微信触点与浏览器触点使用同一份坐标。
    const event = {
      type: type === 'touchcancel' ? 'touchend' : type,
      touches: touches.map(touch => ({
        clientX: touch.clientX ?? touch.pageX ?? touch.x,
        clientY: touch.clientY ?? touch.pageY ?? touch.y
      })),
      preventDefault() {}
    };
    canvas.dispatchEvent(event as unknown as Event);
  };
  await game.ready;
  const controls = await createTouchControls(game, host.assets);
  platform.hud = controls;
  host.renderOverlay = controls.render;
  if (typeof GAME_BROWSER_CHECK !== 'undefined' && GAME_BROWSER_CHECK) {
    Object.assign(globalThis, {
      __folioWechat: game,
      __miniGameBrowserCheck: { webGLVersion: 2, inspectControls: controls.inspectControls }
    });
  }
  console.log('[Folio] Original world ready', 'WebGL2');
}

void main().catch(error => reportStartupError('[Folio]', '海岸作品集启动失败', error));
