import { expressify } from '@overleaf/promise-utils'
import logger from '@overleaf/logger'
import Settings from '@overleaf/settings'
import OError from '@overleaf/o-error'
import HttpErrorHandler from '../../../../app/src/Features/Errors/HttpErrorHandler.mjs'
import { DuplicateNameError, FileTooLargeError, TooManyFilesError } from '../../../../app/src/Features/Errors/Errors.js'
import SessionManager from '../../../../app/src/Features/Authentication/SessionManager.mjs'
import UserAuditLogHandler from '../../../../app/src/Features/User/UserAuditLogHandler.mjs'
import ProjectAuditLogHandler from '../../../../app/src/Features/Project/ProjectAuditLogHandler.mjs'
import Csrf from '../../../../app/src/infrastructure/Csrf.mjs'
import GitLabSyncHandler from './GitLabSyncHandler.mjs'
import TokenManager from './TokenManager.mjs'
import UserServersManager from './UserServersManager.mjs'
import api from './GitLabApiClient.mjs'
import { doGitMerge } from './GitMerge.mjs'
import { InvalidTokenError } from './GitSyncErrors.mjs'

async function getConnectionStatus(req, res) {
  const userId = SessionManager.getLoggedInUserId(req.session)

  try {
    const oauthLinked = await GitLabSyncHandler.getGitConnState(userId)
    const servers = await UserServersManager.listServers(userId)
    // a registered PAT server counts as a connection for the editor flows;
    // oauthLinked alone drives the settings widget's Unlink button
    res.json({ connected: oauthLinked || servers.length > 0, oauthLinked, serverCount: servers.length })
  } catch (err) {
    const info = OError.getFullInfo(err)
    const errStatus  = info?.status || 500
    logger.error(OError.getFullStack(err))
    logger.error({ info }, "failed to check user connection")
    return res.status(errStatus).json({ message: err.message })
  }
}

async function getProjectState(req, res) {
  const { project_id: projectId } = req.params
  const userId = SessionManager.getLoggedInUserId(req.session)

  try {
    const pss = await GitLabSyncHandler.getProjectState(userId, projectId)
    return res.json(pss)
  } catch (err) {
    const info = OError.getFullInfo(err)
    const errStatus  = info?.status || 500
    logger.error(OError.getFullStack(err))
    logger.error({ info }, "failed get project sync state")
    return res.status(errStatus).json({ message: err.message })
  }
}

async function getUserAndOrgs(req, res) {
  const userId = SessionManager.getLoggedInUserId(req.session)
  const userAndOrgs = await GitLabSyncHandler.getUserAndOrgs(userId, req.query.serverId)
  res.json(userAndOrgs)
}
async function listUserRepos(req, res) {
  const userId = SessionManager.getLoggedInUserId(req.session)

  try {
    const repos = await GitLabSyncHandler.listUserRepos(userId, req.query.serverId)
    res.json({ repos })

  } catch (err) {
    if (err instanceof InvalidTokenError) {
      return res.json(null)
    }
    const info = OError.getFullInfo(err)
    const errStatus  = info?.status || 500
    logger.error(OError.getFullStack(err))
    logger.error({ userId, info }, 'Failed to get repositories list')
    return res.status(errStatus).json({ message: err.message })
  }
}

async function getMergeOverview(req, res) {
  const { project_id: projectId } = req.params
  const userId = SessionManager.getLoggedInUserId(req.session)
  try {
    const commitsAndStatus = await GitLabSyncHandler.getMergeOverview(userId, projectId)
    res.json(commitsAndStatus)

  } catch (err) {
    const info = OError.getFullInfo(err)
    const errStatus  = info?.status || 500
    logger.error(OError.getFullStack(err))
    logger.error({ info, projectId }, 'Error listing commits since last sync')
    return res.status(errStatus).json({ message: err.message })
  }
}

// Import a GitLab repository as a new project
async function importRepo(req, res) {
  const userId = SessionManager.getLoggedInUserId(req.session)
  const { name, fullName, defaultBranchName, serverId } = req.body

  try {
    const projectId = await GitLabSyncHandler.importRepo(userId, name, fullName, defaultBranchName, serverId)
    ProjectAuditLogHandler.addEntryInBackground(
      projectId,
      'integration-repo-linked',
      userId,
      req.ip,
      { integration: 'gitlab', repo: fullName }
    )
    res.json({ projectId })
  } catch (error) {
    logger.error({ error, userId }, 'Failed to import git repository from server')
    if (error instanceof FileTooLargeError) {
      return res.status(422).json({ message: req.i18n.translate('file_too_large') })
    }
    res.status(error.status || 500).json({ message: error.message })
  }
}

