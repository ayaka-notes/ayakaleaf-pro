import Path from 'node:path'
import Settings from '@overleaf/settings'

/**
 * Resolve the docker image to compile a project with.
 *
 * The image name stored on a project can become stale when the deployment
 * stops offering it, e.g. an operator rotates the compose environment
 * variables (ALL_TEX_LIVE_DOCKER_IMAGES / ALL_TEX_LIVE_DOCKER_IMAGE_NAMES /
 * TEX_LIVE_DOCKER_IMAGE) to a newer TeX Live. Sending the stale name to the
 * clsi would fail with `invalid image` and disable the project's sandboxed
 * compiles until a user manually reselects an image in the compile settings.
 *
 * Instead, a missing or no-longer-allowed stored image falls back to the
 * deployment default, TEX_LIVE_DOCKER_IMAGE (Settings.currentImageName).
 *
 * @param {string | undefined} projectImageName image name stored on the project
 * @returns {string | undefined} image name to compile with
 */
export default function resolveCompileImageName(projectImageName) {
  if (!projectImageName) {
    return Settings.currentImageName
  }

  // No allowlist configured (sandboxed compiles off, or unset env vars):
  // there is no way to know the stored name is stale, so trust it.
  if (!Array.isArray(Settings.allowedImageNames)) {
    return projectImageName
  }

  // allowedImageNames holds bare image names, so drop the registry host first
  const bareImageName = Path.basename(projectImageName).toLowerCase()
  const isAllowed = Settings.allowedImageNames.some(
    image =>
      String(image?.imageName ?? '').toLowerCase() === bareImageName
  )
  if (isAllowed) {
    return projectImageName
  }

  // The stored image is no longer offered by this deployment: fall back to
  // the deployment default. If that is misconfigured (unset), keep the
  // stored name so we do not send an empty image.
  return Settings.currentImageName || projectImageName
}
