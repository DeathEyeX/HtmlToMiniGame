# 云端筑村重建版（cloud-village）

## 范围

2026-11-25。新增独立构建目标 `cloud-village`，入口 `src/game/apps/cloud-village/main.ts`。改动集中在 App 目录；共享改动仅 `scripts/targets.json` 增加同名目标、`scripts/build-cloud-village-glyphs.py` 新增字形烘焙脚本。

与既有 `sky-village` 的关系：按用户要求**完全重新构建**，不采用 `SKY_VILLAGE_AGENT.md`（包外任务书）任何内容，也不读取 `sky-village` 的实现；`sky-village` 目标与其归档保持原样未动。本作所有设计只依据用户提供的《云端筑村 SKY VILLAGE》示意图。

## 背景

需求来源为用户附带的示意图。从图中提取并落地的信息：

- **核心玩法四条**：①摆动预判（钟摆吊装、选择时机释放）②精准叠加（完全对齐得分更高并提高稳定度）③偏移堆叠（有偏差也可堆叠，但降低稳定性）④失稳坍塌（重心过度偏移导致歪斜倒塌）。
- **房屋进化序列**：草屋 1-5 / 木屋 6-10 / 石屋 11-15 / 砖屋 16-20 / 瓦房 21-30 / 楼阁 31+，按已建成层数推进。
- **HUD**：分数 SCORE、连击 COMBO ×N、层数 HEIGHT、稳定度 STABILITY 十格条、暂停按钮、`PERFECT! +800 COMBO ×4` 金色反馈。
- **三套面板**：主画面（云端筑村标题、开始建造、最高纪录）、暂停（继续游戏/重新开始/音效/震动开关）、结算（建造完成、高度/得分/稳定度/最高连击、再来一局）。
- **视觉体系**：灰阶水墨 + 香槟金点缀，纸白底、月白卡片，左上淡日、远山云海、拱桥、岩崖塔基。

首版范围（用户确认）：核心玩法可玩版，不含特殊房屋（加固/轻盈/平衡/地标）、风力事件、Challenge 模式评级。

## 改动

**逻辑层（`game/`，纯 TypeScript 无渲染依赖，全部有回归覆盖）**

- `config.ts`：钟摆摆角 0.36 / 周期 3.6s / 绳长 5.5 / 净空 3.0；平抛重力 40、阻尼 3、定步 1/240；判定阈值 Perfect 0.2 / Great 0.55 / Good 1.1 / 承接面半宽 1.7；计分基数 200/120/60/20；稳定度增减 +0.06/+0.02/-0.04/-0.12/-0.08；落定 0.45s、滑落 0.8s、坍塌 2.4s、告警线 0.3。
- `evaluate.ts`：`judgeDrop` 误差分级、`scoreFor` 连击计分（Perfect ×4 恰为示意图的 +800）、`stabilityAfter` 夹取十格量程、`geometricStability` 逐承重面算组合重心余量取最小值、`shouldCollapse` 双条件（稳定度耗尽 **或** 任一承重面余量归零）。
- `session.ts`：状态机 `menu/swing/drop/settle/collapse/result` + `paused` 标志。钟摆用解析式 `θ=A·sin(ωt-π/2)`（起摆于左极端），释放瞬间把角速度换算成平抛初速；**预判模拟与实际下落共用同一个 `integrate` 函数与 1/240 定步**，准星与真实落点因此完全一致。事件队列（landed/missed/stageUp/collapsed/result）由 HUD `drainEvents` 取走。
- `save.ts`：版本化存档 `cloud-village/save/v1`，微信 `wx.getStorageSync` / 浏览器 `localStorage` 双通道，损坏回落默认值，音效震动开关与三项最高纪录持久化。

**渲染层（`three/`）**

