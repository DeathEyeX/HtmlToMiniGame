// 反馈音：沿用 cloud-village 的 WebAudio/微信双端降级方案，调用失败静默。
type AudioCtor = new () => AudioContext;
let context: AudioContext | undefined;
let contextTried = false;
let enabled = true;

export function setSoundEnabled(on: boolean): void { enabled = on; }

function audio(): AudioContext | undefined {
  if (contextTried) return context;
  contextTried = true;
  try {
    const wxAudio = wx as unknown as { createWebAudioContext?: () => AudioContext };
    if (typeof wxAudio.createWebAudioContext === 'function') { context = wxAudio.createWebAudioContext(); return context; }
    const glob = globalThis as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
    const ctor = glob.AudioContext ?? glob.webkitAudioContext;
    if (ctor) context = new ctor();
  } catch { context = undefined; }
  return context;
}

function tone(freq: number, seconds: number, volume = 0.16, endFreq?: number): void {
  if (!enabled) return;
  const ctx = audio();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') void ctx.resume();
    const start = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(freq, start);
    if (endFreq) oscillator.frequency.exponentialRampToValueAtTime(endFreq, start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  } catch { /* 音频不可用时静默 */ }
}

export const playHit = () => tone(620, 0.12, 0.16, 480);
export const playEnemy = () => tone(150, 0.3, 0.2, 90);
export const playClue = () => tone(880, 0.16, 0.15, 1180);
export const playWinLose = (win: boolean) => tone(win ? 720 : 240, 0.5, 0.2, win ? 1080 : 120);
