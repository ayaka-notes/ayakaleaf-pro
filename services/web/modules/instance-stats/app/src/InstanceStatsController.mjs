import Path from 'node:path'
import { fileURLToPath } from 'node:url'
import logger from '@overleaf/logger'
import Settings from '@overleaf/settings'

import { InstanceStat } from './models/InstanceStat.mjs'
import { promQuery, promQueryRange } from './prometheus.mjs'

const __dirname = Path.dirname(fileURLToPath(import.meta.url))

const STAT_KEYS = [
  'active_projects',
  'active_users',
  'user_count',
  'project_count',
  'file_count',
  'invitations',
  'mongodb_storage',
  'overleaf_storage',
  'redis_storage',
  's3_storage',
  'top10_projects',
  'file_sizes',
  'dormant_projects',
  'deleted_volume',
  'system_memory',
  'cpu_load',
  'uptime',
  'disk_usage',
  'disk_io',
  'network_io',
  'network_if_top',
]

/** System-tab metrics collected every 10 minutes. */
const FAST_METRICS = [
  'system_memory',
  'memory_total',
  'cpu_load',
  'uptime',
  'disk_usage',
  'disk_io',
  'network_io',
  'network_if_top',
]

/**
 * Prometheus data source: one promql expression per series slot (order must
 * match the UI labels in config.ts). `scale` converts prometheus units into
 * the units the UI expects (disk/network I/O are rates per second in
 * Prometheus, "per 10 minutes" in the UI).
 */
const PERIOD_10MIN = 600

/** The configured job label must be a safe label charset; if it is set but
 * unsafe we must NOT query without it (a shared Prometheus could return
 * another stack's same-named series) — callers fall back to the collection. */
function promJob() {
  const job = Settings.instanceStats?.prometheusJob
  if (!job) return ''
  if (!/^[A-Za-z0-9._-]+$/.test(job)) {
    logger.warn(
      { job: job.slice(0, 40) + '…' },
      'INSTANCE_STATS_PROMETHEUS_JOB has an unsafe charset; Prometheus source disabled for safety'
    )
    return null
  }
  return job
}

/** Inject the configured job label into a promql expression.
 * Returns null when a job is configured but unsafe (caller falls back). */
