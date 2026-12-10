import Path from 'path'
import { promisify } from 'util'
import logger from '@overleaf/logger'
import { fetchJson } from '@overleaf/fetch-utils'
import { expressify } from '@overleaf/promise-utils'
import RedisWrapper from '../../../../app/src/infrastructure/RedisWrapper.mjs'
import { acceptsJson } from '../../../../app/src/infrastructure/RequestContentTypeDetection.mjs'
import SessionManager from '../../../../app/src/Features/Authentication/SessionManager.mjs'
import EditorRealTimeController from '../../../../app/src/Features/Editor/EditorRealTimeController.mjs'
import AsyncFormHelper from '../../../../app/src/Features/Helpers/AsyncFormHelper.mjs'
import ProjectGetter from '../../../../app/src/Features/Project/ProjectGetter.mjs'
import UserGetter from '../../../../app/src/Features/User/UserGetter.mjs'

const { ACCESS_HOOK_URL, ACCESS_HOOK_TOKEN } = process.env
const RECHECK_MS =
  (parseInt(process.env.ACCESS_HOOK_RECHECK_SECONDS, 10) || 3600) * 1000
// After a failed call the last answer holds this long
const RETRY_MS = 60 * 1000
const TIMEOUT_MS = 3000
// The last answer is kept for when the webhook fails
const KEEP_SECONDS = 30 * 24 * 60 * 60

const ALLOW = { action: 'allow' }
const DENY = { action: 'deny' }

// One answer per user for the web, Git and MCP requests of every web process
const rclient = ACCESS_HOOK_URL && RedisWrapper.client('access_hook')

// The requests of a page share one call
const pending = new Map()

async function decide(userId, event) {
  const id = `${event}:${userId}`
  if (!pending.has(id)) {
    pending.set(
      id,
      ask(userId, event).finally(() => pending.delete(id))
    )
  }
  return await pending.get(id)
}

// The answer for the user: the last one while it is fresh, a login always asks
async function ask(userId, event) {
  const key = `AccessHook:{${userId}}`
  const last = JSON.parse(await rclient.get(key))
  if (event === 'recheck' && last && Date.now() - last.at < RECHECK_MS) {
    return last
  }
  const save = decision =>
    rclient.set(key, JSON.stringify(decision), 'EX', KEEP_SECONDS)

  const user = await UserGetter.promises.getUser(userId, {
    email: 1,
    isAdmin: 1,
  })
  if (!user) return DENY
  let decision
  try {
    if (user.isAdmin) {
      decision = ALLOW
    } else {
      const { action, message } = await fetchJson(ACCESS_HOOK_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${ACCESS_HOOK_TOKEN}` },
        json: { email: user.email, user_id: userId.toString(), event },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      if (action !== 'allow' && action !== 'deny') {
        throw new Error(`unknown action: ${action}`)
      }
      decision = { action }
      if (typeof message === 'string') decision.message = message
    }
  } catch (err) {
    logger.warn({ err, userId, event }, 'access hook failed')
    // The last answer holds. Without one a login waits, and a session or a
    // token from before the webhook goes on
    const kept = last ?? (event === 'recheck' && ALLOW)
    if (!kept) return DENY
    await save({ ...kept, at: Date.now() - RECHECK_MS + RETRY_MS })
    return kept
  }
  await save({ ...decision, at: Date.now() })
  if (decision.action === 'deny' && last?.action !== 'deny') {
    await closeEditors(userId)
  }
  return decision
}

// The editor only asks the web again when it is told to leave: as the admin
// panel does for an account it disables
async function closeEditors(userId) {
  const projects = await ProjectGetter.promises.findAllUsersProjects(
    userId,
    '_id'
  )
  for (const project of Object.values(projects).flat()) {
    EditorRealTimeController.emitToRoom(
      project._id,
      'userRemovedFromProject',
      userId.toString()
    )
  }
}

// After the user was found and before the session is logged in
async function preFinishLogin(req, res, user) {
  const decision = await decide(user._id, 'login')
  if (decision.action === 'allow') return
  req.session.accessDenied = decision.message || ''
  AsyncFormHelper.redirect(req, res, '/access-denied')
  return { doNotFinish: true }
}

// Every request of a logged in user. A refusal logs the session out
async function requireSessionAccess(req, res, next) {
  const userId = SessionManager.getLoggedInUserId(req.session)
  if (!userId || req.path === '/logout') return next()
  const decision = await decide(userId, 'recheck')
  if (decision.action === 'allow') return next()
  // passport gives the request a new session, without the user
  await promisify(req.logout.bind(req))()
  req.session.accessDenied = decision.message || ''
  if (acceptsJson(req)) {
    return res.status(401).json({ message: 'restricted' })
  }
  res.redirect('/access-denied')
}

// The requests with a Git or MCP token, after requireOauth
async function requireTokenAccess(req, res, next) {
  if (!ACCESS_HOOK_URL) return next()
  const decision = await decide(req.oauth_user._id, 'recheck')
  if (decision.action === 'allow') return next()
  res.status(403).json({ message: decision.message || 'restricted' })
}

function accessDeniedPage(req, res) {
  if (SessionManager.isUserLoggedIn(req.session)) {
    return res.redirect('/project')
  }
  res
    .status(403)
    .render(Path.resolve(import.meta.dirname, '../views/access-denied'), {
      title: 'access_denied',
      message: req.session.accessDenied,
    })
}

export default {
  preFinishLogin,
  requireSessionAccess: expressify(requireSessionAccess),
  requireTokenAccess: expressify(requireTokenAccess),
  accessDeniedPage,
}
