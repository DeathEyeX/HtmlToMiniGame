import { WechatPlatform } from '../platform/wechat/WechatPlatform';
import { installPerformanceClock } from '../platform/wechat/installPerformanceClock';

export function createWechatGameScreen() {
  // Three.js 的 setAnimationLoop 会立即读取时钟，须在任何渲染器启动前安装。
  installPerformanceClock();
  const canvas = wx.createCanvas();
  const platform = new WechatPlatform(canvas);
  return { canvas, element: canvas as unknown as HTMLCanvasElement, platform };
}
