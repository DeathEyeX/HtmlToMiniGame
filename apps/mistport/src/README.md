# 雾港轶闻：守夜人

以《雾港轶闻》开发思路提取的单人 2D / 3D 混合小游戏。目标 ID：`mistport`。

- 3D：Three.js 程序化雾港、档案室、灯塔舞台，低多边形调查员与雾中敌人。
- 2D：Pixi 烛光手记 HUD，目标与行动分离、HP / SAN、叙事流、背包、线索追踪。
- 战斗：本地实时满条行动制，玩家保留一次行动权，满条后 8 秒未操作自动闪避。
- 流程：码头取得潮位记录，前往档案室击退雾魇并取得午夜钟谱，灯塔取得碎镜片后完成终战，拉响雾笛结束篇章。
- 范围：不含原文的 ET 服务端、多人房间、LLM NPC 和文字输入。NPC 使用预写对白，战斗和探索在本地规则会话中运行。

## 开发

```powershell
npm.cmd run dev:web -- mistport
npm.cmd run typecheck
npm.cmd test
npm.cmd run test:browser -- mistport --hud --device compact --device phone --device desktop
npm.cmd run build:dev -- mistport --platform wechat
```

中文由 Pixi Text 直接绘制，文案与字号集中在 `content.ts`，修改后无需生成图集。所有 3D 几何和材质均为程序生成，无外部模型、贴图或主包素材依赖。

首版验收重点：首屏进入故事、三房间导航、对象选择、调查 / 交谈、背包绷带、满条攻击 / 蓄力打断 / 闪避、线索门锁、胜利与失败重开。
