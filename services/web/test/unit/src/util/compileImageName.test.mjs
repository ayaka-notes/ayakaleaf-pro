import { beforeEach, describe, expect, it, vi } from 'vitest'

const MODULE_PATH = '../../../../app/src/util/compileImageName.mjs'

describe('resolveCompileImageName', function () {
  const settings = {}

  vi.doMock('@overleaf/settings', () => ({
    default: settings,
  }))

  let resolveCompileImageName
  beforeEach(async function () {
    vi.resetModules()
    settings.currentImageName = 'ghcr.io/mock/texlive-full:2026.1'
    settings.allowedImageNames = [
      { imageName: 'texlive-full:2026.1', imageDesc: 'TeXLive 2026' },
      { imageName: 'texlive-full:2025.1', imageDesc: 'TeXLive 2025' },
    ]
    ;({ default: resolveCompileImageName } = await import(MODULE_PATH))
  })

  describe('with a stored image that is still allowed', function () {
    it('keeps the stored image as-is', function () {
      expect(
        resolveCompileImageName('ghcr.io/mock/texlive-full:2025.1')
      ).to.equal('ghcr.io/mock/texlive-full:2025.1')
    })

    it('matches the allowed name against the bare image name, ignoring the registry host', function () {
      expect(
        resolveCompileImageName('quay.io/sharelatex/texlive-full:2025.1')
      ).to.equal('quay.io/sharelatex/texlive-full:2025.1')
    })

    it('matches case-insensitively', function () {
      expect(
        resolveCompileImageName('ghcr.io/mock/TeXLive-Full:2025.1')
      ).to.equal('ghcr.io/mock/TeXLive-Full:2025.1')
    })
  })

  describe('with a stored image that is no longer allowed', function () {
    it('falls back to the deployment default (TEX_LIVE_DOCKER_IMAGE)', function () {
      expect(resolveCompileImageName('ghcr.io/mock/texlive-full:2023.1')).to.equal(
        'ghcr.io/mock/texlive-full:2026.1'
      )
    })

    it('falls back even if the stored image used a different registry host', function () {
      expect(
        resolveCompileImageName('quay.io/sharelatex/texlive-full:2023.1')
      ).to.equal('ghcr.io/mock/texlive-full:2026.1')
    })
  })

  describe('with no stored image', function () {
    it('falls back to the deployment default (TEX_LIVE_DOCKER_IMAGE)', function () {
      expect(resolveCompileImageName(undefined)).to.equal(
        'ghcr.io/mock/texlive-full:2026.1'
      )
      expect(resolveCompileImageName(null)).to.equal(
        'ghcr.io/mock/texlive-full:2026.1'
      )
    })
  })

  describe('with no allowed images configured', function () {
    beforeEach(function () {
      delete settings.allowedImageNames
    })

    it('trusts the stored image', function () {
      expect(
        resolveCompileImageName('quay.io/sharelatex/texlive-full:2023.1')
      ).to.equal('quay.io/sharelatex/texlive-full:2023.1')
    })

    it('falls back to the deployment default when no image is stored', function () {
      expect(resolveCompileImageName(undefined)).to.equal(
        'ghcr.io/mock/texlive-full:2026.1'
      )
    })
  })

  describe('with a stale image and no deployment default configured', function () {
    beforeEach(function () {
      delete settings.currentImageName
    })

    it('keeps the stored image rather than sending an empty image', function () {
      expect(resolveCompileImageName('ghcr.io/mock/texlive-full:2023.1')).to.equal(
        'ghcr.io/mock/texlive-full:2023.1'
      )
    })
  })
})
