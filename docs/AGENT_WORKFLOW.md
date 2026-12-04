# AI 业务开发工作流

本文件是 AI 在 PixiWechatTest 中开发业务的入口。适用于新建独立 App、修改既有 App，以及为具体业务补足共享框架能力。命令在 PixiWechatTest 工程根目录运行。

## 1. 确定开发目标

1. 读清需求，确认是新 App、已有 App 修改，还是共享框架问题。确定交付构建目标、可见交互和需要验证的异常路径。
2. 在 [开发归档](development/README.md) 按 App ID、框架模块或错误关键词查记录。核对已试过的方案、相关代码和待验项，再比对当前实现。
3. 查 [目标清单](../scripts/targets.json) 确认入口。新增、修改目标或排查目标解析时，用 `npm.cmd run build:list` 核对生效配置。涉及公共运行时或发布时，再查 [框架架构](FRAMEWORK_ARCHITECTURE.md)、[架构与使用指南](ARCHITECTURE_AND_USAGE.md) 和 [QA 记录](QA.md) 的相关章节。
4. 按入口、资源加载或场景切换等实际需要，查阅 [App 接入样例](templates/app-integration.md) 的相关片段。

已有 HTML 原型时，可先用 `migrate:html` 生成迁移报告。首帧、HUD 命中区和构建资源也可用对应的本地命令检查。 [本地工具用法](LOCAL_TOOLS.md)

参考其他项目或选择复用方案时，按需查 [开发经验目录](development/reuse.md)。把可以通用于其他目标的接口、已有公共业务，以及仅适用特定场景的生成与渲染做法记入对应条目，注明来源、适用条件和验证结果。

新场景以当轮任务书、指定参考和目标视口确定风格、尺度及交付画面。查开发归档时，先确认记录属于本轮规格还是历史基线。定好画面后，按需要从 [本地场景模板库](templates/README.md) 选择匹配的技术能力。复用时记录采用的接口、参数和验收证据。各项目的模型造型、材质色板、相机参数和简化做法放在对应的场景样例，供需求匹配时选用。

### Three.js 开发前检查

生成、修改或审查 Three.js 场景、镜头、模型、材质、灯光和粒子特效前，先读取项目内的 [Three.js 微信场景技能](../skills/threejs-wechat-scenes/SKILL.md)。新场景按技能确认验收画面、尺度参照和素材路径，再从粗模推进到正式材质。修改已有场景时从受影响的画面或性能基线开始。按任务读取对应参考，用目标视口的首屏和关键状态截图复验。

### PixiJS 开发前检查

涉及 Pixi HUD、资源、事件、渲染或性能的开发、审查和故障排查，先读取 `node_modules/pixi.js/skills/pixijs/SKILL.md`，再按技能索引打开本次涉及的 `references/` 文档。例如，修复 HUD 命中问题时读 `events.md`，排查 Three.js 与 PixiJS 共用 WebGL 上下文时读 `core-concepts.md` 及其渲染器章节。

技能随当前安装的 `pixi.js` 依赖提供。若技能文件缺失，按 `package-lock.json` 锁定的版本查阅 PixiJS 官方文档，结合可用的本地类型声明核对 API。使用示例时遵循本项目的 `startGame` 装配、共享 Canvas 和帧循环、触摸分流及资源加载约定。

## 2. 按归属装配代码

| 目录 | 归属 |
| --- | --- |
| `apps/<app-id>/src/` | App 的 TypeScript 入口、场景、镜头、HUD 和业务状态。 |
| `apps/<app-id>/assets/` | App 的专属素材。 |
| `src/game/common/` | 多个 App 实际复用的业务模块、组件和资源描述。 |
| `src/game/templates/` | 可按需导入的模型生成、材质、渲染与效果实现。通过样板 App 提供装配和验证。 |
| `src/framework/` | 微信平台适配、共享运行时、渲染、输入和资源读取等通用能力。 |

### App 内部目录

App 的 `src/` 放 `main.ts`、启动与场景切换装配，以及多个子系统共用的业务数据。以实际职责组织子目录，单文件实现可以留在所属子系统。 [渲染样板台目录](../apps/render-template-lab/)

