# 开发归档

按 App、框架模块或报错关键词找对应记录。记录包含当时的改动、定位依据和验证范围。开发约束与执行步骤见 [AI 业务开发工作流](../AGENT_WORKFLOW.md)。

按技术选择已有做法，或记录外部项目中值得复用的经验，见 [开发经验目录](reuse.md)。

| 查找内容 | 记录 |
| --- | --- |
| 框架报表、路线计划、阶段验收、测试项目截图 | [HtmlToMiniGame 框架研发报表](../framework-report/index.html) · 2026-12-03 快照 |
| `paperwing-post`、纸翼航邮、流程图、选关、选牌、蓄力、弹射、掠水、远航投递、纸艺水面、机型收藏、进关过渡、HUD 文字缺失、潮汐邮差赛 | [游戏流程与节点验收](paperwing-flow.md) · [玩法与开发计划](paperwing-post.md) · [参考机制和原创扩展](paperwing-reference-study.md) · [微信 HUD 位图字形](paperwing-post.md#微信-hud-位图字形-2026-12-04) |
| `mistport`、雾港轶闻、2D/3D 混合、守夜人、满条行动制、单人切片 | [雾港轶闻守夜人](mistport.md) |
| `ocean-shelter`、独立入口、船体剖面、舱室、HUD | [海上避难所](ocean-shelter.md) |
| `drift-era`、像素风海上庇护所、多层通行、联络任务 | [漂流纪元](drift-era.md) |
| `tidal-harbor`、滑动环绕、卡通像素材质、水线遗迹、海底城区 | [潮汐浮城](tidal-harbor.md) |
| `saltwind-haven`、模块化浮台、动态海面、七个功能区、净屏取景 | [盐风庇护所](saltwind-haven.md) |
| `mad-water-haven`、疯狂水世界、三层住宅、水下避难所、潜水镜头、区域聚焦 | [疯狂水世界风海上庇护所](mad-water-haven.md) |
| `nohara-house`、野原家、卡通房屋、房间切换、拖动旋转、小新模型、中文图集 | [野原家的小屋](nohara-house.md) |
| `cyber-beast`、霓虹异骸、裂隙猎犬、低模、原地踏步、旋转展台 | [赛博生物展厅](cyber-beast.md) |
| `war-outpost`、前线前哨站、HTML 原型、视角预设、程序贴图 | [前线前哨站](war-outpost.md) |
| `sky-village`、云端筑村、堆叠小屋、钟摆吊装、重心坍塌、平台补建 | [云端筑村](sky-village.md) |
| `cloud-village`、云端筑村重建、六阶进化、摆动预判、稳定度十格、重心余量坍塌 | [云端筑村重建版](cloud-village.md) |
| `comic-town`、Palm Junction、美漫小镇、范围与复杂度分档 | [Palm Junction 场景试跑](comic-town.md) |
| `pocket-planet`、微缩星城、球面城市、地平线、跨湾桥、生成对照 | [微缩星城](pocket-planet.md) |
| `quark-test`、`three.quarks`、粒子批处理、软粒子、粒子生命周期 | [粒子实验室](quark-test.md) |
| `framework-lab`、多米诺、Rapier 3D、`WXWebAssembly`、固定步长、静态合批、实例化、`detached ArrayBuffer` | [多米诺实验台](framework-lab.md) · [微信 WASM 扩容故障](framework-lab.md#微信-wasm-扩容故障) |
| `render-template-lab`、河湾观测站、树叶、草地、水面、风、HDR、世界文字、GLB、本地代码模板、App 子目录 | [渲染样板台](render-template-lab.md) · [上游系统适配](render-template-lab.md#上游系统的框架适配) · [本地代码模板与 App 目录](render-template-lab.md#本地代码模板与-app-目录) |
| `wandering-castle`、山河漫游、移动城堡、六足步态、河谷构图、美术规格 | [山河漫游·移动城堡](wandering-castle.md) |
| `wandering-castle-regen`、同任务书重生成、移动城堡对照 | [山河漫游·移动城堡对照版](wandering-castle-regen.md) |
| 移动城堡第三版、巨型移动聚落、生活分区、手绘渲染 | [大型移动城堡任务书](wandering-castle-v3.md) |
| `folio-2025`、Bruno Simon、Rapier 选型、场景生成、按需复用 | [开发经验目录](reuse.md) · [物理选型](framework-lab.md#物理引擎选型) |
| `webcard`、Folio 2025 原工程、Vite、微信适配、WASM 首帧、移动控制 | [原工程迁移与故障记录](webcard.md) · [微信迁移复用要点](reuse.md#将成熟-web-游戏接入微信小游戏) |
| `startGame`、`touchcancel`、OrbitControls、阴影、渲染钩子、触摸回调缺少 `type` | [共享场景运行时](framework.md#共享场景运行时) · [触摸事件类型兼容](framework.md#触摸事件类型兼容) |
| `HUD render failed`、`CanvasRenderingContext2D`、Pixi Text、字距检测 | [微信 HUD 文字兼容](framework.md#微信-hud-文字兼容) |
| 根 `apps/`、专属素材、微信构建模块、全目标目录迁移 | [应用目录与构建职责](framework.md#应用目录与构建职责) |
| Three.js r187、`three-platformize`、WebGL2、`WeakRef`、外部 GLB 缓冲区 | [Three.js r187 升级](framework.md#threejs-r187-升级) |
| `packagedResources`、`runtimeResources`、`--runtime-url`、GLB 外部贴图 | [主包与运行时资源](framework.md#主包与运行时资源) |
| `dev:web`、浏览器联调、网页和微信构建隔离 | [单 App 网页联调](framework.md#单-app-网页联调) |
| `migrate:html`、`test:browser`、HUD 命中区、`build:report` | [本地迁移与验收工具](framework.md#本地迁移与验收工具) |
| `build:dev`、`build:release`、平台目录、旧命令迁移、静态站点子目录 | [开发构建与 Release 分流](framework.md#开发构建与-release-分流) · [旧微信构建命令迁移](framework.md#旧微信构建命令迁移) · [独立发布产物](framework.md#独立发布产物) |
| `AGENTS.md`、代码注释、App 目录、多 Agent、构建产物覆盖、历史基线 | [Agent 工作流审核](framework.md#agent-工作流审核) |
| 验证范围、单目标检查、全仓回归、类型检查、重复检查 | [按改动范围安排验证](framework.md#按改动范围安排验证) |
| `pixijs` 技能、`SKILL.md`、Pixi HUD 开发前检查 | [PixiJS 官方技能](framework.md#pixijs-官方技能) |
| `threejs-wechat-scenes`、`SKILL.md`、Three.js 开发前检查、截图对照 | [Three.js 微信场景技能](framework.md#threejs-微信场景技能) |
| 预览 `ENOENT`、`dist/media/pixi-ui-probe.png`、旧图集、模拟器获取已忽略的 App 源文件 | [微信预览读取旧素材](wechat-preview-enoent.md) · [App 源文件忽略提示](wechat-preview-enoent.md#模拟器尝试读取已忽略的-app-源文件) |
| 既有模型查看器、Draco、Pixi 初始化、触摸故障和验收基线 | [QA 记录](../QA.md) · [模型与首版交接](../PROJECT_STATUS_AND_AGENT_HANDOFF.md) |

也可直接搜索 App ID、文件名或原始错误片段。

~~~powershell
rg -n 'ocean-shelter|ENOENT|runtimeResources' docs/development docs/QA.md
~~~

## 如何补充记录

交付业务功能，修改共享接口、资源、构建或开发流程，以及完成可复用的故障修复时，更新对应主题。复发或复验时，在已有记录补上新证据和结果。新增主题时，在上表添加入口和可搜索的关键词。

| 字段 | 要记录的内容 |
| --- | --- |
| 范围 | 日期、App 或目标、受影响模块。已有提交时可附提交号。 |
| 背景 | 需求或报错、触发条件、已证实的原因。推断注明推断。 |
| 改动 | 采用的方案、源码或配置入口、后续修改时要保留的约定。 |
| 验证 | 实际执行的命令、构建模式、模拟器或真机环境及结果。按记录发生时的版本注明待验项。 |

日志保留有助于复现的报错和环境信息，省略账号标识、凭据和预览码。
