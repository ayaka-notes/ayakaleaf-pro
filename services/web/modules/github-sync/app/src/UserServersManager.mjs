import logger from '@overleaf/logger'
import OError from '@overleaf/o-error'
import AccessTokenEncryptor from '@overleaf/access-token-encryptor'
import Mongo from '../../../../app/src/Features/Helpers/Mongo.mjs'
import { GitHubSyncUserServers } from '../models/githubSyncUserServers.mjs'
import { InvalidTokenError } from './GitSyncErrors.mjs'
import GitHubApiClient, { createApiClient } from './GitHubApiClient.mjs'
import TokenManager from './TokenManager.mjs'
import { deriveEndpoints } from './Endpoints.mjs'

const { normalizeQuery } = Mongo

// Same cipher as the OAuth tokens (TokenManager): one deployment secret
// covers both
const accessTokenEncryptor = new AccessTokenEncryptor({
  cipherLabel: process.env.GITHUB_TOKEN_CIPHER_LABEL || "2026.3-v3",
  cipherPasswords: {
    [process.env.GITHUB_TOKEN_CIPHER_LABEL || "2026.3-v3"]: process.env.GITHUB_TOKEN_CIPHER_PASSWORD,
  },
})

function normalizeUrl(u) {
  return String(u || '').trim().replace(/\/+$/, '')
}

function assertValidServerUrl(u) {
  let parsed
  try {
    parsed = new URL(u)
  } catch {
    throw new InvalidTokenError('server URL is not valid', { status: 400 })
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new InvalidTokenError('server URL must be http(s)', { status: 400 })
  }
}

// clients for user-registered servers, keyed by normalized URL
const clientCache = new Map()

function getClientForUrl(url) {
  const normalized = normalizeUrl(url)
  let client = clientCache.get(normalized)
  if (!client) {
    client = createApiClient(deriveEndpoints(normalized))
    clientCache.set(normalized, client)
  }
  return client
}

function serverId(url, username) {
  const normalized = normalizeUrl(url)
  return username ? `${normalized}:${username}` : normalized
}

function publicServer(s) {
  return { id: s.id, url: s.url, username: s.username }
}

async function encryptPat(pat) {
  try {
    return await accessTokenEncryptor.promises.encryptJson(pat)
  } catch (err) {
    throw OError.tag('failed to encrypt PAT', err)
  }
}

async function decryptPat(patEncrypted) {
  try {
    return await accessTokenEncryptor.promises.decryptToJson(patEncrypted)
  } catch (err) {
    throw new InvalidTokenError('failed to decrypt stored PAT', { status: 401 }, err)
  }
}

// ------------------------- exports -------------------------- //

// Servers the user has registered (without any secrets)
async function listServers(userId) {
  const doc = await GitHubSyncUserServers.findOne(normalizeQuery({ userId })).lean()
  return (doc?.servers || []).map(publicServer)
}

// Register (or re-register, replacing the PAT) a server with a PAT.
// Returns the non-fatal connection check result.
async function addServer(userId, { url, username, pat }) {
  const normalized = normalizeUrl(url)
  assertValidServerUrl(normalized)
  if (!pat) {
    throw new InvalidTokenError('missing personal access token', { status: 400 })
  }
  const id = serverId(normalized, username)
  const patEncrypted = await encryptPat(pat)

  await GitHubSyncUserServers.findOneAndUpdate(
    normalizeQuery({ userId }),
    {
      $pull: { servers: { id } },
    },
    { upsert: true }
  )
  await GitHubSyncUserServers.updateOne(
    normalizeQuery({ userId }),
    {
      $push: {
        servers: {
          $each: [{ id, url: normalized, username: username || null, patEncrypted, createdAt: new Date() }],
        },
      },
    }
  )

  logger.debug({ userId, url: normalized }, 'user registered git server')

  // Non-fatal check that the PAT works, so the user gets immediate feedback
  try {
    const token = await decryptPat(patEncrypted)
    const client = getClientForUrl(normalized)
    const user = await client.getUser(token)
    return { ok: true, login: user.login }
  } catch (err) {
    logger.warn({ err, userId, url: normalized }, 'PAT connection check failed')
    return { ok: false, message: err.message }
  }
}

async function removeServer(userId, id) {
  await GitHubSyncUserServers.updateOne(
    normalizeQuery({ userId }),
    { $pull: { servers: { id } } }
  )
}

async function removeAllServers(userId) {
  await GitHubSyncUserServers.deleteOne(normalizeQuery({ userId }))
}

// Resolve the connection to use for a request:
// - serverId given: the user's registered PAT for that server. The id is
//   `${url}` or `${url}:${username}` (see serverId above), so several
//   accounts on the same host stay distinguishable
// - serverId not given: the admin-configured server via the OAuth token
// Returns { token, api } where api is the client bound to the right server.
async function resolveConnection(userId, serverId) {
  if (!serverId) {
    const token = await TokenManager.getUserToken(userId)
    return { token, api: GitHubApiClient, serverUrl: null }
  }
  const doc = await GitHubSyncUserServers.findOne(normalizeQuery({ userId })).lean()
  const server = (doc?.servers || []).find(s => s.id === serverId)
  if (!server) {
    throw new InvalidTokenError(
      'no credentials registered for this server; add it in your account settings first',
      { status: 400 }
    )
  }
  const token = await decryptPat(server.patEncrypted)
  return { token, api: getClientForUrl(server.url), serverUrl: server.url }
}

// Test a connection: uses the provided PAT when given, else the stored one
async function testConnection(userId, { url, username, pat }) {
  const normalized = normalizeUrl(url)
  assertValidServerUrl(normalized)
  let token = pat
  if (!token) {
    const doc = await GitHubSyncUserServers.findOne(normalizeQuery({ userId })).lean()
    const server = (doc?.servers || []).find(
      s => normalizeUrl(s.url) === normalized && (!username || s.username === username)
    )
    if (!server) {
      throw new InvalidTokenError('no credentials registered for this server', { status: 400 })
    }
    token = await decryptPat(server.patEncrypted)
  }
  const client = getClientForUrl(normalized)
  const user = await client.getUser(token)
  return { ok: true, login: user.login }
}

export default {
  listServers,
  addServer,
  removeServer,
  removeAllServers,
  resolveConnection,
  testConnection,
}
