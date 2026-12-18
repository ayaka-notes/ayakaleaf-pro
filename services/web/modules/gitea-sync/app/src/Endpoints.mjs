// Derive the Gitea REST API endpoint from a site URL: Gitea serves the REST
// API under /api/v1 of its ROOT_URL (1.23 or later is required)
//
//   SITE URL                    REST API
// 1) https://gitea.com          https://gitea.com/api/v1
// 2) https://HOST/PATH          https://HOST/PATH/api/v1

export function deriveEndpoints(siteUrl) {
  const url = siteUrl.replace(/\/+$/, '')
  // a URL that already points at the API must not get a second /api/v1
  const apiUrl = /\/api\/v1$/.test(url) ? url : `${url}/api/v1`
  return { url, apiUrl }
}

export default deriveEndpoints
