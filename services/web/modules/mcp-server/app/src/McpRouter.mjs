import logger from '@overleaf/logger'
import AuthenticationController from '../../../../app/src/Features/Authentication/AuthenticationController.mjs'
import AuthorizationManager from '../../../../app/src/Features/Authorization/AuthorizationManager.mjs'
import RateLimiterMiddleware from '../../../../app/src/Features/Security/RateLimiterMiddleware.mjs'
import { requireGitBridge, requireProjectAccess } from '../../../git-bridge/app/src/GitBridgeRouter.mjs'
import { requireUserFeature } from '../../../instance-features/app/src/UserFeatures.mjs'
import McpController from './McpController.mjs'
import McpOAuth from './McpOAuth.mjs'
import { rateLimiters } from './McpUtils.mjs'

export default {
  apply(webRouter, privateApiRouter, publicApiRouter) {
    logger.debug({}, 'Init MCP server router')

    // One MCP server per project, for the users who can read it, as with
    // git clone. MCP clients send a Bearer token, a Git token or one they got
    // with OAuth: on the public API router, outside the CSRF protection of the
    // web router
    publicApiRouter.post(
      '/project/:project_id/mcp',
      McpOAuth.requireToken,
      requireGitBridge,
      requireProjectAccess(AuthorizationManager.promises.canUserReadProject),
      McpController.handleRequest
    )
    // Stateless server: no stream to open and no session to delete
    publicApiRouter.get('/project/:project_id/mcp', McpController.methodNotAllowed)
    publicApiRouter.delete('/project/:project_id/mcp', McpController.methodNotAllowed)

    // One MCP server per user, for every project they can read: one entry in
    // the MCP client instead of one per project
    publicApiRouter.post(
      '/mcp',
      McpOAuth.requireToken,
      requireGitBridge,
      McpController.handleRequest
    )
    publicApiRouter.get('/mcp', McpController.methodNotAllowed)
    publicApiRouter.delete('/mcp', McpController.methodNotAllowed)

    // OAuth for MCP clients that connect their users themselves: where they
    // find the authorization server, its page for the logged in user, and
    // its token endpoint
    for (const path of ['/mcp', '/project/:project_id/mcp']) {
      publicApiRouter.get(
        McpOAuth.RESOURCE_METADATA + path,
        McpOAuth.resourceMetadata
      )
    }
    publicApiRouter.get(
      '/.well-known/oauth-authorization-server',
      McpOAuth.serverMetadata
    )
    webRouter.get(
      '/oauth/authorize',
      AuthenticationController.requireLogin(),
      requireUserFeature('gitBridge'),
      McpOAuth.authorizePage
    )
    webRouter.post(
      '/oauth/authorize',
      AuthenticationController.requireLogin(),
      requireUserFeature('gitBridge'),
      McpOAuth.authorize
    )
    publicApiRouter.post(
      '/oauth/token',
      RateLimiterMiddleware.rateLimit(rateLimiters.oauthToken, {
        ipOnly: true,
      }),
      McpOAuth.token
    )

    // The clients a user connected, in the account settings
    webRouter.get(
      '/oauth/mcp/connections',
      AuthenticationController.requireLogin(),
      McpOAuth.listConnections
    )
    webRouter.delete(
      '/oauth/mcp/connections/:client_id',
      AuthenticationController.requireLogin(),
      McpOAuth.disconnect
    )

    // Links handed out by get_output_file_link, the token authorizes them
    publicApiRouter.get(
      '/project/:project_id/mcp/download/:token',
      RateLimiterMiddleware.rateLimit(rateLimiters.miscOutputDownload, {
        params: ['project_id'],
      }),
      McpController.downloadOutputFile
    )
  },
}
