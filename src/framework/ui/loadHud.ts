import type { CreateHudView } from './PixiHud';
import { installPerformanceClock } from '../platform/wechat/installPerformanceClock';

export async function loadHud(
  canvas: ReturnType<typeof wx.createCanvas>,
  context: WebGL2RenderingContext,
  width: number, height: number, resolution: number,
  loadView?: () => Promise<CreateHudView>
) {
  // Pixi inspects the browser adapter during module evaluation, before it
  // is possible to install our DOMAdapter override.
  if (typeof globalThis.navigator === 'undefined') {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { userAgent: 'WeChat Mini Game', gpu: null }
    });
  }

  installPerformanceClock();

  console.log('[PixiHUD] clock-bridge-v2', typeof globalThis.performance.now);
  // Optional renderer extensions must register before createHud initializes Pixi.
  const createView = await loadView?.();
  const { createHud } = await import('./PixiHud');
  return createHud(canvas, context, width, height, resolution, createView);
}
