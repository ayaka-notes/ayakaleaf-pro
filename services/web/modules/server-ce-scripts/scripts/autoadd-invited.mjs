import AutoaddInvitedHandler from '../../../app/src/Features/Collaborators/AutoaddInvitedHandler.mjs'
import { ProjectInvite } from '../../../app/src/models/ProjectInvite.mjs'
import { fileURLToPath } from 'url'

const filename = fileURLToPath(import.meta.url)

async function main() {
  if (!AutoaddInvitedHandler.isEnabled()) {
    console.log('ENABLE_OIDC_AUTOADD_INVITED is not set to true; nothing to do')
    return
  }
  // Same behaviour as the legacy toolkit: every pending project invite gets an
  // IdP account if one does not exist yet. Expired invites are removed by
  // Mongo's TTL index; anything still present is processed.
  const emails = (await ProjectInvite.distinct('email')).filter(
    email => typeof email === 'string' && email.length > 0
  )
  if (emails.length === 0) {
    console.log('no pending project invites')
    return
  }
  console.log(`processing ${emails.length} pending invite email(s)`)
  const summary = await AutoaddInvitedHandler.ensureIdPUsersByEmails(emails)
  console.log(
    `created: ${summary.created.length}, skipped: ${summary.skipped.length}, failed: ${summary.failed.length}`
  )
  if (summary.failed.length > 0) {
    for (const { email, error } of summary.failed) {
      console.error(`${email}: ${error}`)
    }
    throw new Error(`${summary.failed.length} user(s) could not be created`)
  }
}

if (filename === process.argv[1]) {
  try {
    await main()
    process.exit(0)
  } catch (error) {
    console.error({ error })
    process.exit(1)
  }
}