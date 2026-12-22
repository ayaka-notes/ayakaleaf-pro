# 新手向 Studio 界面与中文排版增强指南

Ayakaleaf Pro 提供了一套**可选、零侵入 Overleaf 核心代码的新手向 Studio 界面增强层**，以及一套**可选的中文 TeX Live 镜像（`server-ce/Dockerfile.cjk`）**，旨在降低 LaTeX 入门门槛并开箱支持高质量中英文学术排版，同时确保上游 Overleaf CE 升级合并完全无冲突。

> **语言 / Language**: [English](studio-ui.md) · **简体中文**

---

## 核心特性

- **5 套学术级配色主题（WCAG AA 对比度）**：**清新绿**（温润纸感底色 + Georgia / SIL OFL Gelasio 英文衬线与宋体中文 + 翠绿分隔线）、**青瓷**、**墨玉**（深色模式并自动联动暗夜 PDF 滤镜）、**青黛**、**松烟**。
- **焕新登录页、项目面板与编辑器界面**：克制的编辑室风格登录页、内置 7 套中文学术模板的紧凑项目主页，以及整合全部外观与编辑器设置的 7 行统一 **`排版 ▾`** 悬浮面板。
- **7 套一键新建即编译的中文模板**：中文学术论文、清新绿学术笔记、Beamer 学术 PPT（16:9 宽屏）、多文件学位论文、课程与实验报告、数学笔记与公式、中文学术简历。
- **输入法友好的斜杠命令（`/`）与命令面板（`Cmd/Ctrl+K`）**：在编辑器中输入 `/`（自动避让中文输入法组词阶段）或按 `Cmd/Ctrl+K`，即可快速插入公式、插图、三线表、文献引用、`tcolorbox` 重点框、代码块，或切换项目与设置。
- **离线 MathJax 4.1.2 行内公式实时预览**：光标移入任意 `$...$`、`$$...$$`、`\[...\]`、`equation` 或 `align` 区域时，即时渲染高精度 SVG 预览条；直接复用 Overleaf 内置的 MathJax 4.1.2，完全离线运行、零外部 CDN 请求。
- **选区悬浮快捷栏（`B I 黑 楷 $ 引 ∑`）**：选中正文即可一键包裹加粗、斜体、黑体、楷体、行内公式、文献引用或常用公式结构。
- **可视化三线表生成器（`Cmd/Ctrl+Shift+T`）**：可视化增删行列、切换对齐方式，支持直接粘贴导入 CSV/TSV 与 Markdown 表格并一键生成标准 `booktabs` 代码。
- **`.bib` 文献引用检索与项目快速切换**：读取当前项目的 `.bib` 条目进行模糊检索并插入 `\cite{...}`；编辑器顶栏支持直接切换项目。
- **剪贴板截图粘贴与 Markdown → LaTeX 智能转换**：`Cmd/Ctrl+V` 粘贴截图自动上传至 `figures/` 并插入居中 `figure` 环境；`Cmd/Ctrl+Shift+V` 将 Markdown 标题、列表、表格与代码块自动转换为 LaTeX。
- **中文 LaTeX 编译报错解读与一键修复**：将晦涩的 TeX 编译日志转译为清晰中文诊断，支持点击跳转报错行，并提供**一键修复**（自动切换 XeLaTeX、补全 `\usepackage{ctex}` 或缺失宏包如 `booktabs` / `amsmath` / `tcolorbox`）。
- **100% 开源自托管字体**：仓库仅内置 14 个 SIL OFL 1.1 WOFF2 字体文件（`IBM Plex Sans`、`IBM Plex Serif`、`JetBrains Mono`、`Gelasio`，合计 856 KB）；`LXGW WenKai Mono` 在安装 `fonts-lxgw-wenkai` 后自动软链复用，不提交大体积 TTF，也不包含任何专有版权字体。

---

## 界面预览

### 登录页与项目主页

| 清新绿登录页 | 墨玉深色登录页 |
| :---: | :---: |
| ![清新绿登录页](images/studio/login-fresh.png) | ![墨玉深色登录页](images/studio/login-obsidian.png) |

| 项目主页与 7 套内置中文学术模板 |
| :---: |
| ![项目主页](images/studio/dashboard-fresh.png) |

### 编辑器主题、排版字体与 7 行 `排版 ▾` 面板

| 清新绿编辑器与 Georgia/Gelasio + 宋体 PDF | 墨玉深色主题 + 暗夜 PDF + 7 行 `排版 ▾` 面板 |
| :---: | :---: |
| ![清新绿编辑器](images/studio/editor-fresh-notes.png) | ![墨玉深色主题与排版面板](images/studio/editor-prefs-obsidian.png) |

### 离线公式实时预览、选区快捷栏与可视化三线表

| 离线 MathJax 4.1.2 行内公式预览 | 选区悬浮快捷栏（`B I 黑 楷 $ 引 ∑`） |
| :---: | :---: |
| ![离线公式实时预览](images/studio/editor-math-preview.png) | ![选区悬浮快捷栏](images/studio/editor-selection-bar.png) |

| 可视化三线表生成器（支持 CSV/Markdown 导入） | `.bib` 文献引用选择器 |
| :---: | :---: |
| ![可视化三线表生成器](images/studio/editor-table-builder.png) | ![文献引用选择器](images/studio/editor-bib-picker.png) |

### 中文报错一键修复与 16:9 Beamer 演示文稿

