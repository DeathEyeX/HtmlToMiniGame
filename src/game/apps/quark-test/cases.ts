export const particleCases = [
  { id: 'flame', label: '火焰', color: 0xff9866 },
  { id: 'rain', label: '雨滴', color: 0x76c8ff },
  { id: 'shards', label: '晶片', color: 0xffcb78 },
  { id: 'trail', label: '拖尾', color: 0x79f0dc },
  { id: 'planes', label: '光环', color: 0xbf9bff },
  { id: 'atlas', label: '图集', color: 0xa6eb8e },
  { id: 'cascade', label: '子发射', color: 0xf48fcb },
  { id: 'soft', label: '软粒子', color: 0x7fe7ce },
  { id: 'stress', label: '合批', color: 0x9cb6ff }
] as const;

export type ParticleCase = typeof particleCases[number]['id'];
