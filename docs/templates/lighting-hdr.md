# 灯光与 HDR 色彩模板

适用于日夜切换、霓虹标识、灯具和希望保留高光层次的风格化场景。先确定主光方向、环境补光、材质基础色和点亮区域。

## 日夜参数插值

`createDayLighting` 接收按时间排序且等距的关键帧。配置天空色、太阳色与强度、半球光颜色与强度，以及雾距。输入 `0–1` 的时点，末帧与首帧间也连续插值。背景和雾共用天空色，Three.js 在线性工作空间插值，调用方负责设置阴影、曝光和材质响应。河湾样板的日景与暮色开关调用同一函数。 [模板](../../src/game/templates/three/render/createDayLighting.ts) · [样板](../../apps/render-template-lab/src/three/render/riverLighting.ts)

## 主光和局部照明

上游 `Ligthing.js` 以视野范围调整定向光的阴影相机，并维护偏移、法线偏移及画质相关参数。`DayCycles` 负责时段变化，路灯把灯体与玻璃材质分开管理。 [灯光](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/Ligthing.js#L16) · [昼夜](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/Cycles/DayCycles.js) · [路灯](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/World/PoleLights.js)

河湾样板用定向光定义轮廓和投影，半球光维持植被暗部，一盏有限作用范围的点光照亮站台。灯体发光材质负责亮源，局部光晕模板生成可供多个 Sprite 共用的加色材质和径向纹理。场景退出时释放两者。站房静止且日夜共用光向，静态阴影可以复用。改变光向、投影物或接收面后需重绘阴影。 [日夜参数](../../apps/render-template-lab/src/three/render/riverLighting.ts) · [站房灯具](../../apps/render-template-lab/src/three/render/stationLighting.ts) · [光晕模板](../../src/game/templates/three/render/createRadialGlow.ts)

## 颜色与高亮

| 要素 | 生成时指定 |
| --- | --- |
| 颜色纹理 | 颜色图和发光颜色图用 sRGB，粗糙度、法线、深度和遮罩保持数据色彩空间。 |
| 线性高亮 | 线性工作空间内允许高于 1 的能量。河湾的暮色灯芯用 `emissiveIntensity` 3.3，再经 ACES 色调映射输出。 |
| 光晕与 Bloom | 局部光晕只负责少量灯源。上游 `Rendering` 用 TSL 构建全屏 Bloom，并按画质调整 mip 数及景深。搭建全屏版本时另测渲染目标、缩放、Pixi HUD 层序和设备帧时。 |
| HDR 环境贴图 | 用于环境照明和反射。沿用现有海上避难所的 HDR 资源读取和环境设置，固定曝光检查高光与阴影。 |

[Three.js 色彩管理](https://threejs.org/manual/#en/color-management) · [上游渲染分档](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/Rendering.js#L66) · [项目 HDR 加载案例](../../apps/ocean-shelter/src/three/OceanShelter.ts#L2522)

固定相机比较日夜和轻量档。先检查暗部是否分得清，再检查文字、灯芯和亮边是否糊成一片。保留易于辨认的亮度主体。河湾样板验证线性高亮和局部光晕，HDR 环境贴图与全屏 Bloom 各有独立的适用条件和验证路径。