- `houses.ts`：六阶程序化房屋（地基/墙体/墨色角柱/门窗/檐口厚板/截顶坡屋/屋脊/平台支座+台板/灯笼），按阶段特征加石基压缝、木墙竖纹、砖墙横缝、瓦房挑台栏杆、楼阁两层。截顶棱柱自建 BufferGeometry（顶点绕序按外法线排布）。几何按阶段缓存、按颜色合并，单栋 Draw Call 收敛到材质数。
- `environment.ts`：四层折线山峦（确定性 seed）+ 云带漂移 + 远景村落剪影 + 三拱石桥 + 三层收分岩崖（顶面半宽即 `BASE_HALF`）+ 苔痕松树栅栏，随镜头高度纵向视差。
- `CloudVillageScene.ts`：塔身按 `session.placed` 增量同步、吊绳按摆角逐点更新、预判准星脉动 + 虚线轨迹、坍塌时给每层初速与角速度积分、相机在菜单全景/游戏锁定塔顶/结算拉远三态间平滑插值。触摸仅在 `swing` 阶段单指时调用 `session.release()`。

**HUD（`hud/`）**

- `copy.ts`：全部文案与字号，是字形烘焙的唯一来源。
- `CloudVillageHud.ts`：顶栏分数/连击/层数/阶段名/十格稳定度条（危险态朱砂 + 全屏闪烁描边）、判定反馈弹层（上浮淡出、Perfect 金色）、三套面板与开关滑钮。**手势路由**：面板打开时吞掉全部触摸防止穿透误释放，游戏中只有暂停按钮被认领，其余交还场景。
- `sfx.ts`：WebAudio 单音（微信 `wx.createWebAudioContext` / 浏览器回落）与 `vibrateShort`/`navigator.vibrate` 震动，全部 try/catch 降级。
- `glyphs.ts` + `media/cloud-village/packaged/ui/glyphs.png`：由脚本生成，75 帧，1024×465，86,775 字节。

**脚本**：`scripts/build-cloud-village-glyphs.py` 解析 `copy.ts` 文案 + 三档数字（34/24/20）与符号 `+×%,`，2× 烘焙输出图集与 `glyphs.ts`（键名经 JSON 加引号，`d34_+` 等非标识符键才能通过 tsc）。

## 验证

- `npm.cmd run typecheck` 通过。
- `npm.cmd test` **69 项通过**，其中 `tests/cloud-village.test.cjs` 11 项：六阶区间与模块总高、判定分级边界、Perfect ×4 = +800、稳定度夹取、重心余量与单侧塔坍塌、菜单演示塔且释放无效、对齐释放的计分/连击/阶段推进、野蛮释放滑落清连击、暂停冻结钟摆、单侧偏移打到结算并写档、存档读写与损坏回落。
- `npm.cmd run build:target -- cloud-village`：`dist/game.bundle.js` 1,071,711 字节 / 391 模块，`dist/resources/packaged/cloud-village/ui/glyphs.png` 86,775 字节。
- `npm.cmd run test:browser -- cloud-village --device phone --device compact --hud`：**0 错误 0 告警**，HUD 巡检仅 `start` 按钮且无 issues。
- `npm.cmd run dev:web -- cloud-village` 浏览器交互联调（Playwright 点击 + 像素统计断言）：
  - 菜单 → 点击开始建造 → 左上分数区与右上稳定度区由空转有；
  - 点击释放 → 反馈弹层金色像素出现后消失（弹层 1.1s 生命周期）；
  - 连续 6 次释放 → 分数字形像素 287 → 1012 持续增长；
  - 点击暂停 → 全屏提亮、卡片底色 (251,250,246) 100% 覆盖；点继续 → 卡片消失；
  - 高频误释放耗尽稳定度 → 坍塌 → 结算卡出现（边缘条卡片底色 + 四条行分隔线，宽 310 与暂停卡 300 可区分）。
- `npm.cmd run build:list` 含 `cloud-village webgl1`。

## 待验（开发者）

- 微信开发者工具编译、模拟器首屏与触摸路径。
- 微信预览/真机：`wx.createWebAudioContext` 音效、`vibrateShort` 震动、`getStorageSync` 存档、胶囊区避让。
- 分包：目标声明 `packagedResources: cloud-village/packaged`，主包内 `dist/resources/packaged/cloud-village/ui/glyphs.png`，需在包分析中确认。

## 待办

- 特殊房屋（加固/轻盈/平衡/地标）与风力事件、Challenge 模式与关卡评级（示意图「特殊机制」区，首版按约定后补）。
- 每阶段目前 1 个模板（楼阁为双层），后续可按阶段扩模板多样性。
- 音效目前是合成单音，后续可替换为正式音频素材。
- 首页导航未接入 `showcase`，需要时由 showcase 自行装配。
