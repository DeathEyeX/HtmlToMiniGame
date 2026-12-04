import { Color, type OrthographicCamera, type PerspectiveCamera, Scene, type WebGLRenderer } from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { RoutedTouchEvent } from '../platform/wechat/WechatPlatform';
import { createWebGL2Renderer } from '../rendering/webgl2/createWebGL2Renderer';
import { loadHud } from '../ui/loadHud';
import type { CreateHudView, HudControlBounds } from '../ui/PixiHud';
import { createAnimationFrameDriver, createGameLoop } from './createGameLoop';
import { createWechatGameScreen } from './createWechatGameScreen';

declare const GAME_BROWSER_CHECK: boolean;

type BrowserCheckGlobal = typeof globalThis & {
  __miniGameBrowserCheck?: {
    webGLVersion: 2;
    inspectControls: () => readonly HudControlBounds[] | undefined;
  };
};

interface SceneSetup {
  camera: PerspectiveCamera | OrthographicCamera;
  controls?: OrbitControls;
  touch?(event: RoutedTouchEvent): void;
  resize?(width: number, height: number): void;
  update(delta: number): void;
  afterRender?(): void;
  dispose?(): void;
  renderSettings?: Partial<Pick<WebGLRenderer, 'outputColorSpace' | 'toneMapping' | 'toneMappingExposure'>>;
  shadowSettings?: Partial<Pick<WebGLRenderer['shadowMap'], 'enabled' | 'type' | 'autoUpdate' | 'needsUpdate'>>;
}

export type CreateLocalScene = (
  scene: Scene,
  renderer: WebGLRenderer,
  canvas: HTMLCanvasElement
) => SceneSetup;

type CreateScene = (...args: Parameters<CreateLocalScene>) => SceneSetup | Promise<SceneSetup>;

interface StartupDiagnostics {
  tag: string;
  hudReadyMessage: string;
}

function screenSize() {
  const { windowWidth, windowHeight, pixelRatio } = wx.getSystemInfoSync();
  return { width: windowWidth, height: windowHeight, resolution: Math.min(pixelRatio || 1, 2) };
}

export async function startGame(
  createScene: CreateScene, diagnostics: StartupDiagnostics, loadHudView?: () => Promise<CreateHudView>
) {
  const { tag, hudReadyMessage } = diagnostics;
  const { canvas, element, platform } = createWechatGameScreen();
  const { renderer, context: gl } = createWebGL2Renderer(element);
  const defaultRenderSettings = {
    outputColorSpace: renderer.outputColorSpace,
    toneMapping: renderer.toneMapping,
    toneMappingExposure: renderer.toneMappingExposure
  };
  const shadowMap = renderer.shadowMap;
  const defaultShadowSettings = shadowMap && {
    enabled: shadowMap.enabled,
    type: shadowMap.type,
    autoUpdate: shadowMap.autoUpdate,
    needsUpdate: shadowMap.needsUpdate
  };
  function createWorld() {
    const scene = new Scene();
    scene.background = new Color(0xdce6ed);
    return scene;
  }

  let scene = createWorld();
  let active = await createScene(scene, renderer, element);
  let viewport = screenSize();

  let hud: Awaited<ReturnType<typeof loadHud>> | undefined;
  function applySceneSettings() {
    Object.assign(renderer, defaultRenderSettings, active.renderSettings);
    if (shadowMap) Object.assign(shadowMap, defaultShadowSettings, active.shadowSettings);
    platform.sceneTouch = active.touch;
  }
  function fitCamera() {
    // 正交视野由场景的 resize 按玩法所需的可见世界范围设置。
    if (!('isOrthographicCamera' in active.camera)) active.camera.aspect = viewport.width / viewport.height;
    active.resize?.(viewport.width, viewport.height);
    active.camera.updateProjectionMatrix();
    active.controls?.update();
  }
  function resize() {
    fitCamera();
    renderer.setPixelRatio(viewport.resolution);
    // Canvas 尺寸由小游戏视口管理，原生 Canvas 没有可写的 CSS 样式。
    renderer.setSize(viewport.width, viewport.height, false);
    hud?.resize(viewport.width, viewport.height, viewport.resolution);
  }

  function reportHudError(title: string, error: unknown) {
    console.error(`${tag} ${title}`, error);
    wx.showModal({ title, content: String(error), showCancel: false });
  }

  applySceneSettings();
  resize();
  wx.onWindowResize?.((size) => {
    const screen = screenSize();
    viewport = {
      width: size?.windowWidth || screen.width,
      height: size?.windowHeight || screen.height,
      resolution: screen.resolution
    };
    resize();
  });
  console.log(`${tag} Renderer initialized`);

  let reportFirstThreeFrame = true;
  let reportFirstPixiFrame = true;
  function reportFrame(engine: string) {
    const error = gl.getError();
    if (error !== gl.NO_ERROR) console.error(`[WebGL2] ${engine} first frame GL error`, error);
    else console.log(`[WebGL2] ${engine} first frame GL_NO_ERROR`);
  }
  const loop = createGameLoop(createAnimationFrameDriver(), (_time, delta) => {
    if (delta !== undefined) active.update(delta);
    active.controls?.update();
    renderer.resetState();
    renderer.render(scene, active.camera);
    active.afterRender?.();
    if (reportFirstThreeFrame) {
      reportFirstThreeFrame = false;
      reportFrame('Three');
    }
    if (hud) {
      try {
        hud.render();
        if (reportFirstPixiFrame) {
          reportFirstPixiFrame = false;
          reportFrame('Pixi');
        }
        if (typeof GAME_BROWSER_CHECK !== 'undefined' && GAME_BROWSER_CHECK) {
          const browser = globalThis as BrowserCheckGlobal;
          if (!browser.__miniGameBrowserCheck) {
            // 网页冒烟检查在 Three 和 Pixi 都提交首帧后再截图。
            const error = gl.getError();
            if (error !== gl.NO_ERROR) throw new Error(`浏览器首帧 WebGL 错误 ${error}`);
            browser.__miniGameBrowserCheck = { webGLVersion: 2, inspectControls: () => hud?.inspectControls?.() };
          }
        }
      } catch (error) {
        hud = undefined;
        platform.hud = undefined;
        reportHudError('HUD render failed', error);
      }
    }
  });
  loop.start();
  wx.onHide(loop.stop);
  wx.onShow(loop.start);

  const { width, height, resolution } = viewport;
  try {
    const overlay = await loadHud(canvas, gl, width, height, resolution, loadHudView);
    overlay.resize(viewport.width, viewport.height, viewport.resolution);
    hud = overlay;
    platform.hud = overlay;
    console.log(`${tag} ${hudReadyMessage}`, gl.getParameter(gl.VERSION));
  } catch (error) {
    reportHudError('HUD initialization failed', error);
  }

  return {
    switchScene<T extends SceneSetup>(createNext: (...args: Parameters<CreateLocalScene>) => T): T {
      const next = createWorld();
      const setup = createNext(next, renderer, element);
      active.controls?.dispose();
      active.dispose?.();
      scene = next;
      active = setup;
      applySceneSettings();
      loop.resetDelta();
      fitCamera();
      return setup;
    }
  };
}
