/**
 * Fast (10-minute) collector for the System tab:
 * memory, CPU load, uptime, disk usage, disk I/O, network I/O.
 *
 * Counters from /proc are cumulative, so the delta since the previous
 * bucket is published; first bucket after boot/restart reports 0.
 *
 * Old buckets are pruned (INSTANCE_STATS_FAST_RETENTION_DAYS, default 14).
 */
import logger from '@overleaf/logger'
import Settings from '@overleaf/settings'
import mongoose from '../../../../app/src/infrastructure/Mongoose.mjs'
import { InstanceStat } from './models/InstanceStat.mjs'
import {
  usedMemoryBytes,
  cpuLoad,
  uptimeSeconds,
  cumulativeNetworkPerInterface,
  cumulativeDiskIoBytes,
  diskUsageBytes,
} from './systemMetrics.mjs'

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

async function deltaFor(counterKey, bucket, current) {
  const prev = await InstanceStat.findOne({
    statKey: counterKey,
    granularity: GRANULARITY,
    day: { $lt: bucket },
  })
    .sort({ day: -1 })
    .lean()
  let d0 = 0
  let d1 = 0
  if (Array.isArray(prev?.values) && prev.values.length === 2) {
    d0 = Math.max(0, current[0] - (prev.values[0] || 0))
    d1 = Math.max(0, current[1] - (prev.values[1] || 0))
  }
  await upsert({ statKey: counterKey, bucket, values: current })
  return [d0, d1]
}

async function main() {
  if (!Settings.instanceStats?.enabled) {
    logger.info({ enabled: false }, 'Fast instance stats collection disabled')
    return
  }

  await mongoose.connectionPromise

  const bucket = alignBucket(new Date())
  const retentionDays =
    Settings.instanceStats?.fastRetentionDays ||
    parseInt(process.env.INSTANCE_STATS_FAST_RETENTION_DAYS, 10) ||
    14
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000)

  logger.info({ bucket }, 'Collecting fast instance statistics')

  // prune old fast buckets (incl. per-interface counters with a suffix)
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

  await upsert({ statKey: 'system_memory', bucket, values: [usedMemoryBytes()] })
  await upsert({ statKey: 'cpu_load', bucket, values: [cpuLoad()] })
  await upsert({ statKey: 'uptime', bucket, values: [uptimeSeconds()] })
  await upsert({ statKey: 'disk_usage', bucket, values: await diskUsageBytes() })

  const perIface = cumulativeNetworkPerInterface()
  if (perIface) {
    let rxTotal = 0
    let txTotal = 0
    let topIface = null
    let topRx = -1
    for (const [iface, [rx, tx]] of perIface) {
      rxTotal += rx
      txTotal += tx
      if (rx > topRx) {
        topRx = rx
        topIface = iface
      }
    }
    const [netIn, netOut] = await deltaFor('network_counters', bucket, [rxTotal, txTotal])
    await upsert({ statKey: 'network_io', bucket, values: [netIn, netOut] })

    if (topIface) {
      const [ifRx, ifTx] = perIface.get(topIface)
      const [ifIn, ifOut] = await deltaFor(
        `netif_counters:${topIface}`,
        bucket,
        [ifRx, ifTx]
      )
      await upsert({ statKey: 'network_if_top', bucket, values: [ifIn, ifOut] })
    }
  }

  const diskCounters = cumulativeDiskIoBytes()
  if (diskCounters) {
    const [diskRead, diskWrite] = await deltaFor('disk_counters', bucket, diskCounters)
    await upsert({ statKey: 'disk_io', bucket, values: [diskRead, diskWrite] })
  }

  logger.info({ bucket }, 'Collected fast instance statistics')
}

main()
  .then(() => process.exit(0))
  .catch(err => {
    logger.err({ err }, 'Failed collecting fast instance statistics')
    process.exit(1)
  })