| 中文 LaTeX 报错解读（一键切换 XeLaTeX + 补全 `ctex`） | 16:9 中文 Beamer 学术汇报 PPT |
| :---: | :---: |
| ![中文报错解读与一键修复](images/studio/editor-error-humanizer.png) | ![Beamer 学术汇报 PPT](images/studio/editor-beamer-ppt.png) |

---

## 快捷键速查

| 快捷键（macOS） | 快捷键（Windows / Linux） | 功能说明 |
| :--- | :--- | :--- |
| `/`（行首或空格后） | `/`（行首或空格后） | 打开输入法安全的斜杠命令菜单 |
| `⌘ K` | `Ctrl + K` | 打开 Studio 命令面板 |
| `⌘ ⇧ T` | `Ctrl + Shift + T` | 打开可视化三线表生成器（`booktabs`） |
| `Alt + M` | `Alt + M` | 打开数学符号与公式结构速查面板 |
| `⌘ ⇧ M` | `Ctrl + Shift + M` | 用行内公式 `$...$` 包裹选中内容 |
| `⌘ ⇧ V` | `Ctrl + Shift + V` | 智能粘贴 Markdown 并转换为 LaTeX |
| `⌘ V`（剪贴板含图片） | `Ctrl + V`（剪贴板含图片） | 自动上传截图并插入居中 `figure` 环境 |
| `Alt + Shift + H` | `Alt + Shift + H` | 将选中文字设为黑体（`{\heiti ...}`） |
| `Alt + Shift + K` | `Alt + Shift + K` | 将选中文字设为楷体（`{\kaishu ...}`） |
| `Alt + Shift + F` | `Alt + Shift + F` | 切换专注写作模式 |
| `Esc` | `Esc` | 关闭当前弹出的 Studio 面板或弹窗 |

---

## 如何启用

### 方式一：在标准 Ayakaleaf Pro 镜像中一键启用

为保持上游默认体验与全部 E2E 测试 100% 兼容，Studio 界面默认关闭（`OVERLEAF_STUDIO_UI_ENABLED=false`）。在 Toolkit 的 `config/variables.env` 或 `docker-compose.yml` 中添加一行即可启用：

```bash
OVERLEAF_STUDIO_UI_ENABLED=true
```

重启 `sharelatex` 容器后，启动脚本 `server-ce/init_scripts/190_studio_ui.sh` 会在 Nginx 重载前自动挂载 Studio 界面层。

### 方式二：构建开箱即用的中文排版 + Studio 镜像（`server-ce/Dockerfile.cjk`）

如需开箱支持完整中文 XeLaTeX/LuaLaTeX 编译（预装 Noto CJK、文泉驿、AR PL、霞鹜文楷、Gelasio、JetBrains Mono、`collection-langchinese`、`gbt7714`、`biblatex`/`biber`、`booktabs`、`tcolorbox`、`algorithm2e`、`siunitx` 与 Pandoc），可直接基于官方镜像构建分层镜像：

```bash
# 使用默认官方源构建
docker build -f server-ce/Dockerfile.cjk -t ayakaleaf-pro-cjk:latest .

# 使用中国大陆镜像源加速构建（示例：清华大学 TUNA 镜像）
docker build -f server-ce/Dockerfile.cjk \
  --build-arg APT_MIRROR=https://mirrors.tuna.tsinghua.edu.cn/ubuntu \
  --build-arg CTAN_MIRROR=https://mirrors.tuna.tsinghua.edu.cn/CTAN/systems/texlive/tlnet \
  -t ayakaleaf-pro-cjk:latest .
```

`server-ce/Dockerfile.cjk` 默认开启 `OVERLEAF_STUDIO_UI_ENABLED=true` 与 `ENABLE_PANDOC_CONVERSIONS=true`，并注册 `server-ce/studio/fontconfig/65-studio-cjk-aliases.conf` 字体别名映射，使引用 `SimSun`、`SimHei`、`KaiTi`、`FangSong`、`Songti SC`、`PingFang SC`、`Georgia` 等常见字体的中文模板无需修改即可直接编译。

### 搭配 Pandoc、Git-Bridge 与 MCP Server 使用

在 `config/variables.env` 中可与 Ayakaleaf Pro 的原生 Pro 能力组合启用：

```bash
OVERLEAF_STUDIO_UI_ENABLED=true
ENABLE_PANDOC_CONVERSIONS=true      # 原生 .docx / .md 导入导出
# 可按需参考 Ayakaleaf Pro 文档同时启用 Git-Bridge 与 MCP Server
# GIT_BRIDGE_ENABLED=true
# MCP_SERVER_ENABLED=true
```

---

## 架构与安全说明

- **零核心代码修改**：不改动 `services/web/app/src`、`services/web/frontend/js` 或 `services/web/locales` 下任何文件，全部增强资产独立收敛在 `server-ce/studio/`。
- **完整保留 CSP3 Nonce**：`server-ce/studio/nginx/studio-map.conf` 动态提取 Overleaf Express 下发的请求级 `nonce-...` 并注入 `<script>` 标签，无需关闭或削弱 `Content-Security-Policy`。
- **安全启停与只读挂载兼容**：`server-ce/init_scripts/190_studio_ui.sh` 在 `200_nginx_config_template.sh` 之前执行，安全创建/清理软链接（不破坏只读 bind-mount），并在系统安装了 `fonts-lxgw-wenkai` 时自动软链 `LXGWWenKaiMono-Regular.ttf`。
- **字体开源许可**：详见 [`server-ce/studio/assets/fonts/LICENSES.md`](../server-ce/studio/assets/fonts/LICENSES.md)。
