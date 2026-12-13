import { v4 as uuid } from 'uuid'
import {
  expectRoutesAnswer,
  setSuspended,
  setUserFeatures,
  visitWithFeatures,
} from '../../../helpers/adminTools'
import {
  createGitToken,
  git,
  gitClone,
  gitCommitAllAndPush,
  gitCommitAndPush,
  workingCopy,
} from '../../../helpers/git'
import { login } from '../../../helpers/login'
import {
  createProject,
  openProject,
  projectName,
} from '../../../helpers/project'
import { requestWithCsrf } from '../../../helpers/request'
import { shareProject, shareProjectByLink } from '../../../helpers/sharing'
import { ADMIN_EMAIL, ensureUserExists } from '../../../helpers/users'

// git-bridge module with the git-bridge container of the toolkit, built from
// this checkout (services/git-bridge). Projects are cloned and pushed with
// the git CLI, authenticated with personal access tokens.

const owner = `owner-${uuid()}@example.com`
const editor = `editor-${uuid()}@example.com`
const viewer = `viewer-${uuid()}@example.com`
const reviewer = `reviewer-${uuid()}@example.com`
const linkEditor = `link-editor-${uuid()}@example.com`
const linkViewer = `link-viewer-${uuid()}@example.com`
const stranger = `stranger-${uuid()}@example.com`

const MAIN_TEX = [
  '\\documentclass{article}',
  '\\begin{document}',
  '\\section{Introduction}',
  'Hello from git',
  '\\end{document}',
  '',
].join('\n')

before(function () {
  for (const email of [
    owner,
    editor,
    viewer,
    reviewer,
    linkEditor,
    linkViewer,
    stranger,
  ]) {
    ensureUserExists(email)
  }
})

type Entity = { path: string; type: 'doc' | 'file' }

function projectEntities(projectId: string): Cypress.Chainable<Entity[]> {
  return cy.request(`/project/${projectId}/entities`).its('body.entities')
}

describe('git tokens in the account settings', function () {
  it('generates, lists and deletes a token', function () {
    login(owner)
    cy.visit('/user/settings')
    cy.findByRole('heading', { name: 'Git integration' })
    cy.findByRole('button', {
      name: /Generate token|Add another token/,
    }).click()
    cy.findByRole('dialog')
      .contains(/olp_[a-zA-Z0-9]+/)
      .invoke('text')
      .then(text => {
        const token = text.match(/olp_[a-zA-Z0-9]+/)![0]
        // The header close button is called Close too, use the footer one
        cy.findByRole('dialog')
          .findAllByRole('button', { name: 'Close' })
          .last()
          .click()
        // A closed modal sometimes stays in the DOM, invisible, and covers the
        // token's delete button (arm64 Electron); a fresh page has none
        cy.reload()
        // Only the start of the token is shown afterwards
        cy.contains(`${token.slice(0, 8)}************`)
      })

    cy.get('.linking-git-bridge-revoke-button').first().click()
    cy.findByRole('dialog').within(() => {
      cy.findByText('Delete Authentication token')
      cy.findByRole('button', { name: 'Delete' }).click()
    })
    cy.findByRole('dialog').should('not.exist')
    cy.get('.linking-git-bridge-revoke-button').should('not.exist')
  })
})