| 目录 | 放置的代码 |
| --- | --- |
| `three/` | Three.js 场景工厂、装配和场景生命周期。相机模块变多时可建 `three/camera/`。 |
| `three/render/` | Three.js 材质、着色器、灯光、阴影、渲染档位、三维特效和后处理。 |
| `three/model/` | Three.js 模型装配、几何生成、实例摆放、空间锚点和模型相关数据。模型模块接收需要的材质，场景装配连接模型与渲染效果。 |
| `hud/` | Pixi 视图、布局、HUD 交互及其资源装配。复杂 HUD 可继续按实际职责划分子目录。 |
| `sound/` | App 的音效、音乐、触发条件和播放生命周期，可供 HUD 和场景共用。音频文件按包内或运行资源归属放入 App 的 `assets/`。 |
| `game/` | 跨渲染端的玩法、状态、判定和进度等业务逻辑。 |

新增 App 或扩展既有模块时，按职责增加实际需要的目录。结合业务改动逐步整理已有 App。只装配公共实现的 App 可以只保留入口。

**新业务走独立目标。** 在 `apps/<app-id>/src/main.ts` 调用 `startGame`，并在 `scripts/targets.json` 增加同名目标。运行该目标的产物应直接进入 App 首屏。任务需要集成首页入口时，由 `showcase` 自己装配导航。

迁入既有 Vite 游戏时，可将原工程的源码和素材布局整体放进 `apps/<app-id>/`。纯 Web 目标用 `entry` 注册 Vite 入口。双端目标的 `entry` 为微信入口，`webEntry` 为网页入口，`viteProject` 指向含 Vite 配置与锁文件的目录。已有渲染管线可复用框架的 Canvas、输入和时钟，并按需启用 `wechatCompat` 对应的微信构建注入。 [webcard 接入记录](development/webcard.md)

