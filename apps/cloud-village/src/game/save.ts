// 版本化存档：最高纪录与设置。微信用 wx 存储，浏览器联调回落 localStorage，
// 两端都不可用时静默降级为内存，保证游戏不因存储缺失而启动失败。

export interface Records {
  bestScore: number;
  bestFloors: number;
  bestCombo: number;
  sound: boolean;
  vibration: boolean;
}

const KEY = 'cloud-village/save/v1';

export function defaultRecords(): Records {
  return { bestScore: 0, bestFloors: 0, bestCombo: 0, sound: true, vibration: true };
}

function readRaw(key: string): string | null {
  if (typeof wx !== 'undefined' && typeof wx.getStorageSync === 'function') {
    const value = wx.getStorageSync(key);
    return typeof value === 'string' && value ? value : null;
  }
  if (typeof localStorage !== 'undefined') return localStorage.getItem(key);
  return null;
}

function writeRaw(key: string, value: string): void {
  try {
    if (typeof wx !== 'undefined' && typeof wx.setStorageSync === 'function') wx.setStorageSync(key, value);
    else if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch (error) {
    console.warn('[CloudVillage] 存档写入失败', error);
  }
}

function validNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

export function loadRecords(): Records {
  const fallback = defaultRecords();
  try {
    const raw = readRaw(KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<Records>;
    return {
      bestScore: validNumber(parsed.bestScore) ? parsed.bestScore : fallback.bestScore,
      bestFloors: validNumber(parsed.bestFloors) ? parsed.bestFloors : fallback.bestFloors,
      bestCombo: validNumber(parsed.bestCombo) ? parsed.bestCombo : fallback.bestCombo,
      sound: typeof parsed.sound === 'boolean' ? parsed.sound : fallback.sound,
      vibration: typeof parsed.vibration === 'boolean' ? parsed.vibration : fallback.vibration
    };
  } catch (error) {
    console.warn('[CloudVillage] 存档损坏，回落默认值', error);
    return fallback;
  }
}

export function saveRecords(records: Records): void {
  writeRaw(KEY, JSON.stringify(records));
}
