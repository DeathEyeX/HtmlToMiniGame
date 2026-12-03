# 疯狂水世界风海上庇护所开发记录

**范围**　2026-11-24，独立 WebGL1 目标 `mad-water-haven`。首屏以约 44° 斜俯视展示整座海上基地，通过 `startGame` 复用上屏 Canvas、帧循环、触摸分流和 Pixi HUD。 [入口](../../apps/mad-water-haven/src/main.ts) · [目标清单](../../scripts/targets.json)

**场景结构**　中央三层住宅（开放起居层、带环绕露台的卧室层、顶层晒台与坡屋顶阁楼）作为视觉核心，观察塔高约 10 米拉开纵向轮廓，种植区、加工区、淡水区、能源区、捕鱼区各有独立模块节点，主浮台边缘再拼出错位小平台。所有模块从甲板原点起模，`content.ts` 的 `zones` 和 `buildings` 分别控制浮台位置与建筑占地、偏移、旋转和缩放；功能建筑与浮台解耦，可单独替换。 [场景装配](../../apps/mad-water-haven/src/three/scene.ts) · [住宅](../../apps/mad-water-haven/src/three/habitat.ts) · [观察塔](../../apps/mad-water-haven/src/three/lookout.ts) · [浮台与栈桥](../../apps/mad-water-haven/src/three/platforms.ts)

**水下避难所群**　住宅甲板下方通过升降井连接主承压舱，玻璃穹顶透出暖光；左右与前方三个侧舱由带加强环的连廊连接，再挂一个更深的设备舱。前侧观察舱伸出主浮台边缘，默认机位可透过水面看到它的穹顶，作为水下层的视觉线索。潜水镜头降到水面以下约 1.9 米，水面透明度、青绿色雾、背景色与水下层点光源同步切换，另有面向相机的加法光柱。 [水下城](../../apps/mad-water-haven/src/three/depths.ts) · [镜头](../../apps/mad-water-haven/src/three/camera.ts)

**海面与动画**　海面 Shader 与木船、浮标、漂流木共用四组波相位；水面按法线扰动、菲涅耳、太阳高光和平台水线距离场生成泡沫，外圈再叠一层宽而薄的浪。整座基地轻微升沉、横摇和纵摇，风机、皮带轮、炉火、烟雾、海鸟、六名作业人员、水下鱼群、气泡与旗帜持续动画；水下城外的舱体与海床植被保持固定相对位置。 [海洋](../../apps/mad-water-haven/src/three/ocean.ts) · [环境动画](../../apps/mad-water-haven/src/three/life.ts)

**材质与合批**　木质构件用倒角盒和按长轴生成的木纹 UV，波纹铁皮、帆布、塑料浮桶、锈蚀金属和玻璃各用独立材质；卡通三阶渐变保留暖色阴影。几何体按节点与材质合批，描边改为沿顶点法线外扩 2.2 厘米的背面壳，避免整体缩放把屋顶推出去遮住表面。 [建造器](../../apps/mad-water-haven/src/three/kit.ts) · [道具](../../apps/mad-water-haven/src/three/props.ts)

**操作**　点按底部功能区聚焦对应区域，点按「全景」复位。拖动环绕，双指或右侧 `+`、`−` 调整距离。点按「净屏」隐藏 HUD，右上角提示自动消失，点按同一位置恢复。小屏功能区为五列两行，避免三行按钮盖住基地。 [HUD](../../apps/mad-water-haven/src/hud/havenHud.ts)

**资源与扩展**　主包素材为 `apps/mad-water-haven/assets/packaged/ui/glyphs.png`。修改 HUD 文案后执行 `python scripts/build-mad-water-glyphs.py` 重建字形索引和图集；脚本只收集 `content.ts` 中的汉字。场景几何与材质全部由 App 本地生成，不依赖运行时资源分包。新增区域时同步更新 `zones`、`buildings` 和 `scene.ts` 的 `builders`。 [字形脚本](../../scripts/build-mad-water-glyphs.py)

