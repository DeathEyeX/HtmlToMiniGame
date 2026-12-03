import type { GameMode } from './types';

const storageKey = 'sky-village/save/v1';

export interface SaveData {
  version: 1;
  best: Record<GameMode, number>;
  houses: Record<GameMode, number>;
}

function defaults(): SaveData {
  return { version: 1, best: { classic: 0, endless: 0 }, houses: { classic: 0, endless: 0 } };
}

function readStorage(): unknown {
  if (typeof wx === 'undefined' || !wx.getStorageSync) return undefined;
  try {
    return wx.getStorageSync(storageKey);
  } catch (error) {
    console.warn('[Sky Village] 读取存档失败，使用默认值', error);
    return undefined;
  }
}

// 存档损坏或版本不符时回落到默认值，避免把异常结构带进结算面板。
export function loadSave(): SaveData {
  const raw = readStorage();
  if (!raw || typeof raw !== 'object') return defaults();
  const value = raw as Partial<SaveData>;
  if (value.version !== 1) return defaults();
  const base = defaults();
  for (const mode of ['classic', 'endless'] as GameMode[]) {
    const best = value.best?.[mode];
    const houses = value.houses?.[mode];
    if (typeof best === 'number' && Number.isFinite(best)) base.best[mode] = Math.max(0, best);
    if (typeof houses === 'number' && Number.isFinite(houses)) base.houses[mode] = Math.max(0, houses);
  }
  return base;
}

function writeStorage(data: SaveData) {
  if (typeof wx === 'undefined' || !wx.setStorageSync) return;
  try {
    wx.setStorageSync(storageKey, data);
  } catch (error) {
    console.warn('[Sky Village] 写入存档失败', error);
  }
}

export function submitRecord(mode: GameMode, score: number, houses: number) {
  const data = loadSave();
  const newBest = score > data.best[mode];
  if (newBest) data.best[mode] = score;
  if (houses > data.houses[mode]) data.houses[mode] = houses;
  writeStorage(data);
  return { best: data.best[mode], houses: data.houses[mode], newBest };
}
