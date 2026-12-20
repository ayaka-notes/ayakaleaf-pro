import { v4 as uuid } from 'uuid'
import { createGitToken } from '../../../helpers/git'
import { DEFAULT_PASSWORD, login } from '../../../helpers/login'
import { createProject, projectName } from '../../../helpers/project'
import { postWithCsrf } from '../../../helpers/request'
import { storedFeatures } from '../../../helpers/adminTools'
import { ADMIN_EMAIL, ensureUserExists } from '../../../helpers/users'

// The access webhook (ACCESS_HOOK_URL in variables.env): Overleaf asks
// services/access-hook-mock at every login, and again for web sessions and
// tokens once the last answer is 5 seconds old.

const MOCK = 'http://access-hook-mock:8080/_mock'
const RECHECK_MS = 5000

const member = `member-${uuid()}@example.com`
const refused = `refused-${uuid()}@example.com`
const newcomer = `newcomer-${uuid()}@example.com`

function mock(path: string, body: Record<string, unknown> = {}) {
  return cy.request('POST', `${MOCK}/${path}`, body)
}

// What Overleaf asked about the user
function requests(email: string) {
  return cy
    .request(`${MOCK}/requests`)
    .then(response =>
      response.body.requests.filter(
        (request: { email: string }) => request.email === email
      )
    )
}

// The login form, wherever it leads
function submitLogin(email: string) {
  cy.clearAllCookies()
  cy.visit('/login')
  cy.get('input[name="email"]').type(email)
  cy.get('input[name="password"]').type(DEFAULT_PASSWORD)
  cy.findByRole('button', { name: 'Login' }).click()
}

function mcp(projectId: string, token: string) {
  return cy.request({
    method: 'POST',
    url: `/project/${projectId}/mcp`,
    headers: {
      Accept: 'application/json, text/event-stream',
      Authorization: `Bearer ${token}`,
    },
    body: { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} },
    failOnStatusCode: false,
  })
}

describe('Access webhook', function () {
  let projectId: string
  let token: string

  before(function () {
    mock('reset')
    for (const email of [member, refused]) {
      ensureUserExists(email)
    }
    login(member)
    createProject(projectName('Access hook')).then(id => {
      projectId = id
    })
    createGitToken().then(created => {
      token = created
    })
  })

  beforeEach(function () {
    mock('reset')
  })

  it('asks at login and lets the user in', function () {
    submitLogin(member)
    cy.url().should('contain', '/project')
    requests(member).should(asked => {
      expect(asked[0].event).to.equal('login')
      expect(asked[0].user_id).to.match(/^[0-9a-f]{24}$/)
    })
  })

  it('refuses a login with the message of the webhook', function () {
    mock('deny', { email: refused, message: 'Your course has ended.' })
    submitLogin(refused)
    cy.url().should('contain', '/access-denied')
    cy.findByRole('heading', { name: 'Access Denied' })
    cy.contains('Your course has ended.')
    cy.request({ url: '/user/personal_info', followRedirect: false })
      .its('status')
      .should('not.equal', 200)

    cy.findByRole('link', { name: 'Log in' }).should(
      'have.attr',
      'href',
      '/login'
    )
    mock('allow', { email: refused })
    submitLogin(refused)
    cy.url().should('contain', '/project')
  })

  it('ends the session and refuses the tokens once the webhook says no', function () {
    submitLogin(member)
    cy.url().should('contain', '/project')
    mcp(projectId, token).its('status').should('equal', 200)

    mock('deny', { email: member, message: 'Your course has ended.' })
    cy.wait(RECHECK_MS)
    mcp(projectId, token).then(response => {
      expect(response.status).to.equal(403)
      expect(response.body.message).to.equal('Your course has ended.')
    })
    cy.visit('/project', { failOnStatusCode: false })
    cy.url().should('contain', '/access-denied')
    cy.contains('Your course has ended.')
    requests(member).should(asked => {
      expect(asked[0].event).to.equal('login')
      expect(asked[asked.length - 1].event).to.equal('recheck')
    })

    // the next login asks again, and brings the tokens back at once
    mock('allow', { email: member })
    submitLogin(member)
    cy.url().should('contain', '/project')
    mcp(projectId, token).its('status').should('equal', 200)
  })

  it('keeps the last answer while the webhook fails, and lets a new login wait', function () {
    submitLogin(member)
    cy.url().should('contain', '/project')
    mock('down', { down: true })
    cy.wait(RECHECK_MS)
    cy.visit('/project')
    cy.url().should('contain', '/project')
    mcp(projectId, token).its('status').should('equal', 200)

    // The webhook was never asked about the newcomer: activating the account is the first login
    login(ADMIN_EMAIL)
    cy.visit('/admin/register')
    postWithCsrf('/admin/register', { email: newcomer }).then(response => {
      cy.clearAllCookies()
      cy.visit(response.body.setNewPasswordUrl)
    })
    cy.get('input[name="password"]').type(DEFAULT_PASSWORD)
    cy.findByRole('button', { name: 'Activate' }).click()
    cy.url().should('contain', '/access-denied')
    cy.contains('You do not have access to')

    mock('down', { down: false })
    submitLogin(newcomer)
    cy.url().should('contain', '/project')
  })

  it('gives the user the limits that come with an allow', function () {
    mock('features', {
      email: member,
      features: { compileTimeout: 42, aiEnabled: false },
    })
    submitLogin(member)
    cy.url().should('contain', '/project')
    login(ADMIN_EMAIL)
    storedFeatures(member).its('compileTimeout').should('equal', 42)
    cy.get('meta[name="ol-adminUser"]')
      .invoke('attr', 'content')
      .then(content => JSON.parse(content as string).user.aiEnabled)
      .should('equal', false)

    // the next answer changes them again
    mock('features', {
      email: member,
      features: { compileTimeout: 180, aiEnabled: true },
    })
    submitLogin(member)
    cy.url().should('contain', '/project')
    login(ADMIN_EMAIL)
    storedFeatures(member).its('compileTimeout').should('equal', 180)
  })

  it('never asks for an admin', function () {
    mock('deny', { email: ADMIN_EMAIL })
    submitLogin(ADMIN_EMAIL)
    cy.url().should('contain', '/project')
    cy.wait(RECHECK_MS)
    cy.visit('/project')
    cy.url().should('contain', '/project')
    requests(ADMIN_EMAIL).should('have.length', 0)
  })
})
