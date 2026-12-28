import { v4 as uuid } from 'uuid'
import { login } from '../../../../helpers/login'
import { openNewProject, pdfPreview } from '../../../../helpers/project'
import { ensureUserExists } from '../../../../helpers/users'

// With TZ=Asia/Ho_Chi_Minh: TeX runs in that time zone, UTC+7 all year.

describe('sandboxed compiles with TZ', function () {
  it('compiles in the configured time zone', function () {
    const user = `user-${uuid()}@example.com`
    ensureUserExists(user)
    login(user)

    const { recompile } = openNewProject()
    cy.findByRole('textbox', { name: 'Source Editor editing' }).within(() => {
      cy.findByText('\\maketitle').parent().click()
      cy.findByText('\\maketitle').parent().type('{end}\n\\pdfcreationdate')
    })
    recompile()
    // D:YYYYMMDDhhmmss+07'00', or a trailing Z in UTC
    pdfPreview().should('contain.text', '+07')
  })
})
