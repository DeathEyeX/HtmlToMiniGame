export function installPerformanceClock() {
  if (typeof globalThis.performance?.now === 'function') return;
  const nativeClock = wx.getPerformance?.();
  // 微信时钟以微秒计，Three.js 和 PixiJS 都使用毫秒。
  const readMilliseconds = typeof nativeClock?.now === 'function'
    ? () => nativeClock.now() / 1000
    : Date.now;
  const start = readMilliseconds();
  let elapsed = 0;
  Object.defineProperty(globalThis, 'performance', {
    configurable: true,
    value: {
      now() {
        elapsed = Math.max(elapsed, readMilliseconds() - start);
        return elapsed;
      }
    }
  });
}
