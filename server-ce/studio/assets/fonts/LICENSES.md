# Bundled Studio Webfont Licenses

All self-hosted webfont files in this directory (`*.woff2`) are open-source fonts licensed under the **SIL Open Font License 1.1 (OFL-1.1)**. No proprietary fonts (such as Apple/Microsoft Georgia or Windows/macOS CJK system fonts) are bundled in this repository.

## 1. IBM Plex Sans & IBM Plex Serif
- **Files**: `IBMPlexSans-{Regular,Medium,SemiBold}.woff2`, `IBMPlexSerif-{Regular,SemiBold}.woff2`
- **Copyright**: Copyright © 2017–2024 IBM Corp.
- **License**: SIL Open Font License 1.1 ([IBM/plex](https://github.com/IBM/plex))

## 2. JetBrains Mono
- **Files**: `JetBrainsMono-{Regular,Medium,Italic}.woff2`
- **Copyright**: Copyright © 2020–2024 JetBrains s.r.o.
- **License**: SIL Open Font License 1.1 ([JetBrains/JetBrainsMono](https://github.com/JetBrains/JetBrainsMono))

## 3. Gelasio
- **Files**: `Gelasio-{Regular,Italic,Medium,MediumItalic,SemiBold,Bold}.woff2`
- **Copyright**: Copyright © 2019 The Gelasio Project Authors (metric-compatible serif alternative to Georgia)
- **License**: SIL Open Font License 1.1 ([SorkinType/Gelasio](https://github.com/SorkinType/Gelasio))

## 4. Optional Runtime Font: LXGW WenKai Mono (Not Committed to Git)
- **Package**: `fonts-lxgw-wenkai` (installed via `apt-get` in `server-ce/Dockerfile.cjk`)
- **Copyright**: Copyright © 2021–2024 lxgw
- **License**: SIL Open Font License 1.1 ([lxgw/LxgwWenKai](https://github.com/lxgw/LxgwWenKai))
- **Runtime Behavior**: `server-ce/init_scripts/190_studio_ui.sh` automatically symlinks `/usr/share/fonts/truetype/lxgw-wenkai/LXGWWenKaiMono-Regular.ttf` into `/etc/nginx/studio/fonts/` when `fonts-lxgw-wenkai` is installed in the container image. When absent, CSS gracefully falls back to local system Kai/serif fonts.

---

## SIL Open Font License 1.1 Summary

Permission is hereby granted, free of charge, to any person obtaining a copy of the Font Software, to use, study, copy, merge, embed, modify, redistribute, and sell modified and unmodified copies of the Font Software, subject to the full conditions of the SIL Open Font License Version 1.1: <https://openfontlicense.org/open-font-license-official-text/>.
