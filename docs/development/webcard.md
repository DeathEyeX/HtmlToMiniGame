# webcard 原工程迁移

`webcard` 保留本地 Folio 2025 工程的玩法、场景分区、车轮与碰撞逻辑、时间和天气系统、TSL 材质和后处理。运行代码迁至 `src/game/apps/webcard/folio/`。`sources/` 同时保留 JavaScript、HTML 和 Stylus，便于对照。HTML 入口已改为加载 TS，已有的车辆动力计算提取也迁入了 TS。原始素材和制作文件与原目录的 SHA-256 一致，共 1,070 个文件。 [上游说明](../../src/game/apps/webcard/readme.md) · [许可](../../src/game/apps/webcard/license.md)

## 开发与构建

```powershell
npm.cmd ci
npm.cmd --prefix src/game/apps/webcard ci --force
npm.cmd run dev:web -- webcard
npm.cmd run dev:web -- webcard --wechat
npm.cmd run build:web -- webcard
npm.cmd run build:target -- webcard --isolated
```

浏览器默认入口沿用上游的 HTML、CSS、音频和浏览器加载工具，游戏实例来自 `folio/Game/Game.ts`。微信入口由框架创建 Canvas 和 WebGL2 上下文，传给 Folio 的 `WebGPURenderer` WebGL2 后端，两端共用同一套场景、TSL、车辆逻辑和资源清单。开发时可在 App 的 `.env` 中设置 `VITE_GAME_PUBLIC=1`，在 Vite 页通过 `window.game` 查看状态。浏览器的在线榜单和留言使用 `VITE_SERVER_URL`。 [目标清单](../../scripts/targets.json) · [Web 入口](../../src/game/apps/webcard/folio/index.ts) · [微信入口](../../src/game/apps/webcard/main.ts)

Web 产物在 `.build/releases/webcard/web/`，独立微信产物在 `.build/releases/webcard/wechat/`。微信分包包含原部件、地形、场景和音效。默认分包用原始 PNG 加载触控图标，`assets/wechat/` 提供 9 张地图和菜单预览 JPEG。作品区和实验室在微信端保留文字与项目切换，案例截图由网页版使用。远程构建使用 `--runtime-url <资源目录>` 读取场景和 UI 素材及三首点唱机音乐，资源目录沿用 `static/` 的结构。 [微信资源适配](../../src/game/apps/webcard/folio/host/Wechat.ts)

## 代码阅读路径

| 主题 | TypeScript |
| --- | --- |
| 开场、分段加载及世界装配 | [Game](../../src/game/apps/webcard/folio/Game/Game.ts) · [ResourcesLoader](../../src/game/apps/webcard/folio/Game/ResourcesLoader.ts) · [World](../../src/game/apps/webcard/folio/Game/World/World.ts) |
| 游戏区、赛事和作品展板 | [Areas](../../src/game/apps/webcard/folio/Game/World/Areas/) · [CircuitArea](../../src/game/apps/webcard/folio/Game/World/Areas/CircuitArea.ts) · [ProjectsArea](../../src/game/apps/webcard/folio/Game/World/Areas/ProjectsArea.ts) |
| 渲染、材质与时间效果 | [Rendering](../../src/game/apps/webcard/folio/Game/Rendering.ts) · [Materials](../../src/game/apps/webcard/folio/Game/Materials.ts) · [Cycles](../../src/game/apps/webcard/folio/Game/Cycles/) |
| 输入、车辆和物理 | [Inputs](../../src/game/apps/webcard/folio/Game/Inputs/Inputs.ts) · [Ticker](../../src/game/apps/webcard/folio/Game/Ticker.ts) · [PhysicsVehicle](../../src/game/apps/webcard/folio/Game/Physics/PhysicsVehicle.ts) · [Physics](../../src/game/apps/webcard/folio/Game/Physics/Physics.ts) |
| 参考节点、碰撞描述及实例化 | [References](../../src/game/apps/webcard/folio/Game/References.ts) · [Objects](../../src/game/apps/webcard/folio/Game/Objects.ts) · [InstancedGroup](../../src/game/apps/webcard/folio/Game/InstancedGroup.ts) |

