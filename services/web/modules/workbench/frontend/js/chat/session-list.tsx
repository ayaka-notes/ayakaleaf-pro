import { useState } from 'react'
import OLIconButton from '@/shared/components/ol/ol-icon-button'
import MaterialIcon from '@/shared/components/material-icon'
import { boxed, framed, link, muted, plain, surface } from './themed'
import type useSessions from './use-sessions'

function relativeTime(iso: string) {
  const minutes = Math.floor((Date.now() - Date.parse(iso)) / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

const button = 'btn-reset text-start'
const badge = { fontSize: 'var(--font-size-01)', fontWeight: 500, ...link }

export default function SessionList({
  active,
  chats,
  history,
  opening,
  loading,
  mutating,
  error,
  toggle,
  refresh,
  change,
  open,
}: ReturnType<typeof useSessions>) {
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState('')
  const [title, setTitle] = useState('')
  const [deleting, setDeleting] = useState('')
  const search = query.trim().toLowerCase()
  const filtered = history.filter((info) =>
    `${info.title} ${info.preview}`.toLowerCase().includes(search)
  )
  const running = chats.filter((chat) => chat.running).length
  const busy = mutating || !!opening

  function cancel() {
    setEditing('')
    setDeleting('')
  }

  return (
    <section
      aria-label="AI sessions"
      className="d-flex flex-column h-100 gap-2 p-2"
      style={{ ...plain, fontSize: 'var(--font-size-02)' }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        event.stopPropagation()
        if (editing || deleting) cancel()
        else if (!mutating) toggle()
      }}
    >
      <label
        className="d-flex align-items-center gap-2 rounded px-2 py-1"
        style={{ ...framed, ...muted }}
      >
        <MaterialIcon type="search" />
        <input
          type="search"
          aria-label="Search AI sessions"
          placeholder="Search sessions…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="flex-grow-1 p-1"
          style={{ ...plain, minWidth: 0, border: 0, background: 'transparent' }}
        />
      </label>
      <div
        className="d-flex justify-content-between px-1"
        style={{ ...muted, fontSize: 'var(--font-size-01)' }}
      >
        <span role="status">
          {loading
            ? 'Loading sessions…'
            : `${filtered.length} ${filtered.length === 1 ? 'session' : 'sessions'}`}
          {running > 0 && ` · ${running} running`}
        </span>
        <button
          type="button"
          className={button}
          style={link}
          disabled={mutating}
          onClick={toggle}
        >
          Back to chat
        </button>
      </div>
      {error && (
        <div role="alert" className="p-2">
          {error}{' '}
          <button type="button" className={button} style={link} onClick={refresh}>
            Refresh
          </button>
        </div>
      )}
      <div className="overflow-auto flex-grow-1">
        {!loading && !error && !filtered.length && (
          <p className="text-center p-3" style={muted}>
            {search
              ? 'No matching sessions'
              : 'Your conversations in this project will appear here.'}
          </p>
        )}
        {filtered.map((info) => {
          const { sessionId, messageCount } = info
          const chat = chats.find((item) => item.id === sessionId)
          const viewing = sessionId === active.id
          const disabled = busy || !!chat?.busy
          return (
            <div
              key={sessionId}
              className="rounded mb-2 p-2"
              style={viewing ? { ...boxed, ...surface, borderColor: link.color } : boxed}
            >
              {editing === sessionId ? (
                <form
                  className="d-flex gap-1 align-items-center"
                  onSubmit={(event) => {
                    event.preventDefault()
                    if (!title.trim() || disabled) return
                    void change(info, title.trim())
                    cancel()
                  }}
                >
                  <input
                    autoFocus
                    aria-label="Session title"
                    maxLength={120}
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    className="rounded p-1 flex-grow-1"
                    style={{
                      ...plain,
                      ...framed,
                      background: 'transparent',
                      minWidth: 0,
                    }}
                  />
                  <button
                    className={button}
                    style={link}
                    disabled={disabled || !title.trim()}
                  >
                    Save
                  </button>
                  <button type="button" className={button} style={muted} onClick={cancel}>
                    Cancel
                  </button>
                </form>
              ) : (
                <div className="d-flex align-items-start gap-1">
                  <button
                    type="button"
                    className={`${button} flex-grow-1`}
                    style={{ ...plain, minWidth: 0 }}
                    aria-current={viewing ? 'true' : undefined}
                    onClick={() => open(sessionId)}
                    disabled={mutating || opening === sessionId}
                  >
                    <span className="d-block text-truncate fw-semibold">
                      {opening === sessionId ? 'Opening…' : info.title}
                    </span>
                    <span className="d-block text-truncate mt-1" style={muted}>
                      {info.preview}
                    </span>
                    <span
                      className="d-flex align-items-center flex-wrap gap-2 mt-1"
                      style={{ ...muted, fontSize: 'var(--font-size-01)' }}
                    >
                      <span>
                        {relativeTime(info.updatedAt)} · {messageCount}{' '}
                        {messageCount === 1 ? 'message' : 'messages'}
                      </span>
                      {viewing && <span style={badge}>Viewing</span>}
                      {chat?.running && <span style={badge}>● Running</span>}
                      {chat?.error && <span>Unsaved</span>}
                    </span>
                  </button>
                  <OLIconButton
                    size="sm"
                    variant="ghost"
                    icon="edit"
                    accessibilityLabel={`Rename ${info.title}`}
                    disabled={disabled}
                    onClick={() => {
                      cancel()
                      setTitle(info.title)
                      setEditing(sessionId)
                    }}
                  />
                  <OLIconButton
                    size="sm"
                    variant="ghost"
                    icon="delete"
                    accessibilityLabel={`Delete ${info.title}`}
                    disabled={disabled}
                    onClick={() => {
                      cancel()
                      setDeleting(sessionId)
                    }}
                  />
                </div>
              )}
              {deleting === sessionId && (
                <div
                  className="d-flex align-items-center gap-2 mt-2 pt-2"
                  style={{ ...muted, borderTop: boxed.border }}
                >
                  <span className="flex-grow-1">Delete this session?</span>
                  <button type="button" className={button} style={plain} onClick={cancel}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className={button}
                    style={{ color: 'var(--red-50)' }}
                    disabled={disabled}
                    onClick={() => {
                      void change(info)
                      cancel()
                    }}
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
