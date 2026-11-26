// 反馈音与震动：不依赖音频素材，微信用 wx 接口、浏览器回落 WebAudio/Navigator。
// 全部调用都 try/catch 降级——小游戏基础库版本差异不能影响玩法。

type AudioCtor = new () => AudioContext;

let context: AudioContext | undefined;
let contextTried = false;
let enabled = true;

export function setSoundEnabled(on: boolean): void {
  enabled = on;
}

function createContext(): AudioContext | undefined {
  if (contextTried) return context;
  contextTried = true;
  try {
    // 微信基础库提供 WebAudio 上下文；浏览器用标准 AudioContext
    const wxAudio = wx as unknown as { createWebAudioContext?: () => AudioContext };
    if (typeof wxAudio.createWebAudioContext === 'function') {
      context = wxAudio.createWebAudioContext();
      return context;
    }
    const glob = globalThis as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
    const ctor = glob.AudioContext ?? glob.webkitAudioContext;
    if (ctor) context = new ctor();
  } catch {
    context = undefined;
  }
  return context;
}

/** 单音：freq 赫兹，持续 seconds 秒，音量 0..1，可选下滑到 endFreq。 */
function tone(freq: number, seconds: number, volume = 0.18, endFreq?: number): void {
  if (!enabled) return;
  const audio = createContext();
  if (!audio) return;
  try {
    if (audio.state === 'suspended') void audio.resume();
    const start = audio.currentTime;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(freq, start);
    if (endFreq) oscillator.frequency.exponentialRampToValueAtTime(endFreq, start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  } catch {
    // 音频不可用时静默，不影响游戏
  }
}

export function playLand(perfect: boolean): void {
  tone(perfect ? 880 : 520, perfect ? 0.16 : 0.1, 0.16);
}

export function playMiss(): void {
  tone(160, 0.24, 0.2, 90);
}

export function playCollapse(): void {
  tone(320, 0.6, 0.22, 60);
}

/** 震动反馈：微信用 vibrateShort，浏览器回落 navigator.vibrate。 */
export function vibrate(style: 'light' | 'medium' | 'heavy'): void {
  try {
    const wxAny = wx as unknown as { vibrateShort?: (options: { type: 'light' | 'medium' | 'heavy' }) => void };
    if (typeof wxAny.vibrateShort === 'function') {
      wxAny.vibrateShort({ type: style });
      return;
    }
    const nav = (globalThis as unknown as { navigator?: { vibrate?: (ms: number) => boolean } }).navigator;
    if (nav?.vibrate) nav.vibrate(style === 'light' ? 15 : style === 'medium' ? 35 : 80);
  } catch {
    // 无震动能力时静默
  }
}