TS 模块参与仓库类型检查。部分上游动态对象和材质节点仍保留较宽的类型，可按模块进一步细化。

## 框架落地

- 帧循环接收渲染器自带的帧驱动或标准动画帧，统一管理暂停、恢复与时钟重置。Folio 在渲染器的动画回调中按原优先级更新，让原先的 TSL 时间节点继续工作。微信端复用框架的 Canvas、输入分流和 WebGL2 探测。 [createGameLoop](../../src/framework/runtime/createGameLoop.ts) · [createWechatGameScreen](../../src/framework/runtime/createWechatGameScreen.ts)
- 原版先加载开场资源，再并行加载 Rapier 与主场景。框架统一读取本地包、远程和浏览器资源，Folio 继续决定资源的装配顺序和贴图用途。 [createResourceLoader](../../src/framework/assets/createResourceLoader.ts)
- 图中的固定步进适用于框架的新物理场景。框架以 60 Hz 步进，每帧最多补三步。每个子步先处理输入与力，再执行 `World.step()` 并派发碰撞事件。渲染可插值前后两步的姿态，传送后用 `snapVisual` 重置。Folio 的车辆、抓地、特效和竞速沿用原来的缩放时间和更新顺序，先保留可作为对照的手感。 [createFixedStepper](../../src/framework/physics/createFixedStepper.ts) · [createRapierPhysics](../../src/framework/physics/createRapierPhysics.ts)
- 上游用 GLB 参考节点摆放景物，碰撞与绘制分开。同几何和同材质且颜色不同的物件可共用一个实例批次。 [createStaticInstances](../../src/framework/rendering/staticMeshes.ts)

## 验证与交接

- Edge 验证了 TS 网页加载地形和车辆、通过 Enter 入场及方向键驾驶，也检查了生产构建的模型和 Rapier 请求。自动回归断言微信构建包含 Folio 的 TS 渲染、车辆与赛道模块。
- 微信兼容预览在 Edge 验证了原版入场碰撞区、触摸驾驶和展板图片。隔离包在无 DOM 的 Edge Worker 测试宿主通过 WebGL2 首屏、模型和分包资源加载。微信开发者工具、预览与真机验证待执行，重点检查触摸、展板切换、音频及分包。
- 微信壳使用逻辑 DOM 保存原界面状态，由同屏画布绘制菜单、地图、弹窗、通知和触屏动作按钮。微信位置音频保留距离衰减，声像定位受原生播放接口限制。

### 微信模拟器只读 document

开发者反馈 Windows 微信开发者工具、基础库 3.17.6 在 WebGL2 初始化后弹出启动失败。旧微信包诊断中的 `Cannot set property document of #<Window> which has only a getter` 来自 Folio 兼容层试图向宿主写入逻辑 DOM。微信壳现通过 App 内的 `Environment` 提供逻辑 DOM、事件和微信存储。Web 版通过同一接口读取浏览器能力。 [环境适配](../../src/game/apps/webcard/folio/host/Environment.ts) · [回归](../../tests/webcard-host.test.cjs)

默认分包构建已更新工作区 `dist/` 和 `.build/releases/webcard/wechat/`。旧包在带 getter-only `document` 的 Edge Worker 中复现了报错，新包在同一宿主和使用真实 `Window.document` 的 Edge 测试页均通过首屏启动。测试页确认宿主保留了原始 `document`。微信开发者工具编译、预览及真机仍待复验。

### 微信离线启动缺少 crypto

开发者在同一微信开发者工具和基础库 3.17.6 上报告 `ReferenceError: crypto is not defined`。旧包在清空存储、没有 Web Crypto 的测试宿主中复现了相同调用栈。Folio 在构造 `Server` 时提前生成联机 UUID，触发了 `uuid` 的浏览器 Crypto 依赖。现在只有配置 `VITE_SERVER_URL` 时才读取或生成联机 ID，已有 ID 继续用于发送消息。 [联机实现](../../src/game/apps/webcard/folio/Game/Server.ts) · [离线与联机回归](../../tests/webcard-host.test.cjs)

