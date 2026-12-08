import Path from 'path'
import Settings from '@overleaf/settings'
import logger from '@overleaf/logger'
import { expressify } from '@overleaf/promise-utils'
import { z, parseReq } from '../../../../app/src/infrastructure/Validation.mjs'
import SessionManager from '../../../../app/src/Features/Authentication/SessionManager.mjs'
import HttpErrorHandler from '../../../../app/src/Features/Errors/HttpErrorHandler.mjs'
import UserAuditLogHandler from '../../../../app/src/Features/User/UserAuditLogHandler.mjs'
import { OauthAccessToken } from '../../../../app/src/models/OauthAccessToken.mjs'
import { OauthApplication } from '../../../../app/src/models/OauthApplication.mjs'
import Oauth2Server from '../../../oauth2-server/app/src/Oauth2Server.mjs'
import SecretsHelper from '../../../oauth2-server/app/src/SecretsHelper.mjs'

// OAuth for MCP clients that connect their users themselves, e.g. LibreChat:
// the authorization code flow with PKCE of the MCP authorization spec. The
// user logs in to Overleaf and allows the client, instead of pasting a Git
// token into it. The tokens have the scope mcp and act as the user, like a
// Git token on the MCP endpoints; git does not take them.

const SCOPE = 'mcp'
const GRANTS = ['authorization_code', 'refresh_token']
const RESOURCE_METADATA = '/.well-known/oauth-protected-resource'
const VIEW = Path.resolve(import.meta.dirname, '../views/oauth-authorize')

const clientsSchema = z.array(
  z.object({
    client_id: z.string().min(1),
    client_secret: z.string().min(1),
    name: z.string().min(1),
    redirect_uris: z.array(z.string().min(1)).min(1),
  })
)

// The clients are registered by the operator in MCP_OAUTH_CLIENTS:
//   [{"client_id": "librechat", "client_secret": "...", "name": "LibreChat",
//     "redirect_uris": ["https://chat.example.com/api/mcp/overleaf/oauth/callback"]}]
// On start they are written to oauthApplications, and the MCP clients no
// longer listed are removed with their tokens
export async function syncClients() {
  const clients = clientsSchema.parse(
    JSON.parse(process.env.MCP_OAUTH_CLIENTS || '[]')
  )
  for (const client of clients) {
    await OauthApplication.updateOne(
      { id: client.client_id },
      {
        id: client.client_id,
        clientSecret: SecretsHelper.hashSecret(client.client_secret),
        grants: GRANTS,
        name: client.name,
        redirectUris: client.redirect_uris,
        scopes: [SCOPE],
      },
      { upsert: true }
    ).exec()
  }
  const removed = await OauthApplication.find(
    { scopes: SCOPE, id: { $nin: clients.map(client => client.client_id) } },
    { _id: 1 }
  )
    .lean()
    .exec()
  if (removed.length > 0) {
    const ids = removed.map(app => app._id)
    await OauthAccessToken.deleteMany({ oauthApplication_id: { $in: ids } }).exec()
    await OauthApplication.deleteMany({ _id: { $in: ids } }).exec()
    logger.info({ count: ids.length }, 'Removed MCP OAuth clients')
  }
}

// RFC 9728, for /mcp and /project/:project_id/mcp: where an MCP client finds
// the authorization server of the endpoint
function resourceMetadata(req, res) {
  res.json({
    resource: Settings.siteUrl + req.path.slice(RESOURCE_METADATA.length),
    authorization_servers: [Settings.siteUrl],
    scopes_supported: [SCOPE],
    bearer_methods_supported: ['header'],
  })
}

// RFC 8414
function serverMetadata(req, res) {
  res.json({
    issuer: Settings.siteUrl,
    authorization_endpoint: `${Settings.siteUrl}/oauth/authorize`,
    token_endpoint: `${Settings.siteUrl}/oauth/token`,
    response_types_supported: ['code'],
    grant_types_supported: GRANTS,
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: [
      'client_secret_basic',
      'client_secret_post',
    ],
    scopes_supported: [SCOPE],
  })
}

// requireOauth('git_bridge') for the MCP endpoints: it also takes the tokens
// of the OAuth clients, and answers 401 with the challenge an MCP client
// starts OAuth from
async function requireToken(req, res, next) {
  let token
  try {
    token = await Oauth2Server.server.authenticate(
      new Oauth2Server.Request(req),
      new Oauth2Server.Response(res)
    )
  } catch (err) {
    if (!(err.code < 500)) throw err
    res.set(
      'WWW-Authenticate',
      `Bearer resource_metadata="${Settings.siteUrl}${RESOURCE_METADATA}${req.path}"`
    )
    return res.status(401).json({
      error: err.name,
      error_description: err.message,
    })
  }
  if (!token.scope.some(scope => scope === 'git_bridge' || scope === SCOPE)) {
    return res.status(403).json({ error: 'insufficient_scope' })
  }
  req.oauth = { access_token: token.accessToken }
  req.oauth_token = token
  req.oauth_user = token.user
  next()
}

