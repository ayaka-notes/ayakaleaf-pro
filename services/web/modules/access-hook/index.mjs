import AccessHook from './app/src/AccessHook.mjs'
import AccessHookRouter from './app/src/AccessHookRouter.mjs'

// An access webhook decides who may use this instance, by rules the login
// does not know, e.g. a course list or a contract:
//   ACCESS_HOOK_URL              asked with POST {"email", "user_id",
//                                "event": "login" | "recheck"}, answers
//                                {"action": "allow"} or
//                                {"action": "deny", "message": "..."}. An
//                                allow may carry limits for the user:
//                                {"features": {"compileTimeout": 240,
//                                "aiEnabled": false}}
//   ACCESS_HOOK_TOKEN            sent as Bearer token
//   ACCESS_HOOK_RECHECK_SECONDS  how long an answer holds while the user is
//                                active, default 3600
// Asked at every login, and again for web sessions, Git and MCP tokens once
// the last answer is older. Admins are never asked.
let AccessHookModule = {}

if (process.env.ACCESS_HOOK_URL) {
  AccessHookModule = {
    router: AccessHookRouter,
    hooks: { promises: { preFinishLogin: AccessHook.preFinishLogin } },
  }
}

export default AccessHookModule