已重建工作区和独立目录的默认分包版 `webcard`。独立微信包在同时缺少 `crypto`、具有只读 `document` 的 Edge Worker 宿主完成首屏启动。禁用 Web Crypto 的微信浏览器兼容预览通过触摸入场、驾驶和原版动作按钮。微信开发者工具与真机待复验。

### 微信启动缺少 DOMRect

开发者在同一基础库 3.17.6 上报告 `ReferenceError: DOMRect is not defined`。旧包在移除 `DOMRect` 的 Edge 测试页复现了相同调用栈。Folio 创建原版自由相机时，`camera-controls` 需要可变的视口矩形。小游戏构建以局部注入提供矩形构造器，有原生实现时使用原生实现。注入保留相机及输入逻辑，也不写入宿主全局。 [矩形适配](../../src/framework/platform/miniGameDOMRect.ts) · [自由相机回归](../../tests/webcard-host.test.cjs)

已重建工作区和隔离目录的默认分包版。隔离包在 Edge 测试页与 Worker 中同时覆盖只读 `document` 和缺少 `crypto`、`DOMRect` 的条件，两者均完成首屏加载。微信兼容预览在缺少后两项 API 时通过触摸入场、驾驶及动作按钮。全仓类型检查通过，自动回归 109 项通过、2 项跳过。微信开发者工具与真机待复验。

### GLB 内嵌贴图与 ImageBitmap

开发者先后反馈加载赛道时的 `minFilter` 空引用、渲染帧中的 `ImageBitmap is not defined`。禁止 Blob URL 后，旧包复现了 `areas.glb` 内嵌贴图加载失败，赛道招牌材质的 `map` 为 `null`。微信 GLB 解码现在读取原始内嵌图片字节，临时写入微信用户目录，再交给框架的原生图片解码，完成后清理临时文件。TSL 的 `ImageBitmap` 判断由构建注入兼容实现，普通微信图片仍按原纹理路径处理。 [GLB 贴图适配](../../src/framework/assets/model/installWechatGLTFTextures.ts) · [TSL 构建注入](../../src/framework/rendering/threeWebGLReferences.js)

默认微信包和隔离包均已重建。Edge 测试页使用只读 `document`，同时禁用 Blob URL、`crypto`、`DOMRect`、`ImageBitmap` 和 `createImageBitmap`。隔离包通过首屏、模拟原生触摸入场和入场后连续绘制，期间无控制台错误。全仓类型检查通过，自动测试 110 项通过、2 项跳过。微信开发者工具和真机仍待复验。

### 真机加载 Rapier 时缺少 TextDecoder

开发者确认微信开发者工具已加载场景。基础库 3.17.6 的真机预览在执行 `require(dist/game.bundle.js)` 时报告 `TextDecoder is not defined`。Rapier 的 wasm-bindgen 胶水代码在模块求值时创建 UTF-8 解码器，早于平台实例初始化。构建现在注入 UTF-8 解码器，宿主已有原生实现时优先使用。回归覆盖 Rapier 模块求值、中文和多字节字符、带偏移的缓冲区、BOM 与非法输入。 [解码器](../../src/framework/platform/miniGameTextDecoder.ts) · [回归](../../tests/webcard-host.test.cjs)

已重建默认分包和隔离微信产物。Edge 测试页在前述宿主限制基础上关闭 `TextDecoder` 和 `TextEncoder`，隔离包通过首屏、模拟触摸入场及后续帧绘制。全仓类型检查及自动测试通过，共 111 项通过、2 项跳过。真机预览待重新扫码复验。

本次隔离产物按文件原始大小统计，主包 3,639,915 字节，`webcard` 资源分包 13,313,411 字节，`rapier3d-wasm` 分包 1,006,907 字节，总计 17,960,233 字节。构建根据 `runtimeFiles` 和 `runtimeVariants` 选择资源，源素材仍按原目录保存。默认模式通过 `wx.loadSubpackage` 挂载本地分包。

### 真机加载 LinkeDOM 时缺少 Buffer

