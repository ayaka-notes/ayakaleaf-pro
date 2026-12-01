import logger from '@overleaf/logger'
import Settings from '@overleaf/settings'
import mongoose from '../../../../app/src/infrastructure/Mongoose.mjs'
import { InstanceStat } from './models/InstanceStat.mjs'

const WINDOWS = {
  month: 30,
  '6m': 180,
  year: 365,
}

function toUtcMidnight(date) {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  )
}

function computeCutoff(window) {
  const retentionDays = Settings.instanceStats?.retentionDays || 365
  const now = new Date()
  const cutoffDays = window === 'all' ? retentionDays : WINDOWS[window] || 30
  return toUtcMidnight(new Date(now.getTime() - cutoffDays * 24 * 60 * 60 * 1000))
}

async function main() {
  await mongoose.connectionPromise
  const segmentationEnabled = Boolean(
    Settings.instanceStats?.userSegmentation?.enabled
  )

  const statKeys = [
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
    'memory_total',
    'cpu_load',
    'uptime',
    'disk_usage',
    'disk_io',
    'network_io',
    'network_if_top',
  ]

  const EXPECTED_LENGTHS = {
    redis_storage: 2,
    s3_storage: 2,
    file_sizes: 2,
    invitations: 2,
    deleted_volume: 3,
    disk_usage: 3,
    disk_io: 2,
    network_io: 2,
    network_if_top: 2,
  }

  const windowsToCheck = ['month', '6m', 'year', 'all']

  for (const statKey of statKeys) {
    for (const window of windowsToCheck) {
      const cutoff = computeCutoff(window)
      const docs = await InstanceStat.find(
        { statKey, day: { $gte: cutoff } },
        { _id: 0, values: 1 }
      )
        .sort({ day: 1 })
        .limit(10)
        .lean()

      if (docs.length === 0) {
        logger.warn({ statKey, window }, 'No points in window (may be expected initially)')
        continue
      }

      const expectLen =
        EXPECTED_LENGTHS[statKey] ??
        (segmentationEnabled &&
        (statKey === 'active_users' || statKey === 'user_count')
          ? 2
          : 1)
      for (const [i, d] of docs.entries()) {
        const len = d.values?.length || 0
        if (len < expectLen) {
          throw new Error(
            `${statKey} expected ${expectLen}-series values, but got len=${len} (example index ${i}, window=${window})`
          )
        }
      }
    }
  }

  logger.info('Instance stats verification completed')
}

main()
  .then(() => process.exit(0))
  .catch(err => {
    logger.err({ err }, 'Instance stats verification failed')
    process.exit(1)
  })

