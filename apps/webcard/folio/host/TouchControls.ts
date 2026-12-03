import {
  CanvasTexture, ColorManagement, Mesh, MeshBasicNodeMaterial, NoToneMapping, OrthographicCamera, PlaneGeometry, Scene
} from 'three/webgpu';
import type { HudGesture } from '../../../../src/framework/platform/wechat/WechatPlatform';
import type { HudControlBounds } from '../../../../src/framework/ui/PixiHud';
import { createWechatTextureCanvas } from '../../../../src/framework/rendering/webgl2/miniGameTextureSources';
import type { FolioAssetTransport } from '../Game/Host';
import type { Game } from '../Game/Game';
import { createFolioPanels, type PanelControl } from './Panels';

type Point = Parameters<HudGesture['move']>[0];

export async function createTouchControls(game: Game, assets: FolioAssetTransport) {
  const [arrow, open, close] = await Promise.all(
    ['arrow', 'open', 'close'].map(name => assets.loadImage(`ui/actions/actions-icon-${name}.png`))
  );
  const imageByName = { previous: arrow, next: arrow, open, close };
  const canvas = createWechatTextureCanvas() as unknown as HTMLCanvasElement;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Folio touch controls require a Canvas 2D context');
  const texture = new CanvasTexture(canvas);
  const overlay = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 2);
  camera.position.z = 1;
  const material = new MeshBasicNodeMaterial({ map: texture, transparent: true, toneMapped: false, depthTest: false, depthWrite: false });
  overlay.add(new Mesh(new PlaneGeometry(2, 2), material));
  const activeButtons = game.inputs.interactiveButtons.element;
  const panels = createFolioPanels(game, assets, context);
  const renderer = game.rendering.renderer;
  let controls: PanelControl[] = [];
  let layoutKey = '';
  let safeArea = wx.getSystemInfoSync().safeArea;

  function draw(buttons: HTMLButtonElement[], width: number, height: number) {
    const bottomEdge = Math.min(height, safeArea?.bottom ?? height);
    context!.font = `700 ${width <= 520 ? 34 : 44}px sans-serif`;
    const bottom = Math.max(120, height * 0.2);
    const padding = buttons.length > 2 ? width * 0.065 : width * 0.035;
    const widths = buttons.map(button => context!.measureText(button.textContent?.trim() || '').width + padding * 2 + (button.textContent?.trim() ? 0 : 38));
    let x = (width - widths.reduce((sum, value) => sum + value, 0)) / 2;
    const y = bottomEdge - bottom / 2;
    const gradient = context!.createLinearGradient(0, height - bottom, 0, height);
    gradient.addColorStop(0, '#1d172100');
    gradient.addColorStop(1, '#1d172199');
    context!.fillStyle = gradient;
    context!.fillRect(0, height - bottom, width, bottom);
    context!.fillStyle = '#fff';
    context!.textBaseline = 'middle';
    context!.textAlign = 'center';
    return buttons.map((element, index) => {
      const id = element.dataset.name!;
      const label = element.textContent?.trim() || id;
      const buttonWidth = widths[index];
      const center = x + buttonWidth / 2;
      const icon = imageByName[id as keyof typeof imageByName];
      if (icon) {
        const iconWidth = icon === arrow ? 20 : 36;
        context!.save();
        context!.translate(center, y);
        if (id === 'next') context!.rotate(Math.PI);
        context!.drawImage(icon, -iconWidth / 2, -18, iconWidth, 36);
        context!.restore();
      } else {
        context!.fillText(label, center, y);
      }
      const control = { id, label, x, y: y - 40, width: buttonWidth, height: 80, activate() {
        if (element.classList.contains('is-visible')) element.click();
      } };
      x += buttonWidth;
      return control;
    });
  }

  function contains(control: HudControlBounds, point: Point) {
    return point.x >= control.x && point.x < control.x + control.width
      && point.y >= control.y && point.y < control.y + control.height;
  }

  return {
    render() {
      const { width, height } = game.viewport;
      const state = panels.frame();
      const buttons = !state.panel && activeButtons.classList.contains('is-active')
        ? Array.from(activeButtons.querySelectorAll<HTMLButtonElement>('.js-button.is-visible')) : [];
      if (!buttons.length && !state.roaming && !state.panel && !state.notification) {
        controls = [];
        layoutKey = '';
        return;
      }
      const key = `${width}/${height}/${state.key}/${buttons.map(button => button.dataset.name).join('/')}`;
      if (key !== layoutKey) {
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
          safeArea = wx.getSystemInfoSync().safeArea;
        } else context.clearRect(0, 0, width, height);
        controls = panels.draw(state, width, height, safeArea);
        if (buttons.length) controls = controls.concat(draw(buttons, width, height));
        texture.needsUpdate = true;
        layoutKey = key;
      }
      // RenderPipeline 已输出到主 Canvas。HUD 使用画布原色直接混合，避免再次经过全屏颜色转换覆盖场景。
      const { autoClear, outputColorSpace, toneMapping } = renderer;
      renderer.autoClear = false;
      renderer.outputColorSpace = ColorManagement.workingColorSpace;
      renderer.toneMapping = NoToneMapping;
      try { renderer.render(overlay, camera); }
      finally {
        renderer.autoClear = autoClear;
        renderer.outputColorSpace = outputColorSpace;
        renderer.toneMapping = toneMapping;
      }
    },
    beginGesture(point: Point): HudGesture | undefined {
      const control = controls.slice().reverse().find(item => contains(item, point));
      const panel = game.modals.current?.isOpen || game.menu.current?.isOpen;
      if (!control && !panel) return undefined;
      let previousY = point.y;
      let dragged = false;
      return {
        move(next) {
          if (!panel || (!dragged && Math.abs(next.y - point.y) < 8)) return;
          dragged = true;
          panels.scrollBy(previousY - next.y);
          previousY = next.y;
        },
        cancel() {},
        release(end) {
          if (!dragged && control && contains(control, end)) {
            control.activate();
            layoutKey = '';
          }
        }
      };
    },
    inspectControls() {
      return controls.map(({ activate, ...bounds }) => bounds);
    }
  };
}
