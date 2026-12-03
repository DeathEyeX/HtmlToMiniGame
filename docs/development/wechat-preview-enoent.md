# 微信预览读取旧素材

**范围**　2026-11-23，`ocean-shelter` 独立构建，Windows 微信开发者工具 Stable 1.06.2402030。

**现象**　模拟器可进入全船总览，点击「预览」提示 `ENOENT: no such file or directory`，缺失文件为 `dist/media/pixi-ui-probe.png`。

**定位**　当前目标清单、项目配置和 bundle 均无该旧路径，读取发生在预览的其他文件打包阶段。开发者工具历史日志曾记录该路径。重新打开项目、重置文件列表并清除编译缓存后，用户重试仍出现同一错误。定位到旧目录进入了预览打包文件列表，具体缓存来源未确定。

**修复**　在 `project.config.json` 的 `packOptions.ignore` 按目录排除废弃的 `dist/media`。已用安装版开发者工具的过滤逻辑检查该规则，`dist/resources/` 下的当前路径仍可进入打包。 [微信项目配置模板](../../scripts/wechat/project/project.config.json)

**验证**　当时用微信 CLI 执行一次已获授权的预览，成功生成二维码。这次预览早于主包与运行资源分离，验证范围是旧路径报错的修复和当时的游戏包生成。

**复发时**　先用报错中的相对路径对照 `scripts/targets.json`、当前 `dist/`、bundle 中的读取路径和 `packOptions`。如果路径是当前目标所需文件，修正资源声明或加载路径并重建。如果路径属于已废弃产物，检查预览文件列表与排除规则。以实际预览区分本地编译成功与打包成功。 [微信构建与开发者验收](../AGENT_WORKFLOW.md#5-微信构建与开发者验收)

## 模拟器尝试读取已忽略的 App 源文件

目录迁移后，开发者工具提示「获取文件失败」，列出 `apps/webcard/sources/` 下的原网页 JavaScript 及素材压缩脚本 `apps/webcard/scripts/compress.js`。当时的仓库根项目通过 `packOptions.ignore` 排除 `apps/`。排查时检查报错路径是否出现在微信构建依赖图，并核对产物内的 `game.js`、`dist/game.bundle.js` 及 `game.json`。 [配置模板](../../scripts/wechat/project/project.config.json#L20) · [微信入口模板](../../scripts/wechat/project/game.js)

本次依赖图确认这两组 JavaScript 没有进入微信产物。原网页 HTML 在构建时作为文本嵌入，游戏执行代码来自迁移后的 Folio TypeScript。重新构建的独立包通过 bundle、两项分包声明及 178 个声明素材的核对。开发者确认导入独立微信包后，模拟器没有再出现上述提示。继续保留源目录排除规则。目前可执行 `npm.cmd run build:release -- webcard --platform wechat`，将 `.build/releases/webcard/wechat/` 导入微信开发者工具。工作区根包在当时的排查期间已切换为 `mad-water-haven`。 [独立微信产物说明](../LOCAL_TOOLS.md#独立发布产物)
