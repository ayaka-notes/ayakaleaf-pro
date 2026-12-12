import mongoose from '../../../../app/src/infrastructure/Mongoose.mjs'
import SessionManager from '../../../../app/src/Features/Authentication/SessionManager.mjs'
import AuthorizationManager from '../../../../app/src/Features/Authorization/AuthorizationManager.mjs'

const { Schema } = mongoose
const validId = /^[a-zA-Z0-9_-]{8,128}$/
const maxBytes = 8 * 1024 * 1024
const schema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true },
    projectId: { type: Schema.Types.ObjectId, required: true },
    sessionId: { type: String, required: true },
    title: String,
    titleManual: Boolean,
    messages: [Schema.Types.Mixed],
    summary: Schema.Types.Mixed,
    messageCount: Number,
    preview: String,
    revision: Number,
    lastMutationId: String,
    deletedAt: Date,
  },
  { collection: 'workbenchAiSessions', timestamps: true, minimize: false }
)
schema.index({ userId: 1, projectId: 1, sessionId: 1 }, { unique: true })
schema.index({ userId: 1, projectId: 1, updatedAt: -1 })
const Session = mongoose.model('WorkbenchAiSession', schema)
const metadata = 'sessionId title messageCount preview updatedAt revision -_id'
let indexesReady

export async function authorize(req, res, next) {
  const userId = SessionManager.getLoggedInUserId(req.session)
  const { project_id: projectId, session_id: sessionId } = req.params
  res.set('Cache-Control', 'private, no-store')
  if (!/^[a-f\d]{24}$/i.test(projectId) || (sessionId && !validId.test(sessionId))) {
    return res.sendStatus(400)
  }
  if (
    !userId ||
    !(await AuthorizationManager.promises.canUserReadProject(userId, projectId))
  ) {
    return res.sendStatus(403)
  }
  indexesReady ??= Session.createIndexes().catch((error) => {
    indexesReady = undefined
    throw error
  })
  await indexesReady
  res.locals.sessionScope = { userId, projectId, ...(sessionId && { sessionId }) }
  next()
}

export async function list(req, res) {
  const sessions = await Session.find({ ...res.locals.sessionScope, deletedAt: null })
    .select(metadata)
    .sort({ updatedAt: -1 })
    .lean()
  res.json({ sessions })
}

export async function get(req, res) {
  const session = await Session.findOne({ ...res.locals.sessionScope, deletedAt: null })
    .select(`${metadata} messages summary`)
    .lean()
  if (!session) return res.sendStatus(404)
  res.json({ session })
}

function snippet(message, limit) {
  const text = message.parts.find((part) => part.type === 'text')?.text
  const filename = message.parts.find((part) => part.type === 'file')?.filename
  const label =
    (typeof text === 'string' && text.split('<editor-context>')[0].trim()) ||
    (typeof filename === 'string' && filename) ||
    ''
  return label.replace(/\s+/g, ' ').slice(0, limit)
}

function validMessage(message) {
  return (
    typeof message?.id === 'string' &&
    ['user', 'assistant', 'system'].includes(message.role) &&
    Array.isArray(message.parts) &&
    message.parts.every(
      (part) =>
        typeof part?.type === 'string' &&
        (part.type !== 'text' || typeof part.text === 'string')
    )
  )
}

function revisionFilter(revision) {
  return revision === 0
    ? { $or: [{ revision: 0 }, { revision: { $exists: false } }] }
    : { revision }
}

export async function save(req, res) {
  const { revision, mutationId, messages, summary = null } = req.body || {}
  if (
    !Number.isSafeInteger(revision) ||
    revision < 0 ||
    typeof mutationId !== 'string' ||
    !validId.test(mutationId) ||
    !Array.isArray(messages) ||
    !messages.length ||
    !messages.every(validMessage) ||
    (summary !== null &&
      (typeof summary.summary !== 'string' || typeof summary.upToMessageId !== 'string'))
  )
    return res.sendStatus(400)
  if (Buffer.byteLength(JSON.stringify({ messages, summary })) > maxBytes) {
    return res.sendStatus(413)
  }

  const scope = res.locals.sessionScope
  const current = await Session.findOne(scope)
    .select(`${metadata} deletedAt titleManual lastMutationId`)
    .lean()
  if (current?.deletedAt) return res.sendStatus(410)
  if (current?.lastMutationId === mutationId && current.revision === revision + 1) {
    const { sessionId, title, messageCount, preview, updatedAt, revision } = current
    return res.json({
      session: { sessionId, title, messageCount, preview, updatedAt, revision },
    })
  }
  if ((current?.revision ?? 0) !== revision) return res.sendStatus(409)

  const first = messages.find((message) => message.role === 'user')
  const title = current?.titleManual
    ? current.title
    : (first && snippet(first, 60)) || 'New chat'
  let preview = ''
  for (const message of messages.slice().reverse()) {
    preview = snippet(message, 100)
    if (preview) break
  }
  const snapshot = messages.map((message) => ({
    ...message,
    parts: message.parts.map((part) =>
      part.state === 'streaming' ? { ...part, state: 'done' } : part
    ),
  }))
  try {
    const session = await Session.findOneAndUpdate(
      { ...scope, deletedAt: null, ...revisionFilter(revision) },
      {
        $set: {
          title,
          messages: snapshot,
          summary,
          messageCount: messages.length,
          preview,
          revision: revision + 1,
          lastMutationId: mutationId,
        },
      },
      { upsert: !current, new: true }
    )
      .select(metadata)
      .lean()
    if (!session) return res.sendStatus(409)
    res.json({ session })
  } catch (error) {
    if (error.code === 11000) return res.sendStatus(409)
    throw error
  }
}

export async function rename(req, res) {
  const { title, revision } = req.body || {}
  if (
    typeof title !== 'string' ||
    !title.trim() ||
    !Number.isSafeInteger(revision) ||
    revision < 0
  ) {
    return res.sendStatus(400)
  }
  const session = await Session.findOneAndUpdate(
    { ...res.locals.sessionScope, deletedAt: null, ...revisionFilter(revision) },
    {
      $set: { title: title.trim().slice(0, 120), titleManual: true },
      $inc: { revision: 1 },
    },
    { new: true }
  )
    .select(metadata)
    .lean()
  if (!session) return res.sendStatus(409)
  res.json({ session })
}

export async function remove(req, res) {
  const filter = res.locals.sessionScope
  const update = {
    $set: { deletedAt: new Date() },
    $unset: {
      messages: 1,
      summary: 1,
      title: 1,
      titleManual: 1,
      preview: 1,
      messageCount: 1,
      lastMutationId: 1,
    },
    $inc: { revision: 1 },
  }
  try {
    await Session.updateOne(filter, update, { upsert: true })
  } catch (error) {
    if (error.code !== 11000) throw error
    await Session.updateOne(filter, update)
  }
  res.sendStatus(204)
}
