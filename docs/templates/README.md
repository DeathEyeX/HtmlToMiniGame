# 场景生成模板库

本地模板是可由 App 直接导入的 TypeScript 实现，源码位于 [`src/game/templates/`](../../src/game/templates/)。本目录记录使用参数、验收方法和上游出处。现有 `render-template-lab` 从模板库按需导入模型与材质，在同一机位验证日夜、风摆和渲染档位。 [样板验收](../development/render-template-lab.md)

| 主题 | 本地代码入口 | 可验证能力 |
| --- | --- | --- |
| [树叶、草地与风](vegetation-wind.md) | [风摆材质](../../src/game/templates/three/render/createWindBentMaterial.ts) · [地形布点](../../src/game/templates/three/model/sampleTerrainPlacements.ts) · [植被实例](../../apps/render-template-lab/src/three/model/vegetation.ts) | 树干和树冠分层、地表密度布草、共享风场和固定根部 |
| [水面与岸线](water.md) | [岸线水面材质](../../src/game/templates/three/render/createShorelineWaterMaterial.ts) · [带状几何](../../src/game/templates/three/model/createRibbonGeometry.ts) | 浅深水色、碎波、岸边亮线、共用边线 |
| 地表渲染 | [地形着色材质](../../src/game/templates/three/render/createTerrainSurfaceMaterial.ts) · [地形数据图](../../src/framework/rendering/world/createTerrainField.ts) | 铺装与植被通道着色，CPU 和 GPU 共用数据 |
| [灯光与 HDR 色彩](lighting-hdr.md) | [局部光晕](../../src/game/templates/three/render/createRadialGlow.ts) · [日夜灯光](../../apps/render-template-lab/src/three/render/riverLighting.ts) | 局部照明、线性高亮、色调映射和光晕 |
| [场景文字](world-text.md) | [框架世界文字](../../src/framework/rendering/world/createWorldLabel.ts) · [字图生成](../../scripts/build-render-template-lab-labels.py) | 图集字面、场景遮挡、UV 揭示和局部字光 |
| [建模与 GLB 交付](modeling.md) | [带状几何](../../src/game/templates/three/model/createRibbonGeometry.ts) · [站房模型](../../apps/render-template-lab/src/three/model/station.ts) · [GLB 加载桥](../../src/framework/assets/model/createRuntimeGLTFLoader.ts) | 程序几何、实例锚点和已有 GLB 资源链路 |
| [锚点摆放](modeling.md#锚点摆放) | [锚点与子网格矩阵](../../src/game/templates/three/model/getAnchoredMeshParts.ts) · [实例化路灯](../../apps/render-template-lab/src/three/model/station.ts) | 单网格及多子网格使用同一布局，可继续按材质合批 |
| [日夜参数插值](lighting-hdr.md#日夜参数插值) | [日夜光照](../../src/game/templates/three/render/createDayLighting.ts) · [河湾日夜配置](../../apps/render-template-lab/src/three/render/riverLighting.ts) | 循环时点、线性色彩插值及雾距 |

首批外部取材基线为 `folio-2025` 的 `70764a9`。源码链接保留版本和成员名。附图用于辨认效果，样板的场景、模型与字图由本项目制作。 [上游源码版本](https://github.com/brunosimon/folio-2025/tree/70764a94756cc4de564e493c8ba46c4b5fe03ed1) · [上游许可](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/license.md)

风场、地形取样和世界文字等通用机制位于 `src/framework/rendering/world/`。模板从框架取用机制，样板 App 提供参数、资源与场景生命周期。全屏 Bloom 和屏幕折射目前处于源码参考阶段。 [框架适配记录](../development/render-template-lab.md#上游系统的框架适配)

## 取用与迭代

1. 从要解决的场景问题出发，写明目标视口、主体、需要的效果和预算。记录所用模板及本项目调整的参数。
2. 用原场景状态或轻量实现作基线。截图固定机位、视口和 DPR，涉及动画时记录时点或输入。比较轮廓、遮挡、可读性与切换结果，同时采集绘制调用、三角形及目标设备帧时。
3. 新的可执行模板收录**本地实现、最小参数、资源与释放约定、样板调用、实测结果**，需要素材时记录本地资源位置和许可。只有上游分析的条目保留源码参考状态。跑过样板后记下 WebGL2 或微信实测的具体环境和结果。
4. 发现问题时先修样例和参数说明，保留可复现的失败条件。移植给第二个项目时，回填参数差异和验收结果。出现明确共用需求后，将与风格无关的代码提到框架或公共业务。 [项目工作流](../AGENT_WORKFLOW.md) · [开发经验目录](../development/reuse.md)

借鉴整张场景参考时，增加一次组合效果对照。先核对机位和主体屏占比，随后看地面材质、植被体块、近远层次、明暗主体及文字高亮。单项开关和性能对照用于确认组件的行为，组合截图用于确认各层能否形成预期画面。 [河湾样板视觉复审](../development/render-template-lab.md#视觉复审)
