import { MeshBasicMaterial, MeshLambertMaterial } from 'three-platformize';
import { palette } from '../game/config';

// 全场景共用一套材质，避免逐栋房屋创建材质而打断批处理。
// 瓦面用青灰/黛青两色，与墨色檐口形成三段明暗，这是“水墨 + 青色”的主要落点。
export const materials = {
  paper: new MeshLambertMaterial({ color: palette.paper }),
  moon: new MeshLambertMaterial({ color: palette.moon }),
  warm: new MeshLambertMaterial({ color: palette.warm }),
  light: new MeshLambertMaterial({ color: palette.light }),
  slate: new MeshLambertMaterial({ color: palette.slate }),
  slateDeep: new MeshLambertMaterial({ color: palette.slateDeep }),
  jade: new MeshLambertMaterial({ color: palette.jade }),
  mid: new MeshLambertMaterial({ color: palette.mid }),
  deep: new MeshLambertMaterial({ color: palette.deep }),
  ink: new MeshLambertMaterial({ color: palette.ink }),
  gold: new MeshLambertMaterial({ color: palette.gold }),
  vermilion: new MeshLambertMaterial({ color: palette.vermilion }),
  // 灯笼、窗纸这类自发光小件用基础材质，避免被阴影压黑。
  glow: new MeshBasicMaterial({ color: palette.glowPaper })
};

export type MaterialKey = keyof typeof materials;
