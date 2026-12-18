// Derive the GitHub REST and GraphQL endpoints from a site URL, the same
// way the gh CLI does: github.com and GHE.com serve the API on an api.
// subdomain, GitHub Enterprise Server (or any other host) under /api
//
//   SITE URL                    REST API                     GraphQL API
// 1) https://github.com      https://api.github.com       https://api.github.com/graphql
// 2) https://SUB.ghe.com     https://api.SUB.ghe.com      https://api.SUB.ghe.com/graphql
// 3) https://HOST            https://HOST/api/v3          https://HOST/api/graphql

export function deriveEndpoints(siteUrl) {
  const url = siteUrl.replace(/\/+$/, '')
  const { hostname } = new URL(url)
  const apiUrl =
    hostname === 'github.com' || hostname.endsWith('.ghe.com')
      ? url.replace('://', '://api.')
      : `${url}/api/v3`
  const graphqlUrl = apiUrl.endsWith('/api/v3')
    ? apiUrl.replace(/\/v3$/, '/graphql')
    : `${apiUrl}/graphql`
  return { url, apiUrl, graphqlUrl }
}

export default deriveEndpoints