function withJob(expr) {
  const job = promJob()
  if (job === null) return null
  if (!job) return expr
  if (/\{/.test(expr)) return expr.replace(/\{/, `{job="${job}",`)
  return `${expr}{job="${job}"}`
}
const PROMQL = {
  active_projects: { exprs: ['overleaf_instance_projects_active'] },
  active_users: { exprs: ['overleaf_instance_users_active'] },
  user_count: { exprs: ['overleaf_instance_users_total'] },
  project_count: { exprs: ['overleaf_instance_projects_total'] },
  file_count: { exprs: ['overleaf_instance_files_total'] },
  invitations: {
    exprs: [
      'overleaf_instance_invitations{kind="users"}',
      'overleaf_instance_invitations{kind="projects"}',
    ],
  },
  mongodb_storage: {
    exprs: ['overleaf_instance_storage_bytes{component="mongodb"}'],
  },
  overleaf_storage: {
    exprs: ['overleaf_instance_storage_bytes{component="overleaf_dir"}'],
  },
  redis_storage: {
    exprs: [
      'overleaf_instance_storage_bytes{component="redis_disk"}',
      'overleaf_instance_storage_bytes{component="redis_ram"}',
    ],
  },
  s3_storage: {
    exprs: ['overleaf_instance_storage_bytes{component="filestore"}'],
  },
  top10_projects: { exprs: ['overleaf_instance_top10_projects_bytes'] },
  file_sizes: {
    exprs: [
      'overleaf_instance_file_size_counts{bucket="mid"}',
      'overleaf_instance_file_size_counts{bucket="large"}',
    ],
  },
  dormant_projects: { exprs: ['overleaf_instance_dormant_projects'] },
  deleted_volume: {
    exprs: [
      'overleaf_instance_deleted_volume{kind="projects_trashed"}',
      'overleaf_instance_deleted_volume{kind="projects_deleted"}',
      'overleaf_instance_deleted_volume{kind="users_deleted"}',
    ],
  },
  system_memory: { exprs: ['overleaf_instance_memory_used_bytes'] },
  memory_total: { exprs: ['overleaf_instance_memory_total_bytes'] },
  cpu_load: { exprs: ['overleaf_instance_cpu_load1'] },
  uptime: { exprs: ['overleaf_instance_uptime_seconds'] },
  disk_usage: {
    exprs: [
      'overleaf_instance_disk_used_bytes{mount="/"}',
      'overleaf_instance_disk_used_bytes{mount="/var/lib/overleaf"}',
      'overleaf_instance_disk_used_bytes{mount="/tmp"}',
    ],
  },
  disk_io: {
    exprs: [
      'overleaf_instance_disk_io_bytes_per_second{direction="read"}',
      'overleaf_instance_disk_io_bytes_per_second{direction="write"}',
    ],
    scale: PERIOD_10MIN,
  },
  network_io: {
    exprs: [
      'sum(overleaf_instance_network_bytes_per_second{iface!="busiest",direction="in"})',
      'sum(overleaf_instance_network_bytes_per_second{iface!="busiest",direction="out"})',
    ],
    scale: PERIOD_10MIN,
  },
  network_if_top: {
    exprs: [
      'overleaf_instance_network_bytes_per_second{iface="busiest",direction="in"}',
      'overleaf_instance_network_bytes_per_second{iface="busiest",direction="out"}',
    ],
    scale: PERIOD_10MIN,
  },
}

/** Daily-metric windows -> lookback days. */
const DAILY_WINDOWS = { month: 30, '6m': 180, year: 365 }
/** Fast-metric windows -> lookback hours. */
const FAST_WINDOWS = { hour: 1, '6h': 6, day: 24, week: 168 }

function toUtcMidnight(date) {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  )
}

function fileStatsAvailable() {
  const filestore = Settings.filestore
  if (process.env.OVERLEAF_FILESTORE_USER_FILES_BUCKET_NAME) return true
  if (!filestore?.stores) return false
  return Object.values(filestore.stores).some(Boolean)
}

async function page(req, res, next) {
  try {
    res.render(Path.resolve(__dirname, '../views/instance-stats'), {
      title: 'Instance Statistics',
      initialWindow: 'month',
      fileStatsAvailable: fileStatsAvailable(),
    })
  } catch (err) {
    next(err)
  }
}

/**
 * Try to fetch a series from Prometheus. Returns an array of
 * {day, values} points or null when Prometheus is unavailable/empty.
 */
async function seriesFromPrometheus(metric, window) {
  const baseUrl = Settings.instanceStats?.prometheusUrl
  const mapping = PROMQL[metric]
  if (!baseUrl || !mapping) return null

  const fast = FAST_METRICS.includes(metric)
  const windowsSec = fast
    ? { hour: 3600, '6h': 21600, day: 86400, week: 604800 }
    : { month: 30 * 86400, '6m': 180 * 86400, year: 365 * 86400 }
  const windowSec =
    window === 'all' ? (fast ? 14 * 86400 : 365 * 86400) : windowsSec[window]
  if (!windowSec) return null

  const end = Math.floor(Date.now() / 1000)
  const start = end - windowSec
  const step = Math.max(15, Math.ceil(windowSec / 600 / 15) * 15)

  const scale = mapping.scale || 1
  try {
    const seriesArrays = []
    for (const rawExpr of mapping.exprs) {
      const e = withJob(rawExpr)
      if (e === null) return null
      const s = await promQueryRange(baseUrl, e, start, end, step)
      if (!s) return null
      seriesArrays.push(s)
    }
    // align all series to the union of their slots (ascending)
    const daySet = new Set()
    for (const arr of seriesArrays) for (const s of arr) daySet.add(s.day)
    const days = [...daySet].sort((a, b) => a - b)
    const lookups = seriesArrays.map(arr => new Map(arr.map(s => [s.day, s.value])))
    const points = []
    for (const day of days) {
      const values = lookups.map(m => {
        if (!m.has(day)) return null
        const v = m.get(day)
        if (v === null || Number.isNaN(v)) return null
        return Math.round(v * scale * 100) / 100
      })
      if (values.every(v => v === null)) continue
      points.push({ day, values })
    }
    return points.length > 0 ? points : null
  } catch (err) {
    logger.warn(
      { err: String(err), metric },
      'Prometheus series fetch failed, falling back to collection'
    )
    return null
  }
}

async function series(req, res, next) {
  const metric = req.query.metric
  const window = req.query.window || 'month'

  try {
    if (typeof metric !== 'string' || !STAT_KEYS.includes(metric)) {
      return res.status(400).json({ message: 'Invalid metric' })
    }

    // Prefer Prometheus when configured
    const promPoints = await seriesFromPrometheus(metric, window)
    if (promPoints) {
      return res.status(200).json({
        metric,
        window,
        source: 'prometheus',
        points: promPoints,
      })
    }

    const fast = FAST_METRICS.includes(metric)
    let cutoffDate
    let granularity

    if (fast) {
      const fastRetentionDays = Settings.instanceStats?.fastRetentionDays || 14
      const cutoffHours =
        window === 'all'
          ? fastRetentionDays * 24
          : Object.hasOwn(FAST_WINDOWS, window)
            ? FAST_WINDOWS[window]
            : null
      if (cutoffHours === null) {
        return res.status(400).json({ message: 'Invalid window' })
      }
      granularity = '10m'
      cutoffDate = new Date(Date.now() - cutoffHours * 60 * 60 * 1000)
    } else {
      const retentionDays = Settings.instanceStats?.retentionDays || 365
      const cutoffDays =
        window === 'all'
          ? retentionDays
          : Object.hasOwn(DAILY_WINDOWS, window)
            ? DAILY_WINDOWS[window]
            : null
      if (cutoffDays === null) {
        return res.status(400).json({ message: 'Invalid window' })
      }
      granularity = 'day'
      cutoffDate = toUtcMidnight(
        new Date(Date.now() - cutoffDays * 24 * 60 * 60 * 1000)
      )
    }

    const docs = await InstanceStat.find(
      { statKey: metric, granularity, day: { $gte: cutoffDate } },
      { _id: 0, day: 1, values: 1 }
    )
      .sort({ day: 1 })
      .lean()

    // The collection stores raw per-second I/O rates; the Prometheus path
    // scales them to the UI's "per 10 min" units — apply the same scale here
    // so both sources report identical units.
    const scale = (PROMQL[metric] && PROMQL[metric].scale) || 1

    return res.status(200).json({
      metric,
      window,
      granularity,
      source: 'collection',
      points: docs.map(d => ({
        day: d.day.getTime(),
        values: (d.values || []).map(v =>
          v === null || v === undefined
            ? null
            : Math.round(v * scale * 100) / 100),
      })),
    })
  } catch (err) {
    logger.error({ err, metric, window }, 'Failed to fetch instance stats series')
    next(err)
  }
}

/** Latest fast (10-minute) bucket per metric — for the "current values" panel. */
async function current(req, res, next) {
  const baseUrl = Settings.instanceStats?.prometheusUrl

  // Prefer Prometheus instant queries when configured
  if (baseUrl && promJob() !== null) {
    try {
      const values = {}
      let asAt = null
      // run all instant queries in parallel so a down Prometheus costs one
      // timeout (~8 s), not N * timeout
      await Promise.all(
        FAST_METRICS.map(async (metric) => {
          const mapping = PROMQL[metric]
          if (!mapping) return
          const scale = mapping.scale || 1
          const slotValues = await Promise.all(
            mapping.exprs.map(async (rawExpr) => {
              const v = await promQuery(baseUrl, withJob(rawExpr))
              return v === null || Number.isNaN(v)
                ? null
                : Math.round(v * scale * 100) / 100
            })
          )
          values[metric] = slotValues
        })
      )
      asAt = Date.now()
      return res.status(200).json({ asAt, values, source: 'prometheus' })
    } catch (err) {
      logger.warn(
        { err: String(err) },
        'Prometheus current fetch failed, falling back to collection'
      )
    }
  }

  try {
    const values = {}
    let asAt = null
    for (const metric of FAST_METRICS) {
      const doc = await InstanceStat.findOne(
        { statKey: metric, granularity: '10m' },
        { day: 1, values: 1 }
      )
        .sort({ day: -1 })
        .lean()
      const raw = doc ? doc.values : null
      const scale = (PROMQL[metric] && PROMQL[metric].scale) || 1
      values[metric] = raw
        ? raw.map(v =>
            v === null || v === undefined
              ? null
              : Math.round(v * scale * 100) / 100)
        : null
      if (doc && (!asAt || doc.day > asAt)) asAt = doc.day
    }
    return res.status(200).json({ asAt, values, source: 'collection' })
  } catch (err) {
    logger.error({ err }, 'Failed to fetch current instance stats')
    next(err)
  }
}

export default {
  page,
  series,
  current,
}
