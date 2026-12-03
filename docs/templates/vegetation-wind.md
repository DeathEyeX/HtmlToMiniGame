# 树叶草地与风模板

适用于低模或风格化地景。先确定植被需要填充的位置、树冠层次和玩家可视范围，随后决定密度及随风程度。

## 树干和树冠

`Trees` 从模型中取得树干和叶片参考点，以 `InstancedMesh` 批量绘制树干。`Foliage` 按参考矩阵生成卡片，使用叶片纹理遮罩，并围绕默认视角调整朝向。树冠通过法线与光向的关系选择两组颜色。独立的 `Leaves` 模块负责飘动的落叶。 [树木](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/World/Trees.js#L41) · [树冠](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/World/Foliage.js#L126) · [落叶](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/World/Leaves.js)

- **输入**　树位、树高、树冠半径、叶片材质、颜色分布、每棵树的叶片数量。
- **WebGL2 样板**　树干和原创折面叶卡分别批绘。用固定种子生成位置、角度与颜色。先给每棵树写入一轮，再写下一轮，调整 `InstancedMesh.count` 时各树同步减量。 [植被代码](../../apps/render-template-lab/src/three/model/vegetation.ts)
- **验收**　用远景辨认树冠轮廓，用近景检查是否露出大片卡片平面。开风后核对可见边界。大区域使用分块实例以保留视锥剔除，采用透明贴图的树冠额外检查边缘和重叠成本。

## 草叶密度

`sampleTerrainPlacements` 以候选点、密度采样、禁植判断、随机数函数和尝试预算生成布点。河湾样板用同一张地形控制图驱动地表着色和草密度，站房底座通过 `blocked` 排除。场景根据输出位置装配实例，并管理实例、材质和风场的释放。给定相同输入与随机序列，可重现布点。 [地形布点](../../src/game/templates/three/model/sampleTerrainPlacements.ts) · [植被装配](../../apps/render-template-lab/src/three/model/vegetation.ts)

`Grass` 从地形数据取颜色、密度及高度，按视角决定叶片朝向，风偏移由叶尖权重和草高衰减。 [上游草地](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/World/Grass.js#L97)

- **输入**　地表高度、允许区域、种子、密度档、草高和朝向。白盒阶段先画路径、房基或水域的禁布区，再补草。
- **WebGL2 样板**　以岸线函数和地形图 G 通道为依据散布草地，避开站台底座和步道。标准档 900 株，轻量档 360 株，共用一套位置序列和材质。 [草叶样例](../../apps/render-template-lab/src/three/model/vegetation.ts) · [地形图](../../src/framework/rendering/world/createTerrainField.ts)
- **验收**　切换低档后仍能辨认草地边界，岸线和步行区域保持清晰。按同机位测量可见范围与三角形。追查性能时区分顶点成本、双面片和透明覆盖。

## 同一片风

上游 `Wind` 用方向、时间、空间频率和两次噪声采样产生位置相关的偏移。草地调用该风场。树冠源码中的顶点风偏移处于注释状态，当前样板的树冠摆动是本项目的实现。 [风场](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/Wind.js#L16) · [树冠顶点路径](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/World/Foliage.js#L140)

WebGL2 适配在世界坐标上采样两层可平铺的噪声，用同一组时间、强度和方向 uniform 驱动树叶与草。直接导入风摆材质并传入风场及摆幅。叶卡局部 Y 从根部 0 到尖端 1，实例包围球留出摆幅。动态投影需要让深度材质同步形变，当前样板以固定树冠体块和静态站房投影为主。 [风摆材质](../../src/game/templates/three/render/createWindBentMaterial.ts) · [框架风场](../../src/framework/rendering/world/createWindField.ts) · [样板验收](../development/render-template-lab.md)
