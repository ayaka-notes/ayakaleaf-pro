import type { UIMessage } from 'ai'
import { v4 as uuid } from 'uuid'
import getMeta from '@/utils/meta'

export type Summary = { summary: string; upToMessageId: string }
export type Snapshot = { messages: UIMessage[]; summary: Summary | null }
export type SessionInfo = {
  sessionId: string
  title: string
  preview: string
  messageCount: number
  updatedAt: string
  revision: number
}
export type SavedSession = SessionInfo & Snapshot

export function sessionsUrl(projectId: string) {
  return `/workbench/projects/${encodeURIComponent(projectId)}/sessions`
}

export class SessionError extends Error {
  constructor(readonly status: number) {
    super(`Session request failed (${status})`)
  }
}

export async function sessionRequest(
  url: string,
  method = 'GET',
  body?: string,
  keepalive = false
) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 30000)
  try {
    const response = await fetch(url, {
      method,
      body,
      signal: controller.signal,
      cache: 'no-store',
      keepalive: keepalive && !!body && new TextEncoder().encode(body).length < 60000,
      headers: {
        'X-Csrf-Token': getMeta('ol-csrfToken'),
        ...(body && { 'Content-Type': 'application/json' }),
      },
    })
    if (response.redirected) throw new SessionError(401)
    if (!response.ok) throw new SessionError(response.status)
    if (response.status !== 204) return await response.json()
  } finally {
    clearTimeout(timeout)
  }
}

function saveError(status: number) {
  switch (status) {
    case 409:
      return 'Another tab changed this chat. Copy unsaved messages before reloading.'
    case 410:
      return 'This chat was deleted elsewhere. Copy any messages you want to keep.'
    case 413:
      return 'History exceeds 8 MiB. The previous version is safe. Copy new messages before leaving.'
    default:
      return 'Could not save this chat. Check your access and keep this page open.'
  }
}

export class ChatSession {
  readonly key = uuid()
  readonly id: string
  readonly url: string
  readonly initial: Snapshot
  info: SessionInfo | undefined
  running = false
  error = ''
  private pending?: Snapshot
  private saving = false
  private timer?: ReturnType<typeof setTimeout>
  private stopped = false
  private detached = false
  private revision: number
  private lastSaved: Snapshot

  constructor(
    projectId: string,
    private notify: (info?: SessionInfo) => void,
    saved?: SavedSession
  ) {
    this.id = saved?.sessionId ?? uuid()
    this.url = `${sessionsUrl(projectId)}/${encodeURIComponent(this.id)}`
    this.revision = saved?.revision ?? 0
    this.initial = { messages: saved?.messages ?? [], summary: saved?.summary ?? null }
    this.lastSaved = this.initial
    if (saved)
      this.info = {
        sessionId: this.id,
        title: saved.title,
        preview: saved.preview,
        messageCount: saved.messageCount,
        updatedAt: saved.updatedAt,
        revision: this.revision,
      }
  }

  get busy() {
    return this.running || this.saving || !!this.pending
  }

  record(messages: UIMessage[], summary: Summary | null, running: boolean) {
    const changed = this.running !== running
    this.running = running
    if (
      !this.stopped &&
      messages.length &&
      (messages !== this.lastSaved.messages || summary !== this.lastSaved.summary)
    ) {
      if (!this.info) {
        const first = messages.find((message) => message.role === 'user')
        const text = first?.parts.find((part) => part.type === 'text')
        this.info = {
          sessionId: this.id,
          title:
            text?.type === 'text'
              ? text.text.split('<editor-context>')[0].trim().slice(0, 60) || 'New chat'
              : 'New chat',
          preview: '',
          messageCount: messages.length,
          updatedAt: new Date().toISOString(),
          revision: 0,
        }
        this.notify(this.info)
      }
      this.pending = { messages, summary }
      if (!this.saving && (!this.timer || !running)) {
        this.schedule(!running ? 250 : messages.at(-1)?.role === 'user' ? 50 : 2000)
      }
    }
    if (changed) this.notify()
  }

  private schedule(delay: number) {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.flush(), delay)
  }

  private async write(body: string, keepalive: boolean) {
    let delay = 1000
    while (!this.stopped) {
      try {
        const { session } = await sessionRequest(this.url, 'PUT', body, keepalive)
        this.info = session
        this.revision = session.revision
        this.error = ''
        this.notify(session)
        return
      } catch (error) {
        if (error instanceof SessionError && error.status < 500 && error.status !== 429) {
          this.error = saveError(error.status)
          this.stopped = true
          this.pending = undefined
          return
        }
        if (this.detached) return
        this.error = 'History save failed. Retrying automatically. Keep this page open.'
        this.notify()
        await new Promise((resolve) => setTimeout(resolve, delay))
        delay = Math.min(30000, delay * 2)
        keepalive = false
      }
    }
  }

  async flush(keepalive = false) {
    clearTimeout(this.timer)
    this.timer = undefined
    if (this.saving || !this.pending || this.stopped) return
    this.saving = true
    try {
      while (this.pending && !this.stopped) {
        const snapshot: Snapshot = this.pending
        this.pending = undefined
        const body = JSON.stringify({
          ...snapshot,
          revision: this.revision,
          mutationId: uuid(),
        })
        await this.write(body, keepalive)
        this.lastSaved = snapshot
        if (this.running && this.pending && !this.stopped) {
          this.schedule(2000)
          break
        }
      }
    } finally {
      this.saving = false
      this.notify()
    }
  }

  renamed(info: SessionInfo) {
    this.revision = info.revision
    this.info = info
  }

  detach() {
    this.detached = true
    void this.flush(true)
  }

  attach() {
    this.detached = false
  }

  dispose() {
    this.stopped = true
    clearTimeout(this.timer)
  }
}
