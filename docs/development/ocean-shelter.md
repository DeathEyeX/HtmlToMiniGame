# 海上避难所开发记录

## 独立 App 迁移

**范围**　2026-11-23，`ocean-shelter`，源码基线可查 `d845c47`。

**背景**　将 HTML 原型中的 UI 和 Three.js 场景迁到微信小游戏。早期接线曾放在 Showcase 首页，最终确认由独立构建目标直达全船总览。

**改动**　场景创建与动画、相机及触摸、Pixi HUD、素材读取分别由 App 自己的模块负责。单指转船、双指缩放、舱室清单、船员、垂钓甲板、海况、总览和温室移栽工作台都由该目标装配。检查入口、分包或切换构建后的资源残留时，先对照目标清单。 [入口](../../src/game/apps/ocean-shelter/main.ts) · [场景](../../src/game/apps/ocean-shelter/three/OceanShelter.ts) · [镜头](../../src/game/apps/ocean-shelter/three/OceanCamera.ts) · [HUD](../../src/game/apps/ocean-shelter/hud/OceanShelterHud.ts) · [目标清单](../../scripts/targets.json)

**验证**　`npm.cmd run build:target -- ocean-shelter` 构建后，微信开发者工具直接显示全船总览。迁移阶段实测过温室聚焦、工作台特写和返回总览。目标隔离由自动测试覆盖。 [构建隔离测试](../../tests/build-targets.test.cjs)

## 场景素材分离

**范围**　2026-11-24，`ocean-shelter`，默认微信分包和远程构建均纳入验证。

**改动**　HUD 源文件位于 `media/ocean-shelter/packaged/ui/`。场景素材位于 `media/ocean-shelter/runtime/`，其中 `models/galley/` 保持 GLB 与外部贴图的相对路径。App 用同一个运行资源源读取模型和其贴图。遇到字形缺失时，查 `hud/hudCopy.ts`、`content.ts` 与生成脚本，修改文案后重建字形图集。 [场景资源](../../src/game/apps/ocean-shelter/three/assets.ts) · [HUD 资源](../../src/game/apps/ocean-shelter/hud/assets.ts) · [字形脚本](../../scripts/build-ocean-glyphs.py) · [框架资源记录](framework.md#主包与运行时资源)

**验证**　默认构建和本机 HTTP 下载版均在微信模拟器显示完整场景与 HUD。服务器记录确认 GLB、外部贴图和 HDR 的请求返回 200。公网 HTTPS 真机链路待验。较早一次真机预览码生成对应上一版资源布局，详情见 [旧素材预览修复](wechat-preview-enoent.md)。

## 竖屏厨房取景对照

**范围**　2026-11-30，用厨房聚焦验证 Three.js 场景技能能否迁移到带外部模型和贴图的 App。两组使用同一模型、源码基线、既有资源和验收条件，其中一组加载项目技能。目标是在 320 × 568 与 390 × 844 下让炉台、锅具和备餐道具更突出，同时保留厨房空间关系、HUD 边距、总览返回和横屏机位。

| 结果 | 常规工作流 | 加载技能 |
| --- | ---: | ---: |
| 首稿通过，后续源码修改轮数 | 0 | 0 |
| 两个竖屏的厨房模型组合投影宽度增幅 | 约 55% | 约 41% |
| 两个竖屏的厨房模型组合投影高度增幅 | 约 55% | 约 40% |
| 320 × 568 下距详情面板 | 约 23 px | 约 45 px |

**采用**　合入留白较充足的方案。仅 03A 厨房竖屏调整镜头中心和放大尺度，保持原观察角度和其他视图。两组均首轮达标，本次未观测到返工差异。 [镜头代码](../../src/game/apps/ocean-shelter/three/OceanCamera.ts) · [相机回归](../../tests/ocean-camera.test.cjs)

**复验**　以连续渲染帧判定相机稳定后采集画面。两种竖屏和 960 × 540 横屏均走通「全船 → 舱室 → 03A 厨房 → 总览」，横屏相机与基线一致。复查厨房的 14 项实际资源请求，含四个 GLB 和炉体外部贴图。对照截图与报告位于 `.build/ocean-shelter-ab/results/`。把稳定机位、主体投影和 HUD 边距的测量方法补入技能参考。 [场景与截图](../../skills/threejs-wechat-scenes/references/visual-review.md)

**交接**　相机回归和微信隔离构建通过。产物在 `.build/releases/ocean-shelter/wechat`，使用默认分包。交接路径覆盖竖屏厨房、返回总览和炉体贴图。当时全仓检查另有 `quark-test` 类型错误和目标隔离断言失败。
