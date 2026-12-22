# Beginner Studio UX & CJK Typography Guide

Ayakaleaf Pro includes an **optional, zero-core-touch Beginner Studio UI overlay** and an **optional CJK TeX Live image (`server-ce/Dockerfile.cjk`)** designed to make LaTeX immediately approachable for beginners and Chinese/bilingual academic writers while keeping Overleaf CE upstream merges completely conflict-free.

> **Language / 语言**: **English** · [简体中文](studio-ui-zh.md)

---

## Highlights

- **5 Academic Themes (WCAG AA)** — *Fresh Green* (`清新绿`, alabaster paper with Georgia / SIL OFL Gelasio + Songti typography and emerald accent rules), *Celadon* (`青瓷`), *Obsidian Dark* (`墨玉`, with automatic dark-mode PDF filter), *Cobalt* (`青黛`), and *Forest* (`松烟`).
- **Redesigned Login, Dashboard & Editor** — Quiet editorial sign-in page, dense project dashboard with a 7-template quick-create strip, and an uncluttered editor chrome with a unified 7-row **Typesetting (`排版 ▾`)** popover.
- **7 Ready-to-Compile Chinese Templates** — Chinese Academic Paper (`中文学术论文`), Fresh Green Academic Notes (`清新绿学术笔记`), 16:9 Beamer Academic PPT (`Beamer 学术 PPT`), Multi-File Thesis (`多文件学位论文`), Course & Lab Report (`课程与实验报告`), Math Notes & Proofs (`数学笔记与公式`), and Academic CV (`中文学术简历`).
- **IME-Safe Slash Commands (`/`) & Command Palette (`Cmd/Ctrl+K`)** — Type `/` in the editor (safely ignored during CJK IME composition) or press `Cmd/Ctrl+K` to insert equations, figures, tables, citations, `tcolorbox` callouts, code listings, or switch projects/settings.
- **Offline MathJax 4.1.2 Inline Formula Preview** — Place the cursor inside any `$...$`, `$$...$$`, `\[...\]`, `equation`, or `align` block to see a live SVG formula strip powered by Overleaf's already-bundled MathJax 4.1.2 (100% offline, zero external CDN requests).
- **Floating Selection Mini-Bar** — Select text in the editor to wrap in bold (`\textbf`), italic (`\textit`), Heiti (`{\heiti ...}`), Kai (`{\kaishu ...}`), inline math (`$...$`), citations (`\cite{}`), or structured math envelopes.
- **Visual Three-Line Table Builder (`Cmd/Ctrl+Shift+T`)** — Interactive grid with per-column alignment toggles, CSV/TSV & Markdown table import, and 1-click `booktabs` LaTeX generation.
- **`.bib` Citation Picker & Project Switcher** — Search `.bib` entries across the current project to insert `\cite{...}`, or jump between projects directly from the editor header.
- **Clipboard Screenshot Paste & Smart Markdown → LaTeX Paste** — Press `Cmd/Ctrl+V` with a screenshot to upload into `figures/` and insert a centered `figure` environment automatically; press `Cmd/Ctrl+Shift+V` to convert Markdown headings, lists, tables, and code blocks into LaTeX.
- **Chinese LaTeX Error Humanizer** — Translates common compilation logs into actionable Chinese diagnostics with click-to-jump line navigation and **1-click auto-fix** (e.g., switching to XeLaTeX, injecting `\usepackage{ctex}`, or adding missing packages like `booktabs` / `amsmath` / `tcolorbox`).
- **Self-Hosted Open-Source Fonts Only** — Bundles 14 SIL OFL 1.1 WOFF2 files (`IBM Plex Sans`, `IBM Plex Serif`, `JetBrains Mono`, `Gelasio`, 856 KB total). Optional `LXGW WenKai Mono` is auto-symlinked at runtime when `fonts-lxgw-wenkai` is installed via `apt`. Zero proprietary fonts are redistributed.

---

## Visual Tour

### Login & Project Dashboard

| Fresh Green Login | Obsidian Dark Login |
| :---: | :---: |
| ![Fresh Green Login](images/studio/login-fresh.png) | ![Obsidian Dark Login](images/studio/login-obsidian.png) |

| Project Dashboard & 7 Built-in Chinese Templates |
| :---: |
| ![Project Dashboard](images/studio/dashboard-fresh.png) |

### Editor Themes, Typography & Typesetting Popover

| Fresh Green Editor & Georgia/Gelasio + Songti PDF | Obsidian Dark Theme + Dark PDF + 7-Row `排版 ▾` Popover |
| :---: | :---: |
| ![Fresh Green Editor](images/studio/editor-fresh-notes.png) | ![Obsidian Dark Editor & Preferences](images/studio/editor-prefs-obsidian.png) |

### Offline MathJax Preview, Selection Mini-Bar & Visual Table Builder

| Offline MathJax 4.1.2 Inline Formula Preview | Floating Selection Mini-Bar (`B I 黑 楷 $ 引 ∑`) |
| :---: | :---: |
| ![Offline MathJax Preview](images/studio/editor-math-preview.png) | ![Selection Mini-Bar](images/studio/editor-selection-bar.png) |

| Visual Three-Line Table Builder (with CSV/Markdown Import) | `.bib` Citation Picker |
| :---: | :---: |
| ![Visual Table Builder](images/studio/editor-table-builder.png) | ![BibTeX Citation Picker](images/studio/editor-bib-picker.png) |

### Chinese LaTeX Error Humanizer & 16:9 Beamer Slides

