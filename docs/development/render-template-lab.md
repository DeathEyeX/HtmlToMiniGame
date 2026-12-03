# 渲染样板台

## webcard 模板提取

位于 `apps/render-template-lab/` 的样板用锚点矩阵摆放三组多子网格路灯，灯体继续并入原有材质批次。草地通过地表控制图生成布点，日景和暮色应用同一个循环光照插值函数。样板仅使用自己的模型与图集，Folio 提供实现参考。 [模板库](../templates/README.md)

Edge 竖屏 390 × 844 触摸验收通过，覆盖日夜、风和渲染档位切换。暮色标准档 21 次绘制、12,578 个三角形，轻量档 17 次绘制、10,310 个三角形，与已有记录的计数一致。微信独立包已重建，开发者工具和真机待验。

2026-12-01 新增独立目标 `render-template-lab`。首屏为暮色中的「河湾观测站」，用原创场景验收 [场景生成模板库](../templates/README.md) 的树叶、草地、风、水面、灯光、线性高亮、世界文字和程序建模做法。 [App 入口](../../apps/render-template-lab/src/main.ts)

## 场景和资源

| 模块 | 样板行为 |
| --- | --- |
| 植被与风 | 树干、叶卡和草用实例化。草地避开站台范围。共享风向与风强，静风逐步收回叶尖位移。 |
| 水面 | 以岸线 UV 驱动浅深过渡与岸边亮线，用时间生成移动碎波。静风保留水纹运动。 |
| 光和文字 | 日夜切换主辅光，暮色开启局部照明及高亮。文字是可被场景遮挡的网格，切换日夜后从左到右揭示。 |
| 档位 | 「轻量」减少草与树叶实例，并关闭暮色灯具的局部光晕。两档共用岸线、相机和站房。 |

程序化场景通过 `startGame` 共用 WebGL2、Pixi HUD 和输入分流。场景卸载时释放自有几何、材质、纹理、实例数据与阴影。主包携带 `art/hud.png` 与 `art/station-sign.png`，用 `python scripts/build-render-template-lab-labels.py` 重新生成。 [场景装配](../../apps/render-template-lab/src/three/riverLab.ts) · [目标清单](../../scripts/targets.json)

## 本地审核

用 `npm.cmd run dev:web -- render-template-lab` 联调。Edge 检查 320 × 568、390 × 844、960 × 540 首屏与 HUD。390 × 844 的触摸回归覆盖日夜、静风、恢复有风、标准和轻量切换，以及世界文字从部分可见恢复到完整字面。

首版在同机位、390 × 844、DPR 2 下记录 Three.js 绘制数据。统计为稳定帧，软件 WebGL 的计数用于对照几何和绘制成本。

| 状态 | 草叶实例 | 树叶实例 | 绘制调用 | 三角形 |
| --- | ---: | ---: | ---: | ---: |
| 暮色标准 | 900 | 560 | 18 | 7,380 |
| 暮色轻量 | 360 | 265 | 15 | 5,114 |
| 日景标准 | 900 | 560 | 15 | 7,374 |

首轮截图发现竖屏裁切和暮色植被偏暗，复验前后调整了镜头、补光和岸边碎波。屏幕空间折射、全屏 Bloom、HDR 环境贴图和外部建模资产各沿对应模板单独验证。样板的灯光数据来自线性高亮和 ACES 色调映射。

全仓类型检查通过，自动回归 96 项通过，2 项既有跳过。隔离构建及资源报告通过，主包 1,096,471 字节，两个静态资源引用均已解析。微信根目录仍用于已有目标的验收。

## 视觉复审

