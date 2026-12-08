import { v4 as uuid } from 'uuid'
import { currentUser } from '../../../../helpers/auth'
import { DEFAULT_PASSWORD } from '../../../../helpers/login'
import { activationLink, waitForEmail } from '../../../../helpers/mailpit'
import { postRegister } from '../../../../helpers/register'

// login-register module with OVERLEAF_ALLOW_PUBLIC_REGISTRATION=@*: any
// domain signs up, with the email alone, and sets the password through the
// activation email (services/mailpit).

describe('register open to any domain with an activation email', function () {
  it('shows the email and name fields', function () {
    cy.visit('/register')
    cy.findByLabelText('email')
    cy.findByLabelText('First name')
    cy.findByLabelText('Last name')
    cy.findByLabelText('password').should('not.exist')
    cy.findByRole('button', { name: 'Create account' })
  })

  it('ignores a password sent with the sign up', function () {
    const email = `new-${uuid()}@example.org`
    postRegister({ email, password: DEFAULT_PASSWORD })
      .its('status')
      .should('equal', 200)
    cy.clearAllCookies()
    cy.visit('/login')
    cy.findByLabelText('Email').type(email)
    cy.findByLabelText('Password').type(DEFAULT_PASSWORD)
    cy.findByRole('button', { name: 'Login' }).click()
    cy.url().should('contain', '/login')
  })

  it('signs up any domain, whose activation link sets the password', function () {
    const email = `new-${uuid()}@any-domain.test`
    // a zero width space, which the account settings show as text too
    postRegister({ email, first_name: ' Ada ', last_name: 'Love\u200Blace' })
      .its('status')
      .should('equal', 200)
    waitForEmail(email).then(text => {
      cy.clearAllCookies()
      cy.visit(activationLink(text))
      cy.get('input[name="password"]').type(DEFAULT_PASSWORD)
      cy.findByRole('button', { name: 'Activate' }).click()
      cy.url().should('contain', '/project')
      currentUser().then(user => {
        expect([user.first_name, user.last_name]).to.deep.equal([
          'Ada',
          'Love\\u200blace',
        ])
      })
    })
  })

  it('rejects an invalid email', function () {
    postRegister({ email: 'not-an-email' }).then(response => {
      expect(response.status).to.equal(400)
      expect(response.body.message.text).to.equal('email not valid')
    })
  })
})
