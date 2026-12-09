/**
 * Fast (10-minute) collector for the System tab.
 *
 * Based on `systeminformation`: memory, CPU load, uptime, disk usage,
 * disk I/O rate, network I/O rate (per-second rates sampled over 2 s and
 * scaled to the 10-minute bucket).
 *
 * Old buckets are pruned (INSTANCE_STATS_FAST_RETENTION_DAYS, default 14).
 */
import logger from '@overleaf/logger'
import Settings from '@overleaf/settings'
import mongoose from '../../../../app/src/infrastructure/Mongoose.mjs'
import { InstanceStat } from './models/InstanceStat.mjs'
import { getSystemSnapshot } from './systemMetrics.mjs'

const GRANULARITY = '10m'
const STEP_MS = 10 * 60 * 1000

function alignBucket(date) {
  return new Date(Math.floor(date.getTime() / STEP_MS) * STEP_MS)
}

async function upsert({ statKey, bucket, values }) {
  await InstanceStat.updateOne(
    { statKey, granularity: GRANULARITY, day: bucket },
    { $set: { values, generatedAt: new Date(), day: bucket, granularity: GRANULARITY } },
    { upsert: true }
  )
}

async function main() {
  if (!Settings.instanceStats?.enabled) {
    logger.info({ enabled: false }, 'Fast instance stats collection disabled')
    return
  }

  await mongoose.connectionPromise

  const bucket = alignBucket(new Date())
  const retentionDays =
    Settings.instanceStats?.fastRetentionDays || 14
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000)

  logger.info({ bucket }, 'Collecting fast instance statistics')

  // prune old fast buckets
  const staleKeys = await InstanceStat.distinct('statKey', {
    granularity: GRANULARITY,
    day: { $lt: cutoff },
  })
  if (staleKeys.length > 0) {
    await InstanceStat.deleteMany({
      granularity: GRANULARITY,
      day: { $lt: cutoff },
      statKey: { $in: staleKeys },
    })
  }

  const snap = await getSystemSnapshot()

  await upsert({ statKey: 'system_memory', bucket, values: [snap.memoryBytes] })
  if (snap.memoryTotalBytes) {
    await upsert({ statKey: 'memory_total', bucket, values: [snap.memoryTotalBytes] })
  }
  await upsert({ statKey: 'cpu_load', bucket, values: [snap.cpuLoad] })
  await upsert({ statKey: 'uptime', bucket, values: [snap.uptimeSeconds] })
  await upsert({ statKey: 'disk_usage', bucket, values: snap.diskUsageBytes })

  const [diskRead, diskWrite] = snap.diskIoPerSec
  await upsert({ statKey: 'disk_io', bucket, values: [diskRead, diskWrite] })

  const [netIn, netOut] = snap.netTotalPerSec
  await upsert({ statKey: 'network_io', bucket, values: [netIn, netOut] })

  if (snap.topNetIface && snap.netIfRates.has(snap.topNetIface)) {
    const [ifRx, ifTx] = snap.netIfRates.get(snap.topNetIface)
    await upsert({ statKey: 'network_if_top', bucket, values: [ifRx, ifTx] })
  }

  logger.info({ bucket }, 'Collected fast instance statistics')
}

main()
  .then(() => process.exit(0))
  .catch(err => {
    logger.err({ err }, 'Failed collecting fast instance statistics')
    process.exit(1)
  })
