# 使用与验证

## 在 DeepSeek Harness 中调用 Skill

将 `dsh-window-tea/` 整个文件夹复制到所需工作区的 `.dsh/skills/`，或复制到 `$DSH_HOME/skills/`（默认 `~/.dsh/skills/`）用于个人的其他工作区。然后在会话中调用 `/dsh-window-tea`。Skill 负责指导安装和修改，布局由同目录内的 Cordis 主题包渲染。

## 预览与只读诊断

直接打开 [docs/preview.html](../docs/preview.html)，保留它与 `assets/` 的相对位置。预览加载本地 `client.js`，输入框不会发送内容。它使用模拟页面，不能证明真实客户端兼容性。

在 Skill 根目录执行下列命令。无需先安装 npm 依赖。

```powershell
node scripts/diagnose.mjs
node scripts/diagnose.mjs --profile desktop --json
```

诊断优先使用 `--profile`，其次读取 `DSH_PROFILE`，都没有时分别检查 desktop 和 web。脚本只读取本地包清单并比较构建内容，尝试用 `dsh --version` 获取版本。Windows 可用 `--harness "D:\deepseek-harness\DeepSeek Harness.exe"` 指定实际路径读取文件版本。构建异常或清单解析失败时退出码为 1。浏览器信息用于判断测试环境，实际启动由测试验证。

当 `dsh.profile.bundles` 为字符串列表时，诊断会区分已列入和未列入加载清单的皮肤。未列入的皮肤不会触发重叠提示。若清单格式不明，保留候选提示，并在插件管理器核对实际启用状态。检查已安装包是否和源码版本一致。若已声明但安装文件缺失，再按用户需求修复安装。

## 安装桌面主题

Windows 使用 PowerShell 7、Node.js 24 和系统 tar.exe。先启动一次 Harness 初始化 desktop，再完全退出。从 Skill 根目录运行以下命令，按需选择一条。

```powershell
pwsh -File ./scripts/windows.ps1 install
pwsh -File ./scripts/windows.ps1 update
pwsh -File ./scripts/windows.ps1 verify
pwsh -File ./scripts/windows.ps1 backup
pwsh -File ./scripts/windows.ps1 rollback -BackupId '替换成备份编号'
pwsh -File ./scripts/windows.ps1 uninstall
```

脚本只操作 desktop。自动查找常见安装路径，多个安装时请追加 `-Harness "D:\deepseek-harness\DeepSeek Harness.exe"` 指定目标。只读 verify 比对当前源码目录和安装目录的六个文件。诊断同时报告已安装 client.js 的 SHA-256。更新前检查可能冲突的皮肤，脚本不会停用其他插件。

变更前在 `$DSH_HOME/backups/warm-note`（默认位于用户目录的 .dsh 下）保存清单和旧主题，控制台会打印编号。更新时使用内容哈希区分缓存，失败时尝试经本机 CLI 重装原主题。回滚仅适用于含旧包的备份，不会覆盖整个 profile 或恢复其他插件。首次安装后需要撤销时使用 uninstall。安装目录损坏或 CLI 无法运行时请保留备份，先排除对应故障。

在桌面应用的插件管理中添加本地 bundle，选取 `assets/window-tea-theme/`，其中 `package.json` 与 `cordis.patch.yml` 同级。首次使用命令行安装时，先打开一次 Harness 桌面端初始化配置，再从应用菜单或托盘完全退出。按下方的构建步骤生成 tarball，从 Skill 根目录运行以下命令并重新打开客户端。

```powershell
dsh plugin --profile desktop add (Resolve-Path './assets/dsh-window-tea-theme-1.0.0.tgz').Path
```

若本地包与旧包的版本号及文件名都相同，安装器可能复用缓存。此时用内容校验值区分文件名，重新添加并核对加载目录中的 `client.js`。仅开启一个接管当前皮肤的插件，以免多个插件同时改变背景和边框。深色模式自动沿用 Harness 原生视觉，切到浅色即可查看主题。

关闭主题时可在插件管理中禁用或移除该插件。命令行移除使用发布包名。

```powershell
dsh plugin --profile desktop remove dsh-window-tea-theme
```

## 菜单与偏好

- 浅绿纸、淡黄纸、雾蓝纸、樱粉纸、燕麦白同步影响会话、侧栏、菜单和管理页。
- 极简只保留纸色和纸纹。适中添加花边、拱窗、甜点桌和花信。丰富再开启花束与飘落花瓣。切换预设会覆盖单项开关，保留纸色和花瓣参数。
- 展开「自定义插画与花瓣」独立控制插画。花瓣总数为 2–12 片，左右均分，空间不足的一侧会隐藏。速度 50%–200%，不透明度 10%–100%。开启「花瓣飘动」且系统允许动画时生效。
- 静读优先于装饰设置，关闭后恢复所选组合。「恢复默认设置」恢复浅绿纸、丰富、关闭静读、12 片、100% 速度、58% 不透明度。首次读取会继承旧版纸色、静读和花瓣选择。

## Windows 布局回归

长会话回归时检查滚动前后消息列、花束及输入框边界。滚动测试统计页面查询次数，不能直接换算为帧率或 CPU 降幅。多插件环境可依次打开 dsh-context 的上下文统计、dsh-cost-meter 的费用弹窗及设置中的 OpenAI Codex 页面。模态弹窗期间应隐藏温笺入口，关闭后恢复单个入口。只读检查不需要登录、发起模型请求或记录对话正文。

