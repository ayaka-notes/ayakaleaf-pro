import logger from '@overleaf/logger'
import Settings from '@overleaf/settings'
import mongoose from '../../../../app/src/infrastructure/Mongoose.mjs'
import { InstanceStat } from './models/InstanceStat.mjs'

const SEGMENTED_STAT_DEFS = {
  active_projects: { base: [30], noise: [12], min: [0] },
  active_users: { base: [120, 80], noise: [25, 20], min: [0, 0] }, // [standard, guest]
  user_count: { base: [900, 500], noise: [8, 6], min: [0, 0] }, // [standard, guest]
  invitations: { base: [6, 4], noise: [3, 2], min: [0, 0] }, // [users, projects]
  project_count: { base: [1600], noise: [6], min: [0] },
  file_count: { base: [12000], noise: [80], min: [0] },
  dormant_projects: { base: [300], noise: [12], min: [0] },
  deleted_volume: { base: [45, 28, 12], noise: [5, 3, 2], min: [0, 0, 0] },
  mongodb_storage: { base: [9.5e9], noise: [4.5e7], min: [0] }, // bytes
  overleaf_storage: { base: [2.8e10], noise: [8.0e7], min: [0] }, // bytes
  redis_storage: { base: [4.2e8, 1.9e8], noise: [1.2e7, 7e6], min: [0, 0] }, // bytes
  s3_storage: { base: [3.1e10, 8.5e9], noise: [1e8, 3e7], min: [0, 0] }, // bytes
  top10_projects: { base: [5.2e9], noise: [2e7], min: [0] }, // bytes
  file_sizes: { base: [38, 7], noise: [4, 2], min: [0, 0] }, // file counts
}

// 10-minute (System tab) metrics, per 10-minute bucket
const FAST_STAT_DEFS = {
  system_memory: { base: [1.2e10], noise: [5e8], min: [0] }, // bytes
  memory_total: { base: [1.6e10], noise: [0], min: [0] }, // bytes
  cpu_load: { base: [2.2], noise: [0.8], min: [0] },
  uptime: { base: [2.1e7], noise: [0.5e6], min: [0] }, // seconds
  disk_usage: { base: [3.2e10, 2.9e10, 6e8], noise: [1e8, 5e7, 1e7], min: [0, 0, 0] }, // bytes
  disk_io: { base: [7e7, 1.1e8], noise: [3e7, 5e7], min: [0, 0] }, // bytes / 10 min
  network_io: { base: [1.5e8, 6e7], noise: [8e7, 3e7], min: [0, 0] }, // bytes / 10 min
  network_if_top: { base: [1.4e8, 5.5e7], noise: [8e7, 3e7], min: [0, 0] }, // bytes / 10 min
}
const FAST_STEP_MS = 10 * 60 * 1000
const FAST_SEED_HOURS = 48 // 288 buckets

function toUtcMidnight(date) {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  )
}

function randomInRange(min, max) {
  return Math.random() * (max - min) + min
}

function generateValues(def, dayOffset) {
  const season = Math.sin(dayOffset / 14) // gentle periodicity
  return def.base.map((base, i) => {
    const trend = base * (dayOffset * 0.0015)
    const jitter = randomInRange(-def.noise[i], def.noise[i])
    const seasonal = season * def.noise[i] * 0.6
    const value = Math.max(def.min[i], base + trend + jitter + seasonal)
    // Keep sub-unit values (e.g. CPU load) readable
    return base >= 100 ? Math.round(value) : Math.round(value * 100) / 100
  })
}

function getStatDefsForCurrentSegmentation() {
  const segmentation = Settings.instanceStats?.userSegmentation
  const segmentationEnabled = Boolean(segmentation?.enabled)

  if (segmentationEnabled) {
    return SEGMENTED_STAT_DEFS
  }

  return {
    ...SEGMENTED_STAT_DEFS,
    active_users: { base: [200], noise: [35], min: [0] },
    user_count: { base: [1400], noise: [10], min: [0] },
  }
}

async function main() {
  await mongoose.connectionPromise

  const days = Math.max(parseInt(process.env.INSTANCE_STATS_SEED_DAYS || '400', 10), 1)
  // Clearing wipes the WHOLE collection (real + seeded history), so it is OFF
  // by default and must be explicitly opted into.
  const clear = process.env.INSTANCE_STATS_SEED_CLEAR === 'true'
  const now = new Date()
  const statDefs = getStatDefsForCurrentSegmentation()

  if (clear) {
    logger.warn('Clearing existing instanceStats collection before seeding')
    await InstanceStat.deleteMany({})
  }

  const ops = []
  for (let d = days - 1; d >= 0; d--) {
    const day = toUtcMidnight(new Date(now.getTime() - d * 24 * 60 * 60 * 1000))
    for (const [statKey, def] of Object.entries(statDefs)) {
      ops.push({
        updateOne: {
          filter: { statKey, day },
          update: {
            $set: {
              values: generateValues(def, days - d),
              generatedAt: new Date(),
            },
          },
          upsert: true,
        },
      })
    }
  }

  logger.info({ days, docs: ops.length }, 'Seeding fake instance statistics')
  await InstanceStat.bulkWrite(ops, { ordered: false })

  // ---- 10-minute system metrics (last FAST_SEED_HOURS hours) --------------
  const nowMs = Date.now()
  const buckets = Math.floor((FAST_SEED_HOURS * 60 * 60 * 1000) / FAST_STEP_MS)
  const fastOps = []
  for (let b = buckets - 1; b >= 0; b--) {
    const ts = Math.floor((nowMs - b * FAST_STEP_MS) / FAST_STEP_MS) * FAST_STEP_MS
    const day = new Date(ts)
    const dayOffset = buckets - b
    for (const [statKey, def] of Object.entries(FAST_STAT_DEFS)) {
      fastOps.push({
        updateOne: {
          filter: { statKey, granularity: '10m', day },
          update: {
            $set: {
              values: generateValues(def, dayOffset / 6), // smoother over hours
              generatedAt: new Date(),
              granularity: '10m',
            },
          },
          upsert: true,
        },
      })
    }
  }
  logger.info({ buckets, docs: fastOps.length }, 'Seeding fast instance statistics')
  await InstanceStat.bulkWrite(fastOps, { ordered: false })

  logger.info('Seed completed')
}

main()
  .then(() => process.exit(0))
  .catch(err => {
    logger.err({ err }, 'Failed to seed instance statistics')
    process.exit(1)
  })