describe('git access to a project', function () {
  let projectId: string

  before(function () {
    login(owner)
    createProject(projectName('Git')).then(id => {
      projectId = id
    })
    cy.then(() => {
      shareProject(projectId, editor, 'readAndWrite')
      login(owner)
      shareProject(projectId, viewer, 'readOnly')
      login(owner)
      shareProject(projectId, reviewer, 'review')
      login(owner)
      shareProjectByLink(projectId, linkEditor, 'readAndWrite')
      login(owner)
      shareProjectByLink(projectId, linkViewer, 'readOnly')
    })
  })

  it('shows the clone command in the editor', function () {
    login(owner)
    openProject(projectId)
    cy.findByRole('tab', { name: 'Integrations' }).click()
    cy.findByText('Git clone this project.').click()
    cy.findByRole('dialog').within(() => {
      cy.findByText('Clone with Git')
      cy.contains('code', `git clone http://git@sharelatex/git/${projectId}`)
    })
  })

  it('clones the files of the project', function () {
    login(owner)
    const dir = workingCopy('owner')
    createGitToken().then(token => {
      gitClone(projectId, token, dir).its('exitCode').should('equal', 0)
    })
    git(`cat ${dir}/main.tex`)
      .its('stdout')
      .should('contain', '\\documentclass')
  })

  it("keeps git-bridge's internal routes behind nginx", function () {
    for (const path of [
      `/git/api/v0/docs/${projectId}`,
      '/git/metrics',
      '/git/diags',
    ]) {
      cy.request({ url: path, failOnStatusCode: false })
        .its('status')
        .should('equal', 404)
    }
  })

  it('pushes a change that shows in the editor and in the history', function () {
    login(owner)
    const dir = workingCopy('push')
    createGitToken().then(token => {
      gitClone(projectId, token, dir)
      gitCommitAndPush(dir, 'main.tex', MAIN_TEX, 'Change from git')
        .its('exitCode')
        .should('equal', 0)
    })

    openProject(projectId)
    cy.get('.cm-content').should('contain.text', 'Hello from git')
    cy.findByRole('button', { name: 'History' }).click()
    // Shown as "You (via Git)"
    cy.findAllByText(/via Git/, { timeout: 30_000 }).should('exist')
  })

  it('adds a file that is pushed through git', function () {
    login(owner)
    const dir = workingCopy('new-file')
    createGitToken().then(token => {
      gitClone(projectId, token, dir)
      gitCommitAndPush(dir, 'from-git.tex', 'Added through git', 'Add a file')
        .its('exitCode')
        .should('equal', 0)
    })
    projectEntities(projectId).should('deep.include', {
      path: '/from-git.tex',
      type: 'doc',
    })
  })

  it('pulls a change made in Overleaf', function () {
    login(owner)
    const dir = workingCopy('pull')
    createGitToken().then(token => {
      gitClone(projectId, token, dir)
    })

    openProject(projectId)
    cy.findByRole('textbox', { name: 'Source Editor editing' }).within(() => {
      cy.findByText('Hello from git').click()
      cy.findByText('Hello from git').type('{end} and from Overleaf')
    })

    // The change reaches git-bridge once Overleaf has flushed it to history
    function pullUntilChanged(attempt = 1) {
      git(`cd ${dir} && git pull -q && cat main.tex`).then(result => {
        if (!result.stdout.includes('and from Overleaf') && attempt < 20) {
          cy.wait(3_000)
          pullUntilChanged(attempt + 1)
        } else {
          expect(result.stdout).to.contain('Hello from git and from Overleaf')
        }
      })
    }
    pullUntilChanged()
  })

  it('rejects the whole push when a file is too large, a path is not allowed or taken, or there are too many files', function () {
    login(owner)
    const dir = workingCopy('upload-limit')
    createGitToken().then(token => {
      gitClone(projectId, token, dir).its('exitCode').should('equal', 0)
    })
    // The zeroes compress below nginx's 1 MiB request limit, so Web checks
    // the uncompressed file after Git Bridge has accepted the pack.
    git(`cd ${dir} && echo ok > small.tex && head -c 1048577 /dev/zero > large.bin`)
    gitCommitAllAndPush(dir, 'One oversized file').then(result => {
      expect(result.exitCode).not.to.equal(0)
      expect(result.stderr).to.contain('File too large')
    })
    projectEntities(projectId).should(entities => {
      expect(entities.map(e => e.path)).not.to.include('/small.tex')
      expect(entities.map(e => e.path)).not.to.include('/large.bin')
    })

    git(`cd ${dir} && head -c 1048576 /dev/zero > large.bin`)
    gitCommitAllAndPush(dir, 'Exactly at the limit').its('exitCode').should('equal', 0)
    projectEntities(projectId).should(entities => {
      expect(entities.map(e => e.path)).to.include.members(['/small.tex', '/large.bin'])
    })

    // Same clone: every user may only hold 10 Git tokens
    git(`cd ${dir} && echo ok > fine.tex && echo bad > 'bad*name.tex'`)
    gitCommitAllAndPush(dir, 'One file name not allowed').then(result => {
      expect(result.exitCode).not.to.equal(0)
      expect(result.stderr).to.contain('bad*name.tex (rename to: bad_name.tex)')
    })
    projectEntities(projectId).should(entities => {
      expect(entities.map(e => e.path)).not.to.include('/fine.tex')
    })

    const longPath = `${'d'.repeat(200)}/`.repeat(6) + 'long.tex'
    git(`cd ${dir} && rm 'bad*name.tex' && mkdir -p $(dirname ${longPath}) && echo long > ${longPath}`)
    gitCommitAllAndPush(dir, 'One path too long').then(result => {
      expect(result.exitCode).not.to.equal(0)
      expect(result.stderr).to.contain('long.tex (error)')
    })
    projectEntities(projectId).should(entities => {
      expect(entities.map(e => e.path)).not.to.include('/fine.tex')
    })

    git(`cd ${dir} && rm -r ${'d'.repeat(200)} && mkdir many && for i in $(seq 1 50); do echo $i > many/$i.tex; done`)
    gitCommitAllAndPush(dir, 'Too many files').then(result => {
      expect(result.exitCode).not.to.equal(0)
      expect(result.stderr).to.contain('This project has reached the 50 file limit')
    })
    projectEntities(projectId).should(entities => {
      expect(entities.map(e => e.path)).not.to.include('/fine.tex')
      expect(entities.filter(e => e.path.startsWith('/many/'))).to.be.empty
    })

    git(`cd ${dir} && rm -r many`)
    gitCommitAllAndPush(dir, 'Fewer files').its('exitCode').should('equal', 0)
    projectEntities(projectId).should(entities => {
      expect(entities.map(e => e.path)).to.include('/fine.tex')
    })

    // A folder that becomes a file, or a file that becomes a folder, is
    // still in the project when the new one is written
    git(`cd ${dir} && mkdir swap && echo a > swap/a.tex && echo plain > plain`)
    gitCommitAllAndPush(dir, 'A folder and a file').its('exitCode').should('equal', 0)
    git(`cd ${dir} && rm -r swap && echo swap > swap && echo other > other.tex`)
    gitCommitAllAndPush(dir, 'The folder becomes a file').then(result => {
      expect(result.exitCode).not.to.equal(0)
      expect(result.stderr).to.contain('swap (error)')
    })
    projectEntities(projectId).should(entities => {
      expect(entities.map(e => e.path)).to.include('/swap/a.tex')
      expect(entities.map(e => e.path)).not.to.include('/other.tex')
    })

    git(`cd ${dir} && rm swap plain && mkdir plain && echo b > plain/b.tex`)
    gitCommitAllAndPush(dir, 'The file becomes a folder').then(result => {
      expect(result.exitCode).not.to.equal(0)
      expect(result.stderr).to.contain('plain/b.tex (error)')
    })
    projectEntities(projectId).should(entities => {
      expect(entities.map(e => e.path)).to.include.members(['/swap/a.tex', '/plain'])
      expect(entities.map(e => e.path)).not.to.include('/other.tex')
    })

    git(`cd ${dir} && rm -r plain`)
    gitCommitAllAndPush(dir, 'Nothing swapped').its('exitCode').should('equal', 0)
    projectEntities(projectId).should(entities => {
      expect(entities.map(e => e.path)).to.include('/other.tex')
      expect(entities.map(e => e.path)).not.to.include('/swap/a.tex')
      expect(entities.map(e => e.path)).not.to.include('/plain')
    })
  })

  it('keeps binary files and folders when pushing and cloning', function () {
    login(owner)
    const dir = workingCopy('binary')
    const clone = workingCopy('binary-clone')
    createGitToken().then(token => {
      gitClone(projectId, token, dir)
      git(
        `cd ${dir} && mkdir -p figures chapters && ` +
          'head -c 4096 /dev/urandom > figures/plot.png && ' +
          "printf '%s' 'In a folder' > chapters/intro.tex"
      )
      gitCommitAllAndPush(dir, 'Add a figure and a chapter')
        .its('exitCode')
        .should('equal', 0)

      projectEntities(projectId).should(entities => {
        expect(entities).to.deep.include({
          path: '/figures/plot.png',
          type: 'file',
        })
        expect(entities).to.deep.include({
          path: '/chapters/intro.tex',
          type: 'doc',
        })
      })

      // A fresh clone gets the figure back byte for byte
      gitClone(projectId, token, clone).its('exitCode').should('equal', 0)
      git(`cd ${dir} && sha1sum figures/plot.png`).then(original => {
        git(`cd ${clone} && sha1sum figures/plot.png`)
          .its('stdout')
          .should('equal', original.stdout)
      })
      git(`cat ${clone}/chapters/intro.tex`)
        .its('stdout')
        .should('equal', 'In a folder')
    })
  })

  it('keeps a doc created in the editor a doc when its push looks binary', function () {
    // New file in the editor makes a doc whatever the extension, while csv is
    // not a text extension: only the existing doc keeps it editable
    login(owner)
    cy.visit('/project')
    requestWithCsrf('POST', `/project/${projectId}/doc`, { name: 'data.csv' })
      .its('status')
      .should('equal', 200)
    const dir = workingCopy('csv-doc')
    createGitToken().then(token => {
      gitClone(projectId, token, dir)
      gitCommitAndPush(dir, 'data.csv', 'x,y\n1,2', 'Edit the data')
        .its('exitCode')
        .should('equal', 0)
    })
    projectEntities(projectId).should('deep.include', {
      path: '/data.csv',
      type: 'doc',
    })
  })

  it('renames and deletes files pushed through git', function () {
    login(owner)
    const dir = workingCopy('rename')
    createGitToken().then(token => {
      gitClone(projectId, token, dir)
      git(
        `cd ${dir} && printf '%s' 'Renamed through git' > old-name.tex && ` +
          "printf '%s' 'Deleted through git' > obsolete.tex"
      )
      gitCommitAllAndPush(dir, 'Add two files')
        .its('exitCode')
        .should('equal', 0)
      projectEntities(projectId).should(entities => {
        expect(entities).to.deep.include({
          path: '/old-name.tex',
          type: 'doc',
        })
        expect(entities).to.deep.include({
          path: '/obsolete.tex',
          type: 'doc',
        })
      })

      git(
        `cd ${dir} && mkdir -p moved && git mv old-name.tex moved/new-name.tex && ` +
          'git rm -q obsolete.tex'
      )
      gitCommitAllAndPush(dir, 'Rename and delete')
        .its('exitCode')
        .should('equal', 0)
    })

    projectEntities(projectId).should(entities => {
      const paths = entities.map(entity => entity.path)
      expect(paths).to.include('/moved/new-name.tex')
      expect(paths).not.to.include('/old-name.tex')
      expect(paths).not.to.include('/obsolete.tex')
    })
    openProject(projectId)
    cy.findByRole('treeitem', { name: 'moved' }).click()
    cy.findByRole('treeitem', { name: 'new-name.tex' }).click()
    cy.get('.cm-content').should('contain.text', 'Renamed through git')
  })

  it('rejects a push from an out-of-date clone until it pulls', function () {
    login(owner)
    const first = workingCopy('first')
    const second = workingCopy('second')
    createGitToken().then(token => {
      gitClone(projectId, token, first)
      gitClone(projectId, token, second)
    })
    gitCommitAndPush(first, 'first.tex', 'First clone', 'First clone')
      .its('exitCode')
      .should('equal', 0)

    gitCommitAndPush(second, 'second.tex', 'Second clone', 'Second clone').then(
      result => {
        expect(result.exitCode).not.to.equal(0)
        expect(result.stderr).to.match(/rejected/)
      }
    )
    git(
      `cd ${second} && ` +
        'git -c user.name=e2e -c user.email=e2e@example.com pull -q --rebase && ' +
        'git push'
    )
      .its('exitCode')
      .should('equal', 0)

    projectEntities(projectId).should(entities => {
      expect(entities).to.deep.include({ path: '/first.tex', type: 'doc' })
      expect(entities).to.deep.include({ path: '/second.tex', type: 'doc' })
    })
  })

  for (const { role, email } of [
    { role: 'an invited editor', email: () => editor },
    { role: 'an editor through the link', email: () => linkEditor },
  ]) {
    it(`lets ${role} clone and push`, function () {
      login(email())
      const dir = workingCopy('can-push')
      createGitToken().then(token => {
        gitClone(projectId, token, dir).its('exitCode').should('equal', 0)
        gitCommitAndPush(dir, `push-${Date.now()}.tex`, 'Pushed', 'Push')
          .its('exitCode')
          .should('equal', 0)
      })
    })
  }

  for (const { role, email } of [
    { role: 'an invited viewer', email: () => viewer },
    { role: 'a reviewer', email: () => reviewer },
    { role: 'a viewer through the link', email: () => linkViewer },
  ]) {
    it(`lets ${role} clone but not push`, function () {
      login(email())
      const dir = workingCopy('cannot-push')
      createGitToken().then(token => {
        gitClone(projectId, token, dir).its('exitCode').should('equal', 0)
        gitCommitAndPush(dir, 'not-pushed.tex', 'Not pushed', 'Push').then(
          result => {
            expect(result.exitCode).not.to.equal(0)
            expect(result.stderr).to.match(/forbidden|403|not allowed/i)
          }
        )
      })
    })
  }

  it('refuses a user without access to the project', function () {
    login(stranger)
    createGitToken().then(token => {
      gitClone(projectId, token, workingCopy('stranger'))
        .its('exitCode')
        .should('not.equal', 0)
    })
  })

  it('refuses a wrong token and a deleted one', function () {
    gitClone(projectId, 'olp_not-a-real-token', workingCopy('wrong'))
      .its('exitCode')
      .should('not.equal', 0)

    login(owner)
    createGitToken().then(token => {
      cy.request('/oauth/personal-access-tokens').then(response => {
        const created = response.body.find(
          (t: { accessTokenPartial: string }) =>
            token.startsWith(t.accessTokenPartial)
        )
        cy.visit('/user/settings')
        requestWithCsrf(
          'DELETE',
          `/oauth/personal-access-tokens/${created._id}`
        )
          .its('status')
          .should('be.lessThan', 400)
      })
      gitClone(projectId, token, workingCopy('deleted'))
        .its('exitCode')
        .should('not.equal', 0)
    })
  })
})

