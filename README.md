<h1 align="center">
  <br>
  <a href="https://ayakaleaf-pro.ayaka.space"><picture><source media="(prefers-color-scheme: dark)" srcset="doc/logo-dark.png"><img src="doc/logo.png" alt="Ayakaleaf Pro" width="300"></picture></a>
</h1>

<h4 align="center">Overleaf Community Edition enhanced with all Pro features <br/>(open source, free to use, self-hostable).</h4>

<p align="center">
  <a href="https://ayakaleaf-pro.ayaka.space">Documents</a> •
  <a href="https://github.com/ayaka-notes/ayakaleaf-pro-playground">Playground</a> •
  <a href="https://ayakaleaf-pro.ayaka.space/blog">Blog</a> •
  <a href="https://github.com/orgs/ayaka-notes/packages/container/package/overleaf-pro">Docker Image</a> •
  <a href="https://github.com/ayaka-notes/texlive-full">TeXLive</a> •
  <a href="https://ayakaleaf-pro.ayaka.space/dev">Developer</a> •
  <a href="#authors">Authors</a> •
  <a href="#license">License</a>
</p>

<p align="center">
  <b>English</b> ·
  <a href="doc/README-CS.md">Čeština</a> ·
  <a href="doc/README-DA.md">Dansk</a> ·
  <a href="doc/README-DE.md">Deutsch</a> ·
  <a href="doc/README-ES.md">Español</a> ·
  <a href="doc/README-FI.md">Suomi</a> ·
  <a href="doc/README-FR.md">Français</a> ·
  <a href="doc/README-IT.md">Italiano</a> ·
  <a href="doc/README-JP.md">日本語</a> ·
  <a href="doc/README-KR.md">한국어</a> ·
  <a href="doc/README-NL.md">Nederlands</a> ·
  <a href="doc/README-NO.md">Norsk</a> ·
  <a href="doc/README-PL.md">Polski</a> ·
  <a href="doc/README-PT.md">Português</a> ·
  <a href="doc/README-RU.md">Русский</a> ·
  <a href="doc/README-SV.md">Svenska</a> ·
  <a href="doc/README-TR.md">Türkçe</a> ·
  <a href="doc/README-ZH.md">简体中文</a>
</p>

<img src="doc/screenshot-pro.png" alt="A screenshot of a project being edited in Overleaf Community Edition">
<p align="center">
  Figure 1: A screenshot of a project being edited in Ayakaleaf Pro Edition.
</p>

