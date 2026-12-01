# 水面与岸线模板

适合俯视或斜视的风格化河流、湖泊和港湾。先选水体需要承担的功能，例如浅深辨识、漂浮物穿插、折射或倒影。用途决定采样数据和渲染成本。

## WebGL2 岸线水面

- **输入**　岸线或岸边距离场、水位、浅水色、深水色、高光色、波纹方向和动画速度。需要地形遮挡时先在几何阶段核对水岸交界。
- **生成**　用带状几何模板生成网格，水网格、岸坡、卵石和草地共用 `bankEdge(z)`。水面材质从地形图 B 通道读取浅深权重，沿 U=1 的岸边生成亮线。向材质传入时间、风强、带宽与地形图，再用 `setPalette` 更换颜色。 [材质模板](../../src/game/templates/three/render/createShorelineWaterMaterial.ts) · [水面装配](../../src/game/apps/render-template-lab/three/render/water.ts) · [地形图](../../src/framework/rendering/world/createTerrainField.ts)
- **验收**　近岸检查缝隙、水纹方向和网格交界，远景检查深浅过渡。日夜切换后看波纹是否盖住浅深关系。固定视口观察波纹采样是否闪烁，按屏幕面积和设备帧时评估片元开销。

海上场景可参考已经接入的海面与场景材质。 [盐风庇护所](../development/saltwind-haven.md) · [海上避难所](../development/ocean-shelter.md)

## 折射与屏幕模糊

上游 `WaterSurface` 使用 TSL，根据视口深度差、地形和噪声组合水色及边缘。其高质量分支会采样 `viewportSharedTexture`，以 `hashBlur` 处理水面背后的颜色。 [深度与颜色](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/World/WaterSurface.js#L180) · [屏幕模糊分支](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/World/WaterSurface.js#L248)

需要折射时，先明确哪些不透明对象进入颜色和深度通道，再定 RT 分辨率、更新频率、透明排序和回退。与 Pixi HUD 同屏时，额外检查水面取样时序、渲染目标恢复、窗口缩放和前后台。该分支保留上游实现证据，样板使用前一节的岸线 UV 路径。
