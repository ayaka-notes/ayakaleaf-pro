import React, { useCallback, useEffect, useRef, useState } from 'react'
import { fetchCurrent } from './api'
import type { CurrentData } from './types'

const POLL_INTERVAL_MS = 10 * 1000

function bytesToGB(bytes: number): string {
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

function bytesToMB(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function uptimeHuman(seconds: number): string {
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d > 0) return `${d}d ${h}h ${m}m`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

interface Item {
  label: string
  value: string
  sub?: string
}

function num(v: unknown): number | null {
  return typeof v === 'number' && !Number.isNaN(v) ? v : null
}

function buildItems(data: CurrentData): Item[] {
  const v = data.values
  const items: Item[] = []
  if (v.system_memory) {
    const used = num(v.system_memory[0])
    const total = num(v.memory_total?.[0])
    if (used !== null) {
      items.push({
        label: 'Memory used (cache excluded)',
        value: bytesToGB(used),
        sub:
          total !== null
            ? `of ${bytesToGB(total)} total`
            : undefined,
      })
    }
  }
  if (v.cpu_load) {
    const load = num(v.cpu_load[0])
    if (load !== null) {
      items.push({ label: 'CPU load (1 min)', value: load.toFixed(2) })
    }
  }
  if (v.uptime) {
    const up = num(v.uptime[0])
    if (up !== null) {
      items.push({ label: 'Uptime', value: uptimeHuman(up) })
    }
  }
  if (v.disk_usage) {
    const root = num(v.disk_usage[0])
    const app = num(v.disk_usage[1])
    const tmp = num(v.disk_usage[2])
    if (root !== null) {
      items.push({
        label: 'Disk /',
        value: bytesToGB(root),
        sub: app !== null ? `/var/lib/overleaf: ${bytesToGB(app)}` : undefined,
      })
    }
    if (tmp !== null) {
      items.push({ label: 'Disk /tmp', value: bytesToGB(tmp) })
    }
  }
  if (v.disk_io) {
    const read = num(v.disk_io[0])
    const write = num(v.disk_io[1])
    if (read !== null || write !== null) {
      items.push({
        label: 'Disk I/O (10 min)',
        value: read !== null ? `read ${bytesToMB(read)}` : '—',
        sub: write !== null ? `write ${bytesToMB(write)}` : undefined,
      })
    }
  }
  if (v.network_io) {
    const inbound = num(v.network_io[0])
    const outbound = num(v.network_io[1])
    if (inbound !== null || outbound !== null) {
      items.push({
        label: 'Network (10 min)',
        value: inbound !== null ? `in ${bytesToMB(inbound)}` : '—',
        sub: outbound !== null ? `out ${bytesToMB(outbound)}` : undefined,
      })
    }
  }
  return items
}

export function CurrentValues() {
  const [data, setData] = useState<CurrentData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const timer = useRef<number | null>(null)
  const reqSeq = useRef(0)

  const load = useCallback(async () => {
    const seq = ++reqSeq.current
    try {
      const d = await fetchCurrent()
      if (seq !== reqSeq.current) return // stale response — ignore
      setData(d)
      setUpdatedAt(Date.now())
      setError(null)
    } catch (err) {
      if (seq !== reqSeq.current) return
      setError(err instanceof Error ? err.message : 'Failed to load current values')
    } finally {
      if (seq === reqSeq.current) setBusy(false)
    }
  }, [])

  useEffect(() => {
    void load()
    timer.current = window.setInterval(() => {
      // only poll while the page is visible and the System tab is active
      if (document.hidden) return
      const pane = document.getElementById('system')
      if (pane && (pane.classList.contains('show') || pane.classList.contains('active'))) {
        void load()
      }
    }, POLL_INTERVAL_MS)
    return () => {
      if (timer.current !== null) window.clearInterval(timer.current)
    }
  }, [load])

  const items = data ? buildItems(data) : []

  return (
    <div style={{ marginBottom: '0.5rem' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          marginBottom: '0.5rem',
        }}
      >
        <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
          Current values
          <span
            style={{
              color: '#767676',
              fontWeight: 400,
              fontSize: '0.8rem',
              marginLeft: '0.6rem',
            }}
          >
            updated every 10 s
            {updatedAt
              ? ` · last update ${new Date(updatedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}`
              : ''}
            {data?.asAt
              ? ` · bucket ${new Date(data.asAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}`
              : ''}
          </span>
        </h2>
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          onClick={() => {
            setBusy(true)
            void load()
          }}
          disabled={busy}
        >
          {busy ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {error && (
        <p className="text-danger" style={{ marginTop: 0 }}>
          {error}
        </p>
      )}

      {!error && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
            gap: '0.75rem',
          }}
        >
          {items.map(item => (
            <div
              key={item.label}
              className="card cv-card"
              style={{ padding: '0.75rem', background: '#fafafa' }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.5rem',
                }}
              >
                <span style={{ color: '#767676', fontSize: '0.8rem' }}>
                  {item.label}
                </span>
                <button
                  type="button"
                  className="cv-refresh"
                  title="Refresh now"
                  onClick={() => {
                    setBusy(true)
                    void load()
                  }}
                  disabled={busy}
                >
                  ↻
                </button>
              </div>
              <div style={{ fontSize: '1.25rem', fontWeight: 600 }}>
                {item.value}
              </div>
              {item.sub && (
                <div style={{ color: '#767676', fontSize: '0.75rem' }}>
                  {item.sub}
                </div>
              )}
            </div>
          ))}
          {items.length === 0 && (
            <p className="text-muted">
              No system data collected yet — the 10-minute collector has not
              run.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

export default CurrentValues
