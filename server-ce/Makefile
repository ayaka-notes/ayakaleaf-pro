# Makefile

MONOREPO_ROOT := ../
HERE=$(shell pwd)
export MONOREPO_REVISION := $(shell git rev-parse HEAD)
export BRANCH_NAME ?= $(shell git rev-parse --abbrev-ref HEAD)
export BRANCH_NAME_TAG_SAFE ?= $(subst /,--,$(BRANCH_NAME))
export OVERLEAF_BASE_BRANCH ?= sharelatex/sharelatex-base:$(BRANCH_NAME_TAG_SAFE)
export OVERLEAF_BASE_LATEST ?= sharelatex/sharelatex-base
export OVERLEAF_BASE_TAG ?= sharelatex/sharelatex-base:$(BRANCH_NAME_TAG_SAFE)-$(MONOREPO_REVISION)
export OVERLEAF_BRANCH ?= sharelatex/sharelatex:$(BRANCH_NAME_TAG_SAFE)
export OVERLEAF_LATEST ?= sharelatex/sharelatex
export OVERLEAF_TAG ?= sharelatex/sharelatex:$(BRANCH_NAME_TAG_SAFE)-$(MONOREPO_REVISION)

# Modified TexLive images (texlive-full, with the Overleaf CE png2pdf
# "slow PNG" protocol LatexMk). Dockerfiles live in $(TEXLIVE_DIR)/<year>.
# Tag scheme follows ayaka-notes/texlive-full: <year>.1, where .1 is the
# (image) version, not the month. Builds are tagged with the suffix
# (default -png2pdf) so they do not clobber upstream texlive-full:<year>.1.
TEXLIVE_DIR ?= $(MONOREPO_ROOT)texlive
export TEXLIVE_IMAGE ?= ghcr.io/ayaka-notes/texlive-full
export TLNET_CACHE_IMAGE ?= ghcr.io/ayaka-notes/tlnet-cache
export TEXLIVE_TAG_SUFFIX ?= -png2pdf
# apt mirror for the texlive base images; default is stock Ubuntu. On
# networks where *.ubuntu.com:80 is blocked, e.g.
#   make texlive-2026 UBUNTU_MIRROR=http://mirrors.tuna.tsinghua.edu.cn/ubuntu
export UBUNTU_MIRROR ?= http://archive.ubuntu.com/ubuntu

all: build-base build-community texlive-2026

clean:
	-docker rmi --force $(OVERLEAF_BASE_TAG) $(OVERLEAF_TAG)
	-docker images --format '{{.Repository}}:{{.Tag}}' | grep '^$(TEXLIVE_IMAGE):' | xargs -r docker rmi --force

refresh-cache: refresh-cache-branch
refresh-cache-branch:
	docker inspect $(OVERLEAF_BASE_BRANCH) > /dev/null && docker pull $(OVERLEAF_BASE_BRANCH) || true
	docker inspect $(OVERLEAF_BRANCH) > /dev/null && docker pull $(OVERLEAF_BRANCH) || true
refresh-cache: refresh-cache-latest
refresh-cache-latest:
	docker inspect $(OVERLEAF_BASE_LATEST) > /dev/null && docker pull $(OVERLEAF_BASE_LATEST) || true
	docker inspect $(OVERLEAF_LATEST) > /dev/null && docker pull $(OVERLEAF_LATEST) || true

build-base:
	cp .dockerignore $(MONOREPO_ROOT)
	docker build \
	  --build-arg BUILDKIT_INLINE_CACHE=1 \
	  --progress=plain \
	  --file Dockerfile-base \
	  --pull \
	  --cache-from $(OVERLEAF_BASE_LATEST) \
	  --cache-from $(OVERLEAF_BASE_BRANCH) \
	  --tag $(OVERLEAF_BASE_TAG) \
	  --tag $(OVERLEAF_BASE_BRANCH) \
	  $(MONOREPO_ROOT)


build-community:
	bin/import_i18n_patch.sh
	cp .dockerignore $(MONOREPO_ROOT)
	docker build \
	  --build-arg BUILDKIT_INLINE_CACHE=1 \
	  --progress=plain \
	  --build-arg OVERLEAF_BASE_TAG \
	  --label "com.overleaf.ce.revision=$(MONOREPO_REVISION)" \
	  --cache-from $(OVERLEAF_LATEST) \
	  --cache-from $(OVERLEAF_BRANCH) \
	  --file Dockerfile \
	  --tag $(OVERLEAF_TAG) \
	  --tag $(OVERLEAF_BRANCH) \
	  $(MONOREPO_ROOT)