从成熟 Web 游戏接入微信时，先记录原版首屏和完整操作，再逐项对照宿主 API、资源解码、首帧物理和移动输入。 [微信迁移复用要点](development/reuse.md#将成熟-web-游戏接入微信小游戏)

**依赖从 App 指向共用实现。** App 可按需引用 `common`、`templates` 和 `framework`。模板可以依赖框架。禁止跨 App 导入，也禁止公共业务、模板或框架反向引用 App。优先使用现有框架接口，需要补足当前业务所需的共享能力时，再扩展框架。共享改动保留既有调用方式，并为新增行为补回归。

- 场景工厂提供 `camera` 和 `update(delta)`。相机交互可以使用 `controls` 或自定义 `touch(event)`。按需提供 `resize`、`afterRender`、`dispose` 和场景渲染设置。 [运行时接口](../src/framework/runtime/startGame.ts)
- 通过 `startGame` 的 HUD 加载回调延迟引入 Pixi 模块和扩展，保留微信兼容处理的初始化顺序。框架管理一张上屏 Canvas 和一条帧循环，同一帧先绘制 Three.js，再绘制 Pixi HUD。 [HUD 装配](../src/framework/ui/loadHud.ts)
- 触摸开始时由 HUD 或场景接管整段手势。按钮在有效释放时执行，拖动和取消由当前接管者处理。切换场景时，旧场景负责释放自己创建的资源，包括退出后才就绪的异步结果。 [微信触摸分流](../src/framework/platform/wechat/WechatPlatform.ts)
- 从 `three` 导入 3D API，通过 `three/addons/` 导入扩展。小游戏目标使用 WebGL2，框架负责验证原生绘制。按目标设备验收纹理、着色器和共享上下文行为。 [渲染配置](ARCHITECTURE_AND_USAGE.md#11-入口与渲染配置)

### 代码注释

- Agent 新增或修改代码时，为代码本身看不出的业务规则、平台限制、初始化顺序和资源生命周期补上必要注释。把原因写在相关代码旁，例如「场景可能在模型加载完成前退出，未挂载的模型要在这里释放」。
- 修改 Three.js 场景或模型时，重点核对坐标系和相机约束、影响构图或交互的关键参数、绘制顺序、资源共享和释放。把相关设计原因写在定义或实现旁。例如，剖面房间保留两面固定墙，镜头因此只在开放侧转动。
- 注释沿用模块现有语言和业务术语。能从命名看懂的逻辑直接读代码，去掉逐行转述、模板套话和没有依据的评价。修改逻辑时同步更新受影响的注释。

## 3. 声明主包和运行资源

App 专属素材放在同一 App 的 `assets/`。以 `./` 开头的资源目录相对于 App 根目录。共享文件由实际用到它的目标分别声明。构建保留素材目录内相对路径，GLB 与它引用的外部贴图和缓冲区一起组织。

| 目标字段 | 典型内容 | 构建和读取方式 |
| --- | --- | --- |
| `assets` | 单文件素材，如共用 HUD 图集 | 路径相对于 `media/`，原相对路径复制到 `dist/resources/`。 |
| `packagedResources` | `./assets/packaged` 内的启动图标、字形和 HUD | 复制到 `dist/resources/packaged/<目标名>/`，由主包直接提供。 |
| `runtimeResources` | `./assets/runtime` 内的场景模型、贴图和环境资源 | 默认复制到 `dist/resources/<目标名>/` 并登记为微信分包。传 `--runtime-url` 时省略该分包。可用 `runtimeFiles` 选择文件。 |
| `runtimeVariants` | `./assets/wechat` 内的微信派生文件 | `runtimeVariantFiles` 声明相对文件路径，构建将选择的文件复制到运行时资源分包。 |

新 App 通过 [共享资源加载器](../src/framework/assets/createResourceLoader.ts) 的 `loadImage(relativePath)` 和 `readBinary(relativePath)` 读取资源。框架负责分包挂载和远程下载，App 负责把资源交给 Three.js 或 PixiJS、显示加载状态，以及选择失败提示、重试或降级。解析带外部缓冲区的 glTF 时，通过 `createRuntimeGLTFLoader` 将缓冲区 URI 交给同一资源来源读取。远程资源服务保持运行目录结构，可以通过版本目录区分内容。 [运行时资源配置](ARCHITECTURE_AND_USAGE.md#运行时资源) · [模型加载示例](../apps/ocean-shelter/src/three/assets.ts)

支持远程模式的 App 要读取 `GAME_RUNTIME_ASSET_URL`。有地址时向加载器传入 `{ kind: 'remote', baseUrl }`，默认构建使用 `{ kind: 'subpackage', name, root }`，其中 `name` 是目标名，`root` 是 `dist/resources/<目标名>/`。主包素材继续使用自己的 `package` 来源。 [海上避难所场景资源](../apps/ocean-shelter/src/three/assets.ts) · [HUD 主包资源](../apps/ocean-shelter/src/hud/assets.ts)

微信产物目录内的 `dist/` 和 `game.json` 随目标生成。修改资源归属时，同时核对源路径、目标声明和 App 中的读取路径。

## 4. 本地网页联调

在仓库根目录运行以下命令。把 `nohara-house` 换成任务对应的目标。`web (Vite)` 目标使用该 App 的 Vite 配置和原网页运行时，发布产物由 `build:release -- <目标名> --platform web` 输出。

~~~powershell
npm.cmd run dev:web -- nohara-house
~~~

1. 打开终端打印的本地地址。浏览器直接进入该 App 的首屏，与微信共用目标入口、WebGL2 初始化和素材声明。可以用浏览器开发者工具调节视口，查看控制台、网络请求和 TypeScript 源码。
2. 在浏览器检查首屏、3D 场景、HUD、窗口尺寸变化和点击、拖动等交互。比如用 `nohara-house` 检查切房和拖动相机，用 `ocean-shelter` 在网络面板检查 GLB、外部贴图、HDR 和 HUD 图集。浏览器以当前视口模拟安全区，双指手势可在支持触摸的浏览器环境中联调。
3. 保存已纳入构建的源码或已有素材后，esbuild 重建并刷新页面，App 从首屏重新开始。新增、删除或重命名素材，或者修改 `scripts/targets.json` 后，重启命令以重新读取目标配置和素材列表。可在不同终端同时启动多个目标，各终端打印各自的端口。按 `Ctrl+C` 停止当前预览。

网页开发服务器只监听本机，构建结果保存在各进程内存中。网页中的 `/dist/resources/` 对应所选目标的素材 URL。需要写盘的开发产物使用 `build:dev -- <目标名> --platform web`，刷新 `.build/dev/web/`。

小游戏目标的网页联调和微信构建共用 App 入口、Three.js 场景、Pixi HUD 和业务逻辑。新增平台能力时，在框架中维护相应的平台适配，并按各端实际支持的行为验收。

本地资源通过 HTTP 读取，分包资源在浏览器中直接从所选目标的运行资源目录读取。`model-viewer`、`showcase-model` 和 `webgl2-model` 优先使用同级 `WechatAssetServer/model.glb`。文件缺失时，使用原模型 URL，该服务需允许浏览器跨源读取。微信原生手势、分包挂载、`--runtime-url` 下载链路、平台生命周期和真机表现按下一节验收。

## 5. 微信构建与开发者验收

### 验证范围与时机

| 改动范围 | 开发中优先验证 |
| --- | --- |
| 单个 App 的构图、材质、灯光、UI 样式或素材外观 | 用当前 App 的网页热更新查看受影响画面，在相关机位、视口或交互状态复验。需要记录证据时，再用该目标的浏览器检查截图。 |
| 单个 App 的逻辑、入口或资源加载 | 跑相关测试文件或复现场景。需要确认打包或平台差异时，再构建受影响的目标和平台。 |
| 共享运行时、框架、依赖、构建配置或脚本 | 先跑对应的测试文件和有代表性的受影响目标。影响跨目标且边界难以确认时，可提前跑全仓检查。 |
| 仅改文档或 Agent 指引 | 核对实际改动、引用路径及链接。按文档涉及的范围验证。 |

开发过程中合并一组改动后再做相应检查。单 App 反复微调时使用一次持续运行的网页预览。可用 `node --test tests/nohara-house.test.cjs` 这类命令运行相关测试文件。普通小游戏目标构建会检查该入口及其依赖的类型，网页热更新主要验证运行和效果。

**代码或素材交付收尾时**，在最终候选改动上各运行一次目标构建、全仓类型检查和全仓自动回归。按实际交付的 App、平台和资源模式构建。把示例中的 `ocean-shelter` 换成本次目标。

~~~powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build:dev -- ocean-shelter --wechat
~~~

已通过的检查在其输入未变化时可复用。补截图或归档沿用当前结果；小范围修正后，先重跑受影响的检查，再按影响范围补齐最终验证。失败时保留日志，定位到具体用例或目标，先做最小复现，再决定是否复跑全仓。测试与产物构建若会写入相同目录，分开执行。

### 微信开发产物与交接

开发微信构建刷新固定目录 `.build/dev/wechat/`，开发者工具以小游戏模式导入该目录。切换目标后在同一个项目中重新编译，重建会保留工具的 `project.private.config.json`。多 Agent 共用工作区时，同一平台由一个 Agent 负责开发构建和交接。交付多个 App 或比较资源模式时，使用 `build:release` 生成独立目录。 [独立产物说明](LOCAL_TOOLS.md#独立发布产物)

1. **核对产物。** 查看构建日志中的入口、渲染器和打包素材。涉及资源分包或远程模式时，对照该产物内的 `dist/resources/` 和 `game.json`。验证其他开发目标后，可按本次交付目标恢复该平台的开发目录。
2. **交接微信端验收。** AI 提供构建目标、首屏和关键触摸路径，开发者在微信开发者工具编译并验证。涉及场景切换时检查退出和重进。涉及资源时检查实际读取路径与加载失败处理。新增或修改远程模式时，分别构建默认分包与 `--runtime-url` 模式，确认远程产物已移除运行资源分包。开发者检查两种模式的主包 HUD，并各验证至少一个运行资源的实际加载。
3. **记录平台差异。** AI 记录本地构建与浏览器验证结果，模拟器、微信预览和真机按开发者提供的结果更新，否则标为待验。远程真机验收按 [资源联调说明](ARCHITECTURE_AND_USAGE.md#33-真机预览与日志定位) 验证已登记的 HTTPS 下载域名与冷启动。
4. **定位预览文件错误。** 出现旧路径的 `ENOENT` 时，先比对当前目标清单、产物和微信工具打包配置，并检查项目文件列表缓存。以实际预览结果确认打包修复。 [旧素材故障记录](development/wechat-preview-enoent.md)

本地编译用于开发验收。生成微信预览码会向微信发送当前游戏包。执行预览、上传、发布或部署远程素材前应获得用户明确授权。

## 6. 归档与交付

交付前把业务变更、框架接口、资源、构建、开发流程改动和故障修复记入 [开发归档](development/README.md#如何补充记录)。对应主题已有记录时补充证据和结果，新增主题时同步更新索引。

交付时记录以下内容，便于下一个开发者或 AI 接手。

- 交付的 App、入口、构建命令和首屏。
- 主要业务改动，以及涉及的共享接口和受影响目标。
- 主包素材和运行时素材的来源，远程模式还应记录资源版本或 URL 类型。
- 已运行的网页联调、自动验证和微信验收及各自结果，以及待验证项和当前留在工作区的微信构建目标及资源模式。