开发者在基础库 3.17.6 的真机预览报告 `Buffer is not defined`。旧包在移除全局 `atob` 和 `Buffer` 的 Edge 测试页复现相同异常。LinkeDOM 加载 HTML 实体表时会先检查 `atob`，缺少时回退到 Node.js 的 `Buffer`。小游戏构建现在注入项目原有平台依赖的 Base64 解码器，宿主提供 `atob` 时优先使用原生实现。回归直接加载 LinkeDOM 并解析 HTML 实体。 [构建注入](../../src/framework/platform/miniGameBase64.js) · [回归](../../tests/webcard-host.test.cjs)

已重建工作区与隔离微信包并核对主 JS 的 SHA-256 一致。隔离包在叠加只读 `document`、禁用 Blob URL、缺少 `crypto`、`DOMRect`、`ImageBitmap`、`TextDecoder`、`atob` 和 `Buffer` 的测试页通过首屏、模拟触摸入场及后续绘制。全仓类型检查通过，自动测试 112 项通过、2 项跳过。微信真机预览待复验。

### 真机加载 LinkeDOM 时缺少 Intl

开发者在基础库 3.17.6 的真机预览报告读取 `NumberFormat` 失败。旧微信包在缺少 `Intl` 的 Edge 测试页复现相同异常。LinkeDOM 在加载阶段初始化 CSS 数字格式器。双入口 App 的小游戏构建保留可用的原生 `Intl.NumberFormat`，缺少时提供无分组、最多六位小数的 CSS 数字格式。地区选择在宿主缺少 `Intl.DateTimeFormat` 时继续读取已有选择，首次可手动选择。 [格式适配](../../src/framework/platform/miniGameIntl.ts) · [回归](../../tests/webcard-host.test.cjs)

已重建工作区与隔离微信包，两份主 JS 的 SHA-256 一致。将缺少 `Intl` 与此前报告的宿主限制叠加后，隔离包仍通过首屏、模拟触摸入场和后续绘制。全仓类型检查通过。真机预览待复验。

### 真机渲染时钟与 WebP 图标

开发者提供的真机截图显示 WebGL2 原生探测通过，Three.js 在启动动画循环时读取缺失的 `performance.now()`，触控图标的 WebP 也加载失败。框架现于创建上屏 Canvas 前安装计时兼容，并供 PixiJS 复用。缺少原生 `performance.now()` 时，使用微信微秒时钟换算为毫秒，或使用单调的系统时间差。默认微信包改用 PNG 触控图标及原尺寸 JPEG 展板。 [时钟适配](../../src/framework/platform/installPerformanceClock.ts) · [构建回归](../../tests/build-targets.test.cjs)

工作区和隔离微信包均已更新。禁用 `performance`、模拟 WebP 图片加载失败并叠加此前宿主限制的 Edge 测试，通过了首屏、触摸入场和后续帧绘制。三张 PNG 触控图标及 JPEG 展板读取成功。类型检查通过，自动测试 113 项通过、2 项跳过。隔离包文件总大小为 18,405,488 字节，真机待复验。

### 真机车辆控制器 WASM 借用异常

开发者的真机日志已出现 `[Folio] Original world ready WebGL2`。当时截图中最早可见的异常位于 Rapier 0.21.0 的 `update_vehicle` 入口借用检查，之后的帧在调用 `set_wheel_steering` 时反复抛出同类异常。微信帧循环增加了首错报告和暂停，切回前台时也保持暂停。 [帧循环](../../src/framework/runtime/createGameLoop.ts)

工作区和隔离微信包均已重建，主 JS 的 SHA-256 一致。Edge 的微信宿主模拟通过首屏、入场及后续帧绘制，开启本地诊断入口的同配置构建通过车轮接地和触屏驾驶。测试页将碰撞体集合标记为已借用后触发同一 WASM 的同一报错指令，微信包记录一次异常并停止后续车辆帧。全仓类型检查通过，自动回归 115 项通过、2 项跳过。真机首次失败的具体对象和宿主触发条件仍待确认。

### 真机首帧 Rapier 计时器无法初始化

