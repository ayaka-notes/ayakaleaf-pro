import React, { useCallback, useEffect, useState } from 'react'
import { Form } from 'react-bootstrap'
import OLButton from '@/shared/components/ol/ol-button'
import OLFormText from '@/shared/components/ol/ol-form-text'
import MaterialIcon from '@/shared/components/material-icon'
import getMeta from '@/utils/meta'
import { postJSON } from '@/infrastructure/fetch-json'
import { debugConsole } from '@/utils/debugging'

type State = {
  dispatch: {
    dryRun: boolean
    baseDelayMs: number
  }
  queue: {
    pending: number
    processing: number
    dead: number
    recent: Record<string, unknown>[]
  }
}

function initialState(): State {
  const meta = getMeta('ol-notificationsAdmin')
  if (meta && typeof meta === 'object' && 'dispatch' in meta) {
    return meta as State
  }
  return {
    dispatch: { dryRun: false, baseDelayMs: 120000 },
    queue: { pending: 0, processing: 0, dead: 0, recent: [] },
  }
}

function delayLabel(ms: number): string {
  if (ms % 60000 === 0) return `${ms / 60000} min`
  if (ms % 1000 === 0) return `${ms / 1000} s`
  return `${ms} ms`
}

function ToggleButton({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      className={`na-toggle${checked ? ' na-toggle-checked' : ''}`}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span className="na-toggle-track">
        <span className="na-toggle-thumb" />
      </span>
      <span className="na-toggle-label">{label}</span>
    </button>
  )
}

function NotificationsAdminPage() {
  const [state, setState] = useState<State>(initialState)
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [testEmail, setTestEmail] = useState('')
  const [testUrl, setTestUrl] = useState('')

  const act = useCallback(
    async (key: string, endpoint: string, payload: unknown, after?: (data: any) => void) => {
      setBusy(key)
      setMessage(null)
      try {
        const data = await postJSON(endpoint, { body: payload })
        if (after) after(data)
        setMessage({ kind: 'ok', text: 'Done.' })
      } catch (err: any) {
        const text =
          err?.response?.data?.message || err?.message || 'Request failed'
        setMessage({ kind: 'err', text })
        debugConsole.error(err)
      } finally {
        setBusy(null)
      }
    },
    []
  )

  const refresh = useCallback(async () => {
    try {
      // State endpoint (POST + CSRF, house convention) — postJSON injects
      // the CSRF token, so this works with strict CSRF middleware.
      const data = await postJSON('/admin/notifications/state', { body: {} })
      if (data && 'dispatch' in data) setState(data)
    } catch (err) {
      debugConsole.error(err)
    }
  }, [])

  // Prefetch the freshest state (the SSR meta may be a few moments stale;
  // the meta still gives a useful first paint).
  useEffect(() => {
    refresh()
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        refresh()
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refresh])

  const setDryRun = (value: boolean) =>
    act('dry-run', '/admin/notifications/dry-run', { dryRun: value }, () =>
      setState(s => ({ ...s, dispatch: { ...s.dispatch, dryRun: value } }))
    )

  const testChannel = () =>
    act(
      'test-channel',
      '/admin/notifications/test',
      {
        email: testEmail.trim() || undefined,
        url: testUrl.trim() || undefined,
      }
    )

  return (
    <div className="container na-notifications-admin">
      <div className="na-header">
        <h1 className="na-header-title">
          <MaterialIcon type="campaign" />
          Notifications
        </h1>
        <p className="na-header-desc">
          Project-activity notifications are delivered by email (SMTP), and as
          browser pop-ups when the user has enabled them — no external bridge
          required.
        </p>
      </div>

      {message ? (
        <div
          className={`na-status na-status-${message.kind}`}
          role={message.kind === 'err' ? 'alert' : 'status'}
        >
          {message.text}
        </div>
      ) : null}

      {/* 1 — dispatch config */}
      <div className="na-section">
        <div className="na-section-header">
          <span className="na-section-main">
            <span className="na-badge">1</span>
            Dispatch
          </span>
        </div>
        <div className="na-section-desc">
          Email + browser popups, delivered by the web process (SMTP / Web
          Push) · minimum debounce {delayLabel(state.dispatch.baseDelayMs)}
          (environment configured).
        </div>
        <div className="na-section-body">
          <div className="na-row">
            <ToggleButton
              checked={state.dispatch.dryRun}
              onChange={setDryRun}
              label="Dry run (queue but do not deliver)"
              disabled={busy === 'dry-run'}
            />
          </div>

          <div className="na-test-row">
            <div className="na-test-fields">
              <Form.Control
                value={testEmail}
                onChange={e => setTestEmail(e.target.value)}
                placeholder="anyone@example.com"
                data-testid="na-test-email"
              />
              <Form.Control
                value={testUrl}
                onChange={e => setTestUrl(e.target.value)}
                placeholder="or a channel URL: mailto://…, webpush://…"
                data-testid="na-test-url"
              />
              <OLFormText marginless>
                Send a one-off test notification to either of the above.
              </OLFormText>
            </div>
            <OLButton
              variant="secondary"
              leadingIcon="send"
              disabled={busy === 'test-channel'}
              onClick={testChannel}
              data-testid="na-test-send"
            >
              Send test
            </OLButton>
          </div>
        </div>
      </div>

      {/* 2 — queue */}
      <div className="na-section">
        <div className="na-section-header">
          <span className="na-section-main">
            <span className="na-badge">2</span>
            Queue
          </span>
          <span className="na-queue-actions">
            <OLButton
              variant="secondary"
              size="sm"
              leadingIcon="refresh"
              disabled={busy === 'refresh'}
              onClick={() =>
                act('refresh', '/admin/notifications/state', {}, data => {
                  if (data && 'dispatch' in data) setState(data)
                })
              }
            >
              Refresh
            </OLButton>
            <OLButton
              variant="secondary"
              size="sm"
              disabled={busy === 'retry'}
              onClick={() => act('retry', '/admin/notifications/queue/retry', {}, refresh)}
              data-testid="na-queue-retry"
            >
              Retry failed
            </OLButton>
            <OLButton
              variant="danger-ghost"
              size="sm"
              disabled={busy === 'clear'}
              onClick={() => act('clear', '/admin/notifications/queue/clear', {}, refresh)}
              data-testid="na-queue-clear"
            >
              Clear queue
            </OLButton>
          </span>
        </div>
        <div className="na-section-desc">
          Pending {state.queue.pending} · in flight {state.queue.processing} ·
          dead {state.queue.dead}. Failed items back off exponentially and are
          dead-lettered after 3 attempts.
        </div>
        <div className="na-section-body">
          {state.queue.recent.length === 0 ? (
            <OLFormText marginless>Queue is empty — nothing scheduled yet.</OLFormText>
          ) : (
            <div className="na-recent">
              {state.queue.recent.map((doc, idx) => (
                <div key={idx} className="na-recent-row">
                  <span className="na-recent-project">
                    {(doc.opts as any)?.projectName || (doc.project_id as string) || '—'}
                  </span>
                  <span className="na-recent-status">
                    {doc.dead
                      ? 'dead'
                      : doc.processing
                        ? 'processing'
                        : (doc.nextRetryAt as string)
                          ? 'backoff'
                          : 'pending'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default NotificationsAdminPage
