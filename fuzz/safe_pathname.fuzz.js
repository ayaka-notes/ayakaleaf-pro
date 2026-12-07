// File names come from uploads, zip files and Git pushes. A path is only stored
// if isClean() accepts it, so an accepted path must stay inside the project.

const assert = require('assert')
const safePathname = require('overleaf-editor-core/lib/safe_pathname')

module.exports.fuzz = function (buffer) {
  const pathname = buffer.toString('utf-8')
  if (!safePathname.isClean(pathname)) return

  for (const part of pathname.split('/')) {
    // An empty part is a leading, trailing or double slash
    assert.ok(
      part !== '' && part !== '.' && part !== '..',
      `unsafe path accepted: ${JSON.stringify(pathname)}`
    )
    assert.ok(
      !/[\\*\u0000-\u001F\u007F-\u009F]/.test(part),
      `bad character accepted: ${JSON.stringify(pathname)}`
    )
  }
}
