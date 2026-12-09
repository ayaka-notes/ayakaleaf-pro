import logger from '@overleaf/logger'

/**
 * Pre-creates IdP (Keycloak) accounts for users who receive project invites,
 * so that they can log in via OIDC immediately instead of only after an
 * administrator has provisioned them by hand.
 *
 * Enabled with ENABLE_OIDC_AUTOADD_INVITED=true. The feature only makes sense
 * when the instance's OIDC external authentication is correctly configured
 * (EXTERNAL_AUTH including 'oidc' plus complete OVERLEAF_OIDC_* provider
 * variables); if the flag is enabled but that configuration is missing or
 * incomplete, this handler fails loudly rather than silently doing nothing.
 *
 * Environment variables:
 *  ENABLE_OIDC_AUTOADD_INVITED    'true' to enable (default: off)
 *  EXTERNAL_AUTH                  must include 'oidc'
 *  OVERLEAF_OIDC_ISSUER           e.g. https://sso.example.com/realms/master;
 *                                 used to derive the admin API base URL and
 *                                 realm (falls back to the authorization URL)
 *  OVERLEAF_OIDC_CLIENT_ID        must be set (gate check)
 *  OVERLEAF_OIDC_CLIENT_SECRET    must be set (gate check)
 *  AUTOADD_ADMIN_CLIENT_ID         \
 *  AUTOADD_ADMIN_CLIENT_SECRET     / client-credentials grant via a service
 *                                 account; takes precedence when both are set
 *  AUTOADD_ADMIN_USERNAME          \
 *  AUTOADD_ADMIN_PASSWORD          / password grant with the built-in
 *                                 admin-cli client (legacy behaviour)
 */
