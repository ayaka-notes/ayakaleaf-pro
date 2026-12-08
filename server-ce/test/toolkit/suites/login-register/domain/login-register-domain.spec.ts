import { v4 as uuid } from 'uuid'
import { auditEntries } from '../../../../helpers/auditLog'
import { currentUser } from '../../../../helpers/auth'
import { DEFAULT_PASSWORD, login } from '../../../../helpers/login'
import {
  activationLink,
  emailsTo,
  refuseEmails,
  waitForEmail,
} from '../../../../helpers/mailpit'
import { postRegister } from '../../../../helpers/register'
import { ADMIN_EMAIL, ensureAdminExists } from '../../../../helpers/users'

// login-register module with OVERLEAF_ALLOW_PUBLIC_REGISTRATION=@example.com:
// only that domain can sign up, with the email alone. A successful sign up
// sends an activation email, through Mailpit (services/mailpit).

describe('register restricted to a domain', function () {
  it('shows no password field', function () {
    cy.visit('/register')
    cy.findByLabelText('email')
    cy.findByLabelText('password').should('not.exist')
    cy.findByRole('button', { name: 'Create account' })
  })

  it('rejects an address of another domain', function () {
    postRegister({ email: `new-${uuid()}@example.org` }).then(response => {
      expect(response.status).to.equal(400)
      expect(response.body.message).to.equal(
        'Email domain not allowed for registration'
      )
    })
  })

  it('rejects a subdomain of the allowed domain', function () {
    postRegister({ email: `new-${uuid()}@evil.example.com` }).then(
      response => {
        expect(response.status).to.equal(400)
        expect(response.body.message).to.equal(
          'Email domain not allowed for registration'
        )
      }
    )
  })

  it('rejects the allowed domain as a prefix of another domain', function () {
    postRegister({ email: `new-${uuid()}@example.com.evil.org` }).then(
      response => {
        expect(response.status).to.equal(400)
        expect(response.body.message).to.equal(
          'Email domain not allowed for registration'
        )
      }
    )
  })

  it('rejects an invalid email', function () {
    postRegister({ email: 'not-an-email' }).then(response => {
      expect(response.status).to.equal(400)
      expect(response.body.message.text).to.equal('email not valid')
    })
  })

  it('rejects a request without email', function () {
    postRegister({ email: '' }).then(response => {
      expect(response.status).to.equal(422)
    })
  })
})

describe('activation email of a sign up', function () {
  afterEach(function () {
    refuseEmails(false)
  })

  it('sends the activation email, whose link sets the password', function () {
    const email = `new-${uuid()}@example.com`
    // in upper case, the account has it in lower case
    postRegister({ email: email.toUpperCase(), first_name: '', last_name: '' })
      .its('status')
      .should('equal', 200)
    waitForEmail(email).then(text => {
      cy.clearAllCookies()
      cy.visit(activationLink(text))
      cy.get('input[name="password"]').type(DEFAULT_PASSWORD)
      cy.findByRole('button', { name: 'Activate' }).click()
      cy.url().should('contain', '/project')
      // the name was left empty: core takes the start of the email
      currentUser().its('first_name').should('equal', email.split('@')[0])
    })
  })

  it('signs up without the name when it is too long', function () {
    const email = `long-${uuid()}@example.com`
    postRegister({ email, first_name: 'a'.repeat(256) })
      .its('status')
      .should('equal', 200)
    waitForEmail(email).should('contain', '/user/activate?token=')
  })

  it('signs up when the email cannot be sent, and sends it on the next try', function () {
    const email = `refused-${uuid()}@example.com`
    refuseEmails(true)
    postRegister({ email }).its('status').should('equal', 200)
    emailsTo(email).should('have.length', 0)

    // Signing up again sends the activation email of the account
    refuseEmails(false)
    postRegister({ email: email.toUpperCase() })
      .its('status')
      .should('equal', 200)
    waitForEmail(email).should('contain', '/user/activate?token=')

    // the account is on its own audit log once: the second sign up only sent
    // the email again
    ensureAdminExists()
    login(ADMIN_EMAIL)
    auditEntries(email, 'create-account').then(entries => {
      expect(entries).to.have.length(1)
      expect(entries[0].initiatorEmail).to.equal(email)
    })
  })
})