| Chinese LaTeX Error Humanizer (1-Click XeLaTeX + `ctex` Fix) | 16:9 Chinese Beamer Academic PPT |
| :---: | :---: |
| ![Chinese Error Humanizer](images/studio/editor-error-humanizer.png) | ![Chinese Beamer PPT](images/studio/editor-beamer-ppt.png) |

---

## Keyboard Shortcuts

| Shortcut (macOS) | Shortcut (Windows / Linux) | Action |
| :--- | :--- | :--- |
| `/` (at line start or after space) | `/` (at line start or after space) | Open IME-safe Slash Command Menu |
| `⌘ K` | `Ctrl + K` | Open Studio Command Palette |
| `⌘ ⇧ T` | `Ctrl + Shift + T` | Open Visual Three-Line Table Builder (`booktabs`) |
| `Alt + M` | `Alt + M` | Open Math Symbols & Formula Structure Popover |
| `⌘ ⇧ M` | `Ctrl + Shift + M` | Wrap selection in inline math `$...$` |
| `⌘ ⇧ V` | `Ctrl + Shift + V` | Smart paste Markdown as LaTeX |
| `⌘ V` (image on clipboard) | `Ctrl + V` (image on clipboard) | Auto-upload screenshot & insert `figure` snippet |
| `Alt + Shift + H` | `Alt + Shift + H` | Wrap selection in Heiti (`{\heiti ...}`) |
| `Alt + Shift + K` | `Alt + Shift + K` | Wrap selection in Kai (`{\kaishu ...}`) |
| `Alt + Shift + F` | `Alt + Shift + F` | Toggle distraction-free Focus Mode |
| `Esc` | `Esc` | Close active Studio popover / modal |

---

## Enabling Studio UI

### Option 1: Enable on the Standard Ayakaleaf Pro Image (1 Env Var)

Studio UI is **disabled by default** (`OVERLEAF_STUDIO_UI_ENABLED=false`) to preserve stock Ayakaleaf Pro behavior and existing E2E tests. Enable it by adding one environment variable to `config/variables.env` (when deploying with Toolkit) or `docker-compose.yml`:

```bash
OVERLEAF_STUDIO_UI_ENABLED=true
```

Restart the `sharelatex` container; `server-ce/init_scripts/190_studio_ui.sh` enables the Nginx overlay automatically before Nginx reloads.

### Option 2: Build the All-in-One CJK + Studio Image (`server-ce/Dockerfile.cjk`)

For out-of-the-box Chinese XeLaTeX/LuaLaTeX compilation (`ctex`, Noto CJK, WenQuanYi, AR PL, LXGW WenKai, Gelasio, JetBrains Mono, `gbt7714`, `biblatex`/`biber`, `booktabs`, `tcolorbox`, `algorithm2e`, `siunitx`, and Pandoc `.docx`/`.md` conversion), build the layered CJK image:

```bash
# Using official Ubuntu & CTAN mirrors
docker build -f server-ce/Dockerfile.cjk -t ayakaleaf-pro-cjk:latest .

# Optional: using China mainland mirrors (e.g. Tsinghua TUNA)
docker build -f server-ce/Dockerfile.cjk \
  --build-arg APT_MIRROR=https://mirrors.tuna.tsinghua.edu.cn/ubuntu \
  --build-arg CTAN_MIRROR=https://mirrors.tuna.tsinghua.edu.cn/CTAN/systems/texlive/tlnet \
  -t ayakaleaf-pro-cjk:latest .
```

`server-ce/Dockerfile.cjk` sets `OVERLEAF_STUDIO_UI_ENABLED=true` and `ENABLE_PANDOC_CONVERSIONS=true` by default, and registers `server-ce/studio/fontconfig/65-studio-cjk-aliases.conf` so templates referencing Windows/macOS font names (`SimSun`, `SimHei`, `KaiTi`, `FangSong`, `Songti SC`, `PingFang SC`, `Georgia`, etc.) compile seamlessly using installed open-source fonts.

### Pairing with Ayakaleaf Pro Pandoc, Git-Bridge & MCP Server

When running with `server-ce/Dockerfile.cjk` (or the standard image), you can pair Studio UI with Ayakaleaf Pro's built-in collaboration & AI workflows in `config/variables.env`:

```bash
OVERLEAF_STUDIO_UI_ENABLED=true
ENABLE_PANDOC_CONVERSIONS=true      # Native .docx / .md import & export
# Optional: enable Git-Bridge & MCP Server per Ayakaleaf Pro documentation
# GIT_BRIDGE_ENABLED=true
# MCP_SERVER_ENABLED=true
```

---

## Architecture & Security Notes

- **Zero Core Overleaf Edits**: No files under `services/web/app/src`, `services/web/frontend/js`, or `services/web/locales` are modified. All assets live under `server-ce/studio/`.
- **CSP3 Nonce Preservation**: `server-ce/studio/nginx/studio-map.conf` extracts the per-request `nonce-...` from Overleaf Express's `Content-Security-Policy` header and forwards it onto the injected `<script>` tags in `studio-vhost.conf`, preserving strict CSP without `'unsafe-inline'`.
- **Clean Toggle & Safe Bind Mounts**: `server-ce/init_scripts/190_studio_ui.sh` runs prior to `200_nginx_config_template.sh`, creates/removes symlinks safely (never clobbering read-only bind mounts), and automatically links system `LXGWWenKaiMono-Regular.ttf` if `fonts-lxgw-wenkai` is installed.
- **Open-Source Font Licensing**: See [`server-ce/studio/assets/fonts/LICENSES.md`](../server-ce/studio/assets/fonts/LICENSES.md).