describe('git access of a disabled account', function () {
  it('refuses clone and push until the account is enabled again', function () {
    const member = `disabled-${uuid()}@example.com`
    ensureUserExists(member)
    let projectId: string
    login(member)
    createProject(projectName('Git disabled')).then(id => {
      projectId = id
    })
    createGitToken().then(token => {
      const dir = workingCopy('disabled')
      gitClone(projectId, token, dir).its('exitCode').should('equal', 0)

      login(ADMIN_EMAIL)
      setSuspended(member, true)
      gitClone(projectId, token, workingCopy('while-disabled'))
        .its('exitCode')
        .should('not.equal', 0)
      gitCommitAndPush(dir, 'notes.tex', 'Disabled', 'While disabled')
        .its('exitCode')
        .should('not.equal', 0)

      login(ADMIN_EMAIL)
      setSuspended(member, false)
      gitClone(projectId, token, workingCopy('enabled-again'))
        .its('exitCode')
        .should('equal', 0)
    })
  })
})

describe('git access turned off for a user', function () {
  it('refuses clone, push and new tokens, and hides git, until it is on again', function () {
    const member = `git-off-${uuid()}@example.com`
    const collaborator = `git-off-collaborator-${uuid()}@example.com`
    ensureUserExists(member)
    ensureUserExists(collaborator)
    let projectId: string
    login(member)
    createProject(projectName('Git off')).then(id => {
      projectId = id
      shareProject(id, collaborator, 'readAndWrite')
      login(member)
    })
    createGitToken().then(token => {
      const dir = workingCopy('off')
      gitClone(projectId, token, dir).its('exitCode').should('equal', 0)

      login(collaborator)
      createGitToken().then(collaboratorToken => {
        login(ADMIN_EMAIL)
        setUserFeatures(member, { gitBridge: false })

        gitClone(projectId, token, workingCopy('while-off'))
          .its('exitCode')
          .should('not.equal', 0)
        gitCommitAndPush(dir, 'notes.tex', 'Off', 'While off')
          .its('exitCode')
          .should('not.equal', 0)
        // It goes by the user with the token, not by the project's owner
        gitClone(projectId, collaboratorToken, workingCopy('collaborator'))
          .its('exitCode')
          .should('equal', 0)

        login(member)
        visitWithFeatures('/user/settings')
        cy.findByRole('heading', { name: 'Change password' }).should('exist')
        cy.findByRole('heading', { name: 'Git integration' }).should(
          'not.exist'
        )
        expectRoutesAnswer(403, [['POST', '/oauth/personal-access-tokens', {}]])

        cy.intercept('GET', '/system/features').as('features')
        openProject(projectId)
        cy.wait('@features')
        cy.findByRole('tab', { name: 'Integrations' }).click()
        cy.findByText('Git clone this project.').should('not.exist')

        login(ADMIN_EMAIL)
        setUserFeatures(member, { gitBridge: true })
        gitClone(projectId, token, workingCopy('on-again'))
          .its('exitCode')
          .should('equal', 0)
      })
    })
  })
})
