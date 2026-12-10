import { v4 as uuid } from 'uuid'
import { login } from '../../../../helpers/login'
import { createProject, projectName } from '../../../../helpers/project'
import { ensureUserExists } from '../../../../helpers/users'

// OAuth for MCP clients that connect their users themselves: the client of
// MCP_OAUTH_CLIENTS in variables.env gets a code for the logged in user who
// allowed it, and with its secret and PKCE a token for the MCP endpoints.

const user = `oauth-${uuid()}@example.com`

const CLIENT_ID = 'e2e-client'
const CLIENT_SECRET = 'e2e-client-secret'
const REDIRECT_URI = 'https://chat.example.com/callback'
// The example of RFC 7636, appendix B
const CODE_VERIFIER = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'
const CODE_CHALLENGE = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'

const AUTHORIZE_PARAMS = {
  response_type: 'code',
  client_id: CLIENT_ID,
  redirect_uri: REDIRECT_URI,
  code_challenge: CODE_CHALLENGE,
  code_challenge_method: 'S256',
  state: 'e2e-state',
}

function authorizePage(params: Record<string, string> = AUTHORIZE_PARAMS) {
  return cy.request({
    url: '/oauth/authorize',
    qs: params,
    failOnStatusCode: false,
    followRedirect: false,
  })
}

// Opens the page that asks the user and answers it: where the client is sent
function authorize(allowed: boolean): Cypress.Chainable<URL> {
  cy.visit('/oauth/authorize', { qs: AUTHORIZE_PARAMS })
  cy.findByRole('heading', { name: /Connect E2E Chat to/ })
  cy.contains(`Signed in as ${user}`)
  return cy
    .get('input[name="_csrf"]')
    .invoke('val')
    .then(csrfToken =>
      cy.request({
        method: 'POST',
        url: '/oauth/authorize',
        form: true,
        body: { ...AUTHORIZE_PARAMS, _csrf: csrfToken, allowed: String(allowed) },
        followRedirect: false,
      })
    )
    .then(response => {
      expect(response.status).to.equal(302)
      return new URL(response.headers.location as string)
    })
}

function token(body: Record<string, string>) {
  return cy.request({
    method: 'POST',
    url: '/oauth/token',
    form: true,
    body: { client_id: CLIENT_ID, client_secret: CLIENT_SECRET, ...body },
    failOnStatusCode: false,
  })
}

function codeForToken(code: string, codeVerifier = CODE_VERIFIER) {
  return token({
    grant_type: 'authorization_code',
    code,
    redirect_uri: REDIRECT_URI,
    code_verifier: codeVerifier,
  })
}

function mcp(url: string, accessToken: string | null) {
  return cy.request({
    method: 'POST',
    url,
    headers: {
      Accept: 'application/json, text/event-stream',
      ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
    },
    body: { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} },
    failOnStatusCode: false,
  })
}

