# DSH-Tavern UX Improve · 最小代码覆盖层

这是面向 DSH-Tavern 右侧工作台体验调整的**最小源码/构建产物覆盖层**，不是完整 DSH-Tavern 发行版。

- 上游项目：<https://github.com/flizzywine/dsh-tavern>
- 对比基线提交：`047bbf0e406ac7cefe083aee7157bccdad4c1257`
- 插件版本：`3.7.17`
- 许可证：AGPL-3.0；上游 LICENSE 与第三方声明见本目录 `LICENSE`、`THIRD_PARTY_NOTICES.upstream.md`
- 文件清单与 SHA256：`manifest.json`、`SHA256SUMS.txt`

本覆盖层在保留 DSH-Tavern 原有导入导出与迁移入口的前提下，整理左侧游玩栏和右侧工作台：存档搜索会归一化空格并覆盖当前分组，对局保留稳定序号与手动标题；最近游玩条目可直接切换聊天通道；没有舞台头像的角色可在单人卡或同名主说话人场景下回退到卡面。同时包含分组折叠、预设分流、本局设置、页签清空、统一设计 token/组件样式和系统外观中文文案补丁。功能说明、复现命令和验证记录见仓库根目录的[技术改动与复现手册](../技术改动与复现手册.md)。

> 本项目与 DSH、DSH-Tavern 官方团队无隶属关系。DSH/Tavern 升级后，这些覆盖文件可能被更新覆盖，需要按新版本重新适配。

## 目录映射

`overlay/` 内的路径相对于 DSH-Tavern 安装根目录，也就是包含以下内容的目录：

```text
<DSH_TAVERN_HOME>/
├─ apps/dsh-tavern/
├─ custom-ui/
└─ tools/
```

本次共发布 72 个覆盖文件，包含：

- `apps/dsh-tavern/tavern-plugin/src/client/**`：工作台与左侧游玩栏客户端源码；
- `apps/dsh-tavern/tavern-plugin/packages/dsh-tavern-stage/src/client/**`：舞台气泡、卡面头像兜底和舞台皮肤相关客户端源码；
- `apps/dsh-tavern/tavern-plugin/lib/client.js`：已构建客户端产物；
- `apps/dsh-tavern/tavern-plugin/lib/client-assets/tavern.css`：已合并样式产物；
- `apps/dsh-tavern/bin/profile-installation.mjs`：安装时应用系统外观文案补丁的接入代码；
- `apps/dsh-tavern/bin/system-appearance-title-patch.mjs`：宿主中文文案安全补丁；
- `apps/dsh-tavern/tavern-plugin/package.json`：版本号 `3.7.17`；
- `custom-ui/tavern-overrides.css`：工作台覆盖样式母本；
- `custom-ui/design-system/**`：统一设计 token、组件样式与设计说明；
- `tools/repair-tavern-ui.cjs`：CSS 合并与客户端重建脚本。

不包含 `node_modules/`、运行时、`profiles/`、`profile-data/`、日志、凭据、API Key、人物卡、会话数据、历史快照或本机绝对路径。

## Windows 一键备份 / 安装 / 回滚

适合不想手动敲命令的测试者。请先**完整解压整个压缩包**，不要只把 `.bat` 单独拖出来；`.bat` 必须和同目录的 `scripts/`、`overlay/`、`manifest.json` 放在一起。

1. 完全退出 DSH-Tavern 相关进程。
2. 双击 `1-一键备份当前版本.bat`，只备份本次会涉及的原始文件；也可以直接进入下一步，安装脚本会自动先备份。
3. 双击 `2-一键安装改造版.bat`。首次运行若要求选择目录，请选择包含 `apps/` 文件夹的 DSH-Tavern 安装根目录。
4. 安装完成后启动 Tavern，在浏览器按 **Ctrl + F5** 硬刷新。
5. 如需恢复，退出 Tavern 后双击 `3-一键恢复备份.bat`，默认恢复最近一次备份；也可以按窗口提示选择历史备份。