// Redirect user to Git server OAuth2 authorization URL
async function oauth2(req, res) {
  const oauth2Url = api.getOAuth2Url()
  oauth2Url.searchParams.append('state', req.csrfToken())
  res.redirect(oauth2Url.toString())
}

// callback
async function oauth2Callback(req, res) {
  const userId = SessionManager.getLoggedInUserId(req.session)
  const { code, state } = req.query

  try {
    await Csrf.promises.validateToken(state, req.session)
  } catch {
    HttpErrorHandler.forbidden(req, res, 'Invalid CSRF token')
    return
  }

  let token
  try {
    token = await api.exchangeCodeForToken(code)
    if (!token) {
      HttpErrorHandler.badRequest(req, res, 'Failed to obtain access token from Git server')
      return
    }
  } catch (err) {
    const info = OError.getFullInfo(err)
    logger.error(OError.getFullStack(err))
    logger.error({ info, userId }, 'Failed to obtain access token from Git server')
    HttpErrorHandler.badRequest(req, res, err.message || 'Bad request')
    return
  }

  try {
    await TokenManager.linkUserToken(userId, token)
  } catch (err) {
    const info = OError.getFullInfo(err)
    const errStatus  = info?.status || 500
    logger.error(OError.getFullStack(err))
    logger.error({ info, userId }, 'Error saving user token')
    HttpErrorHandler.handleErrorByStatusCode(req, res, err, errStatus)
    return
  }
  await UserAuditLogHandler.promises.addEntry(
    userId,
    'integration-account-linked',
    userId,
    req.ip,
    { integration: 'gitlab' }
  )

  // Save success message in session to display on redirect
  req.session.projectSyncSuccessMessage =
    req.i18n.translate('x_successfully_linked_description', { provider: 'GitLab' })
  res.redirect('/user/settings?oauth-complete=gitlab#project-sync')
}

// Unlink user's Git server account
async function unlink(req, res) {
  const userId = SessionManager.getLoggedInUserId(req.session)
  try {
    await TokenManager.removeUserToken(userId)
  } catch (err) {
    const info = OError.getFullInfo(err)
    const errStatus  = info?.status || 500
    logger.error(OError.getFullStack(err))
    logger.error({ info, userId }, 'Error removing user credentials')
    return res.status(errStatus).json({ message: err.message })
  }
  await UserAuditLogHandler.promises.addEntry(
    userId,
    'integration-account-unlinked',
    userId,
    req.ip,
    { integration: 'gitlab' }
  )
  res.sendStatus(200)
}

// Export project to Git server
// Expected req.body:
//   name (string): repository name
//   description (string, optional): repository description
//   isPublic (boolean, optional): if true, the repository is public
//   org (string, optional): if provided, repository will be created under this organization

async function exportProject(req, res) {
  const userId = SessionManager.getLoggedInUserId(req.session)
  const { project_id: projectId } = req.params

  try {
    await GitLabSyncHandler.exportProject(userId, projectId, req.body, req.body.serverId)

  } catch (err) {
    const info = OError.getFullInfo(err)
    const errStatus  = info?.status || 500
    logger.error(OError.getFullStack(err))
    logger.error({ info, projectId }, 'Error exporting project')
    const key = 'github_validation_check'
    return res.status(errStatus).json({ key, message: err.message })
  }
  ProjectAuditLogHandler.addEntryInBackground(
    projectId,
    'integration-repo-linked',
    userId,
    req.ip,
    { integration: 'gitlab', repo: req.body.name, owner: req.body.org }
  )
  res.sendStatus(200)
}

