# 多米诺实验台

2026-12-01 新增独立目标 `framework-lab`，用于验收 Rapier 3D、固定步长、刚体姿态同步、静态合批和实例化。首屏打开 19 张牌的直线轨道。弯道有 35 张牌，双轨共 50 张牌，双轨一次推两条路线的首牌。 [App 入口](../../src/game/apps/framework-lab/main.ts) · [轨道](../../src/game/apps/framework-lab/three/tracks.ts)

## 物理引擎选型

框架采用 Rapier 3D，锁定官方 `@dimforge/rapier3d@0.21.0`，由需要三维刚体、碰撞或形状查询的 App 按目标启用。纯展示和只需规则判定的 App 可沿用自身逻辑，例如云端筑村按落点、支撑区和稳定度决定结果。当前使用常规 WASM 版本，跨平台确定性需另选确定性变体并验证。 [云端筑村规则](cloud-village.md) · [Rapier 指南](https://rapier.rs/docs/user_guides/javascript/getting_started_js/) · [包变体](https://www.npmjs.com/package/@dimforge/rapier3d/v/0.21.0)

folio-2025 使用 Rapier 处理刚体、碰撞体、事件和车辆。框架参考其物理与渲染对象的分工，并在多米诺实验台验证固定步长、姿态同步和碰撞线框。 [folio-2025 物理实现](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Physics/Physics.js) · [开发经验目录](reuse.md)

## 接入和资源

- 入口先调用 `loadRapier()`，再创建场景。框架复用 `startGame` 的帧循环，在 `SceneSetup.update(delta)` 内固定以 1/60 秒步进，最长追三步。场景释放或重置时调用 Rapier `World.free()`。调试线框取自 `World.debugRender()`。 [WASM 加载](../../src/framework/physics/loadRapier.ts) · [物理世界](../../src/framework/physics/createRapierPhysics.ts) · [场景](../../src/game/apps/framework-lab/three/dominoLab.ts)
- 需要 Rapier 的目标在 `scripts/targets.json` 声明 `"rapier3d": true` 并调用加载器。Web 读取原始 WASM，微信构建将 Brotli 文件和许可放进 `rapier3d-wasm` 分包，挂载后调用 `WXWebAssembly.instantiate`。绑定使用锁定版本的 wasm-bindgen 胶水，更新 Rapier 后需回归加载和物理。主包含 `ui/labels.png`，可用 `python scripts/build-framework-lab-labels.py` 重新生成。 [目标](../../scripts/targets.json) · [构建](../../scripts/build.cjs) · [WXWebAssembly](https://developers.weixin.qq.com/minigame/dev/guide/performance/perf-webassembly.html)
- 轨道底座与标线可选逐件、合批、实例化，三种方式共用摆放数据和材质。骨牌使用各自的刚体与可见网格，调试线框随模拟同步。切换底座绘制方式时保留物理世界，切换轨道或重置时新建世界。 [共享网格工具](../../src/framework/rendering/staticMeshes.ts)

## 本地验证

运行 `npm.cmd run dev:web -- framework-lab` 打开联调页面。首屏和触摸区检查使用 `npm.cmd run test:browser -- framework-lab --hud --device compact --device phone --device desktop`。

Edge 在 390 × 844 视口对同一轨道切换底座绘制方式，关闭碰撞线框。计数来自 Three.js 的 `renderer.info`，对应同一镜头与物体数量。

| 轨道 | 逐件调用 | 合批调用 | 实例化调用 | 三角形 |
| --- | ---: | ---: | ---: | ---: |
| 直线 | 78 | 23 | 23 | 2,760 |
| 弯道 | 142 | 39 | 39 | 5,064 |
| 双轨 | 202 | 54 | 54 | 7,224 |

浏览器触摸回归验证三条轨道分别倒下 19、35 和 50 张。双轨运行中切换合批、打开碰撞线框，再重置为 0/50。320 × 568、390 × 844 和 960 × 540 首屏及 HUD 命中区通过。软件 WebGL 的绘制调用用于验证批处理效果，帧时由目标设备测量。

`npm.cmd run typecheck` 通过。加入 WASM 扩容回归后，`npm.cmd test` 共 98 项，96 项通过，2 项既有 Mistport 测试跳过。Rapier 测试用 Node 解压实际构建的 Brotli 文件，并用标准 WebAssembly 执行微信加载器的回调路径。 [测试](../../tests/framework-lab.test.cjs)

`npm.cmd run build:target -- framework-lab --isolated` 生成 `.build/releases/framework-lab/wechat/`。构建报告中主包约 1.33 MB，`rapier3d-wasm` 分包约 1.01 MB，其中 WASM 为 995,540 字节。无物理对照目标 `controls` 的产物依赖图无 Rapier，资源清单无 WASM 分包。

## 微信 WASM 扩容故障

2026-12-01，开发者在 Windows 微信开发者工具、基础库 3.17.6 启动时收到 `Cannot perform DataView.prototype.getInt32 on a detached ArrayBuffer`。调用栈经过 Rapier 的 `createCollider`，故障出现在首屏碰撞体创建阶段。

Rapier 0.21.0 生成的 wasm-bindgen 胶水会缓存 `DataView`。只要旧缓冲的 `detached` 仍为 `false`，它就会跳过当前内存缓冲区的比较。用随包 WASM 模拟该标志并实际触发 `memory.grow`，复现了相同的错误和调用栈。微信适配从缓冲区的长度和身份判断旧缓存是否失效，浏览器分支继续用标准 WASM 加载。 [微信加载分支](../../src/framework/physics/loadRapier.ts) · [扩容回归](../../tests/framework-lab.test.cjs) · [WebAssembly 内存规范](https://www.w3.org/TR/wasm-js-api-2/)

修复后，扩容两次均可创建碰撞体，三条轨道的连锁和重置回归通过。手机视口的 Web 首屏和 HUD 检查通过。仓库根目录与隔离目录均生成了修复后的微信产物。

## 微信端验收

2026-12-01，开发者确认修复后的 `framework-lab` 在微信开发者工具运行正常，并确认采用 Rapier 3D。微信预览及 iOS、Android 真机的 WASM 初始化、基础库兼容性和帧时待验。

复验时检查分包挂载后出现多米诺实验台和中文 HUD。依次推倒直线、弯道、双轨，用「重置」再次运行，并在双轨倒下过程中切换绘制模式和碰撞体。关注计数、轨道位置、调试轮廓和前后台恢复。
