# 使用与验证

## 在 DeepSeek Harness 中调用 Skill

将 `dsh-window-tea/` 整个文件夹复制到所需工作区的 `.dsh/skills/`，或复制到 `$DSH_HOME/skills/`（默认 `~/.dsh/skills/`）用于个人的其他工作区。然后在会话中调用 `/dsh-window-tea`。Skill 负责指导安装和修改，布局由同目录内的 Cordis 主题包渲染。

## 安装桌面主题

在桌面应用的插件管理中添加本地 bundle，选取 `assets/window-tea-theme/`，其中 `package.json` 与 `cordis.patch.yml` 同级。首次使用命令行安装时，先打开一次 Harness 桌面端初始化配置，再从应用菜单或托盘完全退出。按下方的构建步骤生成 tarball，从 Skill 根目录运行以下命令并重新打开客户端。

```powershell
dsh plugin --profile desktop add (Resolve-Path './assets/dsh-window-tea-theme-0.8.8.tgz').Path
```

使用 `dsh web` 时将命令里的 `desktop` 改为 `web`。仅开启一个接管当前皮肤的插件，以免多个插件同时改变背景和边框。深色模式自动沿用 Harness 原生视觉，切到浅色即可查看主题。

关闭主题时可在插件管理中禁用或移除该插件。命令行移除使用发布包名。

```powershell
dsh plugin --profile desktop remove dsh-window-tea-theme
```

## 编辑、构建和检查

从 `assets/window-tea-theme/` 运行以下命令。构建只依赖 Node.js，`client.js` 会内嵌 CSS 和透明插画。测试使用 Playwright Chromium。发布新版本时更新 `package.json` 的版本，并同步安装示例指向的 tarball 名称。

```powershell
npm.cmd ci
npx.cmd playwright install chromium
npm.cmd run build
npm.cmd test
npm.cmd pack --pack-destination ..
```

- 在空会话检查上方拱窗、左下雏菊和右下郁金香。甜点桌在输入框中轴下方，宽度约为输入框的 75%，空间小时可继续缩小。确认左栏花信宽约半栏、可打开茶签，列表变长时花信缩小或收起。
- 检查主面板外沿的扇贝形花边与浅绿纸背景的纤维纸纹。花边不参与布局或点击命中，空会话和已有对话均应显示，静读时两种装饰均隐藏。
- 点开「温笺（Warm Note）」，在「浅绿纸」和「淡黄纸」间切换，检查菜单、侧栏选中项和输入框聚焦边线同步变色。开启静读时应收起插画，保留聊天和所选纸色。退出静读后，验证茶桌微光，点击花信换茶签，并用 Escape 收起花信。
- 进入已有对话，检查拱窗、甜点桌和花信收起，两束下角花朵避开消息列和输入框。拖动原生宽度手柄或打开右侧检查器时，花束只在仍有空间的一侧展示。右上角空间不足时检查短标签「温笺」，确认菜单能展开且避开原生按钮。
- 用左栏切换插件、自动化任务和上下文洞察。检查内容区延续当前纸色与花边，页面仍可滚动，顶栏、卡片与按钮仍可操作。返回会话时检查桌景恢复。
- 在「温笺（Warm Note）」切换「花瓣飘动」，确认已有消息时花瓣仅在两侧留白飘落。静读或启用系统减少动态效果时暂停飘落。
- 打开原生模态弹窗并切换浅色、深色，检查图层收起和退出主题后的还原。
- 如果主题载入但插画未出现，先检查当前 profile、浅色模式和窗口宽度。源码以 `[data-composer-card]`、`[data-conversation-content]` 识别会话，并从两者的共同容器取边界。连续缺少锚点时，插画层会出现 `data-window-tea-degraded="missing-chat-anchors"`，锚点恢复后会自动移除标记。升级后这些钩子变动时，优先适配 `scene.js`。
