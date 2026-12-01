# 开发经验目录

按当前 App 的需求选用能力。项目已有独立入口、单目标依赖图和资源清单，可选模块从具体文件导入。框架收录跨场景通用的运行能力，公共业务按已有复用关系归入 `src/game/common/`。可执行的建模和视觉实现归入 `src/game/templates/`，具体场景的布局和资源装配留在 App。 [项目架构](../FRAMEWORK_ARCHITECTURE.md#23-构建入口)

树叶、草地、风、水面、灯光与 HDR、世界文字和建模规范见 [本地场景模板库](../templates/README.md)，目录提供可直接使用的本地代码入口。

| 类别 | 何时取用 | 已有入口或参考 |
| --- | --- | --- |
| 框架运行能力 | 需要三维刚体、碰撞或查询时，按目标接入 Rapier。固定步进也可独立使用。 | [Rapier 世界](../../src/framework/physics/createRapierPhysics.ts) · [固定步长](../../src/framework/physics/createFixedStepper.ts) · [多米诺验收](framework-lab.md) |
| 可选渲染优化 | 大量重复几何和同一材质优先试实例化。不同几何共用材质且长期静止时，试按可见区域合批。仍需单独选中、动画或剔除的物体保留边界。 | [共享静态网格函数](../../src/framework/rendering/staticMeshes.ts) · [同场景渲染对照](framework-lab.md#本地验证) · [Three.js 优化指南](https://threejs.org/manual/pages/optimize-lots-of-objects.html) |
| 资产制作与生成 | 重复地物可以用 Blender 参考节点保存布置，运行时从模板生成实例。规则化路线也可通过弧长采样生成道具与摆放姿态。 | [folio-2025 树木实例](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Trees.js) · [多米诺轨道](../../src/game/apps/framework-lab/three/tracks.ts) · [微缩星城的道路和城市](pocket-planet.md) |
| 特定玩法与风格 | 车辆悬挂、加速和重置手感按玩法调。植被外观、调色板材质、风场和发光按画面、机型及渲染器确定。 | [folio-2025 车辆](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Physics/PhysicsVehicle.js) · [草地](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Grass.js) · [材质](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Materials.js) |

## folio-2025 可迁移做法

| 方向 | 上游实现 | 项目落点 |
| --- | --- | --- |
| 物理生命周期 | 异步加载 Rapier。Physics 管理 World、刚体和碰撞体。Objects 把刚体姿态同步到三维对象。 | 验证了按目标加载、固定步进、姿态同步和释放。上游按 ticker 的 `deltaScaled` 设步长，本项目把时间累积到固定步，单帧最多执行三步。 [加载](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Game.js#L119) · [物理](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Physics/Physics.js#L214) · [对象同步](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Objects.js#L88) |
| 渲染模型与碰撞资产 | 独立描述模型和碰撞节点。Objects 可根据节点命名解析三角网格、凸包等碰撞形状。 | 多米诺用圆角网格配长方体碰撞体。记录碰撞节点导出约定，等实际项目需要从 GLB 导入复合碰撞体时统一坐标、轴向和缩放。 [碰撞节点](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Objects.js#L109) |
| 大量同类网格 | Trees 将参考节点的矩阵写入共享树干的 `InstancedMesh`，树叶另有生成路径。 | 保留独立的实例化工具。folio-2019 的按材质合并思路由共享辅助函数覆盖。按空间分组，比较三角形、绘制调用和可见范围。 [树木](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Trees.js#L44) · [folio-2019 合并](https://github.com/brunosimon/folio-2019/blob/master/src/javascript/World/Objects.js#L120) |
| 资产分阶段加载 | Game 将资源和 Rapier 初始化组合，World 按启动阶段装配，ResourcesLoader 按来源缓存已加载资源。 | 延用现有目标资源清单、主包和分包策略。按首屏需求选择预载内容，按实际资源入口去重。 [启动](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Game.js#L115) · [加载缓存](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/ResourcesLoader.js#L57) · [世界装配](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/World.js#L43) |
| GPU 效果及质量分档 | Rendering 用 WebGPURenderer 与 TSL，按质量调整 bloom，并在高档加入景深。草地读取地形数据生成叶片。 | 记录效果及画质分档方法。针对需要这些效果的 App，在现有 WebGL2 与 Pixi 同屏路径下分别验证可用实现、分辨率、填充率和真机帧时。 [渲染](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Rendering.js) · [草地](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Grass.js) |

补充条目时写清来源文件或版本、适用场景、依赖与资源成本、验收方式和已经验证的平台。App 中的技巧可以先积累经验和代码定位，再根据出现的共用需求提取。引入外部源码或素材时，记录对应文件的许可。 [folio-2025 许可](https://github.com/brunosimon/folio-2025/blob/main/license.md)