**验证**　`npm.cmd run typecheck` 通过，`npm.cmd test` 36 项全部通过。当时的微信构建通过，`dist/game.bundle.js` 为 WebGL1 构建，主包包含 `dist/resources/packaged/mad-water-haven/ui/glyphs.png`。`npm.cmd run dev:web -- mad-water-haven` 在 642 × 401 横屏和 390 × 844 竖屏联调首屏、七个地面区与「水下城」聚焦、拖动、缩放和净屏，浏览器控制台无错误或着色器警告。微信开发者工具、微信预览和真机触摸待开发者验收。 [验收分工](../AGENT_WORKFLOW.md#5-微信构建与开发者验收)

## 夜景与环境粒子

2026-12-01 在现有 WebGL2 目标 `mad-water-haven` 中增加「夜晚／白天」切换。默认进入白天。切换时保留当前区域及镜头位置，天光、海面、雾色和局部补光随时间过渡。窄屏右侧按钮为系统胶囊留出空间，区域按钮沿用五列两行布局。

夜间海面保留波纹和冷色高光，生活区、观察塔和加工棚的灯位有暖色粒子光晕。加工区甲板前沿的火盆产生火焰与上飘火星，环境中有低密度雾点。进入「水下城」后，镜头周围出现随水流缓慢移动的蓝色粒子。此时暂停水上发射器，夜雾距离随潜水镜头调整，保持舱体、观察窗和海床可见。 [夜间粒子](../../apps/mad-water-haven/src/three/night.ts) · [场景装配](../../apps/mad-water-haven/src/three/scene.ts)

粒子通过共享 `createParticleLayer` 接入。水上和水下共用一张本地生成贴图与材质，按照水面的绘制顺序各用一个批次，同一时刻绘制当前层。按发射速率和最大寿命预估水上最多约 130 个、水下约 120 个同时存活粒子。回到白天后释放粒子层、局部灯光、火盆几何体和粒子贴图。HUD 新增字形仍随主包交付。

320 × 568、390 × 844、960 × 540 的浏览器检查通过，覆盖首帧、HUD 命中、日夜往返、加工区、夜间潜水和净屏。切回白天后粒子层从场景中移除，Three.js 纹理计数回到基线。独立测试核对共享贴图、按视角暂停和几何体释放。类型检查通过，自动回归 90 项通过、2 项按既有约定跳过。截图与报告位于 `.build/mad-water-night/`。

微信独立产物位于 `.build/releases/mad-water-haven/wechat/`。验收路径为「夜晚 → 加工区 → 水下城 → 白天 → 全景」，再复查夜间净屏和恢复 HUD。微信开发者工具、微信预览和真机本次待开发者验收。

### 星空粒子

夜间全景调低俯角，让地平线、星空和基地同时入镜。沿用各功能区和水下城的取景。夜空使用一组 3,400 个星点，在着色器中按各自的亮度、颜色和相位缓慢闪烁。星点随镜头平移并保持世界朝向，甲板结构参与遮挡，远海渐隐到天色。白天和潜水时关闭星点绘制，场景退出时释放点几何体和材质。 [星点](../../apps/mad-water-haven/src/three/stars.ts) · [夜间机位](../../apps/mad-water-haven/src/three/camera.ts)

320 × 568、390 × 844、960 × 540 在浏览器复查了夜间全景、绕场拖动、夜间入水、净屏和返回白天。三个视口的夜间全景均提交 3,400 个点，白天和潜水均为 0。截图和报告位于 `.build/mad-water-stars/`。微信独立产物已更新，模拟器与真机待验。

## Web 构建的 HUD 贴图

`npm.cmd run build:dev -- mad-water-haven --web` 产物包含 `dist/resources/packaged/mad-water-haven/ui/glyphs.png`。在 Edge 用 `file://` 直接打开产物时，3D 场景能绘制，PNG 也能解码，但 Pixi 首次上传图集时触发 `texImage2D` 的 `SecurityError`，HUD 随之停止绘制。

同一产物通过本地 HTTP 子路径访问时，字形图集返回 HTTP 200，标题、底部区域按钮和右侧控制均可见。「夜晚」按钮可切换到「白天」，浏览器控制台没有错误。Web 产物通过 HTTP 或 HTTPS 提供页面及其相对资源。 [本地预览命令](../LOCAL_TOOLS.md#独立发布产物)
