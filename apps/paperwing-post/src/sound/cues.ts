import type { Cue } from '../game/session';

const tones: Record<Cue, readonly [note: number, end: number, duration: number]> = {
  launch: [280, 690, 0.13],
  window: [880, 990, 0.07],
  bounce: [530, 830, 0.12],
  beacon: [740, 1120, 0.11],
  delivered: [523, 784, 0.28],
  splash: [180, 82, 0.23]
};

export function createCues() {
  let audio: AudioContext | undefined;
  let attempted = false;
  return (cue: Cue) => {
    try {
      if (!attempted) {
        attempted = true;
        const native = wx as unknown as { createWebAudioContext?: () => AudioContext };
        const BrowserAudio = globalThis.AudioContext;
        audio = native.createWebAudioContext?.() ?? (BrowserAudio ? new BrowserAudio() : undefined);
      }
      if (!audio) return;
      if (audio.state === 'suspended') void audio.resume()?.catch(() => {});
      const [note, end, duration] = tones[cue];
      const start = audio.currentTime;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(note, start);
      oscillator.frequency.exponentialRampToValueAtTime(end, start + duration);
      gain.gain.setValueAtTime(0.08, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + duration);
    } catch {
      // 缺少音频能力时，触水和投递继续使用画面反馈。
    }
  };
}