真机复验捕获最早的异常 `RuntimeError: unreachable`，堆栈经过 `stepWithEvents`。用随包 WASM 模拟有独立的 `self` 或 `window` 且该对象缺少 `performance` 的宿主，可复现首错及随后两条车辆借用错误，WASM 函数编号和指令偏移均与设备日志一致。Rapier 的内部计时优先从这些对象读取 `performance`。首帧计时器初始化 panic 使先前取得的 WASM 借用留存，下一帧再操作车辆便触发检查。

微信加载器先确保框架时钟可用，再让 Rapier 的 WASM 时钟导入从 `globalThis` 读取该时钟。移除定位时临时加入的车辆原始指针采样，保留首错报告。浏览器原生 WASM 仍使用原绑定。 [Rapier 加载器](../../src/framework/physics/loadRapier.ts) · [回归](../../tests/framework-lab.test.cjs)

已重建工作区和隔离微信包，两份主 JS 的 SHA-256 一致。Edge 模拟独立且缺少计时器的 `self`，继续叠加先前的宿主限制，首屏、触摸入场、持续绘制、车轮接地和触屏驾驶均通过。全仓类型检查通过，自动回归 115 项通过、2 项跳过。真机待重新预览，验收路径为冷启动、触摸入场并驾驶转向。

### 微信复用原版入场与触屏驾驶

对照本地原工程的 `Reveal.js`、`Inputs.js`、`Nipple.js` 和 `Player.js`，确认原作已经支持移动浏览器。开场点击车辆附近的发光圈，场景通过 `RayCursor` 进入。入场后按住或拖动车身附近的地面，`Pointer` 将触点交给 `Nipple`，原版 `Player` 将目标方向和距离换算为车辆输入。微信仅转换触摸坐标并沿用 HUD 分流，新增的固定摇杆和入场按钮已撤回。 [微信触摸入口](../../src/game/apps/webcard/folio/host/main.ts) · [原版地面触控](../../src/game/apps/webcard/folio/Game/Inputs/Nipple.ts)

竖屏截图曾只显示 HUD。Folio 的后处理已经完成输出转换，HUD 再走一次 WebGPURenderer 的中间缓冲输出会覆盖主画面。HUD 现在直接混合到同一张上屏 Canvas，随后恢复渲染器设置。 [HUD 合成](../../src/game/apps/webcard/folio/host/TouchControls.ts)

已重建 Web、工作区微信包及隔离微信包，两份微信主 JS 的 SHA-256 一致。Edge 模拟用仅含 `x/y` 且没有事件类型字段的微信触点验证了原版发光圈入场、地面转向、车辆实际位移、松手与取消后清零，以及场景动作按钮。全仓类型检查通过，自动回归 115 项通过、2 项跳过。真机待复验同一触摸路径。

### 微信与网页渲染档位

开发者反馈微信画面与网页差异明显。在 Edge 中固定 390 × 620、DPR 1 和昼夜进度 0.0625，对照相同入场落点。网页在该环境回退到 WebGL2，默认高档。微信入口原先强制低档，采用 512 阴影图、较陡相机角度，并关闭景深和水面模糊。切换到原版高档后，微信的水面、远景和阴影接近同环境的网页画面。两端 HUD 随各自入口呈现。

微信默认使用 Folio 原版高档，恢复 2048 阴影、景深、水面模糊和原版高档机位。车辆在微信端继续按原有 1/60 秒步进更新控制器。泛光合成始终采样五级纹理，低档通过 BloomNode 的公开分辨率接口降低成本，高档保留原比例。 [画质配置](../../src/game/apps/webcard/folio/Game/Quality.ts) · [后处理](../../src/game/apps/webcard/folio/Game/Rendering.ts) · [控制器步长](../../src/game/apps/webcard/folio/Game/Physics/PhysicsVehicle.ts)

已重建 Web 及默认分包和隔离微信包。两份微信主 JS 的 SHA-256 一致。Edge 模拟验过正式微信包的首屏、触摸入场和持续绘制，也用同配置诊断入口验过入场后车轮接地、前进、转向、倒车输入和松手清零。全仓类型检查通过，自动回归 116 项通过、2 项跳过。真机尚需复核入场后的水边、阴影、发光和连续驾驶帧率。

