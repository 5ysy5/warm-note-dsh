---
name: dsh-window-tea
description: 为 Windows 版 DeepSeek Harness 桌面端预览、安装、定制和排查温笺（Warm Note）水彩插画主题。适用于聊天界面美化、换肤、纸色与插画调整、花瓣动效、主题失效及插画遮挡问题。
---

# 温笺（Warm Note） · DeepSeek Harness

从 Skill 根目录使用以下入口。主题源码在 [assets/window-tea-theme](assets/window-tea-theme/)，`client.js` 由构建生成。

## 处理请求

Windows 版优先使用 [桌面维护脚本](scripts/windows.ps1)，根据请求选择 verify、backup、install、update、rollback 或 uninstall。写入操作只面向 desktop，先完成诊断并正常退出应用。核对实际安装文件与源码的哈希，保留备份编号。高对比度、深色、静读和节能均可能按设计隐藏部分效果。

- **只看效果**。提供[离线互动预览](docs/preview.html)或用独立浏览器上下文打开它。可切换新会话、对话中和检查器。预览期间不修改 Harness、安装插件或停用其他皮肤。
- **安装或更新**。先运行 `node scripts/diagnose.mjs`，按[使用与验证](references/usage.md)仅操作用户指定或已确认的 profile。Windows 桌面端通常是 `desktop`。候选皮肤可能已停用，先核实实际冲突。
- **失效或遮挡**。优先只读诊断。核对版本、实际启用状态、深色模式、静读、插画开关与空间，再排查锚点。不要在诊断时自动重装或更改其他插件。
- **调整个人偏好**。优先用右上角菜单选择五种纸色、极简／适中／丰富三档、单独的插画开关和花瓣参数。静读临时隐藏装饰。恢复温笺偏好用「恢复默认设置」，恢复 Harness 原生外观用插件管理器停用温笺。
- **改画法、配色或道具**。先读[视觉规范](references/visual.md)，修改 `artwork/` 或 `tea.css`。保留透明道具、清晰文字和低干扰的中央阅读区。
- **改响应式布局**。按图片比例、原生输入框、消息列和宽度手柄的边界测量。空会话保持居中桌景，在会话列表与底栏之间留出花信。列表变长时切换迷你花信，空间不足时使用菜单「今日花信」。使用 CSS 像素测量，避免叠加系统缩放。已有对话时，两束花只在下方侧边有空位时显示。
- **改互动**。菜单避开原生工具栏，偏好只保存在本机。保留茶桌微光、花信换签、点击外部和 Escape 关闭。花瓣避开阅读区，静读或系统减少动态效果时停用。
- **修复版本兼容性**。先核对当前 Harness 的输入区、两侧栏、`[data-global-panel="true"]` 和深色模式标记。识别出管理页容器时应用纸色和花边，识别出会话布局时按原生输入区测量道具位置。保持 Cordis 卸载清理和原生控件尺寸。

按[使用与验证](references/usage.md#编辑构建和检查)准备测试环境，改动后先运行 `npm run build`，再运行 `npm test`。用 `npm run test:windows` 单独复测窗口布局。报告中分开说明模拟缩放结果和实际验证的 Harness 版本、窗口及显示环境。
