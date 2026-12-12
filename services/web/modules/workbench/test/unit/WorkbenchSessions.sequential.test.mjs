import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import mongoose from '../../../../app/src/infrastructure/Mongoose.mjs'
import AuthorizationManager from '../../../../app/src/Features/Authorization/AuthorizationManager.mjs'
import * as sessions from '../../app/src/WorkbenchSessions.mjs'

vi.mock('../../../../app/src/Features/Authentication/SessionManager.mjs', () => ({
  default: { getLoggedInUserId: (session) => session.userId },
}))
vi.mock('../../../../app/src/Features/Authorization/AuthorizationManager.mjs', () => ({
  default: { promises: { canUserReadProject: vi.fn() } },
}))

const newId = () => new mongoose.Types.ObjectId().toString()
const sessionId = 'example-session'
const userId = newId()
const projectId = newId()
const message = {
  id: 'prompt',
  role: 'user',
  parts: [{ type: 'text', text: 'Check notation\n<editor-context>selected text' }],
}

async function call(handler, body, identity = {}) {
  const req = {
    session: { userId: identity.userId ?? userId },
    params: {
      project_id: identity.projectId ?? projectId,
      session_id: handler === sessions.list ? undefined : sessionId,
    },
    body,
  }
  const res = {
    locals: {},
    status: 200,
    set: vi.fn(),
    sendStatus(code) {
      this.status = code
    },
    json(data) {
      this.data = data
    },
  }
  const next = vi.fn()
  await sessions.authorize(req, res, next)
  if (next.mock.calls.length) await handler(req, res)
  return res
}

const save = (revision = 0, mutationId = newId()) =>
  call(sessions.save, { revision, mutationId, messages: [message] })

describe('Workbench sessions', () => {
  beforeEach(() => {
    AuthorizationManager.promises.canUserReadProject.mockResolvedValue(true)
  })

  afterEach(async () => {
    await mongoose.models.WorkbenchAiSession.deleteMany({ userId, projectId })
  })

  it('lists metadata without editor context and restores the saved conversation', async () => {
    const summary = { summary: 'Notation', upToMessageId: message.id }
    await call(sessions.save, {
      messages: [message],
      summary,
      revision: 0,
      mutationId: newId(),
    })
    const list = await call(sessions.list)
    expect(list.data.sessions).toHaveLength(1)
    expect(list.data.sessions[0]).toMatchObject({
      title: 'Check notation',
      preview: 'Check notation',
    })
    expect(list.data.sessions[0]).not.toHaveProperty('messages')
    expect(list.data.sessions[0]).not.toHaveProperty('summary')
    const detail = await call(sessions.get)
    expect(detail.data.session).toMatchObject({ messages: [message], summary })
  })

  it('isolates users and projects and checks current project access', async () => {
    await save()
    expect((await call(sessions.get, null, { userId: newId() })).status).toBe(404)
    expect(
      (await call(sessions.list, null, { projectId: newId() })).data.sessions
    ).toEqual([])
    AuthorizationManager.promises.canUserReadProject.mockResolvedValue(false)
    expect((await call(sessions.get)).status).toBe(403)
    expect((await call(sessions.remove)).status).toBe(403)
  })

  it('acknowledges retries and rejects concurrent stale writes', async () => {
    const mutation = newId()
    expect((await save(0, mutation)).data.session.revision).toBe(1)
    expect((await save(0, mutation)).data.session.revision).toBe(1)
    const results = await Promise.all([save(1), save(1)])
    expect(results.map((result) => result.status).sort()).toEqual([200, 409])
  })

  it('keeps manual titles across saves and protects renames from stale writes', async () => {
    await save()
    await call(sessions.rename, { title: 'Methods', revision: 1 })
    expect((await save(1)).status).toBe(409)
    expect((await save(2)).data.session.title).toBe('Methods')
  })

  it('clears deleted content and blocks late saves', async () => {
    await save()
    expect((await call(sessions.remove)).status).toBe(204)
    expect((await save(1)).status).toBe(410)
    expect((await call(sessions.get)).status).toBe(404)
    expect((await call(sessions.list)).data.sessions).toEqual([])
    const record = await mongoose.models.WorkbenchAiSession.findOne({
      userId,
      projectId,
    }).lean()
    expect(record).not.toHaveProperty('messages')
    expect(record).not.toHaveProperty('preview')
  })

  it('preserves the previous revision when a snapshot exceeds the size limit', async () => {
    await save()
    const large = {
      ...message,
      parts: [{ type: 'text', text: 'a'.repeat(8 * 1024 * 1024) }],
    }
    const result = await call(sessions.save, {
      messages: [large],
      revision: 1,
      mutationId: newId(),
    })
    expect(result.status).toBe(413)
    expect((await call(sessions.get)).data.session.messages).toEqual([message])
  })
})
