# 建模与 GLB 交付模板

适合将 Blender 资产、程序化模型与场景代码一起交付。先约定尺度、角色或关卡的交互范围，以及哪些部件需要动画、拾取和单独剔除。

## 文件与节点

| 对象 | 交付约定 |
| --- | --- |
| 场景尺度 | glTF 使用米和 +Y 向上，资源正面约定 +Z。导出前用门、台阶或角色高度作参照，导出后在 Three.js 检查尺寸、朝向和包围盒。 |
| 主模型和原点 | 树从根部生长，门沿铰链转动，地面家具从底面插入。以功能锚点定义原点。将希望分开操作、动画或实例化的部件保持独立。 |
| 参考节点 | 重复物件可交付一个原型和一组参考节点，例如 `ref_tree_001`。声明按父级还是世界矩阵读取。节点命名是资产与 App 之间的约定，随一份真实导出物验证。 |
| 可见网格和碰撞体 | 复杂外观可配盒、球或凸包等简化形状。标明节点、局部偏移、轴向及包围范围。场景里的碰撞体用于调试与物理，主模型按画面需求选择细节。 |
| 材质与打包 | 可合批的部件尽量复用材质。区分颜色贴图与数据贴图，明确透明、发光和渲染顺序。通过目标清单声明资源来源，保留外部贴图与缓冲区的相对路径。 |

[glTF 2.0 规范](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#coordinate-system-and-units) · [框架资源约定](../AGENT_WORKFLOW.md#3-声明主包和运行资源)

上游把模型和参考节点分开，树木实例从参考矩阵读取位置；对象构建按节点前缀识别 `trimesh`、`hull` 等碰撞类型。可借用这种合同。只有业务确实采用同一命名并验证导出后，才写共享解析层。 [树木参考矩阵](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/World/Trees.js#L41) · [碰撞节点](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/Objects.js#L111)

## 锚点摆放

`getAnchoredMeshParts(layout, prefix, model)` 从布局树读取指定前缀的锚点，把静态模型的各子网格放到每个锚点下。输入可用 GLB 加载后的场景树，也可用程序组装的对象树。输出矩阵相对于布局根节点，模型根节点作为原点。使用正缩放的静态网格，按几何和材质把矩阵交给 `createStaticInstances`。实例与共享几何、材质由调用场景分别释放。 [模板](../../src/game/templates/three/model/getAnchoredMeshParts.ts) · [站房路灯](../../apps/render-template-lab/src/three/model/station.ts)

## 验收交接

1. 保存可编辑源资产、导出参数和最终 GLB。注明资源许可、贴图来源、关键尺寸、轴向、锚点和节点名。
2. 在粗模和正式材质下分别检查构图、接缝、法线、透明队列、阴影以及可交互边界。重复地物对比独立网格和实例的可见范围。
3. 用实际加载器验证模型、外部缓冲和贴图。记录首屏和退出释放，按构建报告核对主包、分包与资源引用。

程序建模可直接使用带状几何模板，传入 Z 范围、细分段数和两条边。相邻网格共享边线采样，空间锚点和建筑部件参考河湾站房。GLB 装配与外部资源参考海上避难所。 [带状几何](../../src/game/templates/three/model/createRibbonGeometry.ts) · [站房构件](../../apps/render-template-lab/src/three/model/station.ts) · [GLB 读取](../../apps/ocean-shelter/src/three/assets.ts)
