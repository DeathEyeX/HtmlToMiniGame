# Palm Junction（comic-town）

**范围**　2026-11-30。独立目标，用原创美漫风沙漠公路小镇验证 Three.js 场景技能。竖屏先定位餐厅和街道，然后用底部切换查看范围更大、内容更多的版本。 [入口](../../src/game/apps/comic-town/main.ts) · [场景技能](../../skills/threejs-wechat-scenes/SKILL.md)

| 档位 | 地面尺度（场景单位） | 新增内容 | 场景三角形 |
| --- | ---: | --- | ---: |
| Corner | 14.8 × 12.4 | 条纹雨棚餐厅、路牌、主街、老式汽车 | 3,442 |
| Block | 24.2 × 19.8 | 十字路口、斑马线、商铺、坡顶住宅和路灯 | 6,372 |
| Town | 35 × 27.2 | 水塔、加油站、喷泉广场、沙漠休憩区和客运站 | 13,307 |
| District | 46.6 × 37.1 | 公交回车场、车库、凉亭步道、运行中的巴士和站台近景 | 18,071 |

**取景**　镜头保持同一斜俯方向，按地面范围和天际线重新取景。餐厅及周边构件在各档逐级保留，各档只显示自己的地面。固定姿态让相同档位的截图可直接复拍。第一轮截图确认构图后，细化棕榈叶轮廓，并为最大档补上加油站棚架、广场铺砖和前景休憩区。 [场景装配](../../src/game/apps/comic-town/three/scene.ts) · [分档布局](../../src/game/apps/comic-town/three/layout.ts)

**资源**　场景几何、色块、墨线、投影和背景网点都在 App 内生成。以档位合批地形、构件和墨线。表中只统计可见的场景面，背景、轮廓线和 Pixi HUD 另计。主包只新增 `media/comic-town/packaged/ui/labels.png`，可用 `python scripts/build-comic-town-labels.py` 重新烘焙。

**首版验证**　无头 Edge 在 390 × 844、320 × 568 和 960 × 540 下完成 Corner → Block → Town → Corner。每档截图不同，返回 Corner 后场景区域逐像素恢复，控制台没有错误或警告。场景回归检查了占地、三角形、累计可见性、三种视口内的取景和卸载后场景清空。首帧和触摸区可用下面的命令复查。

~~~powershell
npm.cmd run dev:web -- comic-town
npm.cmd run test:browser -- comic-town --device phone --device compact --device desktop --hud
npm.cmd run build:target -- comic-town --isolated
~~~

**交接**　微信独立产物位于 `.build/releases/comic-town/wechat`，当时工作区默认产物为 `cloud-village`。交接路径覆盖首屏、三档来回切换以及手机上的取景和触摸。

## 车站街区对照

**范围**　2026-11-30。在 Town 档十字路口西南的现有地块增加客运站、候车雨棚、铺装广场和接到路缘的步道。保留餐厅、原有道路与固定斜俯方向。 [车站模型](../../src/game/apps/comic-town/three/station.ts) · [场景布局](../../src/game/apps/comic-town/three/layout.ts)

**方法**　两个独立会话使用同一模型、同一份 App 源码、同一任务说明和同一浏览器检查。一组使用项目常规工作流，一组额外读取 Three.js 场景技能。各保留初稿与终稿，核对地块范围、站房与餐厅轮廓、步道接缝、三种视口、HUD 以及 Corner → Block → Town → Corner。

| 结果 | 常规工作流 | 加载技能 |
| --- | ---: | ---: |
| 初稿发现步道在取景中被遮挡 | 是 | 是 |
| 独立反馈修改轮数 | 2 | 1 |
| 车站新增三角形 | 1,245 | 1,058 |
| Town 的 Three.js 绘制调用 | 9 | 9 |

**采用**　合入技能组的候车站。橙色钟塔与青色 BUS 雨棚各自可辨，路缘踏步和绕开原有岩石的路线能从固定机位看见。合入时拉开钟面、BUS 字样和铺装层的深度。技能的按需参考新增了最小视口的道路接缝检查以及最远机位的深度争抢检查。 [构图与截图参考](../../skills/threejs-wechat-scenes/references/visual-review.md)

**复验**　两个样本的初稿、终稿及合入版均完成三种视口的切换。对应的 Corner 和 Block 截图与基线逐字节一致，Town 截图均出现新车站。合入版的 Town 为 9 次 Three.js 绘制、13,309 个三角形，含背景的 2 个三角形。类型检查和 `comic-town --isolated` 构建通过。全仓回归 83 通过、2 跳过、0 失败，默认构建仍为 `cloud-village`。

**限制**　结论来自一对样本。软件 WebGL2 检查记录了绘制次数与几何量。实验截图和报告保存在工作区 `.build/comic-town-station-ab/results/`。

## District 公交街区

**范围**　2026-11-30。第四档把原有场景从 35 × 27.2 扩到 46.6 × 37.1。东南加入与十字路口南段连通的公交回车场、车库和站台，西南的矮凉亭通过步道接回休憩区。竖屏首轮截图显示左前方留白过大，用步道和凉亭补了一处低矮地标，餐厅与钟塔仍然可见。 [街区与巴士](../../src/game/apps/comic-town/three/district.ts)

**运行**　巴士进入 District 时先在站台停留 1.5 秒，再沿圆角回路起步、转弯和回站。路面和车身沿同一条曲线布置，静态构件继续按档合批，独立车身随框架的帧循环更新。其他档位隐藏巴士并暂停其更新。District 在保持斜俯角的同时按地块收紧近远裁剪面。HUD 继续使用同一张主包字形图集，新增第四档按钮。 [分档装配](../../src/game/apps/comic-town/three/scene.ts) · [回归用例](../../tests/comic-town.test.cjs)

**验证**　390 × 844、320 × 568、960 × 540 通过首帧、HUD 和四档切换。浏览器截图检查了停站、行驶转向和重新进入后回到起点。停站和行驶阶段都为 13 次 Three.js 绘制调用、17,674 个三角形（含背景），Town 为 9 次、13,309 个。类型检查与微信构建通过，全仓自动回归 84 通过、2 跳过、0 失败。

**微信确认**　开发者确认了上一版 District 的验收。设备型号和真机帧时未在会话中提供。

## Depot View 站台近景

**范围**　2026-11-30。在 District 选择 `Depot View`，镜头平滑拉近到车库、候车棚和公交回路，按 `Overview` 恢复全景。近景使用小标签，留出建筑和车辆轮廓。焦点覆盖公交回路的最远转弯，切换镜头期间保持同一辆巴士的运行进度。切到其他档位会退出近景。 [镜头](../../src/game/apps/comic-town/three/scene.ts) · [HUD](../../src/game/apps/comic-town/hud/townHud.ts)

**细节**　首张近景截图里原有车库招牌被屋檐遮住。调整到屋檐正面，加上卷帘门、玻璃人行门、候车棚、公交站牌和登车边缘标线。新增构件沿用 District 静态合批和主包字形图集。 [车库和候车区](../../src/game/apps/comic-town/three/district.ts)

**验证**　390 × 844、320 × 568 和 960 × 540 下检查全景、近景停站、行驶转弯、恢复原相机及切档取消过渡。停站、行驶和全景均为 13 次 Three.js 绘制调用、18,073 个三角形（含背景），比上一版增加 399 个三角形。全仓类型检查通过，自动回归 85 通过、2 跳过、0 失败。

**交接**　工作区默认构建和 `.build/releases/comic-town/wechat` 均为站台近景版本。

**微信确认**　开发者已确认本站台近景版本的微信表现通过。设备型号和帧时未在会话中提供。