2026-12-01，开发者指出首版样板与整场参考的观感差距较大。首版主要用远景白盒验收单项效果，地面材质和构图信息也提取得过浅。上游用地形数据与世界坐标噪声混合石板和地色，用昼夜控制的雾色区分空间距离，并让高亮进入全屏 Bloom。原样板的台座、松散叶卡、平整地表和灯具光晕削弱了主体占比、植被体积与明暗联系。 [上游地面](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/World/Floor.js#L37) · [上游雾](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/Fog.js#L9) · [上游 Bloom](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/Rendering.js#L71)

复审版将镜头移入原创河湾环境，以实例化铺装连接前景与远景。树冠增加主体体块，外围保留随风叶卡。冷色地面、暖色局部照明、青色站台亮边、紫色字光和距离雾共同建立层次。字光采样本地字图，水面继续使用岸线和距离雾。全屏 Bloom 与屏幕空间折射保留为独立的源码参考。 [场景装配](../../apps/render-template-lab/src/three/riverLab.ts) · [站房与字光](../../apps/render-template-lab/src/three/render/stationLighting.ts)

390 × 844、DPR 2 的暮色标准档为 21 次绘制、12,578 个三角形，轻量档为 17 次绘制、10,310 个三角形。与首版相比，铺装、树冠和更长的岸线提高了几何量。三个浏览器视口的首屏与 HUD 均通过，手机视口验证了日夜、风、档位切换与文字揭示。类型检查、自动回归和隔离微信构建通过，设备帧时待验。

## 上游系统的框架适配

2026-12-01，以 `folio-2025` 的风场、地形和世界文字数据流为依据，建立 `src/framework/rendering/world/`。`render-template-lab` 直接在现有入口使用这些模块，继续通过 `startGame` 装配。

| 框架模块 | 适配方式与实际调用 |
| --- | --- |
| [风场](../../src/framework/rendering/world/createWindField.ts) | 用可平铺的数据贴图实现两层世界坐标噪声采样，方向一致，时间推进速度不同。树叶和草使用风向、时间和风强，水面复用风强。 [上游风场](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/Wind.js#L16) |
| [地形数据图](../../src/framework/rendering/world/createTerrainField.ts) | 将铺装、植被权重和水深烘为 RGB 线性通道。网格着色和水面用 GLSL 采样，布草用相同 texel 中心和线性过滤规则在 CPU 取样。样板使用程序生成的 192 × 192 数据图。 [上游地形](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/Terrain.js#L83) |
| [世界文字](../../src/framework/rendering/world/createWorldLabel.ts) | R 为字形，G 为底板。GLSL 控制阈值、UV 揭示和亮度，标牌可写入深度。轻量档关闭字面局部光晕。 [上游文字](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/World/Areas/CareerArea.js#L87) |

框架模块随目标入口按需进入包。应用拥有数据贴图、文字遮罩和场景资源的释放时机。参考项目的全屏 Bloom、屏幕空间折射及车辆玩法各有不同的交互和渲染依赖，迁移状态可在模板库中查到。 [场景生成模板库](../templates/README.md)

依赖图确认三个共享模块随 `render-template-lab` 出包，`controls` 的 bundle 未引用这些模块。Edge 通过三种视口的首屏和 HUD 检查，并复验日夜、风、档位和字面揭示。全仓类型检查通过，自动回归 99 项通过、2 项既有跳过。微信隔离包已重建，模拟器和真机待验。 [共享模块回归](../../tests/world-rendering.test.cjs)

## 本地代码模板与 App 目录

2026-12-01，在 `src/game/templates/three/` 收录一项建模模板和四项渲染模板。样板用带状几何生成相邻岸坡和水面，用地表材质、风摆材质、岸线水面材质和径向光晕渲染。所有实现都从本地源码随目标打包，模板使用的几何和纹理由场景释放。 [本地模板索引](../templates/README.md) · [场景装配](../../apps/render-template-lab/src/three/riverLab.ts)

`three/model/` 负责地形、铺装、植被、站房及文字锚点。`three/render/` 负责水面材质、昼夜灯光、站房灯具和世界字的装配。`riverLab.ts` 连接模型、材质、时钟和生命周期。App 音频及其他子系统按需建立目录。 [目录规则](../AGENT_WORKFLOW.md#app-内部目录)

三种浏览器视口通过，390 × 844 触摸回归覆盖日夜、风、档位和文字揭示。稳定帧的暮色标准档仍为 21 次绘制、12,578 个三角形，轻量档仍为 17 次绘制、10,310 个三角形。构建依赖图确认样板引用全部五项模板，`controls` 没有引入模板库。类型检查通过，全仓自动回归 101 项通过、2 项既有跳过。微信隔离包已重建，微信端待验。 [模型与材质回归](../../tests/world-rendering.test.cjs) · [构建依赖回归](../../tests/build-targets.test.cjs)

## 微信交接

运行 `npm.cmd run build:release -- render-template-lab --platform wechat` 后，从 `.build/releases/render-template-lab/wechat/` 导入微信开发者工具。验收首屏中的水岸、树叶与文字，再依次切换「日景」「静风」「轻量」，切回暮色并确认光晕和文字恢复。微信模拟器、预览及真机的着色器、触摸和帧时待验。
