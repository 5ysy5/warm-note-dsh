# 温笺 Warm Note · v1.0.0 Windows 正式版

温笺是 DeepSeek Harness 的水彩桌面主题。新会话里，拱窗、甜点桌和花束围着输入框。对话开始后，插画让出正文和工具调用区域。

**仅支持 Windows 桌面端。** 实测版本为 DeepSeek Harness `0.2.2-rc.1`。其他 Harness 版本尚未验证，macOS 和 Linux 桌面适配留待后续版本。请使用浅色外观，深色和 Windows 高对比度模式保留原生界面。

[下载桌面主题](https://github.com/5ysy5/warm-note-dsh/releases/download/v1.0.0/dsh-window-tea-theme-1.0.0.tgz) · [下载可选 Skill](https://github.com/5ysy5/warm-note-dsh/releases/download/v1.0.0/dsh-window-tea-skill-1.0.0.zip) · [安装](#安装) · [版本记录](CHANGELOG.md)

| 浅绿纸 | 淡黄纸 |
| --- | --- |
| ![浅绿纸桌景](docs/preview.webp) | ![淡黄纸桌景](docs/preview-cream.webp) |

<details>
<summary>查看花瓣动效</summary>

![淡黄纸主题中的飘落花瓣](docs/preview-motion.gif)

</details>

下载并解压 Skill 后，双击打开 [docs/preview.html](docs/preview.html) 即可离线试用新会话、对话中和右侧检查器三种布局。预览不发送消息，也不改动 Harness。

## 安装

在 [v1.0.0 发布页](https://github.com/5ysy5/warm-note-dsh/releases/tag/v1.0.0) 按用途选择附件。只想换肤，下载第一个文件即可。

| 文件 | 用途 |
| --- | --- |
| `dsh-window-tea-theme-1.0.0.tgz` | 桌面主题，内嵌全部插画 |
| `dsh-window-tea-skill-1.0.0.zip` | 可选的助手技能，含预览、源码、诊断及维护脚本 |
| [SHA256SUMS-1.0.0.txt](https://github.com/5ysy5/warm-note-dsh/releases/download/v1.0.0/SHA256SUMS-1.0.0.txt) | 两个安装包的 SHA-256 校验值 |

### 安装桌面主题

1. 将 TGZ 解压到独立文件夹，找到同时包含 `package.json` 和 `cordis.patch.yml` 的 `package` 目录。
2. 在 Harness 左栏打开「插件」，选择添加本地 bundle，选中该目录。请保留这个目录。
3. 重启 Harness，打开新会话，点击右上角「温笺（Warm Note）」。

也可以使用命令行。首次启动 Harness 完成初始化后，从应用菜单或托盘完全退出。在装有 `dsh` 命令的 PowerShell 中进入下载目录运行以下命令，再启动桌面端。

```powershell
Get-FileHash .\dsh-window-tea-theme-1.0.0.tgz -Algorithm SHA256
# 核对发布页的 SHA256SUMS 文件后再安装
dsh plugin --profile desktop add (Resolve-Path .\dsh-window-tea-theme-1.0.0.tgz).Path
```

### 按需安装 Skill

解压 ZIP，将整个 `dsh-window-tea` 文件夹复制到 `~/.dsh/skills/`，或放到当前工作区的 `.dsh/skills/`。已设置 `DSH_HOME` 时使用该目录下的 `skills/`。确认 `dsh-window-tea/SKILL.md` 在位，再在会话中调用 `/dsh-window-tea`。

> 使用 dsh-window-tea，帮我调整浅绿纸的背景纹理，并检查窄窗和检查器展开时的布局。

## 快速上手

- **换纸和调整插画**　选择浅绿纸、淡黄纸、雾蓝纸、樱粉纸或燕麦白。先试极简、适中、丰富三档，再展开「自定义插画与花瓣」调整单件装饰和花瓣参数。
- **看花信**　打开左栏信封换一张茶签。列表太长时信封会缩小或收起，可从温笺菜单打开「今日花信」。
- **静读与节能**　静读隐藏装饰，关闭后恢复原有选择。节能保留静态插画，暂停纸纹、花瓣及茶桌微光。
- **窄窗与长对话**　插画会根据输入框、正文和右侧栏的可用空间移动或收起。放大窗口后会自动恢复。

## 升级、回滚与卸载

从旧版升级会继承本机纸色、静读和花瓣偏好。替换 Skill 前请备份自行修改的文件。使用图形界面时更新原有 bundle，避免同时启用多个皮肤。需要恢复原生外观时，在插件管理中停用或移除 `dsh-window-tea-theme`。

如需自动备份，从解压后的 Skill 根目录或项目根目录运行以下命令。需要 PowerShell 7、Node.js 24 和系统 tar.exe。写入前请完全退出 Harness。

```powershell
node scripts/diagnose.mjs --profile desktop
pwsh -File ./scripts/windows.ps1 update
pwsh -File ./scripts/windows.ps1 verify
```

首次安装时把 `update` 换成 `install`。无法自动定位时追加 `-Harness "D:\deepseek-harness\DeepSeek Harness.exe"`，路径按实际情况填写。保存脚本打印的备份编号，具体操作见[安装与回滚](references/usage.md#安装桌面主题)。

## 兼容性和验证范围

Windows 实测覆盖 150% 缩放、最小化恢复、设置弹窗、长会话滚动及插件页面。已检查 dsh-context 0.87.1 的统计页面、dsh-cost-meter 1.9.87 的费用弹窗和 dsh-codex 0.3.2 的设置页。未验证实际付费、登录或模型请求。

浏览器回归包含 54 组模拟窗口布局，覆盖 100% 至 200% 缩放、4K、超宽屏、竖屏和分屏。Linux CI 用于浏览器回归，不代表支持 Linux 桌面端。

## 文档与开发

[Skill 入口](SKILL.md) · [构建、测试与排查](references/usage.md) · [视觉规范](references/visual.md) · [主题源码](assets/window-tea-theme/) · [反馈问题](https://github.com/5ysy5/warm-note-dsh/issues)

[GitHub Actions](.github/workflows/check-theme.yml) 在 Windows 和 Ubuntu 上执行测试并检查生成文件。维护者完成 Windows 测试和主题打包后，在根目录执行 `python scripts/release.py` 生成 Skill ZIP 和校验清单。

## 许可

代码及文档采用 [MIT 许可证](LICENSE)，版权署名为 5ysy5。插画、纸纹、效果图及动图的使用范围见[素材说明](assets/window-tea-theme/ASSET-NOTICE.md)。
