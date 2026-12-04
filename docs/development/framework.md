# 共享框架开发记录

## 开发构建与 Release 分流

开发者验证 webcard 的独立微信包没有仓库根项目的源码获取提示。构建统一在 `.build/` 内写盘。开发产物按平台刷新 `.build/dev/web/` 和 `.build/dev/wechat/`，Release 以构建目标和发布子目标为目录，Web、微信本地分包和微信远程模式可并存。Web Vite 与 esbuild 共用同一个 Web 输出约定。 [复验记录](wechat-preview-enoent.md#模拟器尝试读取已忽略的-app-源文件) · [构建命令](../LOCAL_TOOLS.md#独立发布产物)

微信项目从 `scripts/wechat/project/` 生成，资源报告复用同一份产物清单。发布器按输出目录加锁并复用逐文件替换与回滚，切换目标清理上个目标的生成文件，保留微信工具的本地私有设置。原根目录微信入口、生成配置和旧 `dist/` 已清理，原私有设置已迁入 `.build/dev/wechat/`。 [构建入口](../../scripts/build-platform.cjs) · [输出管理](../../scripts/release-output.cjs)

构建回归覆盖 Web 与微信开发目录切换、两个开发平台互不覆盖、三种 Release 并存、私有设置保留与失败回滚。类型检查通过。全仓默认并发测试中，HTML 脚手架测试遇到 Windows 重命名 `EPERM`，以 `node --test --test-concurrency=2 tests/*.test.cjs` 复跑后 122 项通过、2 项既有跳过。实际构建验证了 webcard 的 Web 开发和双端 Release，并将微信开发目录从 webcard 切回 `mad-water-haven`。已生成海上避难所的远程构建用于核对分包，HTTPS 下载仍需部署后验收。微信开发者工具固定导入 `.build/dev/wechat/`，检查首屏、触摸操作与切换目标后重新编译。

### 旧微信构建命令迁移

脚本、HTML 迁移测试、产物回归和开发文档统一使用 `build:dev` 与 `build:release`，移除旧微信命令及隔离开关。`build:list` 由平台入口列出目标，继续显示渲染器及双端入口。 [命令迁移说明](../LOCAL_TOOLS.md#独立发布产物)

类型检查通过，全仓回归 122 项通过、2 项既有跳过。实际生成了 `mad-water-haven` 微信开发包、webcard Web 开发包及其双端 Release。仓库根目录无构建产物。Vite 提示的 22 处字体与 UI 相对路径在两套 Web 产物中均有对应文件。微信模拟器和真机本轮未复测。

### 平台参数简写

开发构建与 Release 均可用 `--wechat` 和 `--web` 选择平台，原 `--platform` 写法继续适用。混用多种平台参数会在写入产物前报错。`--runtime-url` 仍用于微信构建。 [构建示例](../LOCAL_TOOLS.md#独立发布产物)

使用简写实际构建了 `pocket-planet` 微信开发包和 Web Release，核对了微信模型分包及 Web 入口。类型检查和构建回归通过。全仓回归 122 项通过、2 项既有跳过，HTML 脚手架用例在目录重命名时复现 Windows `EPERM`。微信模拟器与真机待验。

## 应用目录与构建职责

现有 24 个 App 目录迁入根 `apps/`。标准 App 把代码放在自己的 `src/`，专属素材放在同级 `assets/`。webcard 将 Vite 工程整体放入 `apps/webcard/`，保留 `sources/`、`static/` 与 `folio/` 的相对关系。未登记构建的 `cyber-beast` 同步归档。根 `src/` 提供框架、共享业务与模板，`media/` 提供共享素材。HTML 迁移工具按同一布局生成新 App。 [工作流](../AGENT_WORKFLOW.md) · [目标清单](../../scripts/targets.json)

微信宿主文件归 `platform/wechat/`，上下文、纹理上传兼容与深度探测归 `rendering/webgl2/`。标准场景走 `startGame`，webcard 继续复用屏幕、输入和帧循环并提交自己的渲染阶段。现有固定步进由物理场景按需调用。目标解析、资源收集和微信注入拆成独立构建模块。webcard 单独声明 `wechatCompat` 和 9 张派生资源，网页入口继续由 Vite 配置决定。开发工具的打包配置排除源 `apps/`。 [构建资源](../../scripts/target-assets.cjs) · [微信注入](../../scripts/wechat-build-options.cjs)

全仓类型检查与自动回归通过，122 项通过、2 项既有跳过。25 个登记目标均完成编译，逐项核对本地模式和三个远程模式的资源路径及 SHA-256。Edge 竖屏首帧覆盖颜色匹配、海上避难所、渲染样板台和 webcard 的微信兼容入口。webcard 的 Vite 开发和生产预览均完成模型加载，开发预览另验证入场和车辆位移。工作区默认包为 `webcard`，同目标另有 Vite 和独立微信产物。微信开发者工具及真机复验路径为开场、触摸驾驶、地图菜单与分包读取。海上避难所的远程产物用于核对生成文件，下载域名需要实际部署后复验。

## Three.js r187 升级

**范围**　2026-11-30，共享框架和全部 19 个目标。

**依据**　旧构建由 `three-platformize@1.133.3` 提供 r133。官方 `three@0.187.0` 的 WebGLRenderer 要求 WebGL2，项目已有上屏 Canvas 原生绘制探针。 [Three.js r187](https://github.com/mrdoob/three.js/releases/tag/r187)

**改动**　锁定官方 Three.js 及类型声明，与原 `WechatGamePlatform` 一起打包。原适配层提供 Canvas 和微信触摸，项目补齐新版 OrbitControls 的监听与释放，以及 GLB 加载所需的浏览器 API。各目标共用 WebGL2 启动路径和 Pixi 上下文。迁移场景的色彩空间、阴影、HDR、几何合并和 Draco 调用，HTML 迁移工具按 r187 检查 API。

**验证**　全仓类型检查通过。Edge 的 19 个目标首帧通过。手机视口核对了 `nohara-house` 的 HUD 命中与 `ocean-shelter` 的模型、贴图和 HDR。桌面 `webgl2-model` 解出 71 个网格、193,125 个顶点和 `Take 001`，Three 和 Pixi 均记录 `GL_NO_ERROR`。78 项自动回归通过 76 项，覆盖无 DOM 的 GLB 内嵌贴图、OrbitControls 释放、共享上下文和构建依赖。两项失败的 `mistport` 战斗时序用例在升级前已出现。

**微信交接**　工作区默认产物为 `cloud-village`。独立构建提供 `webgl2`、`webgl2-model` 和默认分包模式的 `ocean-shelter`。在微信开发者工具先检查原生探针、触摸与 HUD，再验证模型、贴图、动画和分包。模拟器、预览和真机本次待验。 [WebGL2 专项诊断](../ARCHITECTURE_AND_USAGE.md#36-webgl2-专项诊断)

### 弱引用兼容与外部模型缓冲区

**范围**　2026-11-30，Three.js r187 的微信运行时和 glTF 资源加载。

**依据**　模拟缺少 `WeakRef` 或 `FinalizationRegistry` 时，原生 WebGL2 绘制通过，Three 无法完成首帧。缺少浏览器 `Request` 时，r187 的 glTF 外部缓冲区加载失败。分别用旧宿主模拟和外置 `.bin` 模型复现。

**改动**　构建时为 Three 资源追踪注入原生弱引用或显式释放后备实现。后备引用会持有资源直到图形对象或渲染器调用 `dispose()`。模型解析器从相同的分包或下载源读取外部缓冲区，远程模型使用原模型 URL 解析依赖，下载取消沿用模型加载尝试的取消信号。 [渲染资源引用](../../src/framework/rendering/webgl2/threeWebGLReferences.js) · [模型缓冲区桥接](../../src/framework/assets/model/createRuntimeGLTFLoader.ts)

**验证**　全仓类型检查通过。83 项回归通过 81 项，另两项为已知的 `mistport` 战斗时序失败。Edge 在两个弱引用 API 都可用、分别缺少、同时缺少时均通过 WebGL2 首帧，几何体与纹理释放后计数回到基线。复测真实 Draco 模型、海上避难所首帧和云端筑村与盐风庇护所的点击。无浏览器 API 的测试验证分包与远程外部 `.bin`、base64 缓冲区及取消下载。

**微信交接**　默认目标为 `cloud-village`。独立产物为 `webgl2`、`webgl2-model` 和 `ocean-shelter`，海上避难所有分包和示例远程 URL 两种产物。开发者工具验收依次检查首帧、HUD 点按、模型及分包，目标设备的前后台与低版本 JS 环境待实测。

### 固定 WebGL2 启动路径

**范围**　2026-11-30，目标清单、HTML 迁移与共享 HUD 初始化。

**改动**　移除目标和迁移文件中的渲染器选择。构建清单、报告和浏览器验收仍记录 WebGL2。Three 和 Pixi 直接使用同一个经探针验证的 WebGL2 对象，HUD 初始化只接收 WebGL2。保留 `webgl2` 与 `webgl2-model` 两个诊断目标。

**验证**　全仓类型检查通过，83 项回归通过 81 项，另两项是原有的 `mistport` 战斗时序失败。19 个目标均完成内存构建，旧配置字段收到明确错误，HTML 迁移生成的目标直接登记入口和资源。Edge 复测了模拟微信环境缺少浏览器 WebGL 构造器时的共享首帧、真实 Draco 模型以及云端筑村与盐风庇护所的点击。

**交接**　工作区默认产物为 `cloud-village`，两个 WebGL2 诊断目标已生成独立微信产物。开发者工具复验云端筑村开始、暂停和继续，随后可用诊断目标核对同帧绘制和模型资源。

## 共享场景运行时

**范围**　2026-11-23，为 `ocean-shelter` 接入自定义相机和舱室阴影，源码基线可查 `d845c47`。

**改动**　`SceneSetup` 提供可选的 `controls`、`touch(event)`、`resize` 和 `afterRender`，并支持场景级物理光照与阴影配置。HUD 命中后持有整段手势。未被 HUD 接管的触摸可交给场景自定义处理，含原生 `touchcancel`。框架继续提供 OrbitControls 的平台桥。场景换入时先应用默认渲染设置，再应用场景配置。Three.js 完成绘制后调用 `afterRender`，随后绘制 Pixi HUD。 [场景运行时](../../src/framework/runtime/startGame.ts) · [触摸桥](../../src/framework/platform/wechat/WechatPlatform.ts)

**验证**　输入回归验证 HUD 的手势所有权、场景收到取消和 OrbitControls 回退。运行时回归验证场景切换及前后台共用一条帧循环。更改任何一个钩子时，参考 [输入测试](../../tests/platform-input.test.cjs) 和 [运行时测试](../../tests/runtime-startup.test.cjs)。

2026-12-04，`paperwing-post` 接入顶视正交相机。框架继续为透视相机更新宽高比，正交视口由场景的 `resize` 按自身世界范围计算。运行时回归覆盖透视与正交场景的切换、缩放和帧循环，纸翼航邮在 Edge 三种视口通过首屏检查。 [纸翼航邮双关原型](paperwing-post.md#双关原型-2026-12-04)

### 触摸事件类型兼容

**范围**　2026-11-30，微信触摸分流。`cloud-village` 在开发者工具显示「开始建造」但点击无反应，`saltwind-haven` 用作对照。

**定位**　原 `three-platformize` 把开始、移动和结束交给同一回调。微信的回调结果类型声明只包含触点列表和时间戳，网页模拟额外填入 `type`。本地移除该字段后，稳定复现云端筑村首屏可见但无法开始，控制台无错误。

**改动**　共享触摸桥在缺少 `type` 时按触点标识的加入、移动和离开恢复事件阶段，显式的取消事件仍由取消回调传递。 [微信触摸桥](../../src/framework/platform/wechat/WechatPlatform.ts)

**验证**　全仓类型检查通过，79 项回归通过 77 项，另两项是已知的 `mistport` 战斗时序失败。Edge 在有和无 `type` 两种回调下均验证了云端筑村开始、暂停、继续，以及盐风庇护所净屏和恢复。工作区默认构建为 `cloud-village`，`saltwind-haven` 独立包位于 `.build/releases/saltwind-haven/wechat/`。开发者已确认微信开发者工具可点击云端筑村的「开始建造」。

### 微信 HUD 文字兼容

2026-12-04，纸翼航邮在微信开发者工具 Windows 模拟器、基础库 3.18.1 的 HUD 首帧出现 `CanvasRenderingContext2D is not defined`。堆栈显示 Pixi `CanvasTextMetrics` 在测量文字时，调用默认浏览器适配器探测字距属性。原共享适配器已接管 Canvas 的创建，文字检测仍依赖浏览器的全局构造器。普通浏览器具备该全局对象，先前的首屏检查没有覆盖这一差异。 [Pixi HUD 适配](../../src/framework/ui/PixiHud.ts)

共享 HUD 适配器在构造器缺失时从微信 Canvas 获取实际 2D 上下文，供 Pixi 检测字距。浏览器有原生构造器时继续使用原生实现。浏览器冒烟检查在加载测试页前移除该全局构造器，等待 HUD 真正绘制首帧。 [浏览器回归](../../scripts/browser-check.cjs)

Edge 移除 Canvas 2D 全局构造器后，旧纸翼航邮包复现同一字距检测堆栈，新微信包成功绘制 Pixi 首帧。纸翼航邮三种视口和同样使用 Pixi Text 的 `mistport` 手机视口冒烟检查通过。类型检查通过，全仓自动回归 128 项通过、2 项跳过。 [纸翼航邮微信复验](paperwing-post.md#微信-hud-首帧修复-2026-12-04)

## 主包与运行时资源

**范围**　2026-11-24，`packagedResources`、`runtimeResources`、`--runtime-url` 与 `createResourceLoader`，源码基线可查 `d845c47`。

**改动**　构建按目标递归收集目录，保留素材相对路径。主包资源输出到 `dist/resources/packaged/<目标名>/`。默认运行资源输出到 `dist/resources/<目标名>/`，同时更新 `game.json` 的分包声明。远程构建省略分包，App 读取注入的 `GAME_RUNTIME_ASSET_URL` 选择远程来源。框架合并重复挂载与下载请求，并复用本次会话内有效的临时路径。App 负责解码后的 Three.js／Pixi 对象和失败后的界面。 [构建实现](../../scripts/build.cjs) · [共享加载器](../../src/framework/assets/createResourceLoader.ts) · [配置说明](../ARCHITECTURE_AND_USAGE.md#运行时资源)

**验证**　当时全仓类型检查和 26 项测试通过。默认分包及本机 HTTP 下载路径经微信模拟器验证，公网 HTTPS 真机链路待验。改资源加载时，复测同一资源的并发请求、分包挂载失败后重试、非 200 和临时文件失效。改打包时，复测目标隔离、远程模式的主包文件和切回默认目标后的分包声明。 [加载器测试](../../tests/resource-loader.test.cjs) · [构建测试](../../tests/build-targets.test.cjs)

## 单 App 网页联调

**范围**　2026-11-24，`npm.cmd run dev:web -- <目标名>`。适用于单 App 首屏、Three.js 场景、Pixi HUD、指针输入和本地素材联调。 [开发工作流](../AGENT_WORKFLOW.md#4-本地网页联调)

**改动**　网页构建复用微信目标的入口、渲染器和素材清单。esbuild 在本机端口提供内存产物和刷新事件。浏览器入口先安装 Canvas、指针和资源的兼容层，再启动目标 App。旧模型示例复用 GLTF 与 Draco 解析，通过浏览器 HTTP 读取模型。当时的微信构建写入仓库根目录的 `dist/` 并同步 `game.json`。 [网页命令](../../scripts/dev-web.cjs) · [浏览器兼容层](../../src/framework/platform/browser/installBrowserWx.ts)

**验证**　11 个目标均能生成网页产物。全仓类型检查和 29 项自动测试通过。无头 Edge 验证 `nohara-house` 切房、拖动和调整视口，`ocean-shelter` 的 GLB、外部贴图、HDR 和 HUD，以及 `model-viewer` 的 WebGL2 和 Draco 模型。在临时工程验证了已有素材修改会触发网页刷新事件，并完成 `nohara-house` 和 `ocean-shelter` 的微信构建，其中 `ocean-shelter` 构建时网页服务同时运行。本工程原有 `dist/`、`game.json` 的文件清单与 SHA-256 一致，当前微信产物为 `nohara-house`。微信模拟器及真机未在本次复测。 [网页构建回归](../../tests/web-preview.test.cjs)

## Agent 工作流审核

**范围**　2026-11-24，审核新 App 接入、共享工作区联调与开发归档。

**依据**　从项目父目录启动时，子目录的项目指令不在 Codex 的启动查找路径内。内存构建验证了入口即使未读取 `GAME_RUNTIME_ASSET_URL`，也可以成功构建并省略本地分包。同一工作区的每次目标构建会更新同一份微信工具产物。

**改动**　在父工作区添加只指向本工程的指引，并在项目 README 给出推荐的启动目录。工作流增加 App 资源模式切换、双模式验收和并行联调的构建分工。九个目标及 22 项测试保留为历史快照，当前清单从构建命令查询。 [项目入口](../../README.md) · [开发工作流](../AGENT_WORKFLOW.md) · [构建快照](../ARCHITECTURE_AND_USAGE.md#13-2026-11-23-构建快照)

**验证**　父目录和项目内两份指引都链接到同一工作流。106 个本地链接及锚点通过检查。`npm.cmd run build:list` 列出 10 个目标，`npm.cmd run typecheck` 和 `npm.cmd test` 通过，共 26 项自动测试。本次为文档更新，微信端验证沿用对应功能记录。

### 按改动范围安排验证

**范围**　2026-12-04，Agent 开发中验证与交付检查。单 App 的渲染微调曾在调试期间提前执行全仓回归，交付前又发生重复执行。

**改动**　开发中优先使用当前目标的热更新、受影响画面或相关测试。共享改动按实际影响扩大验证。代码或素材稳定后在交付前集中执行全仓类型检查、全仓回归及目标构建。同输入的结果可复用，检查失败先定位具体用例。文档和 Agent 指引变更按文档范围验证。 [验证范围与时机](../AGENT_WORKFLOW.md#验证范围与时机) · [项目指引](../../AGENTS.md)

**验证**　核对两份指引的触发条件及相互链接，检查 Markdown 差异。该次交付为开发流程文档。

### PixiJS 官方技能

**范围**　2026-11-30，PixiJS 开发、审查和故障排查流程。

**依据**　项目安装的 `pixi.js` 8.23.0 随包提供 `node_modules/pixi.js/skills/pixijs/SKILL.md` 及其参考文档。原工作流没有要求 Agent 在处理 PixiJS 任务时读取它们。

**改动**　在项目指引和工作流加入读取步骤。按任务查官方技能索引和相关参考文档，使用示例时遵循项目的渲染、输入和资源约定。 [项目指引](../../AGENTS.md) · [PixiJS 开发前检查](../AGENT_WORKFLOW.md#pixijs-开发前检查)

**验证**　核对本地技能、事件与渲染器参考文档和新增链接。此次只更新开发文档。

### Three.js 微信场景技能

**生成流程修订（2026-12-03）**　移动城堡两次生成沿用了同一套小屋尺度与木质细节。源码核对显示对照版从共享模板导入带状河面几何，模型、地表造型、灯光和色板由 App 自己实现。通用工作流原先引导开发者先找相近旧 App，再优先采用模板。现改为先确定本轮画面、尺度和素材路径，再按接口兼容性选技术能力。原接入参考与特化的视觉样例归入模板区。 [工作流](../AGENT_WORKFLOW.md#1-确定开发目标) · [接入样例](../templates/app-integration.md) · [场景样例](../templates/scene-recipes.md) · [大型移动城堡任务书](wandering-castle-v3.md)

**范围**　2026-11-30，Three.js 场景生成、修改和审查。

**改动**　从 `AGENTS.md` 进入工作流后，Three.js 任务先读项目技能，再按任务选择构图与截图或 WebGL2 参考。把镜头、主体和关键操作转成截图验收条件。API 以项目锁定版本与本地声明为准，外部技能提供按需参考。

**验证**　技能通过 `quick_validate.py`。Palm Junction 完成三档累计扩展及截图复验，覆盖从构图到截图反馈的一轮修改。 [技能](../../skills/threejs-wechat-scenes/SKILL.md) · [工作流](../AGENT_WORKFLOW.md#threejs-开发前检查) · [试跑](comic-town.md)

**借鉴范围**　从外部项目提取需求拆解、粗模预览、问题定位、改后复验和绘制成本测量的方法。每个任务按自己的需求确定风格、镜头和验收目标。Palm Junction 用来验证这套过程，车站对照中技能组少修订一轮。 [车站街区对照](comic-town.md#车站街区对照)

**迁移验证**　海上避难所的竖屏厨房对照覆盖现有 GLB、外部贴图和 HUD。同一验收条件下两组首轮达标，未观测到返工差异。技能参考补充了相机稳定后测量主体投影、边距与实际遮挡的方法。 [竖屏厨房取景对照](ocean-shelter.md#竖屏厨房取景对照)

**复杂场景验证**　微缩星城使用同一场景简报、资源、镜头和验收脚本对照两份独立实现。两份首稿均可操作，各用一轮截图反馈改进画面。试跑让球面近景的镜头朝上、道路衔接和桥下空间成为可复验的画面条件。 [微缩星城生成对照](pocket-planet.md#生成对照)

**本轮收尾（2026-11-30）**　开发者确认已完成本轮场景的微信真机实测。生成优化按场景验收结果、截图反馈后的修改轮数及适用的渲染指标评估。三组专项对照已完成，后续随新增场景和实际问题复用工作流。

**生成流补充（2026-12-03）**　从 `mad-water-haven` 的独立模块、空间锚点和局部动画中提炼通用做法，写入场景技能的默认生成顺序。铁路检修站用相同功能范围与渲染条件试跑简述直出和加约束两版，加约束版的入口路线、柱梁与设备支撑更易辨认。同一桌面视口下，绘制调用由 111 次降到 101 次，三角形由 2,274 个增到 18,686 个。两项指标按同一状态分别记录，是否改善帧时仍需目标设备测量。 [场景技能](../../skills/threejs-wechat-scenes/SKILL.md) · [截图与对照验收](../../skills/threejs-wechat-scenes/references/visual-review.md)

**几何成本复测**　铁路检修站加约束版的主要面数集中在重复圆角盒和小地表件。把圆角盒替换为 44 面索引倒角盒，降低小圆件、地表件和细管的分段，模型面数由 9,342 降至 5,818。Edge WebGL2 在相同桌面和手机视口、机位与时点复测，包含阴影的每帧提交量由 18,686 降至 11,638，绘制调用由 101 降至 87。全景、近景、环绕和动画播放通过。采用分模块和几何类型统计来指导减面，并按最近验收机位保留可读结构。 [减面参考](../../skills/threejs-wechat-scenes/references/webgl2.md)

### App 目录与注释

**范围**　2026-11-24，`ocean-shelter`、`nohara-house`、`showcase` 和 `pixi-ui`。

**改动**　前两个 App 用 `hud/` 和 `three/` 组织专属实现。Showcase 与 Pixi 诊断只需归类本地 HUD，场景由公共模块提供。各构建入口仍在 App 根目录。同步更新测试引用和两套字形脚本的输出路径。工作流补充注释要求，代码中就初始化顺序、资源释放和镜头留白补了说明。 [开发工作流](../AGENT_WORKFLOW.md#代码注释)

**验证**　全仓类型检查和 27 项测试通过。在隔离目录成功构建 `pixi-ui`、`showcase`、`showcase-model`、`ocean-shelter` 和 `nohara-house`，另核对海上避难所远程模式仅保留主包 HUD 素材。两套脚本再生的字形索引和图集像素一致。工作区现有 `nohara-house` bundle 与新构建逐字节一致。本次未运行微信模拟器、预览和真机。

**工作流补充**　明确 Web 与微信共用 App 逻辑，平台差异由框架适配。将 Three.js 场景常见的注释检查项写入工作流，覆盖坐标与镜头、关键参数、绘制顺序和资源生命周期。 [代码注释](../AGENT_WORKFLOW.md#代码注释) · [网页联调](../AGENT_WORKFLOW.md#4-本地网页联调)

### 默认业务框架与验收分工

**范围**　2026-11-24，工作区和项目的 `AGENTS.md`，以及微信构建交接流程。

**改动**　将新业务的固定框架要求写入工作区指引。「新 App」默认走 `PixiWechatTest` 的独立目标，由 `startGame` 装配 Three.js 场景与 Pixi HUD，通过同一入口联调和构建。开发者负责微信开发者工具内的验收。 [项目约定](../../AGENTS.md#项目约束) · [构建交接](../AGENT_WORKFLOW.md#5-微信构建与开发者验收)

## 本地迁移与验收工具

**范围**　2026-11-25，HTML 原型接入、无头浏览器首帧检查、Pixi HUD 命中区和微信构建报告。

**改动**　`migrate:html` 解析单模块入口和本地依赖，输出带位置的迁移诊断。`--apply` 创建独立 App 和资源目录，入口通过类型检查和内存打包后登记目标。`test:browser` 复用网页预览，在 Three 和 Pixi 提交首帧后采集截图和报告。`nohara-house` 复用房间按钮的命中数据导出布局，检查钩子仅进入无头检查构建。`build:report` 复用构建产物清单，汇总主包、分包和远程资源，检查 GLB／glTF 依赖与可静态识别的资源读取路径。 [工具用法](../LOCAL_TOOLS.md)

**验证**　`npm.cmd run typecheck` 和 42 项自动回归通过。迁移测试从原型生成独立目标并构建，覆盖类型和打包失败后回收生成目录。无头 Edge 验证 `nohara-house` 的小屏、手机、桌面和六个按钮的命中区，`ocean-shelter` 手机首帧与资源加载，以及 `webgl2` 桌面首帧。独立目录中完成 `nohara-house` 和 `ocean-shelter` 的默认微信构建，也用示例 URL 构建了 `ocean-shelter` 远程模式。两种模式都包含主包 HUD，远程构建省略了运行资源分包。

**HTML 迁移工具更新（2026-11-25）**　迁移 `war-outpost.html` 时确认原型使用 Three.js r170，框架依赖 r133。诊断增加兼容分组、可识别的缺失导出、2D Canvas、视口全局变量和 DOM 输入位置。相同 revision 的固定 jsDelivr 核心模块可映射到本地。新增 `--scaffold`，为手工迁移生成独立 App，沿用类型检查、内存打包及目标登记。回归覆盖 CDN 版本差异、同名局部变量、TypeScript 类型导入、诊断失败时拒绝生成，以及骨架资源复制和微信构建。 [工具用法](../LOCAL_TOOLS.md#从-html-原型迁移) · [迁移实例](war-outpost.md)

**交接**　工作区根目录产物为 `mad-water-haven`。本次验收产物位于 `.build/tooling-acceptance-38808a3b25/`。微信开发者工具可分别导入该目录下的两个默认构建。`nohara-house` 检查院落首屏、房间按钮松手切换、取消和拖动。`ocean-shelter` 检查全船首屏、舱室聚焦、GLB 外部贴图和 HUD。模拟器、微信预览、真机及部署后的远程下载待开发者验证。

## 独立发布产物

**范围**　2026-11-25，静态 Web／微信小游戏发布目录。

**改动**　网页发布复用既有入口和相对素材路径，支持静态站点子目录。微信隔离构建复用目标清单、分包设置和原有逐文件发布及回滚，在 `.build/releases/<app-id>/` 下区分 `web`、`wechat` 和 `wechat-remote`。无头检查关闭开发用刷新连接，并增加了大型场景在软件 WebGL 中等待首帧的时间。 [工具用法](../LOCAL_TOOLS.md#独立发布产物)

**验证**　全仓类型检查和 44 项自动回归通过，覆盖独立产物共存、旧文件清理与发布失败回滚。无头 Edge 在 HTTP 子目录中运行了 `ocean-shelter` 和 `model-viewer` 的静态产物，核对了相对脚本路径、主包 HUD、GLB、外部贴图和 HDR 请求。复测通过原有 `nohara-house` 三视口 HUD、`ocean-shelter` 手机首帧与 `webgl2` 桌面首帧。`ocean-shelter/wechat` 实际文件与审计一致，主包原始文件计 1,407,192 字节，普通分包 9,257,337 字节。`wechat-remote` 保留主包 HUD，运行资源分包省略，本地源资源计 9,257,313 字节。远程构建使用 `example.invalid` 作清单验证。

**交接**　工作区根目录产物仍为 `mad-water-haven`。微信开发者工具导入 `.build/releases/ocean-shelter/wechat/` 后，可验证全船首屏、舱室点按、拖动、贴图和 HUD，并记录实际包分析及冷启动。微信模拟器、预览和真机验收待完成。
