import { login } from '../../../../helpers/login'
import { projectName } from '../../../../helpers/project'
import { postWithCsrf } from '../../../../helpers/request'
import { ensureUserExists } from '../../../../helpers/users'

// With MAX_UPLOAD_SIZE=51: history-v1, which stores every binary file, takes
// a file over its own default of 50 MB too.

function mock(method: 'POST', path: string, body?: object) {
  return cy.request({
    method,
    url: `http://github-mock:8080/_mock${path}`,
    body,
  })
}

describe('importing a repository', function () {
  it('imports a file over 50 MB when the upload limit is raised', function () {
    const email = `github-upload-size-${Date.now()}@example.com`
    const name = projectName('Large')
    mock('POST', '/reset')
    mock('POST', '/repos', {
      name,
      files: {
        'main.tex': 'Main',
        'data.bin': { randomBytes: 50 * 1024 * 1024 + 1 },
      },
    })
    ensureUserExists(email)
    login(email)
    cy.visit('/user/settings')
    cy.contains('.settings-widget-container', 'GitHub')
      .findByRole('link', { name: 'Link' })
      .click()
    cy.location('search').should('contain', 'oauth-complete=github')

    postWithCsrf('/project/new/github-sync', {
      name,
      fullName: `e2e-octocat/${name}`,
      defaultBranchName: 'main',
    }).then(response => {
      expect(response.status).to.equal(200)
      cy.request(`/project/${response.body.projectId}/entities`)
        .its('body.entities')
        .then((entities: { path: string }[]) => entities.map(e => e.path))
        .should('include', '/data.bin')
    })
  })
})
