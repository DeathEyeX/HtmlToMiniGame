# 世界空间文字模板

适合场景里的指示牌、地标、数字和动态标题。先确定文本会不会改、阅读距离、语言集合，以及玩家移动后是否需要被场景遮挡。

## 上游做法

`CareerArea` 从模型里的 `careerText` 网格定位字面，用纹理通道区分字和底色，在线性空间提高字面能量。同时用 UV 与进度比较做揭示。动态年份另用数字纹理选择信息。图示中的霓虹文字与场景高亮一起接受渲染管线处理。 [文字材质](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/World/Areas/CareerArea.js#L87) · [数字纹理](https://github.com/brunosimon/folio-2025/blob/70764a94756cc4de564e493c8ba46c4b5fe03ed1/sources/Game/World/Areas/CareerArea.js#L167)

## 生成与验收

- **固定文字**　离线打包字形与底色遮罩，约定锚点、板面、像素密度和最小视口可读尺寸。框架材质从 R 通道取字形、G 通道取底板可见区，丢弃两个通道都低于阈值的片元。给板面和字面留间距，检查深度争抢和透明描边。 [框架世界文字](../../src/framework/rendering/world/createWorldLabel.ts)
- **动画文字**　使用 UV 与进度 uniform 做显示范围，更新进度即可重新揭示同一张图。帧间改变的数字用图集行列索引或 BitmapText。动态多语言大量出字时，还要验证字形覆盖、断行和请求大小。
- **验收**　在最小视口和实际机位读关键字，验证光源亮起后仍有对比。斜视、遮挡和距离改变时，核对字面位置与板面。手机上对照揭示过程与完成后的全字，世界字与 Pixi HUD 分别检查。

河湾样板的世界字为「河湾观测站」，点击日夜按钮重放 UV 揭示。字体源为构建脚本使用的系统字体，运行时把主包 PNG 当作线性遮罩读取。 [世界字样例](../../src/game/apps/render-template-lab/three/render/stationLighting.ts) · [字图脚本](../../scripts/build-render-template-lab-labels.py)

暮色标准档在同一字面前叠加一层局部光晕，采样字形 R 通道并沿用揭示进度和深度遮挡。轻量档保留字形并停用这层光晕。多处物体需要相互扩散高亮时，评估独立的全屏 Bloom 路径。 [灯光与 HDR 色彩](lighting-hdr.md#颜色与高亮)