const authorizeSchema = z.object({
  response_type: z.string(),
  client_id: z.string(),
  redirect_uri: z.string(),
  // PKCE is required, the library alone would leave it to the client
  code_challenge: z.string().min(1),
  code_challenge_method: z.literal('S256'),
  state: z.string().optional(),
  scope: z.string().optional(),
})

// GET /oauth/authorize, after the login: asks the user
async function authorizePage(req, res) {
  const { query } = parseReq(req, z.object({ query: authorizeSchema }))
  const client = await OauthApplication.findOne({
    id: query.client_id,
    scopes: SCOPE,
  })
    .lean()
    .exec()
  // No question for a redirect URI the client did not register
  if (!client?.redirectUris.includes(query.redirect_uri)) {
    return HttpErrorHandler.badRequest(req, res, 'Unknown OAuth client')
  }
  res.render(VIEW, {
    clientName: client.name,
    email: SessionManager.getSessionUser(req.session).email,
    params: query,
  })
}

// POST /oauth/authorize, the answer of the user: the code goes to the redirect
// URI, or the error when the user cancelled (allowed=false)
async function authorize(req, res) {
  const { body } = parseReq(req, z.object({ body: authorizeSchema }))
  const userId = SessionManager.getLoggedInUserId(req.session)
  const response = new Oauth2Server.Response(res)
  try {
    await Oauth2Server.server.authorize(
      new Oauth2Server.Request(req),
      response,
      {
        authenticateHandler: { handle: () => ({ _id: userId }) },
        allowEmptyState: true,
      }
    )
    UserAuditLogHandler.addEntryInBackground(
      userId,
      'connect-mcp-client',
      userId,
      req.ip,
      { clientId: body.client_id }
    )
  } catch (err) {
    // The library redirects with the error, unless the client or its
    // redirect URI is unknown
    if (!response.headers.location) {
      return HttpErrorHandler.badRequest(req, res, 'Unknown OAuth client')
    }
  }
  res.redirect(response.headers.location)
}

// POST /oauth/token: a code or a refresh token for an access token, with the
// secret of the client. A refresh token works once
async function token(req, res) {
  const response = new Oauth2Server.Response(res)
  try {
    await Oauth2Server.server.token(new Oauth2Server.Request(req), response, {
      accessTokenLifetime: 60 * 60,
      refreshTokenLifetime: 30 * 24 * 60 * 60,
    })
  } catch (err) {
    if (!(err.code < 500)) throw err
    return res.status(err.code).json({
      error: err.name,
      error_description: err.message,
    })
  }
  res.set(response.headers).status(response.status).json(response.body)
}

// The clients the user connected, for the account settings
async function listConnections(req, res) {
  const userId = SessionManager.getLoggedInUserId(req.session)
  const apps = await OauthApplication.find({ scopes: SCOPE }, { id: 1, name: 1 })
    .lean()
    .exec()
  const connections = []
  for (const app of apps) {
    // a connection lasts as long as its refresh token
    const tokens = await OauthAccessToken.find(
      {
        user_id: userId,
        oauthApplication_id: app._id,
        refreshTokenExpiresAt: { $gt: new Date() },
      },
      { createdAt: 1, lastUsedAt: 1 }
    )
      .lean()
      .exec()
    if (tokens.length === 0) continue
    connections.push({
      clientId: app.id,
      name: app.name,
      lastUsedAt: new Date(
        Math.max(...tokens.map(token => token.lastUsedAt ?? token.createdAt))
      ),
    })
  }
  res.json(connections)
}

// Disconnects a client: its tokens for the user
async function disconnect(req, res) {
  const { params } = parseReq(
    req,
    z.object({ params: z.object({ client_id: z.string() }) })
  )
  const userId = SessionManager.getLoggedInUserId(req.session)
  const app = await OauthApplication.findOne(
    { id: params.client_id, scopes: SCOPE },
    { _id: 1 }
  )
    .lean()
    .exec()
  if (!app) return res.sendStatus(404)
  await OauthAccessToken.deleteMany({
    user_id: userId,
    oauthApplication_id: app._id,
  }).exec()
  UserAuditLogHandler.addEntryInBackground(
    userId,
    'disconnect-mcp-client',
    userId,
    req.ip,
    { clientId: params.client_id }
  )
  res.sendStatus(204)
}

export default {
  RESOURCE_METADATA,
  resourceMetadata,
  serverMetadata,
  requireToken: expressify(requireToken),
  authorizePage: expressify(authorizePage),
  authorize: expressify(authorize),
  token: expressify(token),
  listConnections: expressify(listConnections),
  disconnect: expressify(disconnect),
}
