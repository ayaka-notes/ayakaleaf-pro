import Path from 'path'
import logger from '@overleaf/logger'
import UserRegistrationHandler from '../../../../app/src/Features/User/UserRegistrationHandler.mjs'
import AuthenticationManager from '../../../../app/src/Features/Authentication/AuthenticationManager.mjs'
import EmailHelper from '../../../../app/src/Features/Helpers/EmailHelper.mjs'
import HaveIBeenPwned from '../../../../app/src/Features/Authentication/HaveIBeenPwned.mjs'
import UserAuditLogHandler from '../../../../app/src/Features/User/UserAuditLogHandler.mjs'
import UserGetter from '../../../../app/src/Features/User/UserGetter.mjs'
import { sanitizeControlCharacters } from '../../../../app/src/infrastructure/Sanitize.mjs'
import { User } from '../../../../app/src/models/User.mjs'

// core's User model holds at most this
const MAX_NAME_LENGTH = 255

// The new account goes on its own audit log, as an account made at a first
// SSO login: nobody else asked for it
function logAccountCreated(req, user) {
  UserAuditLogHandler.addEntryInBackground(
    user._id,
    'create-account',
    user._id,
    req.ip,
    {}
  )
}

// OVERLEAF_ALLOW_PUBLIC_REGISTRATION starting with '@' lists the domains that
// can sign up with an activation email, separated by commas:
// '@example.com' only that domain, '@*.example.com' only its subdomains,
// '@*' any domain
function isAllowedDomain(domain) {
  return process.env.OVERLEAF_ALLOW_PUBLIC_REGISTRATION.split(',')
    .map(pattern => pattern.trim().replace(/^@/, '').toLowerCase())
    .filter(Boolean)
    .some(pattern => {
      if (pattern === '*') return true
      if (pattern.startsWith('*.')) return domain.endsWith(pattern.slice(1))
      return domain === pattern
    })
}

function requireRegistrationName() {
  return process.env.OVERLEAF_REQUIRE_REGISTRATION_NAME === 'true'
}

function readRegistrationName(req, res) {
  if (!requireRegistrationName()) return {}

  const name = {}
  for (const field of ['first_name', 'last_name']) {
    const value = req.body[field]
    const trimmed = typeof value === 'string' ? value.trim() : ''
    const normalized = sanitizeControlCharacters(trimmed)
    if (!normalized || normalized.length > MAX_NAME_LENGTH) {
      const t = req.i18n.translate
      const error = normalized ? 'invalid_request' : 'this_field_is_required'
      res.status(400).json({
        message: { type: 'error', text: `${t(field)}: ${t(error)}` },
      })
      return null
    }
    name[field] = normalized
  }
  return name
}

export default {
  async registerPage(req, res, next) {
    // Check if the user is already logged in
    if (req.user != null) {
      return res.redirect(`/`)
    }

    const showPasswordField = process.env.OVERLEAF_ALLOW_PUBLIC_REGISTRATION === 'true'

    // If not logged in, render the registration page
    const __dirname = Path.dirname(new URL(import.meta.url).pathname)
    res.render(Path.resolve(__dirname, '../views/user/register'), {
      showPasswordField,
      requireName: requireRegistrationName(),
      maxNameLength: MAX_NAME_LENGTH,
      csrfToken: req.csrfToken(),
    })
  },

  // Deal with user registration requests via email
  async registerWithEmail(req, res, next) {
    const { email } = req.body
    if (email == null || email === '') {
      return res.sendStatus(422) // Unprocessable Entity
    }
    const name = readRegistrationName(req, res)
    if (name == null) return

    // Validate email format before attempting to register the user
    const invalidEmail = AuthenticationManager.validateEmail(email)
    if (invalidEmail) {
      return res.status(400).json({
        message: {
          type: 'error',
          text: invalidEmail.message,
        }
      })
    }

    const domain = EmailHelper.getDomain(email)
    if (domain == null || !isAllowedDomain(domain)) {
      return res.status(400).json({
        message: 'Email domain not allowed for registration',
      })
    }

    // core only sends the activation email again to an address that has an
    // account, looked up as core's registerNewUser does
    const existing = await UserGetter.promises.getUserByAnyEmail(
      EmailHelper.parseEmail(email),
      { _id: 1 }
    )
    try {
      const { user } =
        await UserRegistrationHandler.promises.registerNewUserAndSendActivationEmail(
          email
        )
      if (!existing) {
        // core's function only takes the email
        await User.updateOne({ _id: user._id }, { $set: name }).exec()
        logAccountCreated(req, user)
      }
    } catch (error) {
      return next(error)
    }
    return res.status(200).json({
      message: 'Registration successful. Please check your email to activate your account.',
    })
  },

  // Deal with user registration requests via username and password
  async registerWithUsernameAndPassword(req, res, next) {
    const { email, password } = req.body
    if (email == null || email === '' || password == null || password === '') {
      return res.sendStatus(422) // Unprocessable Entity
    }
    const name = readRegistrationName(req, res)
    if (name == null) return

    // Validate email and password format before attempting to register the user
    const invalidEmail = AuthenticationManager.validateEmail(email)
    if (invalidEmail) {
      return res.status(400).json({
        message: {
          type: 'error',
          text: invalidEmail.message,
        }
      })
    }

    const invalidPassword = AuthenticationManager.validatePassword(password, email)
    if (invalidPassword) {
      return res.status(400).json({
        message: {
          type: 'error',
          text: invalidPassword.message,
        }
      })
    }

    // Check if the password has been seen in a data breach before allowing the user to register with it
    let isPasswordReused
    try {
      isPasswordReused = await HaveIBeenPwned.promises.checkPasswordForReuse(password)
    } catch (error) {
      logger.error({ err: error }, 'Error checking password against HaveIBeenPwned')
    }

    if (isPasswordReused) {
      return res.status(400).json({
        message: {
          type: 'error',
          key: 'password-must-be-strong',
          text: 'This password has been seen in a data breach and cannot be used. Please choose a different password.',
        }
      })
    }

    const userDetails = {
      email: email,
      password: password,
      analyticsId: crypto.randomUUID(),
      ...name,
    }

    UserRegistrationHandler.registerNewUser(
      userDetails,
      (error, user) => {
        if (error != null) {
          logger.debug({ err: error }, 'error registering user')
          // Sets like "Email already in use" are communicated back to the client
          return res.status(400).json({
            message: error.message,
          })
        }

        // Registration successful
        logAccountCreated(req, user)
        return res.json(
          {
            redir: '/login',
          }
        )
      }
    )

  }
}

