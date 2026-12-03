# 开发经验目录

按当前 App 的需求选用能力。项目已有独立入口、单目标依赖图和资源清单，可选模块从具体文件导入。框架收录跨场景通用的运行能力，公共业务按已有复用关系归入 `src/game/common/`。可执行的建模和视觉实现归入 `src/game/templates/`，具体场景的布局和资源装配留在 App。 [项目架构](../FRAMEWORK_ARCHITECTURE.md#23-构建入口)

树叶、草地、风、水面、灯光与 HDR、世界文字和建模规范见 [本地场景模板库](../templates/README.md)，目录提供可直接使用的本地代码入口。

| 类别 | 何时取用 | 已有入口或参考 |
| --- | --- | --- |
| 框架运行能力 | 需要三维刚体、碰撞或查询时，按目标接入 Rapier。固定步进也可独立使用。 | [Rapier 世界](../../src/framework/physics/createRapierPhysics.ts) · [固定步长](../../src/framework/physics/createFixedStepper.ts) · [多米诺验收](framework-lab.md) |
| 可选渲染优化 | 大量重复几何和同一材质优先试实例化。不同几何共用材质且长期静止时，试按可见区域合批。仍需单独选中、动画或剔除的物体保留边界。 | [共享静态网格函数](../../src/framework/rendering/staticMeshes.ts) · [同场景渲染对照](framework-lab.md#本地验证) · [Three.js 优化指南](https://threejs.org/manual/pages/optimize-lots-of-objects.html) |
| 资产制作与生成 | 重复地物可以用 Blender 参考节点保存布置，运行时从模板生成实例。规则化路线也可通过弧长采样生成道具与摆放姿态。 | [folio-2025 树木实例](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Trees.js) · [多米诺轨道](../../src/game/apps/framework-lab/three/tracks.ts) · [微缩星城的道路和城市](pocket-planet.md) |
| 特定玩法与风格 | 车辆悬挂、加速和重置手感按玩法调。植被外观、调色板材质、风场和发光按画面、机型及渲染器确定。 | [folio-2025 车辆](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Physics/PhysicsVehicle.js) · [草地](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Grass.js) · [材质](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Materials.js) |

## 将成熟 Web 游戏接入微信小游戏

| 阶段 | 从 webcard 复用的做法 |
| --- | --- |
| 建立原版对照 | 先跑原 Web 入口，记录首屏、入场与完整操作。双目标共用玩法 TS、渲染和资源标识，微信入口负责 Canvas、输入、存储、音频和资源运输。按原作的首屏与主场景加载顺序接入。 [入口、构建和代码索引](webcard.md) |
| 模块求值与宿主装配 | 区分导入时访问的 API 和运行时访问的 API。早期依赖按需注入 `TextDecoder`、`atob`、`Intl.NumberFormat`、`DOMRect` 或类型占位。业务 DOM 通过 App 环境接口提供，保留宿主的只读 `document`。离线启动推迟联机 UUID 创建。 [构建注入](../../scripts/build.cjs) · [环境接口](../../src/game/apps/webcard/folio/host/Environment.ts) |
| 资源落包与解码 | 按目标清单选择真正会读取的文件，核对主包、资源分包和 WASM 分包的路径及体积。保留源图，把真机不兼容的 WebP 作为构建格式变体处理。内嵌 GLB 贴图走原生图片解码并清理临时文件。桌面开发者工具和真机分别查首屏资源、延迟资源及图片解码。 [资源加载](../../src/framework/assets/createResourceLoader.ts) · [内嵌贴图](../../src/framework/assets/model/installWechatGLTFTextures.ts) · [包体记录](webcard.md#真机加载-rapier-时缺少-textdecoder) |
| 首帧与 WASM | 先验证原生 WebGL2 绘制，再检查渲染器和 WASM 实际使用的时钟对象。锁定胶水与 WASM 的版本匹配，覆盖扩容，以及 `self` 和 `globalThis` 分离的宿主。保留首条异常，记录原始堆栈和 WASM 偏移。车辆借用异常可由更早的物理步进失败引起。 [Rapier 加载](../../src/framework/physics/loadRapier.ts) · [时钟故障记录](webcard.md#真机首帧-rapier-计时器无法初始化) |
| 移动输入 | 先用原网页手机视口和触摸设备验证入场、移动和场景操作，并核对输入源码。原作已经支持触摸时，微信适配事件阶段、坐标及 HUD 分流即可。用原输入状态与车辆实际位移同时验证，还要检查松手和取消是否结束同一手势。 [触摸分流](../../src/framework/platform/WechatPlatform.ts) · [webcard 触控](webcard.md#微信复用原版入场与触屏驾驶) |

交付前按冷启动、入场、持续运行、移动与取消、场景互动、退后台和恢复的顺序验证。记录构建目标、产物和基础库版本。浏览器宿主模拟、微信开发者工具和真机结果分别记录。

对照两端画面时固定视口、DPR、场景落点和昼夜时点，记录实际使用的 WebGPU 或 WebGL2 后端、画质档位、阴影图大小和后处理链。先用相同档位对照，再区分档位差异和平台能力差异。画质设置若同时用于物理，视觉调整要保留原控制步长。 [webcard 画质对照](webcard.md#微信与网页渲染档位)

迁入网页界面时，同时验证显示、点击和状态结束。逻辑 DOM 可以保留菜单、标签页和按钮回调，微信画布负责实际显示与命中。原作依赖 CSS `transitionend` 完成状态转换时，需要宿主主动完成生命周期，并复验关闭面板后的场景输入。 [webcard 面板接入](webcard.md#互动点打开不可见的菜单或地图)

## folio-2025 可迁移做法

原工程位于 `src/game/apps/webcard/`，可直接对照浏览器运行与源码。 [开发入口、源码索引和新增框架能力](webcard.md)

| 方向 | 上游实现 | 项目落点 |
| --- | --- | --- |
| 物理生命周期 | 异步加载 Rapier。Physics 管理 World、刚体和碰撞体。Objects 把刚体姿态同步到三维对象。 | 验证了按目标加载、固定步进、姿态同步和释放。上游按 ticker 的 `deltaScaled` 设步长，本项目把时间累积到固定步，单帧最多执行三步。 [加载](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Game.js#L119) · [物理](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Physics/Physics.js#L214) · [对象同步](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Objects.js#L88) |
| 渲染模型与碰撞资产 | 独立描述模型和碰撞节点。Objects 可根据节点命名解析三角网格、凸包等碰撞形状。 | 多米诺用圆角网格配长方体碰撞体。记录碰撞节点导出约定，等实际项目需要从 GLB 导入复合碰撞体时统一坐标、轴向和缩放。 [碰撞节点](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Objects.js#L109) |
| 大量同类网格 | Trees 将参考节点的矩阵写入共享树干的 `InstancedMesh`，树叶另有生成路径。 | 保留独立的实例化工具。folio-2019 的按材质合并思路由共享辅助函数覆盖。按空间分组，比较三角形、绘制调用和可见范围。 [树木](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Trees.js#L44) · [folio-2019 合并](https://github.com/brunosimon/folio-2019/blob/master/src/javascript/World/Objects.js#L120) |
| 资产分阶段加载 | Game 将资源和 Rapier 初始化组合，World 按启动阶段装配，ResourcesLoader 按来源缓存已加载资源。 | 延用现有目标资源清单、主包和分包策略。按首屏需求选择预载内容，按实际资源入口去重。 [启动](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Game.js#L115) · [加载缓存](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/ResourcesLoader.js#L57) · [世界装配](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/World.js#L43) |
| GPU 效果及质量分档 | Rendering 用 WebGPURenderer 与 TSL，按质量调整 bloom，并在高档加入景深。草地读取地形数据生成叶片。 | 记录效果及画质分档方法。针对需要这些效果的 App，在现有 WebGL2 与 Pixi 同屏路径下分别验证可用实现、分辨率、填充率和真机帧时。 [渲染](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Rendering.js) · [草地](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Grass.js) |

补充条目时写清来源文件或版本、适用场景、依赖与资源成本、验收方式和已经验证的平台。App 中的技巧可以先积累经验和代码定位，再根据出现的共用需求提取。引入外部源码或素材时，记录对应文件的许可。 [folio-2025 许可](https://github.com/brunosimon/folio-2025/blob/main/license.md)
