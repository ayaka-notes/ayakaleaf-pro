// Derive the GitLab REST API endpoint from a site URL: GitLab.com and
// self-managed GitLab (CE/EE) serve the REST API under /api/v4 of the web URL
//
//   SITE URL                    REST API
// 1) https://gitlab.com         https://gitlab.com/api/v4
// 2) https://HOST               https://HOST/api/v4

export function deriveEndpoints(siteUrl) {
  const url = siteUrl.replace(/\/+$/, '')
  // a URL that already points at the API must not get a second /api/v4
  const apiUrl = /\/api\/v4$/.test(url) ? url : `${url}/api/v4`
  return { url, apiUrl }
}

export default deriveEndpoints
