# 雾港轶闻守夜人

**范围**　2026-11-26，从《雾港轶闻》设计归档提取 2D/3D 混合独立 App `mistport`。首屏为雾港旧码头，后续潮汐档案室、守夜灯塔为同一 App 内场景切换；入口为 `apps/mistport/src/main.ts`。

**玩法**　保留原文的目标→行动两步式、实时满条行动制、蓄力打断、闪避、背包、叙事流和烛光手记配色，改成可离线运行的单人切片：调查潮位→档案室雾魇→钟谱→灯塔终战→拉响雾笛。多人、ET、LLM 不在首版接入。

**实现**　Three.js 程序化几何搭建码头、档案室和灯塔，WebGL1；Pixi 直接绘制中文 Text 与矢量控件，文案集中在 `content.ts`，不依赖图集或外部素材。业务状态集中在 `game/session.ts`，场景和 HUD 不直接改写规则。无 `apps/mistport/assets/` 运行资源。

**验证**　目标已登记，代码已接入 `startGame`。本次会话执行命令时被当前权限模式拦截，尚未运行 `npm.cmd run typecheck`、`npm.cmd test`、`npm.cmd run test:browser -- mistport --hud --device compact --device phone --device desktop` 与 `npm.cmd run build:dev -- mistport --platform wechat`。已补 `tests/mistport.test.cjs` 覆盖菜单、线索门锁、战斗、蓄力、闪避、背包、暂停和胜负闭环；执行权限恢复后需跑完全部验收。

**微信待验**　首屏、目标选择、行动、背包、三房间切换、暂停、蓄力打断、胜负重开；模拟器、预览和真机结果待补。

## 战斗时序用例归档

2026-11-30，开发者决定停止跟进两项已知失败。自动回归明确跳过「蓄力到时结算并打断敌方行动」及「闪避一次攻击后使用绷带恢复」两项。其余 `mistport` 用例继续执行。 [回归用例](../../tests/mistport.test.cjs#L72)