在 `assets/window-tea-theme/` 内完成下方的依赖安装和构建后，运行以下 PowerShell 命令可单独生成 JSON 报告。

```powershell
$env:WARM_NOTE_REPORT = '../windows-layout-1.0.0.json'
npm.cmd run test:windows
```

测试在同一预览窗口连续切换模拟分辨率和设备像素比，检查新会话、对话中、检查器展开三种状态，并回到原尺寸验证布局恢复。报告记录 CSS 尺寸、设备像素比、各道具宽度和冲突项。Windows 系统缩放设置保持不变。

界面升级后先找原生标记，缺失时再在同一主面板内检查可见表单、消息日志、标题和编辑器的位置。多个候选表单无法区分时隐藏插画。第三方悬浮按钮可用 `data-window-tea-avoid` 显式标记占用的边界。

## 编辑、构建和检查

本地发布检查需要 Python 3.10+、Node.js 24、PowerShell 7。安装测试使用临时目录和模拟 CLI，在可见真实桌面进程的终端中请先正常退出 Harness。运行以下命令只会在本机生成产物。

```powershell
Push-Location assets/window-tea-theme
$env:WARM_NOTE_REPORT = '../windows-layout-1.0.0.json'
npm.cmd ci
npm.cmd run build
npm.cmd test
if ($LASTEXITCODE) { throw '测试未通过' }
npm.cmd pack --pack-destination ..
Pop-Location
python scripts/release.py
```

从源码安装时若自动定位失败，请明确指定 exe。维护脚本只查询常见安装目录与卸载登记，多个候选不会自动选取。相同包重复更新会跳过写入。回滚前保留原备份目录及 hashes.txt，验证失败不要手工覆盖当前 profile。

从 `assets/window-tea-theme/` 运行以下命令。构建只依赖 Node.js，`client.js` 会内嵌 CSS 和透明插画。测试使用 Playwright Chromium。发布新版本时更新 `package.json` 的版本，并同步安装示例指向的 tarball 名称。

```powershell
npm.cmd ci
npx.cmd playwright install chromium
npm.cmd run build
npm.cmd test
npm.cmd pack --pack-destination ..
```

Windows 缺少 Playwright Chromium 时，测试会尝试本机 Chrome 或 Edge。可用 `$env:WARM_NOTE_BROWSER_CHANNEL = 'chrome'` 或 `'msedge'` 显式选择。下列检查从默认丰富模式开始。

- 在空会话检查上方拱窗、左下雏菊和右下郁金香。甜点桌在输入框中轴下方，常规宽度约为输入框的 75%，大屏最多为 90%。桌景收起时，仍有空间的花束应保留。确认左栏花信可点击，列表变长时检查迷你信封和菜单中的「今日花信」。
- 检查主面板外沿的扇贝形花边与浅绿纸背景的纤维纸纹。花边不参与布局或点击命中，空会话和已有对话均应显示，静读时两种装饰均隐藏。
- 点开「温笺（Warm Note）」，在「浅绿纸」和「淡黄纸」间切换，检查菜单、侧栏选中项和输入框聚焦边线同步变色。开启静读时应收起插画，保留聊天和所选纸色。退出静读后，验证茶桌微光，点击花信换茶签，并用 Escape 收起花信。
- 进入已有对话，检查拱窗、甜点桌和花信收起，两束下角花朵避开消息列和输入框。拖动原生宽度手柄或打开右侧检查器时，花束只在仍有空间的一侧展示。右上角空间不足时检查短标签「温笺」，确认菜单能展开且避开原生按钮。
- 用左栏切换插件、自动化任务和上下文洞察。连续观察面板位置与尺寸，检查内容区延续当前纸色与花边，页面仍可滚动，顶栏、卡片与按钮仍可操作。返回会话时检查桌景恢复。
- 在已有会话的顶部切换「轨迹」「上下文」「编队」。dsh-context 的 `[data-lc-surface]` 和 `.lc-root` 即使隐藏输入框也应保留纸色、花边和温笺菜单。检查统计卡片、标签选中态和茶色边框，保留图例、告警及用量颜色。返回「对话」后确认正常避让。
- 在「温笺（Warm Note）」切换「花瓣飘动」，确认已有消息时花瓣仅在两侧留白飘落。静读或启用系统减少动态效果时暂停飘落。
- 打开右侧栏，检查工具区及文件列表底色。依次打开账号菜单、设置、会话「更多操作」和应用菜单，确认卡片、菜单背景和输入框跟随纸色。设置弹窗打开时，插画和温笺按钮应收起，关闭后恢复。
- 五种纸色通过浅色模式下的 `body[data-window-tea-paper]` 同步到右栏及挂在会话区之外的弹层。Windows 桌面端监听 `body.style` 更新标题栏按钮，切换纸色时检查右上角三个窗口按钮和标题栏底色一致。进入深色模式及卸载主题时，纸色标记和 `--window-tea-active-paper` 均应移除。
- 保留告警、图表、代码块和文档预览专用色。通过 Electron 打开的「应用」「编辑」原生菜单、Windows 文件选择器和独立网页沿用各自的外观。
- 如果主题载入但插画未出现，先检查当前 profile、浅色模式和窗口宽度。源码以 `[data-composer-card]`、`[data-conversation-content]` 识别会话，并从两者的共同容器取边界。连续缺少锚点时，插画层会出现 `data-window-tea-degraded="missing-chat-anchors"`，锚点恢复后会自动移除标记。升级后这些钩子变动时，优先适配 `scene.js`。
