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

function buildItems(data: CurrentData): Item[] {
  const v = data.values
  const items: Item[] = []
  if (v.system_memory) {
    items.push({
      label: 'Memory used',
      value: bytesToGB(v.system_memory[0]),
    })
  }
  if (v.cpu_load) {
    items.push({ label: 'CPU load (1 min)', value: v.cpu_load[0].toFixed(2) })
  }
  if (v.uptime) {
    items.push({ label: 'Uptime', value: uptimeHuman(v.uptime[0]) })
  }
  if (v.disk_usage) {
    const [root, app, tmp] = v.disk_usage
    items.push({
      label: 'Disk /',
      value: bytesToGB(root),
      sub: `/var/lib/overleaf: ${bytesToGB(app)}`,
    })
    items.push({ label: 'Disk /tmp', value: bytesToGB(tmp) })
  }
  if (v.disk_io) {
    items.push({
      label: 'Disk I/O (10 min)',
      value: `read ${bytesToMB(v.disk_io[0])}`,
      sub: `write ${bytesToMB(v.disk_io[1])}`,
    })
  }
  if (v.network_io) {
    items.push({
      label: 'Network (10 min)',
      value: `in ${bytesToMB(v.network_io[0])}`,
      sub: `out ${bytesToMB(v.network_io[1])}`,
    })
  }
  return items
}

export function CurrentValues() {
  const [data, setData] = useState<CurrentData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const timer = useRef<number | null>(null)

  const load = useCallback(async () => {
    try {
      const d = await fetchCurrent()
      setData(d)
      setUpdatedAt(Date.now())
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load current values')
    } finally {
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    void load()
    timer.current = window.setInterval(() => {
      // only poll while the System tab is the visible one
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
              className="card"
              style={{ padding: '0.75rem', background: '#fafafa' }}
            >
              <div style={{ color: '#767676', fontSize: '0.8rem' }}>
                {item.label}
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
