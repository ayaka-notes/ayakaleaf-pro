import AbortError from 'node-fetch'
import logger from '@overleaf/logger'
import Settings from '@overleaf/settings'
import { HttpsProxyAgent } from 'https-proxy-agent'

import {
  CustomHttpAgent,
  CustomHttpsAgent,
  fetchJson,
  fetchJsonWithResponse,
  fetchNothing,
  fetchStream,
  RequestFailedError,
} from '@overleaf/fetch-utils'

import {
  InvalidTokenError,
  NotFoundError,
  GitConflictError,
  RateLimitError,
  ProviderRequestError,
  PermissionDeniedError,
  AlreadyExistsError,
} from './GitSyncErrors.mjs'

const MAX_PER_PAGE = 100  // GitHub REST API limit

const REQUEST_TIMEOUT_MS = 60 * 1000
const REQUEST_LONG_TIMEOUT_MS = 600 * 1000

export const maxConcurrency = parseInt(process.env.GITHUB_API_MAX_CONCURRENCY, 10) || 5

// Optionally route all server-side GitHub requests through an HTTP proxy
const githubProxyAgent = process.env.GITHUB_SYNC_PROXY_URL
  ? new HttpsProxyAgent(process.env.GITHUB_SYNC_PROXY_URL)
  : undefined

// fetch-utils' default agent gives up connecting after 1s, too short for
// external APIs, so direct requests get a 3s connect timeout instead
const MAX_CONNECT_TIME = 3000
const httpAgent = new CustomHttpAgent({ connectTimeout: MAX_CONNECT_TIME })
const httpsAgent = new CustomHttpsAgent({ connectTimeout: MAX_CONNECT_TIME })

function withProxy(options) {
  return {
    ...options,
    agent:
      githubProxyAgent ||
      (url => (url.protocol === 'https:' ? httpsAgent : httpAgent)),
  }
}

