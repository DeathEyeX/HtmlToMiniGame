# WebGL2 参考

- **光照和材质**　先核对材质类型、主辅光方向、`scene.environment`、纹理色彩空间和 tone mapping。颜色贴图和法线／粗糙度等数据贴图使用各自的色彩空间约定。用本地类型核对示例，查看官方的 WebGLRenderer 路径。 [官方色彩管理](https://threejs.org/manual/pages/color-management.html) · [灯光技能](https://www.skills.sh/cloudai-x/threejs-skills/threejs-lighting) · [材质技能](https://www.skills.sh/cloudai-x/threejs-skills/threejs-materials)
- **模型和纹理**　先走现有资源入口，核对文件来源、模型包围盒、比例、轴向与退出后的释放。带外部缓冲区的 glTF 走框架的 GLTF 加载桥。 [海上避难所加载示例](../../../apps/ocean-shelter/src/three/assets.ts) · [Three.js 官方索引](https://threejs.org/docs/llms.txt)
- **绘制成本**　在同场景状态、视口和 DPR 下记录绘制调用、三角形和设备帧时，再看对应瓶颈。重复同类物件可用实例化，静态且同材质的装饰可合批。需要单独选择、动画或剔除的对象保留边界。Three 的 `renderer.info` 与后续 Pixi 绘制分开记录。 [官方 WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer) · [性能技能](https://www.skills.sh/cloudai-x/threejs-skills/threejs-performance)
- **减面顺序**　按模块和几何类型统计面数，先查高重复构件的倒角和分段。依据最近验收机位保留主体轮廓、结构缺口和可见接缝，小件选用投影尺寸足够的分段。改后分别核对模型面数、每帧提交面数和绘制调用，注明实际计入的额外渲染通道，例如阴影。 [铁路检修站复测](../../../docs/development/framework.md#threejs-微信场景技能)
