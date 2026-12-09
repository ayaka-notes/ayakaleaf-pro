# Modified TeXLive (texlive-full) images

TeXLive container Dockerfiles with the Overleaf CE png2pdf "slow PNG"
protocol built into `LatexMk` (each `LatexMk` carries the png2pdf
pre-conversion reporting that CLSI consumes as the `latexmk-png-slow` stat).
Source: the `png2pdf-slow` branch of `ayaka-notes/texlive-full`.

## Layout

| Directory       | Contents                                                        |
| --------------- | --------------------------------------------------------------- |
| `2020`–`2026/`  | Full TeXLive images for each year (scheme-full install).        |
| `Base/`         | Ubuntu base images per year family (`Dockerfile.<base-tag>`).   |
| `Base/extrafonts` | Overleaf fonts (vendored from `ayaka-notes/overleaf-fonts`).  |
| `Slim/`         | Slim TeXLive image (2025).                                      |
| `TlnetCache/`   | `FROM scratch` tlnet snapshot data image (`fetch_tlnet.py`).    |
| `Test/`         | Scratch build test.                                             |

Base tag mapping: `20.04` (2020/2021), `22.04` (2022/2023), `24.04`
(2024/2025), `2026` (2026).

## Building (from `server-ce/`)

The Makefile targets live in `server-ce/Makefile` (run from that directory):

```sh
make texlive-2026          # the default/current image; also part of `make all`
make texlive-2022          # optional: any of 2020 2021 2022 2023 2024 2025
make texlive-slim          # optional slim image
make texlive-tlnet-cache-2026  # optional local tlnet snapshot image
```

- `make all` = `build-base build-community texlive-2026`.
- Base images are built with the stock Ubuntu apt mirrors by default; on
  restricted networks set `UBUNTU_MIRROR` (e.g.
  `make texlive-2026 UBUNTU_MIRROR=http://mirrors.tuna.tsinghua.edu.cn/ubuntu`).
- Each year target first pulls `ghcr.io/ayaka-notes/texlive-full:base-<tag>`
  (building `Base/Dockerfile.<tag>` locally only if the pull fails), and
  docker pulls `ghcr.io/ayaka-notes/tlnet-cache:<year>` at build time.
- Images are tagged `<image>:<year>.1-png2pdf` (`.1` is the image version,
  not the month; the suffix keeps them distinct from upstream
  `texlive-full:<year>.1`). Overridable:

```sh
make texlive-2026 TEXLIVE_IMAGE=my-registry/texlive-full TEXLIVE_TAG_SUFFIX=
```

- `make push-texlive` pushes the 2026 image and its base.

Point CLSI at a modified image via `TEX_LIVE_DOCKER_IMAGE` /
`ALL_TEX_LIVE_DOCKER_IMAGES` (see `develop/dev.env`), e.g.
`ghcr.io/ayaka-notes/texlive-full:2026.1-png2pdf`.