const AutoaddInvitedHandler = {
  isEnabled() {
    return process.env.ENABLE_OIDC_AUTOADD_INVITED === 'true'
  },

  /**
   * Derives the Keycloak admin API location from the OIDC configuration: the
   * issuer is expected to look like {baseUrl}/realms/{realm}; falls back to
   * the authorization URL, expected to look like
   * {baseUrl}/realms/{realm}/protocol/openid-connect/auth.
   * Returns null when neither can be parsed.
   */
  _getKeycloakAdmin() {
    const issuer = process.env.OVERLEAF_OIDC_ISSUER
    const issuerMatch = issuer && issuer.match(/^(.*?)\/realms\/([^/]+?)\/?$/)
    if (issuerMatch) {
      return { baseUrl: issuerMatch[1], realm: issuerMatch[2] }
    }
    const authUrl = process.env.OVERLEAF_OIDC_AUTHORIZATION_URL
    const authMatch =
      authUrl &&
      authUrl.match(
        /^(.*?)\/realms\/([^/]+?)\/protocol\/openid-connect\/auth\/?$/
      )
    if (authMatch) {
      return { baseUrl: authMatch[1], realm: authMatch[2] }
    }
    return null
  },

  /**
   * Hard-fails unless the OIDC external authentication is correctly configured
   * and admin credentials are available. Called on every enabled run so that a
   * misconfiguration shows up immediately (and loudly) in the logs.
   */
  _assertConfigurationValid() {
    const problems = []
    if (!process.env.EXTERNAL_AUTH?.includes('oidc')) {
      problems.push(
        'EXTERNAL_AUTH must include "oidc" when ENABLE_OIDC_AUTOADD_INVITED=true'
      )
    }
    if (!process.env.OVERLEAF_OIDC_CLIENT_ID) {
      problems.push('OVERLEAF_OIDC_CLIENT_ID is not set')
    }
    if (!process.env.OVERLEAF_OIDC_CLIENT_SECRET) {
      problems.push('OVERLEAF_OIDC_CLIENT_SECRET is not set')
    }
    const hasClientCredentials =
      process.env.AUTOADD_ADMIN_CLIENT_ID &&
      process.env.AUTOADD_ADMIN_CLIENT_SECRET
    const hasPasswordGrant =
      process.env.AUTOADD_ADMIN_USERNAME &&
      process.env.AUTOADD_ADMIN_PASSWORD
    if (!hasClientCredentials && !hasPasswordGrant) {
      problems.push(
        'admin credentials missing: set AUTOADD_ADMIN_CLIENT_ID and AUTOADD_ADMIN_CLIENT_SECRET (client-credentials grant) or AUTOADD_ADMIN_USERNAME and AUTOADD_ADMIN_PASSWORD (password grant)'
      )
    }
    if (!this._getKeycloakAdmin()) {
      problems.push(
        'cannot derive the Keycloak admin URL: set OVERLEAF_OIDC_ISSUER (e.g. https://host/realms/master) or OVERLEAF_OIDC_AUTHORIZATION_URL'
      )
    }
    if (problems.length > 0) {
      throw new Error(
        `OIDC autoadd is enabled but misconfigured: ${problems.join('; ')}`
      )
    }
  },

  /**
   * Fetches an access token for the Keycloak admin API. Uses the
   * client-credentials grant when AUTOADD_ADMIN_CLIENT_ID/SECRET are set,
   * otherwise the password grant with the built-in admin-cli client (the
   * legacy behaviour of the original toolkit).
   */
  async _getAccessToken({ baseUrl, realm }) {
    const tokenUrl = `${baseUrl}/realms/${realm}/protocol/openid-connect/token`
    const useClientCredentials =
      process.env.AUTOADD_ADMIN_CLIENT_ID &&
      process.env.AUTOADD_ADMIN_CLIENT_SECRET
    const clientId = process.env.AUTOADD_ADMIN_CLIENT_ID || 'admin-cli'
    const clientSecret = process.env.AUTOADD_ADMIN_CLIENT_SECRET || ''
    const body = new URLSearchParams(
      useClientCredentials
        ? { grant_type: 'client_credentials', client_id: clientId }
        : {
            grant_type: 'password',
            username: process.env.AUTOADD_ADMIN_USERNAME,
            password: process.env.AUTOADD_ADMIN_PASSWORD,
            client_id: clientId,
          }
    )
    const headers = {
      'Content-Type': 'application/x-www-form-urlencoded',
    }
    // Confidential clients authenticate with Basic auth; public clients (e.g.
    // the built-in admin-cli) are identified by the client_id form parameter
    // alone, per RFC 6749.
    if (clientSecret) {
      headers.Authorization = `Basic ${Buffer.from(
        `${clientId}:${clientSecret}`
      ).toString('base64')}`
    }
    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers,
      body,
    })
    if (!response.ok) {
      throw AutoaddInvitedHandler._httpError(
        response.status,
        `Keycloak token request failed (${response.status}): ${await response.text()}`
      )
    }
    const data = await response.json()
    if (!data.access_token) {
      throw new Error('Keycloak token response did not include an access_token')
    }
    return data.access_token
  },

  _httpError(statusCode, message) {
    const error = new Error(message)
    error.statusCode = statusCode
    return error
  },

  /**
   * Ensures that an IdP account exists for a single email. Returns 'created'
   * or 'skipped' (user already existed). A 409 on creation is treated as
   * 'skipped' so that concurrent creators (event hook vs. cron) do not fail.
   */
  async _ensureIdPUser(accessToken, { baseUrl, realm }, email) {
    const headers = {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    }
    // Check if the user already exists (exact username match, as in the
    // legacy toolkit)
    const searchUrl = new URL(`${baseUrl}/admin/realms/${realm}/users`)
    searchUrl.searchParams.set('username', email)
    searchUrl.searchParams.set('exact', 'true')
    const searchResponse = await fetch(searchUrl, { headers })
    if (!searchResponse.ok) {
      throw AutoaddInvitedHandler._httpError(
        searchResponse.status,
        `Keycloak user search failed (${searchResponse.status}): ${await searchResponse.text()}`
      )
    }
    const existingUsers = await searchResponse.json()
    if (Array.isArray(existingUsers) && existingUsers.length > 0) {
      return 'skipped'
    }
    // Create the user. UPDATE_PASSWORD forces a password change on first
    // login; the blank names mirror the legacy toolkit's payload.
    const newUser = {
      username: email,
      enabled: true,
      emailVerified: false,
      firstName: ' ',
      lastName: ' ',
      email,
      requiredActions: ['UPDATE_PASSWORD'],
    }
    const createResponse = await fetch(
      `${baseUrl}/admin/realms/${realm}/users`,
      { method: 'POST', headers, body: JSON.stringify(newUser) }
    )
    if (createResponse.status === 409) {
      // Lost a race with a concurrent creation; the user exists now.
      return 'skipped'
    }
    if (!createResponse.ok) {
      throw AutoaddInvitedHandler._httpError(
        createResponse.status,
        `Keycloak user creation failed (${createResponse.status}): ${await createResponse.text()}`
      )
    }
    return 'created'
  },

  /**
   * Ensures that an IdP account exists for each of the given emails. No-op
   * (returns an empty summary) unless ENABLE_OIDC_AUTOADD_INVITED=true.
   * Throws if the flag is enabled but the configuration is invalid or the
   * token request fails; individual user failures are collected in the summary.
   *
   * @param {string[]} emails
   * @returns {Promise<{enabled: boolean, created: string[], skipped: string[], failed: {email: string, error: string}[]}>}
   */
  async ensureIdPUsersByEmails(emails) {
    if (!this.isEnabled()) {
      return { enabled: false, created: [], skipped: [], failed: [] }
    }
    this._assertConfigurationValid()
    const uniqueEmails = [
      ...new Set(
        (emails || []).filter(
          email => typeof email === 'string' && email.length > 0
        )
      ),
    ]
    if (uniqueEmails.length === 0) {
      // Configuration validated above (so misconfiguration still fails loudly),
      // but there is nothing to provision: skip the token request entirely.
      return { enabled: true, created: [], skipped: [], failed: [] }
    }
    const keycloak = this._getKeycloakAdmin()
    let accessToken = await this._getAccessToken(keycloak)
    const created = []
    const skipped = []
    const failed = []
    for (const email of uniqueEmails) {
      let result
      try {
        result = await this._ensureIdPUser(accessToken, keycloak, email)
      } catch (error) {
        if (error.statusCode === 401) {
          // Keycloak access tokens are short-lived; refresh once and retry.
          try {
            accessToken = await this._getAccessToken(keycloak)
            result = await this._ensureIdPUser(accessToken, keycloak, email)
          } catch (retryError) {
            failed.push({ email, error: retryError.message })
            logger.error(
              { error: retryError, email },
              'failed to create IdP account for invited user'
            )
            continue
          }
        } else {
          failed.push({ email, error: error.message })
          logger.error(
            { error, email },
            'failed to create IdP account for invited user'
          )
          continue
        }
      }
      if (result === 'created') {
        created.push(email)
        logger.info({ email }, 'created IdP account for invited user')
      } else {
        skipped.push(email)
      }
    }
    logger.info(
      { created: created.length, skipped: skipped.length, failed: failed.length },
      'OIDC autoadd invited users summary'
    )
    return { enabled: true, created, skipped, failed }
  },
}

export default AutoaddInvitedHandler