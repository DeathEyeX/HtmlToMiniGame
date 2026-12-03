import { Howl, Howler } from 'howler';
import type { FolioAudio } from '../Game/Host.js';

export function createBrowserAudio(root = '', hasPlaylist = true): FolioAudio {
  const pathFor = (file: string) => root + file.split('/').map(encodeURIComponent).join('/');
  return {
    hasPlaylist,
    create: options => new Howl({ ...options, src: options.src.map(pathFor) }),
    mute: value => Howler.mute(value)
  };
}