# texlive-base <base-tag>
# Make the texlive-full base image (Ubuntu + system deps + fonts + R)
# for a year family available locally: pull ghcr.io/ayaka-notes/texlive-full:base-<base-tag>
# first; build $(TEXLIVE_DIR)/Base/Dockerfile.<base-tag> only if the pull fails
# (e.g. offline or registry unreachable).
define texlive_base
texlive-ensure-base-$(1):
	docker pull $(TEXLIVE_IMAGE):base-$(1) 2>/dev/null || \
	  docker build \
	    --build-arg BUILDKIT_INLINE_CACHE=1 \
	    --build-arg UBUNTU_MIRROR \
	    --progress=plain \
	    --pull \
	    --file $(TEXLIVE_DIR)/Base/Dockerfile.$(1) \
	    --tag $(TEXLIVE_IMAGE):base-$(1) \
	    $(TEXLIVE_DIR)/Base
endef
$(eval $(call texlive_base,20.04))
$(eval $(call texlive_base,22.04))
$(eval $(call texlive_base,24.04))
$(eval $(call texlive_base,2026))

# texlive-year <year> <base-tag>
# Build the modified full TeXLive image for <year> from $(TEXLIVE_DIR)/<year>.
define texlive_year
texlive-$(1): texlive-ensure-base-$(2)
	docker build \
	  --build-arg BUILDKIT_INLINE_CACHE=1 \
	  --progress=plain \
	  --tag $(TEXLIVE_IMAGE):$(1).1$(TEXLIVE_TAG_SUFFIX) \
	  $(TEXLIVE_DIR)/$(1)
endef
$(eval $(call texlive_year,2020,20.04))
$(eval $(call texlive_year,2021,20.04))
$(eval $(call texlive_year,2022,22.04))
$(eval $(call texlive_year,2023,22.04))
$(eval $(call texlive_year,2024,24.04))
$(eval $(call texlive_year,2025,24.04))
$(eval $(call texlive_year,2026,2026))

texlive-slim:
	docker build \
	  --build-arg BUILDKIT_INLINE_CACHE=1 \
	  --progress=plain \
	  --tag $(TEXLIVE_IMAGE):slim.1$(TEXLIVE_TAG_SUFFIX) \
	  $(TEXLIVE_DIR)/Slim

# Local TeXLive tlnet snapshot data image (FROM scratch, data only).
# The year's tlnet snapshot must already have been fetched into
# $(TEXLIVE_DIR)/TlnetCache (see fetch_tlnet.py); otherwise docker builds
# pull $(TLNET_CACHE_IMAGE):<year> from the registry instead.
texlive-tlnet-cache:
	docker build \
	  --progress=plain \
	  --tag $(TLNET_CACHE_IMAGE):$(TEXLIVE_YEAR) \
	  $(TEXLIVE_DIR)/TlnetCache

texlive-tlnet-cache-2026: TEXLIVE_YEAR=2026
texlive-tlnet-cache-2026: texlive-tlnet-cache

push:
	docker push $(OVERLEAF_BASE_TAG)
	docker push $(OVERLEAF_BASE_BRANCH)
	docker push $(OVERLEAF_TAG)
	docker push $(OVERLEAF_BRANCH)

push-texlive:
	docker push $(TEXLIVE_IMAGE):2026.1$(TEXLIVE_TAG_SUFFIX)
	docker push $(TEXLIVE_IMAGE):base-2026

SHELLCHECK_OPTS = \
	--shell=bash \
	--external-sources \
	--exclude=SC1091
SHELLCHECK_COLOR := $(if $(CI),--color=never,--color)
SHELLCHECK_FILES := { git ls-files "*.sh" -z; git grep -Plz "\A\#\!.*bash"; } | sort -zu

shellcheck:
	@$(SHELLCHECK_FILES) | xargs -0 -r docker run --rm -v $(HERE):/mnt -w /mnt \
		koalaman/shellcheck:stable $(SHELLCHECK_OPTS) $(SHELLCHECK_COLOR)

shellcheck_fix:
	@$(SHELLCHECK_FILES) | while IFS= read -r -d '' file; do \
		diff=$$(docker run --rm -v $(HERE):/mnt -w /mnt koalaman/shellcheck:stable $(SHELLCHECK_OPTS) --format=diff "$$file" 2>/dev/null); \
		if [ -n "$$diff" ] && ! echo "$$diff" | patch -p1 >/dev/null 2>&1; then echo "\033[31m$$file\033[0m"; \
		elif [ -n "$$diff" ]; then echo "$$file"; \
		else echo "\033[2m$$file\033[0m"; fi \
	done

.PHONY: all \
	build-base build-community \
	texlive-2020 texlive-2021 texlive-2022 texlive-2023 texlive-2024 texlive-2025 texlive-2026 \
	texlive-ensure-base-20.04 texlive-ensure-base-22.04 texlive-ensure-base-24.04 texlive-ensure-base-2026 \
	texlive-slim texlive-tlnet-cache texlive-tlnet-cache-2026 \
	push push-texlive \
	shellcheck shellcheck_fix