## Ayakaleaf Pro Edition
Ayakaleaf Pro is an enhanced version of Overleaf with almost all features and capabilities. For details, please check [Ayakaleaf Pro](https://ayakaleaf-pro.ayaka.space) page. Features in Ayakaleaf Pro include: 

- 2-way Dropbox Sync (Keep All Your Projects in Sync with Dropbox)
- MCP Server (Let AI Agents Edit, Compile and Comment)
- AI Chat Assistant (Chat, Edit and Fix with AI)
- Error Assistant (Explain and Fix Compile Errors)
- Pandoc Import/Export (Convert Word, Markdown and LaTeX)
- Python Script Runner (Run Python in Your Project)
- 2-way GitHub(Enterprise) Sync (Push and Pull with GitHub)
- 2-way GitLab Sync (GitLab.com or Self-hosted GitLab)
- 2-way Gitea Sync (Gitea.com or Self-hosted Gitea)
- Zotero Integration(With Zotero OAuth Support)
- Mendeley Integration(With Mendeley OAuth Support)
- Advanced Reference Search (Search All Your Bib Entries)
- Git-Bridge Support (Clone, Pull and Push with Git)
- Full Admin Panel (Users, Projects and Templates, with Search, Bulk Actions, Sessions and Audit Logs)
- SSO with LDAP and SAML or OAuth 2.0
- Unlimited Compile Times (Adjustable in admin panel)
- Self Register (Optional, can be limited by mail domain)
- reCAPTCHA (Optional, on Login, Register and Password Reset)
- Sandbox Compile (With [texlive-full](https://github.com/ayaka-notes/texlive-full) image support)
- Template System (With Template Gallery)
- Track Changes (With Review and Comment Panel)
- Full Project History(With Restore and Download)
- Symbol Palette (Insert Math Symbols in One Click)
- Optional Beginner Studio UX & CJK Typography (`OVERLEAF_STUDIO_UI_ENABLED=true` & `server-ce/Dockerfile.cjk`)
- Full i18n Translation (Every UI String in 18 Languages)
- ARM Support(x86_64/arm64 on Docker)

Last but not least, Ayakaleaf Pro is open-source, free to use and modify. You can self-host it and contribute to the development of Ayakaleaf Pro. For more details, please check [Developer Documentation](https://ayakaleaf-pro.ayaka.space/dev) page.

> [!NOTE]
> Note: Ayakaleaf Pro is not affiliated with Overleaf, Inc. or its parent company, Digital Science. It is also *not Server Pro* Edition, which is a commercial product offered by Overleaf, Inc.
> 
> Ayakaleaf Pro is an independent project developed and maintained by the [ayaka-notes](https://github.com/ayaka-notes).

## Beginner Studio UX & CJK Enhancements (Optional)

Ayakaleaf Pro includes an **opt-in, zero-core-touch Studio UI overlay** (`OVERLEAF_STUDIO_UI_ENABLED=true`, default `false`) and an optional layered CJK image ([`server-ce/Dockerfile.cjk`](server-ce/Dockerfile.cjk)) built specifically for LaTeX beginners and Chinese/bilingual academic workflows:

- **5 Academic Themes & Editorial Redesign** — *Fresh Green* (`清新绿`, Georgia / SIL OFL Gelasio + Songti paper style), *Celadon*, *Obsidian Dark* (with auto dark PDF filter), *Cobalt*, and *Forest*, across Login, Project Dashboard, and Editor with a unified 7-row `排版 ▾` typesetting popover.
- **7 Built-in Chinese Templates** — Academic Paper (`gbt7714`), Fresh Green Notes, 16:9 Beamer Academic PPT, Multi-File Thesis, Lab Report, Math Proofs, and Academic CV.
- **Beginner Authoring Suite** — IME-safe Slash Commands (`/`), Command Palette (`Cmd/Ctrl+K`), Offline MathJax 4.1.2 Inline Formula Preview, Floating Selection Mini-Bar (`B I 黑 楷 $ 引 ∑`), Visual Three-Line Table Builder (`Cmd/Ctrl+Shift+T`, with CSV/Markdown import), `.bib` Citation Picker & Project Switcher, `Cmd/Ctrl+V` Clipboard Screenshot Auto-Upload, and Smart Markdown → LaTeX Paste (`Cmd/Ctrl+Shift+V`).
- **Chinese LaTeX Error Humanizer** — Plain-language Chinese compile diagnostics with click-to-jump and **1-click auto-fix** (switch to XeLaTeX, inject `\usepackage{ctex}`, or add missing packages).
- **All-in-One CJK + Pandoc Image (`server-ce/Dockerfile.cjk`)** — Pre-installs open-source CJK/Latin fonts (`Noto CJK`, `WenQuanYi`, `AR PL`, `LXGW WenKai`, `Gelasio`, `JetBrains Mono`), `fontconfig` CJK aliases (`65-studio-cjk-aliases.conf`), TeX Live CJK & academic packages, and Pandoc (`ENABLE_PANDOC_CONVERSIONS=true`), ready to pair with Git-Bridge and MCP Server.

| Fresh Green Login | Project Dashboard & 7 Chinese Templates |
| :---: | :---: |
| ![Fresh Green Login](doc/images/studio/login-fresh.png) | ![Project Dashboard](doc/images/studio/dashboard-fresh.png) |

| Fresh Green Editor & Georgia/Songti PDF | Obsidian Dark Theme + Dark PDF + `排版 ▾` Popover |
| :---: | :---: |
| ![Fresh Green Editor](doc/images/studio/editor-fresh-notes.png) | ![Obsidian Dark Editor](doc/images/studio/editor-prefs-obsidian.png) |

| Offline MathJax 4.1.2 Inline Formula Preview | Visual Three-Line Table Builder (CSV/MD Import) |
| :---: | :---: |
| ![Offline MathJax Preview](doc/images/studio/editor-math-preview.png) | ![Visual Table Builder](doc/images/studio/editor-table-builder.png) |

| `.bib` Citation Picker | Chinese Error Humanizer (1-Click XeLaTeX Fix) |
| :---: | :---: |
| ![BibTeX Citation Picker](doc/images/studio/editor-bib-picker.png) | ![Chinese Error Humanizer](doc/images/studio/editor-error-humanizer.png) |

See the full guides for all screenshots, keyboard shortcuts, and Docker quickstart: **[Beginner Studio UX & CJK Guide (English)](doc/studio-ui.md)** · **[简体中文使用指南](doc/studio-ui-zh.md)**.

## Installation

If you just want to try Ayakaleaf Pro without setting up a server, you can use our [Ayakaleaf Pro Playground](https://github.com/ayaka-notes/ayakaleaf-pro-playground). It provides a preconfigured GitHub Codespaces environment that lets you launch and explore Ayakaleaf Pro directly in your browser.

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/ayaka-notes/ayakaleaf-pro-playground)

If you want to deploy Ayakaleaf Pro for production use,  we have detailed installation instructions on the [Documents](https://ayakaleaf-pro.ayaka.space/) page. We highly recommend installing Ayakaleaf Pro using the [ayaka-notes/Toolkit](https://github.com/ayaka-notes/toolkit/).

## Upgrading

If you are upgrading from a previous version of Ayakaleaf Pro, please see the [Releases page](https://github.com/ayaka-notes/ayakaleaf-pro/releases) for the changes in each version between your current version and the one you are upgrading to.

## Translations

We welcome contributions to translations of Ayakaleaf Pro. Generally, we use claude/codex to translate the English text into other languages. If you find any errors in the translations, please submit a pull request to fix them. Please only modify relevant files in the `services/web/locales/locales_patches` folder.

Files under `services/web/locales/` are overleaf official translation files. Please do not modify them directly.

## Contributing

Please see the [CONTRIBUTING](CONTRIBUTING.md) file for information on contributing to the development of Overleaf.

## Blog
We write about Overleaf internals, compilation performance, and self-hosted LaTeX infrastructure. Read more on our blog:
- [2026.11 Meet the New Admin Panel in Ayakaleaf Pro](https://ayakaleaf-pro.ayaka.space/blog/2026/new-admin-panel)
- [2026.08 Overleaf Server Pro Price and Open-Source Alternative](https://ayakaleaf-pro.ayaka.space/blog/2026/overleaf-server-pro-price-and-open-source-alternative)
- [2026.08 Overleaf Benchmark: A Deep Research of Concurrent LaTeX Compilation in Overleaf](https://ayakaleaf-pro.ayaka.space/blog/2026/overleaf-benchmark)

## Authors

- [The Overleaf Team](https://www.overleaf.com/about)
- [Features and Copyright](https://ayakaleaf-pro.ayaka.space/on-premises/readme/features-and-copyright)

## License

The code in this repository is released under the GNU AFFERO GENERAL PUBLIC LICENSE, version 3. A copy can be found in the [`LICENSE`](LICENSE) file.

- Copyright (c) Overleaf, 2014-2025.
- Copyright (c) [Pro Authors](https://ayakaleaf-pro.ayaka.space/on-premises/readme/features-and-copyright), 2026-now.

## Sponsor

<p align="center">
  <a href="https://www.vultr.com/"><picture><source media="(prefers-color-scheme: dark)" srcset="doc/sponsors/vultr-dark.svg"><img src="doc/sponsors/vultr.svg" alt="Vultr" width="160"></picture></a>
  <a href="https://linux.do"><picture><source media="(prefers-color-scheme: dark)" srcset="doc/sponsors/linux-do-dark.svg"><img src="doc/sponsors/linux-do.svg" alt="Linux Do Community" width="160"></picture></a>
  <a href="https://openai.com/en/form/codex-for-oss/"><picture><source media="(prefers-color-scheme: dark)" srcset="doc/sponsors/openai-codex-oss-dark.svg"><img src="doc/sponsors/openai-codex-oss.svg" alt="OpenAI Codex OSS" width="160"></picture></a>
  <a href="https://www.gitbook.com/"><picture><source media="(prefers-color-scheme: dark)" srcset="doc/sponsors/gitbook-dark.svg"><img src="doc/sponsors/gitbook.svg" alt="GitBook" width="160"></picture></a>
  <a href="https://www.mintlify.com/"><picture><source media="(prefers-color-scheme: dark)" srcset="doc/sponsors/mintlify-dark.svg"><img src="doc/sponsors/mintlify.svg" alt="Mintlify" width="160"></picture></a>
</p>

## Star History

<a href="https://www.star-history.com/?repos=ayaka-notes%2Fayakaleaf-pro&type=date&legend=top-left">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=ayaka-notes/ayakaleaf-pro&type=date&theme=dark&legend=top-left&sealed_token=u3l5zBKFPuzl3y_xdCmqTPT_5iaimMLJchJaALvNsAR3LtSu2NrnvjlmbfGW1NdyDch3XLj-o6rfTpyk2K7s6gtgdzDvrDAsTkBnGz_m2CAkbq0IvxsFXPzEkypDT3vhHvYsvDu3qd7Dx6LcPFy_330a0kqmByAl6FKN-13QCGuo1LTv0iEUihWDTUlz" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=ayaka-notes/ayakaleaf-pro&type=date&legend=top-left&sealed_token=u3l5zBKFPuzl3y_xdCmqTPT_5iaimMLJchJaALvNsAR3LtSu2NrnvjlmbfGW1NdyDch3XLj-o6rfTpyk2K7s6gtgdzDvrDAsTkBnGz_m2CAkbq0IvxsFXPzEkypDT3vhHvYsvDu3qd7Dx6LcPFy_330a0kqmByAl6FKN-13QCGuo1LTv0iEUihWDTUlz" />
   <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=ayaka-notes/ayakaleaf-pro&type=date&legend=top-left&sealed_token=u3l5zBKFPuzl3y_xdCmqTPT_5iaimMLJchJaALvNsAR3LtSu2NrnvjlmbfGW1NdyDch3XLj-o6rfTpyk2K7s6gtgdzDvrDAsTkBnGz_m2CAkbq0IvxsFXPzEkypDT3vhHvYsvDu3qd7Dx6LcPFy_330a0kqmByAl6FKN-13QCGuo1LTv0iEUihWDTUlz" />
 </picture>
</a>
