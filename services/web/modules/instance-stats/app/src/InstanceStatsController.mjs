import Path from 'node:path'
import { fileURLToPath } from 'node:url'
import logger from '@overleaf/logger'
import Settings from '@overleaf/settings'

import { InstanceStat } from './models/InstanceStat.mjs'

const __dirname = Path.dirname(fileURLToPath(import.meta.url))

const STAT_KEYS = [
  'active_projects',
  'active_users',
  'user_count',
  'project_count',
  'file_count',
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
  'cpu_load',
  'uptime',
  'disk_usage',
  'disk_io',
  'network_io',
  'network_if_top',
]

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

async function series(req, res, next) {
  const metric = req.query.metric
  const window = req.query.window || 'month'

  try {
    if (typeof metric !== 'string' || !STAT_KEYS.includes(metric)) {
      return res.status(400).json({ message: 'Invalid metric' })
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

    return res.status(200).json({
      metric,
      window,
      granularity,
      points: docs.map(d => ({
        day: d.day.getTime(),
        values: d.values,
      })),
    })
  } catch (err) {
    logger.error({ err, metric, window }, 'Failed to fetch instance stats series')
    next(err)
  }
}

/** Latest fast (10-minute) bucket per metric — for the "current values" panel. */
async function current(req, res, next) {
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
      values[metric] = doc ? doc.values : null
      if (doc && (!asAt || doc.day > asAt)) asAt = doc.day
    }
    return res.status(200).json({ asAt, values })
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
