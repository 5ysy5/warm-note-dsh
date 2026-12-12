# 温笺（Warm Note）

温笺（Warm Note）是为 DeepSeek Harness 桌面端打造的柔和水彩主题。半透的拱窗漫进软光，甜点小桌静置于一隅，搭配两款低饱和纸色，把细碎松弛的下午茶感搬进对话界面，让思考与打字都变得舒缓。

[效果导览](#效果导览) · [快速安装](#安装) · [使用指南](#快速上手) · [版本记录](CHANGELOG.md) · [许可](#许可)

项目包含一个 **桌面主题插件**和一个 **Skill**。安装插件后即可使用主题。安装 Skill 后，可以在会话里请助手调整布局、替换插画或排查主题安装。

## 效果导览

| 浅绿纸 | 淡黄纸 |
| --- | --- |
| ![温笺浅绿纸主题效果图](docs/preview.webp) | ![温笺淡黄纸主题效果图](docs/preview-cream.webp) |

<details>
<summary>查看花瓣动效</summary>

![温笺淡黄纸主题中花瓣缓缓飘落的桌面实机动图](docs/preview-motion.gif)

</details>

```mermaid
flowchart LR
    A["新会话<br/>拱窗、甜点桌和下角花束"] --> B["对话中<br/>插画让开正文和输入框"]
    A --> C["左栏管理页<br/>插件、自动化任务、上下文洞察"]
    D["温笺（Warm Note）设置<br/>浅绿纸、淡黄纸、静读与花瓣"] -.-> A
    D -.-> B
    D -.-> C
```

## 安装

### 环境要求

- DeepSeek Harness 桌面端，使用浅色外观。温笺 `0.8.7` 曾在 Windows 的 Harness `0.2.2-rc.1` 上实机验证。`0.8.8` 通过 Chromium 夹具回归，桌面实机尚未复测。
- 即用安装包可直接使用。需要从源码重新打包时，请安装 Node.js 和 npm。

### 1. 安装桌面主题

从 [GitHub Releases](https://github.com/5ysy5/warm-note-dsh/releases/latest) 下载 `dsh-window-tea-theme-0.8.8.tgz`。

- **图形界面**。解压安装包。打开 DeepSeek Harness 的「插件」，在添加插件菜单中选择本地 bundle，选中解压后的 `package` 文件夹。该目录包含 `package.json` 和 `cordis.patch.yml`。
- **命令行**。首次安装前先打开一次 DeepSeek Harness，初始化桌面配置，再从应用菜单或托盘完全退出。在安装包的下载目录运行 `dsh plugin --profile desktop add (Resolve-Path './dsh-window-tea-theme-0.8.8.tgz').Path`。

安装完成后重启 Harness，打开新会话即可查看。

<details>
<summary><b>从源码安装</b></summary>

初始化桌面配置并完全退出 Harness 后，从项目根目录运行以下 PowerShell 命令。通过图形界面安装时，可以直接选择源码中的 `assets/window-tea-theme` 文件夹作为本地 bundle。

```powershell
Push-Location ./assets/window-tea-theme
npm.cmd pack --pack-destination ..
Pop-Location
dsh plugin --profile desktop add (Resolve-Path './assets/dsh-window-tea-theme-0.8.8.tgz').Path
```

</details>

### 2. 按需安装 Skill

从 [GitHub Releases](https://github.com/5ysy5/warm-note-dsh/releases/latest) 下载并解压 `dsh-window-tea-skill-0.8.8.zip`。把包含 `SKILL.md` 的 `dsh-window-tea` 文件夹复制到以下一个位置。

| 安装范围 | 目录 |
| --- | --- |
| 当前工作区 | `<工作区>/.dsh/skills/dsh-window-tea/` |
| 当前用户 | `~/.dsh/skills/dsh-window-tea/` |

如果自定义了 `DSH_HOME`，个人安装使用该目录下的 `skills/`。安装后在 DeepSeek Harness 会话中调用 `/dsh-window-tea`。更多选项见 [安装与验证](references/usage.md)。

## 快速上手

1. 打开新会话，点击右上角「温笺（Warm Note）」，试试浅绿纸和淡黄纸。
2. 点击左栏花信打开茶签，点击甜点桌查看微光。
3. 进入已有对话，打开右侧检查器，查看插画如何让出阅读和输入空间。

装好 Skill 后，可以直接说：

> 使用 dsh-window-tea，帮我调整浅绿纸的背景纹理，并检查窄窗和检查器展开时的布局。

## 更新与卸载

更新时用新版 bundle 替换当前主题，再重启桌面端。若需要停用，可在插件管理中关闭或移除 `dsh-window-tea-theme`。手动安装的 Skill 可以从所选 `skills` 目录移除。

## 文档与开发

| 主题 | 入口 |
| --- | --- |
| Skill 入口 | [SKILL.md](SKILL.md) |
| 安装、构建与回归检查 | [使用与验证](references/usage.md) |
| 配色与插画风格 | [视觉规范](references/visual.md) |
| 插件源码 | [assets/window-tea-theme](assets/window-tea-theme/) |

在 `assets/window-tea-theme/` 使用 Node.js 24 安装测试依赖、刷新 `client.js`，并运行布局和浏览器测试。

```powershell
npm.cmd ci
npx.cmd playwright install chromium
npm.cmd run build
npm.cmd test
```

[GitHub Actions](.github/workflows/check-theme.yml) 在推送和提交 PR 后执行这些检查，并核对重新构建的 `client.js`。Chromium 使用模拟 Harness 结构覆盖空会话、已有消息、检查器、窄窗、管理页、深色外观、锚点恢复和卸载。桌面实机验证基线为上文记录的 Windows Harness `0.2.2-rc.1`，其余 Harness 版本尚未验证。

欢迎通过 [GitHub Issues](https://github.com/5ysy5/warm-note-dsh/issues) 反馈使用场景、安装问题或功能建议。

## 许可

代码及文档采用 [MIT 许可证](LICENSE)，版权署名为 5ysy5。主题成品插画、纸纹、效果图和动图的使用范围见 [素材说明](assets/window-tea-theme/ASSET-NOTICE.md)。