async function gitMerge(req, res) {
  const { project_id: projectId } = req.params
  try {
    const userId = SessionManager.getLoggedInUserId(req.session)
    const commitMessage =  req.body?.message || 'Updates from Overleaf'
    const claimConflictIsResolved = req.body.claimConflictIsResolved

    const mergeResult = await doGitMerge(userId, projectId, commitMessage, claimConflictIsResolved)

    res.json(mergeResult)
  } catch (err) {
    if (err instanceof FileTooLargeError) {
      return res.status(422).json({ message: req.i18n.translate('file_too_large') })
    }
    if (err instanceof DuplicateNameError) {
      return res.status(422).json({ message: req.i18n.translate('file_already_exists') })
    }
    if (err instanceof TooManyFilesError) {
      return res.status(422).json({
        message: req.i18n.translate('project_has_too_many_files_limit', { limit: Settings.maxEntitiesPerProject }),
      })
    }
    const info = OError.getFullInfo(err)
    const errStatus  = info?.status || 500
    logger.error(OError.getFullStack(err))
    logger.error({ info, projectId }, 'Error syncing project to GitLab')
    return res.status(errStatus).json({ message: err.message })
  }
}

// Unlink user's Git server account
async function unlinkRepo(req, res) {
  const { project_id: projectId } = req.params
  const userId = SessionManager.getLoggedInUserId(req.session)
  try {
    const ownerEmail = await GitLabSyncHandler.unlinkRepo(userId, projectId)
    if (ownerEmail) return res.status(403).json({ ownerEmail })
  } catch (err) {
    const info = OError.getFullInfo(err)
    const errStatus  = info?.status || 500
    logger.error(OError.getFullStack(err))
    logger.error({ info, projectId }, 'Error unlinking repo from project')
    return res.status(errStatus).json({ message: err.message })
  }
  ProjectAuditLogHandler.addEntryInBackground(
    projectId,
    'integration-repo-unlinked',
    userId,
    req.ip,
    { integration: 'gitlab' }
  )
  res.sendStatus(200)
}
// ---------------- user-defined servers (PAT auth) ---------------- //

// List the git servers the user has registered themselves
async function listUserServers(req, res) {
  const userId = SessionManager.getLoggedInUserId(req.session)
  try {
    const servers = await UserServersManager.listServers(userId)
    res.json({ servers })
  } catch (err) {
    const info = OError.getFullInfo(err)
    logger.error({ info, userId }, 'Error listing user git servers')
    res.status(info?.status || 500).json({ message: err.message })
  }
}

// Register a server with a personal access token.
// Expected req.body: { url, username?, pat }
async function addUserServer(req, res) {
  const userId = SessionManager.getLoggedInUserId(req.session)
  const { url, username, pat } = req.body || {}
  try {
    const check = await UserServersManager.addServer(userId, { url, username, pat })
    res.json({ success: true, check })
  } catch (err) {
    const info = OError.getFullInfo(err)
    logger.warn({ info, userId }, 'Error adding user git server')
    res.status(info?.status || 500).json({ message: err.message })
  }
}

// Remove a registered server (id comes from the list endpoint)
async function removeUserServer(req, res) {
  const userId = SessionManager.getLoggedInUserId(req.session)
  try {
    await UserServersManager.removeServer(userId, req.params.id)
    res.json({ success: true })
  } catch (err) {
    const info = OError.getFullInfo(err)
    logger.error({ info, userId }, 'Error removing user git server')
    res.status(info?.status || 500).json({ message: err.message })
  }
}

// Test a connection: with the PAT from the request body, or the stored one
async function testUserServer(req, res) {
  const userId = SessionManager.getLoggedInUserId(req.session)
  const { url, username, pat } = req.body || {}
  try {
    const result = await UserServersManager.testConnection(userId, { url, username, pat })
    res.json(result)
  } catch (err) {
    const info = OError.getFullInfo(err)
    logger.warn({ info, userId }, 'Error testing user git server')
    res.status(info?.status || 500).json({ ok: false, message: err.message })
  }
}

export default {
  listUserServers: expressify(listUserServers),
  addUserServer: expressify(addUserServer),
  removeUserServer: expressify(removeUserServer),
  testUserServer: expressify(testUserServer),
  getConnectionStatus: expressify(getConnectionStatus),
  getProjectState: expressify(getProjectState),
  oauth2: expressify(oauth2),
  unlink: expressify(unlink),
  getUserAndOrgs: expressify(getUserAndOrgs),
  oauth2Callback: expressify(oauth2Callback),
  listUserRepos: expressify(listUserRepos),
  importRepo: expressify(importRepo),
  exportProject: expressify(exportProject),
  getMergeOverview: expressify(getMergeOverview),
  gitMerge: expressify(gitMerge),
  unlinkRepo: expressify(unlinkRepo),
}