describe('OAuth for MCP clients', function () {
  let projectId: string

  before(function () {
    ensureUserExists(user)
    login(user)
    createProject(projectName('Mcp OAuth')).then(id => {
      projectId = id
    })
  })

  beforeEach(function () {
    login(user)
  })

  it('tells a client without a token where to get one', function () {
    for (const path of ['/mcp', `/project/${projectId}/mcp`]) {
      const metadata = `/.well-known/oauth-protected-resource${path}`
      mcp(path, null).then(response => {
        expect(response.status).to.equal(401)
        expect(response.headers['www-authenticate']).to.equal(
          `Bearer resource_metadata="http://sharelatex${metadata}"`
        )
      })
      cy.request(metadata).its('body').should('deep.include', {
        resource: `http://sharelatex${path}`,
        authorization_servers: ['http://sharelatex'],
      })
    }
    cy.request('/.well-known/oauth-authorization-server')
      .its('body')
      .should('deep.include', {
        issuer: 'http://sharelatex',
        authorization_endpoint: 'http://sharelatex/oauth/authorize',
        token_endpoint: 'http://sharelatex/oauth/token',
        code_challenge_methods_supported: ['S256'],
      })
  })

  it('gives the client a token for the user who allowed it', function () {
    authorize(true).then(redirect => {
      expect(redirect.origin + redirect.pathname).to.equal(REDIRECT_URI)
      expect(redirect.searchParams.get('state')).to.equal('e2e-state')
      const code = redirect.searchParams.get('code') as string

      codeForToken(code).then(response => {
        expect(response.status).to.equal(200)
        expect(response.body.token_type).to.equal('Bearer')
        // an hour
        expect(response.body.expires_in).to.be.within(3500, 3600)
        const accessToken = response.body.access_token

        mcp('/mcp', accessToken).its('status').should('equal', 200)
        mcp(`/project/${projectId}/mcp`, accessToken)
          .its('status')
          .should('equal', 200)
        // not a Git token: git-bridge asks /oauth/token/info, the settings
        // list the Git tokens
        cy.request({
          url: '/oauth/token/info',
          headers: { Authorization: `Bearer ${accessToken}` },
          failOnStatusCode: false,
        })
          .its('status')
          .should('equal', 401)
        cy.request('/oauth/personal-access-tokens')
          .its('body')
          .should('have.length', 0)

        // a refresh token works once
        const refresh = () =>
          token({
            grant_type: 'refresh_token',
            refresh_token: response.body.refresh_token,
          })
        refresh().then(refreshed => {
          expect(refreshed.status).to.equal(200)
          expect(refreshed.body.refresh_token).not.to.equal(
            response.body.refresh_token
          )
          mcp('/mcp', refreshed.body.access_token)
            .its('status')
            .should('equal', 200)
        })
        refresh().its('status').should('equal', 400)
      })
      // a code works once
      codeForToken(code).its('status').should('equal', 400)
    })
  })

  it('refuses a client without its secret or with the wrong verifier', function () {
    authorize(true).then(redirect => {
      const code = redirect.searchParams.get('code') as string
      for (const secret of ['not-the-secret', '']) {
        token({
          grant_type: 'authorization_code',
          code,
          redirect_uri: REDIRECT_URI,
          code_verifier: CODE_VERIFIER,
          client_secret: secret,
        })
          .its('body.error')
          .should('equal', 'invalid_client')
      }
      // the last try with a code, right or wrong
      codeForToken(code, 'a-verifier-the-client-did-not-start-with-0123456789')
        .its('body.error')
        .should('equal', 'invalid_grant')
    })
  })

  it('lists the client in the account settings, and unlinks it', function () {
    authorize(true).then(redirect => {
      codeForToken(redirect.searchParams.get('code') as string).then(
        response => {
          const { access_token: accessToken, refresh_token: refreshToken } =
            response.body
          mcp('/mcp', accessToken).its('status').should('equal', 200)

          cy.visit('/user/settings')
          cy.contains('.settings-widget-container', 'Connected AI clients')
            .should('contain.text', 'E2E Chat')
            .findByRole('button', { name: 'Unlink' })
            .click()
          cy.findByRole('heading', { name: 'Connected AI clients' }).should(
            'not.exist'
          )

          mcp('/mcp', accessToken).its('status').should('equal', 401)
          token({ grant_type: 'refresh_token', refresh_token: refreshToken })
            .its('status')
            .should('equal', 400)
        }
      )
    })
  })

  it('sends the client an error when the user cancels', function () {
    authorize(false).then(redirect => {
      expect(redirect.origin + redirect.pathname).to.equal(REDIRECT_URI)
      expect(redirect.searchParams.get('error')).to.equal('access_denied')
      expect(redirect.searchParams.get('code')).to.equal(null)
    })
  })

  it('asks nobody for an unknown client, another redirect URI or without PKCE', function () {
    authorizePage().its('status').should('equal', 200)
    authorizePage({ ...AUTHORIZE_PARAMS, client_id: 'unknown' })
      .its('status')
      .should('equal', 400)
    authorizePage({
      ...AUTHORIZE_PARAMS,
      redirect_uri: 'https://evil.example.com/callback',
    })
      .its('status')
      .should('equal', 400)
    authorizePage({ ...AUTHORIZE_PARAMS, code_challenge: '' })
      .its('status')
      .should('equal', 400)
    authorizePage({ ...AUTHORIZE_PARAMS, code_challenge_method: 'plain' })
      .its('status')
      .should('equal', 400)
  })

  it('sends a signed out visitor to the login first', function () {
    cy.clearAllCookies()
    authorizePage().then(response => {
      expect(response.status).to.equal(302)
      expect(response.headers.location).to.match(/^\/login/)
    })
  })
})
