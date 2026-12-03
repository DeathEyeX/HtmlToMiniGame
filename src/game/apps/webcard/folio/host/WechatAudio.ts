import type { FolioAudio, FolioSound, FolioSoundOptions } from '../Game/Host';

export function createWechatFolioAudio(root: string, hasPlaylist: boolean): FolioAudio {
  const pathFor = (file: string) => root + file.split('/').map(encodeURIComponent).join('/');
  const updateVolumes = new Set<() => void>();
  let globallyMuted = false;
  return {
    hasPlaylist,
    create(options: FolioSoundOptions): FolioSound {
      let context: WechatMinigame.InnerAudioContext | undefined;
      let volume = options.volume ?? 1;
      let rate = 1;
      let muted = false;
      const syncVolume = () => {
        if (context) context.volume = globallyMuted || muted ? 0 : Math.min(1, Math.max(0, volume));
      };
      const release = () => {
        context?.destroy();
        context = undefined;
        updateVolumes.delete(syncVolume);
      };
      const load = () => {
        if (context) return context;
        context = wx.createInnerAudioContext();
        context.loop = options.loop ?? false;
        context.playbackRate = rate;
        context.onError(() => {
          release();
          options.onloaderror?.();
        });
        context.onEnded(() => {
          release();
          options.onend?.();
        });
        updateVolumes.add(syncVolume);
        syncVolume();
        // 微信本地分包路径使用原始文件名。远程 URL 才按段编码。
        context.src = hasPlaylist ? pathFor(options.src[0]) : root + options.src[0];
        return context;
      };
      if (options.autoplay) load().play();
      return {
        load() {},
        play() { load().play(); },
        pause() { context?.pause(); },
        stop() { release(); },
        playing() { return context !== undefined && !context.paused; },
        // InnerAudioContext 是立体声播放。距离衰减仍由原版 Audio.update 计算。
        pos() {},
        rate(value) {
          const next = Math.min(2, Math.max(0.5, value));
          if (rate === next) return;
          rate = next;
          if (context) context.playbackRate = rate;
        },
        volume(value) {
          if (volume === value) return;
          volume = value;
          syncVolume();
        },
        mute(value) {
          if (muted === value) return;
          muted = value;
          syncVolume();
        }
      };
    },
    mute(value) {
      globallyMuted = value;
      for (const update of updateVolumes) update();
    }
  };
}