### 夜景仅剩发光物体与场景轮廓

开发者截图显示车灯等发光物体正常，地面、植被和车身的亮面异常暗。固定夜景进度 0.5、竖屏和入场机位后，在 Edge 把 `TEXTURE_COMPARE_FUNC` 模拟为始终遮挡，得到相近的画面。Folio 材质将阴影采样乘入阴影系数，整片采样为零时，受光面也会使用夜间阴影色。该模拟定位了一条能造成该现象的路径，设备是否走到同一故障仍待确认。

微信在初始化渲染器之前，用一次实际绘制检查深度纹理，要求较近采样点返回受光、较远采样点返回遮挡。探测通过时用 PCF，失败时改用 Three.js 的 VSM 阴影，其着色器用普通纹理采样读取深度数据。原昼夜、灯光和材质参数照常使用。启动日志 `[Folio] Shadow map` 会记录实际选择。 [WebGL2 深度探测](../../src/framework/rendering/createWebGL2Renderer.ts) · [Folio 阴影选择](../../src/game/apps/webcard/folio/Game/Rendering.ts)

在同一夜景截取的中央场景区域内，模拟异常时平均亮度为 30.84，兼容路径恢复到 58.42，正常 PCF 对照为 58.89。地面纹理、树叶和车身亮面均重新可辨。

已重建 Web 和默认分包版微信产物，工作区与隔离微信包的主 JS 哈希一致。Edge 正式包在正常环境选择 PCF，在模拟故障环境选择 VSM，两种情况均通过原版触摸入场与后续绘制。全仓类型检查通过，自动回归 115 项通过、2 项跳过。当前设备的阴影路径、夜景画面及帧率待重新预览。

### 微信纹理上传缺少像素与留言气泡缺少 Image

开发者工具基础库 3.17.6 的新日志报告 `INVALID_VALUE: texSubImage2D: no pixels`，并在入场后由 `Bubble.setImage` 抛出 `ReferenceError: Image is not defined`。移除宿主的 `HTMLImageElement`、`HTMLCanvasElement` 和 `OffscreenCanvas` 后，Three r187 无法识别实际已加载的原生对象，回退读取不存在的 `source.data`，复现了 16 条相同的 WebGL 警告。模拟拒绝含宽高的图像对象上传也能复现地表消失、灯光与轮廓仍可见的画面。两种复现均使用 PCF。

