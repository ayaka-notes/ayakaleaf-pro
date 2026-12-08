import logger from '@overleaf/logger'
import AuthenticationController from '../../../../app/src/Features/Authentication/AuthenticationController.mjs'
import AccessHook from './AccessHook.mjs'

export default {
  apply(webRouter) {
    logger.debug({}, 'Init access hook router')

    // Where refused users are sent, they have no session
    webRouter.get('/access-denied', AccessHook.accessDeniedPage)
    AuthenticationController.addEndpointToLoginWhitelist('/access-denied')
  },

  // After the session and before every route of the web router
  applyNonCsrfRouter(webRouter) {
    webRouter.use(AccessHook.requireSessionAccess)
  },
}
