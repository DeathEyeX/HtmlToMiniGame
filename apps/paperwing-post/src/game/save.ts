import { newDispatchProgress, type DispatchProgress } from './dispatch';
import { raceEvents } from './events';

const key = 'paperwing-post.dispatch.v1';

export function readDispatchProgress(): DispatchProgress {
  const progress = newDispatchProgress();
  try {
    const raw = typeof wx.getStorageSync === 'function' ? wx.getStorageSync(key) : globalThis.localStorage?.getItem(key);
    const saved = typeof raw === 'string' ? JSON.parse(raw) : raw;
    for (const mode of ['score', 'quota', 'relay'] as const) {
      const value = saved?.completed?.[mode];
      if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
        progress.completed[mode] = Math.floor(value);
        if (saved?.claimed?.[mode] === true) progress.claimed[mode] = true;
      }
    }
    for (const card of ['tailwind', 'wide', 'bonus'] as const) {
      const value = saved?.stock?.[card];
      if (typeof value === 'number' && Number.isInteger(value) && value >= 0) progress.stock[card] = value;
    }
    for (const { id } of raceEvents) {
      const value = saved?.events?.[id];
      if (typeof value === 'number' && Number.isFinite(value) && value >= 0) progress.events[id] = Math.floor(value);
    }
  } catch {
    // 存储不可读时保留会话内进度，保证首屏仍能进入。
  }
  return progress;
}

export function writeDispatchProgress(progress: DispatchProgress) {
  try {
    if (typeof wx.setStorageSync === 'function') wx.setStorageSync(key, progress);
    else globalThis.localStorage?.setItem(key, JSON.stringify(progress));
  } catch {
    // 宿主存储不可用时，当前会话依然可以结算和解锁。
  }
}