创建微信图片和纹理画布时注册对象身份，双入口微信构建在 bundle 内注入类型判断，使 Three 识别这些已注册的源。图片和离屏画布分别尝试七参数图像接口，宿主拒绝时通过离屏 2D 画布读取并上传 RGBA 字节。字节路径实现原有的 Y 翻转、预乘 Alpha 并恢复像素存储状态。留言气泡和赛道榜单使用 Folio 环境的图片工厂，微信用 `wx.createImage()`，气泡等图片加载完成后才参与渲染。材质和地面网格的反向 `smoothstep` 改为用正序边界再取反，避免 GLSL ES 对倒序边界的未定义行为。 [像素源识别](../../src/framework/rendering/miniGameTextureSources.ts) · [纹理上传](../../src/framework/rendering/installWechatTextureUpload.ts) · [图片工厂](../../src/game/apps/webcard/folio/host/Environment.ts) · [GLSL ES 3.00](https://registry.khronos.org/OpenGL/specs/es/3.0/GLSL_ES_Specification_3.00.pdf#page=97)

在没有浏览器图片构造器、九参数上传不可用的 Edge 宿主模拟中，微信纹理改用七参数接口，16 次完整图像上传成功，未出现 `no pixels`，入场后可显示留言气泡测试图片。两种图像上传接口均失败时，单独验证了 RGBA 字节回退，夜景地面和植被恢复。全仓类型检查通过，自动回归 117 项通过、2 项跳过。Web 和两份默认分包微信产物已重建，两份微信主 JS 哈希一致。真机及开发者工具待复验最新构建。

### 互动点打开不可见的菜单或地图

开发者确认微信渲染已正常，仍反馈点击互动点后操作失效且无异常。Folio 的 `Menu` 与 `Modals` 在打开时将输入过滤器切到 `menu` 或 `modal`，原网页依赖 CSS 显示页面并发送 `transitionend`。在微信逻辑 DOM 中，页面不绘制，也不会产生该事件，因此表现为看不见的弹窗接管了输入。

微信宿主跳过 CSS 过渡等待，继续发出原版开关生命周期事件。切换面板时保留当前可见面板的输入过滤器，关闭后按原状态回到漫游或竞速。同一上屏 Canvas 的 Folio 叠加层读取原版菜单文案、标签、控件和地图定位，按下时拦截面板手势，松手调用已有 DOM 回调，长页面支持滚动。地图白天和夜晚各用一张原图派生 JPEG，菜单加载相应原版预览图，默认分包新增图片约 519 KiB。网页继续使用原版 HTML 和 CSS。 [面板投影](../../src/game/apps/webcard/folio/host/Panels.ts) · [触摸分流与画布合成](../../src/game/apps/webcard/folio/host/TouchControls.ts) · [开关回归](../../tests/webcard-host.test.cjs)

Edge 的微信宿主模拟按实际原生触点触发了场景地图牌的 RayCursor 命中，验证了显示地图、关闭后恢复漫游、从地图选 Social 并完成传送、打开触屏说明、切换画质、菜单切换到 Discord 弹窗并关闭。已重建 Web 和两份微信包，两份微信主 JS 哈希一致，隔离包共 18,951,560 字节。全仓类型检查通过，自动回归 118 项通过、2 项跳过。真机待复验，在线提交未在本地开放服务器条件下验证。

### 清理未使用的微信派生图

2026-12-03 对照启用的展板条目移除了 6 张早期批量转换的 JPEG，分包减少 459,469 字节。作品区的 `threejs-journey-1.jpg` 至 `threejs-journey-5.jpg` 仍在轮播中使用。原始素材继续保存在 `static/`。构建会递归收集 `runtimeVariants`，转换展板时应按当前条目的图片路径选择派生文件。 [作品展板数据](../../src/game/apps/webcard/folio/data/projects.ts) · [实验室展板数据](../../src/game/apps/webcard/folio/data/lab.ts) · [构建资源收集](../../scripts/build.cjs)

默认和独立微信分包均已重建。逐项比对了包内 62 张 JPEG 的文件名和内容，并解码验证全部 62 张图片。全仓类型检查通过，自动回归 118 项通过、2 项跳过。无头 Edge 在启动时退出，本次微信开发者工具及真机待复验，重点检查作品区轮播和实验室缩略图。

### 微信版移除外部案例图片

迁移初期为保留原作品集展板，将原工程的案例截图批量转成微信 JPEG。开发者随后明确要求移除这两组案例图。删除 `assets/wechat/projects/` 和 `assets/wechat/lab/` 的剩余 53 张 JPEG，分包再减少 2,681,154 字节。微信宿主关闭主图及缩略图加载，作品区的前后按钮直接切换项目，实验室继续显示可选择的项目标题。网页版仍使用 `static/` 中的原始截图。 [微信宿主](../../src/game/apps/webcard/folio/host/Wechat.ts) · [作品区](../../src/game/apps/webcard/folio/Game/World/Areas/ProjectsArea.ts) · [实验室](../../src/game/apps/webcard/folio/Game/World/Areas/LabArea.ts)

默认和独立微信包均已重建，确认两组图片路径已移出分包，地图和菜单共 9 张 JPEG 仍在。远程模式验证了构建与分包声明，网页构建及全仓类型检查通过，自动回归 119 项通过、2 项跳过。竖屏 Edge 微信兼容预览完成首帧，在调试入口打开两个展区后，触摸前后按钮和关闭均生效，期间没有发起案例图片请求。浏览器自动化的开场入场步骤超时，微信开发者工具及真机待复验，路径为入场、进入作品区和实验室、切换项目、关闭回到漫游。
