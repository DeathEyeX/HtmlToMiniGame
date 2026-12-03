// HUD 文案唯一来源：scripts/build-cloud-village-glyphs.py 解析本文件生成字形图集。
// 格式固定为 `key: ['文本', 逻辑字号]`，脚本按 2× 烘焙以保证高分辨率屏清晰。
export const copy = {
  // 顶部数值区标签
  scoreLabel: ['分数 SCORE', 13],
  comboLabel: ['连击 COMBO', 13],
  heightLabel: ['层数 HEIGHT', 13],
  stabilityLabel: ['稳定度 STABILITY', 13],
  // 判定反馈
  perfect: ['PERFECT!', 30],
  great: ['GREAT!', 30],
  good: ['GOOD', 30],
  risky: ['RISKY', 30],
  miss: ['MISS', 30],
  comboWord: ['COMBO', 15],
  // 主菜单
  title: ['云端筑村', 42],
  titleEn: ['SKY VILLAGE', 15],
  tagline: ['一叠一筑，从草屋到云上城。', 15],
  start: ['开始建造', 22],
  best: ['最高纪录', 14],
  // 暂停面板
  pauseTitle: ['游戏暂停', 26],
  resume: ['继续游戏', 18],
  restart: ['重新开始', 18],
  sound: ['音效', 16],
  vibration: ['震动', 16],
  // 结算面板
  resultTitle: ['建造完成', 26],
  resultEn: ['CONSTRUCTION COMPLETE', 11],
  rowHeight: ['高度', 15],
  rowScore: ['得分', 15],
  rowStable: ['稳定度', 15],
  rowCombo: ['最高连击', 15],
  again: ['再来一局', 20],
  // 阶段名：右上角展示当前进化阶段
  stage0: ['草屋', 14],
  stage1: ['木屋', 14],
  stage2: ['石屋', 14],
  stage3: ['砖屋', 14],
  stage4: ['瓦房', 14],
  stage5: ['楼阁', 14]
} as const;

export type CopyKey = keyof typeof copy;
