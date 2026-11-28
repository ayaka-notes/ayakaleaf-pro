import logger from '@overleaf/logger'
import Settings from '@overleaf/settings'
import mongoose from '../../../../app/src/infrastructure/Mongoose.mjs'
import { InstanceStat } from './models/InstanceStat.mjs'

const SEGMENTED_STAT_DEFS = {
  active_projects: { base: [30], noise: [12], min: [0] },
  active_users: { base: [120, 80], noise: [25, 20], min: [0, 0] }, // [standard, guest]
  user_count: { base: [900, 500], noise: [8, 6], min: [0, 0] }, // [standard, guest]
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
  system_memory: { base: [1.2e10], noise: [5e8], min: [0] }, // bytes
  cpu_load: { base: [2.2], noise: [0.8], min: [0] },
  uptime: { base: [2.1e7], noise: [1e6], min: [0] }, // seconds
  disk_usage: { base: [3.2e10, 2.9e10, 6e8], noise: [1e8, 5e7, 1e7], min: [0, 0, 0] }, // bytes
  disk_io: { base: [4.2e9, 6.1e9], noise: [2e8, 3e8], min: [0, 0] }, // bytes/day
  network_io: { base: [8.2e9, 3.1e9], noise: [4e8, 1.5e8], min: [0, 0] }, // bytes/day
  network_if_top: { base: [7.6e9, 2.9e9], noise: [4e8, 1.5e8], min: [0, 0] }, // bytes/day
}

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
  // Default is true so we remove old seeded/real docs unless explicitly disabled.
  const clear = process.env.INSTANCE_STATS_SEED_CLEAR !== 'false'
  const now = new Date()
  const statDefs = getStatDefsForCurrentSegmentation()

  if (clear) {
    logger.info('Clearing existing instanceStats collection before seeding')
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
  logger.info('Seed completed')
}

main()
  .then(() => process.exit(0))
  .catch(err => {
    logger.err({ err }, 'Failed to seed instance statistics')
    process.exit(1)
  })