function buildHeaders(token) {
  return {
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'Overleaf-CEP-GitHub-Sync',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

// Error handling
function isRateLimitError(response) {
  const remaining = response.headers.get('x-ratelimit-remaining')
  const retryAfter = response.headers.get('retry-after')

  return remaining === '0' || retryAfter != null
}

function isRepositoryAlreadyExistsError(err) {
  if (err.response?.status !== 422) {
    return false
  }

  let body = err.body

  if (typeof body === 'string') {
    try {
      body = JSON.parse(body)
    } catch {
      return false
    }
  }

  const errors = body?.errors

  if (!Array.isArray(errors)) {
    return false
  }

  return errors.some(error =>
    error?.resource === 'Repository' &&
    error?.field === 'name' &&
    typeof error?.message === 'string' &&
    error.message.toLowerCase().includes('already exists')
  )
}

// The provider's own error message, when it sends one (e.g. Gitea's
// "[Name]: AlphaDashDot" name validation or GitLab's "has already been
// taken"), appended to our generic error so the UI can show why a
// request was rejected
function providerMessage(err) {
  // RequestFailedError carries the response body as a string property;
  // err.response.body would be the unreadable stream
  let body = err.body
  if (typeof body === 'string') {
    try { body = JSON.parse(body) } catch { return null }
  }
  const msg = body?.message
  if (typeof msg === 'string') return msg
  if (msg && typeof msg === 'object') {
    return Object.values(msg).flat().join('; ')
  }
  return null
}

function normalizeGitHubError(err, operation) {
  logger.error({ operation }, 'GitHub API request failed')

  if (err.name === 'AbortError') {
    throw new ProviderRequestError('GitHub request timed out', { status: 504 }, err)
  }

  if (!(err instanceof RequestFailedError)) {
    throw new ProviderRequestError('Something wrong with GitHub request', { status: 500 }, err)
  }

  const status = err.response?.status || 500

  if (status === 401) {
    throw new InvalidTokenError('Invalid token', { status }, err)
  }

  if (status === 404) {
    throw new NotFoundError('Not found', { status }, err)
  }

  if (status === 409) {
    throw new GitConflictError()
  }

  if (status === 403 || status === 429) {
    if (isRateLimitError(err.response)) throw new RateLimitError('Rate limit exeeded', { status: 429 }, err)
    throw new PermissionDeniedError('Permission denied', { status: 403 }, err)
  }

  if (status === 422) {
    if (isRepositoryAlreadyExistsError(err)) {
      throw new AlreadyExistsError('Repository already exists', { status }, err)
    }
  }

  const pm = providerMessage(err)
  throw new ProviderRequestError(`GitHub request failed${pm ? `: ${pm}` : ''}`, { status }, err)
}

// wrappers
function fetchGitHubJson(url, options, operation) {
  return fetchJson(url, withProxy(options)).catch(err => {
    normalizeGitHubError(err, operation)
  })
}

function fetchGitHubJsonWithResponse(url, options, operation) {
  return fetchJsonWithResponse(url, withProxy(options)).catch(err => {
    normalizeGitHubError(err, operation)
  })
}

function fetchGitHubNothing(url, options, operation) {
  return fetchNothing(url, withProxy(options)).catch(err => {
    normalizeGitHubError(err, operation)
  })
}

function fetchGitHubStream(url, options, operation) {
  return fetchStream(url, withProxy(options)).catch(err => {
    normalizeGitHubError(err, operation)
  })
}

// ---------------- OAuth (always against the admin-configured server) -------- //

function getOAuth2Url() {
  const oAuthUrl = new URL(`${Settings.githubSync.url}/login/oauth/authorize`)
  oAuthUrl.searchParams.append('client_id', Settings.githubSync.clientID)
  oAuthUrl.searchParams.append('redirect_uri', Settings.githubSync.callbackURL)
  oAuthUrl.searchParams.append('scope', 'read:org,repo,workflow')
  return oAuthUrl
}

function exchangeCodeForToken(code) {
  return fetchGitHubJson(`${Settings.githubSync.url}/login/oauth/access_token`, {
    method: 'POST',
    headers: buildHeaders(),
    json: {
      code,
      client_id: Settings.githubSync.clientID,
      client_secret: Settings.githubSync.clientSecret,
      redirect_uri: Settings.githubSync.callbackURL,
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  }, 'exchangeCodeForToken').then(r => r.access_token)
}

function revokeOAuthToken(token) {
  const { clientID, clientSecret } = Settings.githubSync
  return fetchGitHubNothing(`${Settings.githubSync.apiUrl}/applications/${clientID}/token`, {
    method: 'DELETE',
    headers: buildHeaders(),
    basicAuth: {
      user: clientID,
      password: clientSecret,
    },
    json: { access_token: token },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  }, 'revokeOAuthToken')
}

// ---------------------- API client factory -------------------------------- //

// Builds a client bound to one GitHub server. The admin-configured server
// (Settings.githubSync) gets the default export; UserServersManager builds
// one per user-registered server via createApiClient(deriveEndpoints(url)).
export function createApiClient({ apiUrl: GITHUB_API_BASE, graphqlUrl: GITHUB_GRAPHQL }) {

  // user, orgs, permissions
  function getUser(token) {
    return fetchGitHubJson(`${GITHUB_API_BASE}/user`, {
      headers: buildHeaders(token),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }, 'getUser').then(({ id, login, name }) => ({ id, login, name }))
  }

  async function getUserAndOrgs(token) {
    const query = `
      query {
        viewer {
          login
          organizations(first: 100) {
            nodes {
              login
              viewerCanCreateRepositories
            }
          }
        }
      }
    `
    const json = await fetchGitHubJson(GITHUB_GRAPHQL, {
      method: 'POST',
      headers: buildHeaders(token),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      json: { query }
    }, 'getUserAndOrgs')

    const viewer = json.data.viewer

    return {
      user: viewer.login,
      orgs: viewer.organizations.nodes.map(o => o.login)
    }
  }

  function getPushPermission(token, repoFullName) {
    return fetchGitHubJson(`${GITHUB_API_BASE}/repos/${repoFullName}`, {
      headers: buildHeaders(token),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }, 'getPushPrmission').then(repo => (repo.permissions?.push === true))
  }

  // repos
  function createRepo(token, { name, description, isPublic, org }) {
    const url = org ? `${GITHUB_API_BASE}/orgs/${org}/repos` : `${GITHUB_API_BASE}/user/repos`
    return fetchGitHubJson(url, {
      method: 'POST',
      headers: buildHeaders(token),
      json: {
        name,
        description,
        private: !isPublic,
        auto_init: true,
      },
      signal: AbortSignal.timeout(REQUEST_LONG_TIMEOUT_MS)
    }, 'createRepo')
  }

  async function _listUserReposPage(token, page) {
    const params = new URLSearchParams({
      page: page.toString(),
      per_page: MAX_PER_PAGE.toString(),
    })

    const { json, response } = await fetchGitHubJsonWithResponse(`${GITHUB_API_BASE}/user/repos?${params}`, {
      headers: buildHeaders(token),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }, '_listUserReposPage')

    const link = response.headers.get('link') || ''
    const hasNext = link.includes('rel="next"')

    return {
      repos: json.map(r => ({
        name: r.name,
        fullName: r.full_name,
        defaultBranchName: r.default_branch,
      })),
      hasNext,
    }
  }

  async function listUserRepos(token) {
    let all = []
    let page = 1

    while (true) {
      const { repos, hasNext } = await _listUserReposPage(token, page)
      all = all.concat(repos)
      if (!hasNext) break
      page++
    }

    return all
  }

  // Git (blobs / trees / commits)
  function uploadBlob(token, repoFullName, buffer) {
    return fetchGitHubJson(`${GITHUB_API_BASE}/repos/${repoFullName}/git/blobs`, {
      method: 'POST',
      headers: buildHeaders(token),
      json: {
        content: buffer,
        encoding: 'base64',
      },
      signal: AbortSignal.timeout(REQUEST_LONG_TIMEOUT_MS)
    }, 'uploadBlob').then(r => r.sha)
  }

  function getBlobStream(token, repoFullName, ref, path) {
    const encodedPath = encodeURIComponent(path).replace(/%2F/g, '/')

    return fetchGitHubStream(`${GITHUB_API_BASE}/repos/${repoFullName}/contents/${encodedPath}?ref=${ref}`, {
      headers: {
        ...buildHeaders(token),
        Accept: 'application/vnd.github.raw',
      },
      signal: AbortSignal.timeout(REQUEST_LONG_TIMEOUT_MS),
    }, 'getBlobStream')
  }

  function createTree(token, repoFullName, entries, base_tree) {
    return fetchGitHubJson(`${GITHUB_API_BASE}/repos/${repoFullName}/git/trees`, {
      method: 'POST',
      headers: buildHeaders(token),
      json: {
        tree: entries.map(e => ({
          path: e.path,
          sha: e.sha,
          mode: '100644',
          type: 'blob',
        })),
        ...(base_tree && { base_tree }),
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    }, 'createTree').then(r => r.sha)
  }

  function createCommit(token, repoFullName, { tree, message, parents = [] }) {
    return fetchGitHubJson(`${GITHUB_API_BASE}/repos/${repoFullName}/git/commits`, {
      method: 'POST',
      headers: buildHeaders(token),
      json: {
        tree,
        message,
        parents,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    }, 'createCommit').then(r => r.sha)
  }

  function getCommitTree(token, repoFullName, commit) {
    return fetchGitHubJson(`${GITHUB_API_BASE}/repos/${repoFullName}/git/commits/${commit}`, {
      headers: buildHeaders(token),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    }, 'getCommitTree').then(r => r.tree.sha)
  }

  function listBlobsAtCommit(token, repoFullName, commit) {
  // can use commit sha here instead of tree sha
    return fetchGitHubJson(`${GITHUB_API_BASE}/repos/${repoFullName}/git/trees/${commit}?recursive=1`, {
      headers: buildHeaders(token),
      signal: AbortSignal.timeout(REQUEST_LONG_TIMEOUT_MS)
    }, 'listBlobsAtCommit').then(r =>
      (r.tree || [])
        .filter(entry => entry.type === 'blob')
        .map(entry => ({
          sha: entry.sha,
          path: entry.path
        }))
    )
  }

  async function listNewCommitsWithStatus(token, fullName, branchName, fromCommit) {
    const url = `${GITHUB_API_BASE}/repos/${fullName}/compare/${fromCommit}...${encodeURIComponent(branchName)}`
    const data = await fetchGitHubJson(url, {
      headers: buildHeaders(token),
      signal: AbortSignal.timeout(REQUEST_LONG_TIMEOUT_MS)
    }, 'listNewCommitsWithStatus')

    const commits = (data.commits || []).map(c => ({
      message: c.commit?.message || '',
      author: {
        name: c.commit?.author?.name || '',
        email: c.commit?.author?.email || '',
        date: c.commit?.author?.date || '',
      },
      sha: c.sha,
    }))
    const diverged = (data.status === 'diverged' || data.status === 'behind')
    return { commits, diverged }
  }

  // branches
  function getBranchHead(token, repoFullName, branchName) {
    return fetchGitHubJson(`${GITHUB_API_BASE}/repos/${repoFullName}/git/ref/heads/${encodeURIComponent(branchName)}`, {
      headers: buildHeaders(token),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    }, 'getBranchHead').then(r => r.object.sha)
  }

  function createBranch(token, repoFullName, branchName, sha) {
    return fetchGitHubJson(`${GITHUB_API_BASE}/repos/${repoFullName}/git/refs`, {
      method: 'POST',
      headers: buildHeaders(token),
      json: {
        ref: `refs/heads/${branchName}`,
        sha,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    }, 'createBranch')
  }

  function updateBranch(token, repoFullName, branchName, sha, force = false) {
    return fetchGitHubJson(`${GITHUB_API_BASE}/repos/${repoFullName}/git/refs/heads/${encodeURIComponent(branchName)}`, {
      method: 'PATCH',
      headers: buildHeaders(token),
      json: { sha, force },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    }, 'updateBranch')
  }

  function deleteBranch(token, repoFullName, branchName) {
    return fetchGitHubNothing(`${GITHUB_API_BASE}/repos/${repoFullName}/git/refs/heads/${encodeURIComponent(branchName)}`, {
      method: 'DELETE',
      headers: buildHeaders(token),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    }, 'deleteBranch')
  }

  // merge / compare
  function mergeBranch(token, repoFullName, base, head) {
    return fetchGitHubJson(`${GITHUB_API_BASE}/repos/${repoFullName}/merges`, {
      method: 'POST',
      headers: buildHeaders(token),
      json: { base, head },
      signal: AbortSignal.timeout(REQUEST_LONG_TIMEOUT_MS)
    }, 'mergeBranch').then(r => r.sha)
  }

  // Whether the temporary branch has been merged into base, whose head is
  // baseHead: branchHead is an ancestor of baseHead, or a pull request from
  // the branch was merged (squash and rebase merges leave no ancestor)
  async function isBranchMerged(token, repoFullName, { base, baseHead, branch, branchHead }) {
    try {
      const data = await fetchGitHubJson(`${GITHUB_API_BASE}/repos/${repoFullName}/compare/${branchHead}...${baseHead}`, {
        headers: buildHeaders(token),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      }, 'isBranchMerged:compare')
      if (data.status === 'ahead' || data.status === 'identical') return true
    } catch (err) {
      // 404 when the commits have no common ancestor, or when branchHead is
      // gone (unreachable after the branch was deleted)
      if (!(err instanceof NotFoundError)) throw err
    }

    const url = new URL(`${GITHUB_API_BASE}/repos/${repoFullName}/pulls`)
    url.searchParams.set('state', 'closed')
    url.searchParams.set('head', `${repoFullName.split('/')[0]}:${branch}`)
    url.searchParams.set('base', base)
    const pulls = await fetchGitHubJson(url.toString(), {
      headers: buildHeaders(token),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    }, 'isBranchMerged:pulls')
    return pulls.some(pull => pull.merged_at)
  }

  // zip
  function getRepoZipball(token, repoFullName, sha) {
    return fetchGitHubStream(`${GITHUB_API_BASE}/repos/${repoFullName}/zipball/${sha}`, {
      headers: buildHeaders(token),
      signal: AbortSignal.timeout(REQUEST_LONG_TIMEOUT_MS),
    }, 'getRepoZipball')
  }

  return {
    maxConcurrency,
    getUser,
    getUserAndOrgs,
    getPushPermission,
    createRepo,
    listUserRepos,
    uploadBlob,
    getBlobStream,
    createTree,
    createCommit,
    getCommitTree,
    listBlobsAtCommit,
    listNewCommitsWithStatus,
    getBranchHead,
    createBranch,
    updateBranch,
    deleteBranch,
    mergeBranch,
    isBranchMerged,
    getRepoZipball,
  }
}

// The admin-configured server (Settings.githubSync is set by the module's
// index.mjs before this module is imported). revokeToken keeps its old name
// for TokenManager; it revokes the OAuth app token, which only exists on the
// admin server.
const defaultClient = createApiClient({
  url: Settings.githubSync.url,
  apiUrl: Settings.githubSync.apiUrl,
  graphqlUrl: Settings.githubSync.graphqlUrl,
})

export default {
  ...defaultClient,
  getOAuth2Url,
  exchangeCodeForToken,
  revokeToken: revokeOAuthToken,
}
