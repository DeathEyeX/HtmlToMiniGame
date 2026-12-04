# PixiWechatTest AI 开发约定

## 第一步是阅读工作流

进入本项目后，先完整阅读 [AI 业务开发工作流](docs/AGENT_WORKFLOW.md)，再修改代码、添加素材或运行构建。工作流给出独立 App 的接入步骤、框架改动边界和验收要求。

改动前按 App、模块或报错查询 [开发归档](docs/development/README.md)。交付功能、框架或构建变更和故障修复时，更新对应记录。

开发或审查 Three.js 场景时，按 [Three.js 开发前检查](docs/AGENT_WORKFLOW.md#threejs-开发前检查) 读取项目技能。

编写、审查或排查 PixiJS 代码前，按 [PixiJS 开发前检查](docs/AGENT_WORKFLOW.md#pixijs-开发前检查) 读取项目依赖随附的官方技能和相关参考文档。

## 项目约束

- 「新 App」「新 app」「新业务模块」都表示创建独立构建目标。用户只需描述业务需求。未指定 App ID 时按业务命名，在 `apps/<app-id>/src/main.ts` 提供入口，在 `scripts/targets.json` 登记同名目标，并在交付时注明。按任务范围决定是否接入 `showcase`。
- App 专属 Pixi HUD 和 Three.js 场景分别放在 `hud/` 和 `three/`。Three.js 的渲染与建模代码按职责放在 `three/render/` 和 `three/model/`，App 音频逻辑按需放在 `sound/`。子目录按 [App 内部目录](docs/AGENT_WORKFLOW.md#app-内部目录) 建立。
- Agent 新增或修改代码时，为源码里看不出的业务规则、平台限制和资源生命周期补必要注释。沿用项目措辞，说明具体原因，删掉复述代码的注释和模板套话。
- 应用之间禁止跨目录导入。实际共用的业务进入 `src/game/common/`，微信平台、渲染、输入和资源加载能力归 `src/framework/`。框架与业务的依赖方向见工作流。
- 通过 `startGame` 装配场景与 HUD，复用框架管理的 Canvas、WebGL 上下文、帧循环和输入分流。
- App 专属素材放在 `apps/<app-id>/assets/`，按 `packaged/` 和 `runtime/` 声明来源。共享素材放在 `media/`。开发产物按平台进入 `.build/dev/`，Release 按 App 和发布子目标进入 `.build/releases/`。
- App 首屏、场景和 HUD 交互按工作流使用 `npm.cmd run dev:web -- <app-id>` 在浏览器联调。AI 交付 `build:dev -- <app-id> --platform wechat` 产物，微信开发者工具内的验收由开发者负责。
- 开发中按改动范围做最小验证。代码或素材稳定后，在交付前集中核对目标构建、全仓类型检查及自动回归。检查的触发条件、结果复用和失败处理按 [验证范围与时机](docs/AGENT_WORKFLOW.md#验证范围与时机) 执行。交付时记录当前构建目标、模拟器的待验路径，以及开发者已提供的模拟器、预览和真机结果。
