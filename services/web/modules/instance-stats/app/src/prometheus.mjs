/**
 * Minimal Prometheus HTTP API client for the instance-stats data source.
 * Used only when Settings.instanceStats.prometheusUrl is configured;
 * otherwise the module falls back to its own collection.
 */
import logger from '@overleaf/logger'

function url(baseUrl, path, params) {
  const u = new URL(path, baseUrl)
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v)
  return u
}

async function fetchJson(baseUrl, path, params, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url(baseUrl, path, params), {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) {
      throw new Error(`Prometheus HTTP ${res.status}`)
    }
    const json = await res.json()
    if (json.status !== 'success') {
      throw new Error(`Prometheus error: ${json.error || 'unknown'}`)
    }
    return json.data
  } finally {
    clearTimeout(timer)
  }
}

/** Deterministic first series: sort by label set so a multi-series match
 * (e.g. a shared Prometheus without a job filter) never picks "first" by
 * accident. */
function firstSeries(data) {
  const results = [...(data.result || [])]
  if (results.length === 0) return null
  results.sort((a, b) => JSON.stringify(a.metric || {}).localeCompare(JSON.stringify(b.metric || {})))
  return results[0]
}

/** Instant query. Returns the first sample value or null. */
export async function promQuery(baseUrl, expr, timeoutMs = 8000) {
  const data = await fetchJson(baseUrl, '/api/v1/query', { query: expr }, timeoutMs)
  const first = firstSeries(data)
  if (!first) return null
  const value = parseFloat(first.value?.[1])
  return Number.isNaN(value) ? null : value
}

/**
 * Range query over the first matching series.
 * Returns [{ day: <ms epoch>, value: number }|null entries, null where the
 * series has no sample for the slot].
 */
export async function promQueryRange(
  baseUrl,
  expr,
  startSec,
  endSec,
  stepSec,
  timeoutMs = 15000
) {
  const data = await fetchJson(
    baseUrl,
    '/api/v1/query_range',
    { query: expr, start: startSec, end: endSec, step: stepSec },
    timeoutMs
  )
  const first = firstSeries(data)
  if (!first) return null
  return first.values.map(([t, v]) => {
    const value = parseFloat(v)
    return { day: Math.round(t * 1000), value: Number.isNaN(value) ? null : value }
  })
}

export async function prometheusHealthy(baseUrl, timeoutMs = 3000) {
  try {
    await fetchJson(baseUrl, '/api/v1/status/config', {}, timeoutMs)
    return true
  } catch (err) {
    logger.debug({ err: String(err) }, 'Prometheus not reachable')
    return false
  }
}