备份默认保存在：

```text
%LOCALAPPDATA%\DSH-Tavern-UX-Improve\backups\
```

回滚前还会自动创建一次 `before-rollback` 安全备份，因此撤销回滚也有记录。脚本只处理 `manifest.json` 列出的覆盖文件和标准位置的系统外观主题文件，**不会备份或删除人物卡、聊天记录、API Key、日志、profile 数据和完整运行时**。

如果 Windows 或杀毒软件提示未签名脚本，确认压缩包来自本项目发布页后，可选择“更多信息 → 仍要运行”；企业电脑受策略限制时，请使用下面的手动覆盖方式。

## 手动安装前

1. 完全停止 Tavern 服务和相关桌面进程。
2. 备份当前 `apps/dsh-tavern/tavern-plugin/src`、`apps/dsh-tavern/tavern-plugin/lib`、`custom-ui/`（如已存在）和 `tools/repair-tavern-ui.cjs`。
3. 确认当前安装版本与基线接近；跨多个大版本直接覆盖源码或构建产物可能不兼容。

## 直接应用覆盖层

在 PowerShell 7+ 中，进入本覆盖层目录并设置你的 DSH-Tavern 安装根目录：

```powershell
$Root = 'C:\path\to\your\dsh-tavern-home'
Copy-Item -Path .\overlay\* -Destination $Root -Recurse -Force
```

复制后启动服务，在浏览器中按 **Ctrl + F5** 硬刷新。由于已经包含 `lib/client.js` 和 `tavern.css`，仅试用时通常不需要重新构建。

## 从源码重建

如果你继续修改 `tavern-plugin/src/client/**`、`tavern-plugin/packages/dsh-tavern-stage/src/client/**` 或 `custom-ui/**`，在安装根目录执行：

```powershell
# 只改客户端 JS 时
node apps/dsh-tavern/bin/build-tavern-client.mjs

# 改了 custom-ui 样式时；该脚本会合并 CSS，并在需要时重建 client.js
node tools/repair-tavern-ui.cjs $PWD
```

不要直接手改 `apps/dsh-tavern/tavern-plugin/lib/client-assets/tavern.css`，它会被样式合并脚本重新生成。

## 系统外观文案补丁

一键安装脚本会自动尝试应用该补丁；手动复制覆盖层后，也可以在安装根目录执行：

```powershell
node apps/dsh-tavern/bin/system-appearance-title-patch.mjs runtime/node_modules/@deepseek-ai/dsh-client-ui-theme
```

`profile-installation.mjs` 则会在支持的安装/更新流程中调用同一模块。宿主升级后若文案锚点变化，补丁会安全跳过不匹配项，不会强制写入。

## 手动回滚

优先使用 `3-一键恢复备份.bat`。手动恢复时：

1. 停止 Tavern 服务。
2. 从 `%LOCALAPPDATA%\DSH-Tavern-UX-Improve\backups\<安装目录标识>\<时间戳>\files\` 中还原同名文件；安装前不存在的新增文件可移除。
3. 若只还原了 `src/` 或 `custom-ui/`，重新执行对应构建命令。
4. 启动服务并 Ctrl+F5 硬刷新。

本覆盖层不删除上游文件；上游发布包裁剪造成的脚本缺失不属于本补丁，因此未纳入删除操作。

## 校验

发布文件的 SHA256 见 `SHA256SUMS.txt`。可在本目录执行：

```powershell
Get-Content .\SHA256SUMS.txt | ForEach-Object {
  $expected, $relative = $_ -split '  ', 2
  $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $relative).Hash.ToLower()
  [pscustomobject]@{ Path = $relative; Ok = ($actual -eq $expected) }
}
```

## 反馈

提交 Issue 时请附上宿主/Tavern 版本、问题页面、复现步骤、预期与实际结果、截图和控制台报错；不要提交日志 token、API Key、会话、人物卡或其他隐私数据。
