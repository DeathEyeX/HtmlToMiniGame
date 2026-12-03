export interface FrameDriver {
  setAnimationLoop(callback: FrameRequestCallback | null): void;
}

export function createAnimationFrameDriver(): FrameDriver {
  let handle: number | undefined;
  let callback: FrameRequestCallback | null = null;
  function tick(time: number) {
    handle = undefined;
    callback?.(time);
    if (callback && handle === undefined) handle = requestAnimationFrame(tick);
  }
  return {
    setAnimationLoop(next) {
      callback = next;
      if (next && handle === undefined) handle = requestAnimationFrame(tick);
      if (!next && handle !== undefined) {
        cancelAnimationFrame(handle);
        handle = undefined;
      }
    }
  };
}

// 渲染器自带帧驱动时，由它更新着色器的时间状态。框架负责暂停、恢复和帧时钟重置。
export function createGameLoop(
  driver: FrameDriver,
  onFrame: (time: number, delta: number | undefined) => void,
  onFrameError?: (error: unknown) => void
) {
  let running = false;
  let failed = false;
  let previousTime: number | undefined;
  let hiddenAt: number | undefined;
  let hiddenTime = 0;
  function stop() {
    if (!running) return;
    running = false;
    hiddenAt = previousTime ?? hiddenAt;
    previousTime = undefined;
    driver.setAnimationLoop(null);
  }
  return {
    start() {
      if (running || failed) return;
      running = true;
      driver.setAnimationLoop(time => {
        if (!running) return;
        if (hiddenAt !== undefined) {
          hiddenTime += time - hiddenAt;
          hiddenAt = undefined;
        }
        const delta = previousTime === undefined ? undefined : Math.min((time - previousTime) / 1000, 0.05);
        previousTime = time;
        try {
          onFrame(time - hiddenTime, delta);
        } catch (error) {
          if (!onFrameError) throw error;
          // WASM 异常可能让模拟状态无法继续使用，切回前台时也不能恢复这条循环。
          failed = true;
          stop();
          onFrameError(error);
        }
      });
    },
    stop,
    resetDelta() { previousTime = undefined; }
  };
}
