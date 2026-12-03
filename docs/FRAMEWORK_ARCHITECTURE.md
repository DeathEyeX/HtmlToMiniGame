# 微信小游戏框架架构与易用性审核

工程用 TypeScript 编写应用，以 Three 渲染 3D、PixiJS 绘制 UI，再生成微信小游戏可加载的产物。[构建与使用](ARCHITECTURE_AND_USAGE.md) · [故障与检验记录](QA.md) · [迁移与交接](PROJECT_STATUS_AND_AGENT_HANDOFF.md)

## 1. 可用性结论

本工程可作为同仓库开发微信小游戏的应用模板。新应用从自身 TypeScript 入口启动，复用平台、渲染、手势和资源能力。用 `npm.cmd run build:list` 查看当前目标，并按 [AI 业务开发工作流](AGENT_WORKFLOW.md#5-微信构建与开发者验收) 验收当次产物。

## 2. 模块划分

### 2.1 入口与所有权

| 目录 | 负责内容 |
| --- | --- |
| `src/framework/` | `startGame` 统一驱动 Canvas、Three、Pixi、手势和场景生命周期。可选 GLB／Draco 模块负责下载、缓存、校验和解码。 |
| `src/game/common/` | 多个应用实际共用的立方体、操作 HUD、位图图集、配装台、颜色匹配和模型场景。各模块按功能提供工厂或函数。 |
| `src/game/templates/` | App 按需导入的可执行模型生成、渲染与效果模板。由既有样板目标提供组合验证。 |
| `apps/` | 每个应用共同维护自己的源码与专属素材。集成首页的导航、工具栏及模型进度由 `showcase` 所有。 |
| `scripts/` | 维护构建目标，读取入口和包内素材，生成 `dist`。 |

### 2.2 当前目录

```text
scripts/wechat/project/          微信项目模板
scripts/
  targets.json                   目标、入口和素材清单
  build.cjs                      目标类型检查、ES2019 构建和产物写入
src/
  framework/
    runtime/  rendering/webgl2/  platform/{wechat,browser}/  ui/  assets/  physics/
  game/
    common/
      controls/  three/  ui/  model-viewer/  workbench/  color-match/
    templates/
      three/
        model/  render/
apps/
  <app-id>/src/                  目标入口与业务
  <app-id>/assets/               专属素材
  webcard/                       Folio 迁移工程，保留 Vite 布局
media/                           多个目标共享的素材
.build/dev/<platform>/           当前开发产物
.build/releases/<app>/<子目标>/  独立 Release 产物
```

应用可按需导入 `common`、`templates` 和 `framework`。模板依赖框架提供的通用能力。应用间不跨目录导入，共用实现不反向引用 App。代码检查覆盖运行时加载和类型导入。配装台及颜色匹配在独立入口和 `showcase` 中共用业务实现。渲染样板台按需导入本地建模和材质模板。 [App 内部目录](AGENT_WORKFLOW.md#app-内部目录) · [本地模板](templates/README.md)

### 2.3 构建入口

`scripts/targets.json` 对每个目标指定入口。本地执行 `npm.cmd run build:list` 查入口，使用 `npm.cmd run build:dev -- <目标名> --platform wechat` 刷新微信开发产物。使用 `build:release` 构建可并存的独立产物。每目标类型检查验证入口依赖及项目声明，`npm.cmd run typecheck` 执行全仓检查。 [目标与命令](ARCHITECTURE_AND_USAGE.md#1-构建目标与命令)

`viteProject` 标记由 App 自己的 Vite 配置构建的网页。双平台 App 用 `webEntry` 指定网页入口，从 `entry` 指定的微信入口启动同一套业务。`wechatCompat` 选择迁入工程使用的额外微信注入。目标解析、资源清单和微信注入由独立模块提供，构建、网页联调与报告共用。 [目标配置](../scripts/target-config.cjs) · [微信注入](../scripts/wechat-build-options.cjs) · [webcard 目录与运行验证](development/webcard.md)

`startGame` 装配标准 Three.js 与 Pixi 组合。已有渲染管线可复用 `createWechatGameScreen`、`createWebGL2Context` 和 `createGameLoop`，在框架提供的 Canvas 上驱动 App 自己的渲染阶段。Folio 通过这条路径保留 TSL 后处理与渲染器的时间节点。 [Folio 渲染接法](../apps/webcard/folio/Game/Rendering.ts)

只有目标入口可达的代码进入 bundle。模型查看和 Draco 在需要的构建中装配。延迟 `import()` 用于推迟初始化，在单文件 IIFE 中仍属于同一产物。可按需从具体功能导入公共模块，避免全量注册产生额外依赖。[esbuild Tree Shaking](https://esbuild.github.io/api/#tree-shaking)

框架采用 Rapier 3D 作为三维物理引擎。需要物理的 App 在目标配置声明 `"rapier3d": true`，并通过框架加载器初始化。微信构建为这些目标提供 WASM 分包。 [Rapier 接入和微信验收](development/framework-lab.md)

物理场景在自己的 `update(delta)` 中调用 `physics.step(delta, hooks)`。一次更新可以执行零至三次固定步。每步依次处理输入与力、推进 Rapier、消费碰撞事件和执行业务规则。步进结束后同步可见对象，随后由 `startGame` 提交 Three.js 场景和 Pixi HUD。需要平滑移动的刚体可启用姿态插值。 [固定步进和渲染接法](development/webcard.md#框架落地)

## 3. 场景切换与失败恢复

1. 标准应用通过 `startGame` 创建上屏 Canvas。框架先探测原生 WebGL2 绘制，再让 Three 与 Pixi 依次使用同一个上下文。自带管线的应用可以复用相同的屏幕及上下文，提交自己的合成步骤。微信 Canvas 和触摸由 `three-platformize` 的 `WechatGamePlatform` 接入。
2. HUD 工厂在 `navigator` 与 `performance` 兼容处理之后、Pixi 渲染器初始化之前加载。保留 `globalThis.Intl`、`globalThis.performance` 构建映射。需要注册 BitmapText 等 Pixi 扩展时，通过 HUD 加载回调引入。
3. 手势在按下时由 HUD 决定是否接管。命中的控件处理拖动、释放和取消，3D 区域的手势交给场景的自定义触摸回调或 OrbitControls。`switchScene` 负责换场景并调用旧场景的释放函数，业务拥有自己的 HUD 及退出动作。
4. 模型通过场景描述获取 URL、缓存键和版本。保留纯 JS Draco、内嵌图片、取消、失败重试、热缓存和旧场景资源清理。模型退出后，迟到回调只负责清理。

## 4. 构建和资源发布

共享素材放在 `media/`，由目标的 `assets` 声明。专属素材通过相对于 App 的 `packagedResources` 和 `runtimeResources` 声明。微信派生目录通过 `runtimeVariantFiles` 选文件。构建验证素材和类型后发布到选定目录，同目录使用发布锁，更新失败时恢复受影响的文件。验收包体时，以开发者工具的实际包分析为准。 [资源收集](../scripts/target-assets.cjs)

运行时资源默认由微信分包提供。支持远程模式的 App 使用构建注入的地址选择远程来源。既有模型查看器通过专用 GLB 加载器下载并管理版本缓存。 [运行时资源](ARCHITECTURE_AND_USAGE.md#运行时资源) · [模型普通预览](PROJECT_STATUS_AND_AGENT_HANDOFF.md#74-关闭调试的普通扫码验收)

## 5. 分阶段实施与验收

下表保留 2026-11-23 的本地验证结果和当时的待验项。后续验证见 [开发归档](development/README.md)。

| 状态 | 检查 |
| --- | --- |
| 本地通过 | 九个框架回归目标的构建、ES2019 语法、目标素材清单、渲染器隔离、严格类型检查与 22 项自动测试。 |
| 本地通过 | 软件 WebGL 下，集成首页和独立目标的配装台、颜色匹配、Pixi Sprite 和位图数字；有模型首页使用真实 GLB 验证加载、取消、失败重试和缓存退出。 |
| 微信端待复测 | 在微信工具和目标手机核对新目录构建后的交互、图集新路径、两个独立入口及模型联合构建。记录实际包文件与字节数。 |
| 发布待验收 | 配置正式 AppID 和 HTTPS 下载域名，关闭开发者调试后验证模型冷下载和热缓存。按设备记录首屏及首次入场时间。 |

## 6. 独立业务与公共模块设计

### 6.1 新应用接入验证

在隔离工程中，只保留框架、共用立方体和测试新应用的两份 TypeScript 文件，再登记一条目标映射。分别保留带语法错误的无关应用、再移除该应用，两次均出包。产物未包含未引用的公共模块和图片。桌面软件 WebGL 读取像素，确认新应用的 Three 立方体和自定义 Pixi HUD 在同一 Canvas 显示。当前流程可以作为正式业务接入的起点。[新增应用步骤](ARCHITECTURE_AND_USAGE.md#5-新增应用和素材)

### 6.2 易用性边界

- **入口可定位。** 目录名和构建目标一一对应，组合版本在同一应用目录，命令输出显示实际入口与素材。
- **复用可验证。** 多目标引用才提到 `common`。例如首页的工具栏只随 `showcase`，轻量目标的依赖图排除了模型 HUD 和 GLB／Draco。
- **渲染 API 的使用门槛。** 新场景实现相机、控制器、逐帧更新和释放，HUD 处理命中与手势。已有两个可直接照用的独立应用，较复杂 UI 仍需常规 Pixi 调试与微信端验证。
- **资源需要声明。** 目标通过 `assets`、`packagedResources` 和 `runtimeResources` 明确其素材范围。 [AI 业务开发工作流](AGENT_WORKFLOW.md#3-声明主包和运行资源)
- **发布准备。** 在正式项目中换 AppID、接入合法 HTTPS 域名并完成实测后，才能形成该项目的发布验收记录。

### 6.3 开发目标选择建议

下一步可增加交互式开发菜单。从 `scripts/targets.json` 读取目标，按业务和诊断分组显示可读名称，选择后调用相应平台的开发构建，并显示实际入口及产物。自动化和正式发布通过 `build:release` 传入确认的目标名和平台。应用内的多场景切换由该应用自己的导航提供。

命令 `build:list` 显示目标、固定的 WebGL2 渲染器和入口。目标配置中已有的 `renderer` 或 `webgl2` 字段可直接删除。 [入口与渲染配置](ARCHITECTURE_AND_USAGE.md#11-入口与渲染配置)
