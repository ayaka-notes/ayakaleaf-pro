import logger from '@overleaf/logger'
import Settings from '@overleaf/settings'
import mongoose from '../../../../app/src/infrastructure/Mongoose.mjs'
import { InstanceStat } from './models/InstanceStat.mjs'
import RedisWrapper from '../../../../app/src/infrastructure/RedisWrapper.mjs'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readFileSync } from 'node:fs'

const execFileAsync = promisify(execFile)

/** Role string stored inside User.adminRoles (array of strings). */
const GUEST_ADMIN_ROLE = 'guest-user'

/** Mongo filter: user is a guest if their adminRoles list includes this role. */
function guestUserFilter() {
  return { adminRoles: { $in: [GUEST_ADMIN_ROLE] } }
}

function isUserSegmentationEnabled() {
  return Boolean(Settings.instanceStats?.userSegmentation?.enabled)
}

function toUtcMidnight(date) {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  )
}

function parseFirstInt(output) {
  const match = output?.match(/(\d+)/)
  return match ? parseInt(match[1], 10) : 0
}

async function duBytes(path) {
  // Prefer exact du output in bytes. Fall back to 0 on failure.
  try {
    const { stdout } = await execFileAsync('du', ['-b0s', path])
    return parseFirstInt(stdout)
  } catch (err) {
    logger.error({ err, path }, 'Failed to compute du bytes')
    return 0
  }
}

function parseRedisInfoInt(info, key) {
  const re = new RegExp(`${key}:(\\d+)`)
  const match = info?.match(re)
  return match ? parseInt(match[1], 10) : 0
}

async function getRedisMemoryBytes() {
  const rclient = RedisWrapper.client('instance_stats')
  try {
    // In ioredis, `info(section)` returns a string.
    const info_memory = await rclient.info('memory')
    const usedMemory = parseRedisInfoInt(info_memory, 'used_memory')
    const info_aof = await rclient.info('persistence')
    const usedDisk = parseRedisInfoInt(info_aof, 'aof_current_size')

    return { diskBytes: usedDisk, ramBytes: usedMemory }
  } finally {
    try {
      await rclient.disconnect()
    } catch {}
  }
}

// ---------------------------------------------------------------------------
// System metrics (memory, CPU load, uptime, disk, network) from /proc + df
// ---------------------------------------------------------------------------

function readProcIntKb(text, key) {
  const m = text.match(new RegExp(`^${key}:\\s+(\\d+)\\s+kB`, 'm'))
  return m ? parseInt(m[1], 10) * 1024 : 0
}

/** Used system memory in bytes (MemTotal - MemAvailable). */
function usedMemoryBytes() {
  try {
    const text = readFileSync('/proc/meminfo', 'utf8')
    const total = readProcIntKb(text, 'MemTotal')
    const available = readProcIntKb(text, 'MemAvailable')
    return Math.max(0, total - available)
  } catch (err) {
    logger.error({ err }, 'Failed to read /proc/meminfo')
    return 0
  }
}

/** 1-minute load average. */
function cpuLoad() {
  try {
    return parseFloat(readFileSync('/proc/loadavg', 'utf8').split(/\s+/)[0])
  } catch (err) {
    logger.error({ err }, 'Failed to read /proc/loadavg')
    return 0
  }
}

/** Seconds since boot. */
function uptimeSeconds() {
  try {
    return parseFloat(readFileSync('/proc/uptime', 'utf8').split(/\s+/)[0])
  } catch (err) {
    logger.error({ err }, 'Failed to read /proc/uptime')
    return 0
  }
}

/**
 * Per-interface cumulative bytes: Map<iface, [rx, tx]> for all non-loopback
 * interfaces, or null when /proc/net/dev is not readable.
 */
function cumulativeNetworkPerInterface() {
  try {
    const lines = readFileSync('/proc/net/dev', 'utf8')
      .trim()
      .split('\n')
      .slice(2)
    const result = new Map()
    for (const line of lines) {
      const sep = line.indexOf(':')
      if (sep < 0) continue
      const iface = line.slice(0, sep).trim()
      if (iface === 'lo') continue
      const fields = line
        .slice(sep + 1)
        .trim()
        .split(/\s+/)
        .map(Number)
      const rx = Number.isFinite(fields[0]) ? fields[0] : 0
      const tx = Number.isFinite(fields[8]) ? fields[8] : 0
      result.set(iface, [rx, tx])
    }
    return result
  } catch (err) {
    logger.error({ err }, 'Failed to read /proc/net/dev')
    return null
  }
}

/** Used bytes per mount: [usedRoot, usedOverleaf, usedTmp] (or zeros). */
async function diskUsageBytes() {
  try {
    const { stdout } = await execFileAsync('df', ['-B1', '/', '/var/lib/overleaf', '/tmp'])
    const lines = stdout.trim().split('\n').slice(1)
    const used = lines.map(l => {
      // df -B1 output: Filesystem, 1B-blocks, Used, Available, Capacity, Mount
      const f = l.trim().split(/\s+/)
      return Number.isFinite(Number(f[2])) ? Number(f[2]) : 0
    })
    return [used[0] || 0, used[1] || 0, used[2] || 0]
  } catch (err) {
    logger.error({ err }, 'Failed to run df')
    return [0, 0, 0]
  }
}

const SECTOR_SIZE = 512
const DISK_NAME_RE = /^(sd[a-z]+$|vd[a-z]+$|nvme\d+n\d+p?\d*$|dm-\d+$|xvd[a-z]+$|mmcblk\d+$)/

/**
 * Cumulative disk I/O bytes [read, write] summed over whole-disk devices.
 * Returns null when /proc/diskstats is not readable.
 */
function cumulativeDiskIoBytes() {
  try {
    const lines = readFileSync('/proc/diskstats', 'utf8').trim().split('\n')
    let read = 0
    let write = 0
    for (const line of lines) {
      const f = line.trim().split(/\s+/)
      if (f.length < 10) continue
      if (!DISK_NAME_RE.test(f[2])) continue
      read += (Number(f[5]) || 0) * SECTOR_SIZE
      write += (Number(f[9]) || 0) * SECTOR_SIZE
    }
    return [read, write]
  } catch (err) {
    logger.error({ err }, 'Failed to read /proc/diskstats')
    return null
  }
}

// ---------------------------------------------------------------------------
// S3 / filestore file statistics
// ---------------------------------------------------------------------------

/**
 * File-store buckets (user/template files; history blobs excluded).
 * Includes the user-files bucket env even when the settings map omits it.
 * Returns null when nothing is configured.
 */
function fileStoreBuckets() {
  const filestore = Settings.filestore
  if (!filestore?.stores) return null
  const buckets = []
  for (const [key, bucket] of Object.entries(filestore.stores)) {
    if (bucket && key !== 'project_blobs' && key !== 'global_blobs') {
      buckets.push(bucket)
    }
  }
  const userFiles = process.env.OVERLEAF_FILESTORE_USER_FILES_BUCKET_NAME
  if (userFiles && !buckets.includes(userFiles)) buckets.push(userFiles)
  return buckets.length > 0 ? buckets : null
}

/**
 * Per-project totals + large-file counts over the *file* stores
 * (everything that is not project/history blobs).
 * Returns null when no file stores are configured or on failure.
 */
async function collectFilestoreFileStats() {
  const filestore = Settings.filestore
  const fileBuckets = fileStoreBuckets()
  if (!fileBuckets) return null

  const perProject = new Map() // projectId -> bytes
  let midCount = 0 // 10 MB < size <= 100 MB
  let largeCount = 0 // size > 100 MB
  const MB = 1024 * 1024
  const bumpProject = (key, size) => {
    const projectId = key.split('/')[0] || '(root)'
    perProject.set(projectId, (perProject.get(projectId) || 0) + size)
  }
  const bumpSize = size => {
    if (size > 100 * MB) largeCount += 1
    else if (size > 10 * MB) midCount += 1
  }

  try {
    if (filestore.backend === 's3' && filestore.s3) {
      const { S3Client, ListObjectsV2Command } = await import(
        '@aws-sdk/client-s3'
      )
      const client = new S3Client({
        region: filestore.s3.region || 'us-east-1',
        endpoint: filestore.s3.endpoint,
        forcePathStyle: Boolean(filestore.s3.pathStyle),
        credentials: {
          accessKeyId: filestore.s3.key,
          secretAccessKey: filestore.s3.secret,
        },
      })
      for (const bucket of fileBuckets) {
        let token
        for (;;) {
          const res = await client.send(
            new ListObjectsV2Command({
              Bucket: bucket,
              ContinuationToken: token,
            })
          )
          for (const obj of res.Contents ?? []) {
            const size = obj.Size ?? 0
            bumpProject(obj.Key ?? '', size)
            bumpSize(size)
          }
          if (!res.IsTruncated || !res.NextContinuationToken) break
          token = res.NextContinuationToken
        }
      }
    } else {
      // fs backend: walk each store dir once with find
      const stores = Object.values(filestore.stores)
        .filter(
          p =>
            typeof p === 'string' &&
            !/project_blobs|global_blobs|history/.test(p)
        )
      for (const dir of stores) {
        try {
          const { stdout } = await execFileAsync('find', [
            dir,
            '-type',
            'f',
            '-printf',
            '%P\\t%s\\n',
          ])
          for (const line of stdout.trim().split('\n')) {
            if (!line) continue
            const tab = line.indexOf('\t')
            if (tab < 0) continue
            bumpProject(line.slice(0, tab), Number(line.slice(tab + 1)) || 0)
            bumpSize(Number(line.slice(tab + 1)) || 0)
          }
        } catch (err) {
          logger.error({ err, dir }, 'Failed to walk filestore dir')
        }
      }
    }

    const top10 = [...perProject.values()]
      .sort((a, b) => b - a)
      .slice(0, 10)
      .reduce((sum, v) => sum + v, 0)
    return { top10Bytes: top10, midCount, largeCount }
  } catch (err) {
    logger.error({ err }, 'Failed to collect filestore file stats')
    return null
  }
}

// ---------------------------------------------------------------------------
// Collection
// ---------------------------------------------------------------------------

async function upsertStat({ statKey, day, values, generatedAt }) {
  await InstanceStat.updateOne(
    { statKey, day },
    { $set: { values, generatedAt, day } },
    { upsert: true }
  )
}

async function collectForDay({ day }) {
  const now = new Date()
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000)
  const db = mongoose.connection.db
  const segmentationEnabled = isUserSegmentationEnabled()

  const projects = db.collection('projects')
  const users = db.collection('users')
  const docs = db.collection('docs')

  const activeProjects = await projects.countDocuments({
    lastUpdated: { $gte: oneDayAgo },
  })

  let activeUsersValues
  let userCountValues

  if (segmentationEnabled) {
    const guestMatch = guestUserFilter()

    const activeGuestUsers = await users.countDocuments({
      ...guestMatch,
      lastActive: { $gte: oneDayAgo },
    })
    const activeUsersTotal = await users.countDocuments({
      lastActive: { $gte: oneDayAgo },
    })
    const activeStandardUsers = activeUsersTotal - activeGuestUsers

    const guestUsers = await users.countDocuments(guestMatch)
    const totalUsers = await users.countDocuments()
    const standardUsers = totalUsers - guestUsers

    // [standard, guest] — matches chart labels in instance-stats frontend config
    activeUsersValues = [activeStandardUsers, activeGuestUsers]
    userCountValues = [standardUsers, guestUsers]
  } else {
    const activeUsers = await users.countDocuments({
      lastActive: { $gte: oneDayAgo },
    })
    const totalUsers = await users.countDocuments()

    activeUsersValues = [activeUsers]
    userCountValues = [totalUsers]
  }

  const projectCount = await projects.countDocuments()
  const fileCount = await docs.countDocuments()

  // Mongo storage: approximate with dbStats.totalSize (bytes).
  // Note that this will be lower that when doing `du` for the mongo
  // data folder, because that includes journaling files that we can not
  // measure directly from mongo.
  let mongodbStorageBytes = 0
  try {
    const stats = await db.stats()
    mongodbStorageBytes = stats?.totalSize ?? 0
  } catch (err) {
    logger.error({ err }, 'Failed to query Mongo dbStats')
  }

  const overleafStorageBytes = await duBytes('/var/lib/overleaf')
  const { diskBytes: redisDiskBytes, ramBytes: redisRamBytes } =
    await getRedisMemoryBytes()

  const generatedAt = new Date()

  await upsertStat({ statKey: 'active_projects', day, values: [activeProjects], generatedAt })
  await upsertStat({ statKey: 'active_users', day, values: activeUsersValues, generatedAt })
  await upsertStat({ statKey: 'user_count', day, values: userCountValues, generatedAt })
  await upsertStat({ statKey: 'project_count', day, values: [projectCount], generatedAt })
  await upsertStat({ statKey: 'file_count', day, values: [fileCount], generatedAt })
  await upsertStat({ statKey: 'mongodb_storage', day, values: [mongodbStorageBytes], generatedAt })
  await upsertStat({ statKey: 'overleaf_storage', day, values: [overleafStorageBytes], generatedAt })
  await upsertStat({ statKey: 'redis_storage', day, values: [redisDiskBytes, redisRamBytes], generatedAt })

  // ---- Project tab: dormancy + deleted volume -----------------------------

  const dormantCutoff = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000)
  const dormantProjects = await projects.countDocuments({
    lastUpdated: { $lt: dormantCutoff },
  })
  await upsertStat({ statKey: 'dormant_projects', day, values: [dormantProjects], generatedAt })

  const [trashedProjects, deletedProjects, deletedUsers] = await Promise.all([
    projects.countDocuments({ trashed: { $ne: [] } }),
    db.collection('deletedProjects').countDocuments({}),
    db.collection('deletedUsers').countDocuments({}),
  ])
  await upsertStat({
    statKey: 'deleted_volume',
    day,
    values: [trashedProjects, deletedProjects, deletedUsers],
    generatedAt,
  })

  // ---- Storage tab: filestore file stats (S3 or fs) ------------------------

  const fileStats = await collectFilestoreFileStats()
  const filestore = Settings.filestore
  if (fileStats || (filestore?.backend === 's3' && filestore?.s3)) {
    if (fileStats) {
      await upsertStat({
        statKey: 'top10_projects',
        day,
        values: [fileStats.top10Bytes],
        generatedAt,
      })
      await upsertStat({
        statKey: 'file_sizes',
        day,
        values: [fileStats.midCount, fileStats.largeCount],
        generatedAt,
      })
    }
    if (filestore?.backend === 's3' && filestore?.s3) {
      let filesBytes = 0
      let historyBytes = 0
      try {
        const { S3Client, ListObjectsV2Command } = await import(
          '@aws-sdk/client-s3'
        )
        const client = new S3Client({
          region: filestore.s3.region || 'us-east-1',
          endpoint: filestore.s3.endpoint,
          forcePathStyle: Boolean(filestore.s3.pathStyle),
          credentials: {
            accessKeyId: filestore.s3.key,
            secretAccessKey: filestore.s3.secret,
          },
        })
        const allBuckets = new Set(
          Object.values(filestore.stores ?? {}).filter(Boolean)
        )
        const userFiles =
          process.env.OVERLEAF_FILESTORE_USER_FILES_BUCKET_NAME
        if (userFiles) allBuckets.add(userFiles)
        for (const [storeKey, bucket] of Object.entries(
          filestore.stores ?? {}
        )) {
          if (!bucket) continue
          let total = 0
          let token
          for (;;) {
            const res = await client.send(
              new ListObjectsV2Command({
                Bucket: bucket,
                ContinuationToken: token,
              })
            )
            for (const obj of res.Contents ?? []) total += obj.Size ?? 0
            if (!res.IsTruncated || !res.NextContinuationToken) break
            token = res.NextContinuationToken
          }
          if (storeKey === 'project_blobs' || storeKey === 'global_blobs') {
            historyBytes += total
          } else {
            filesBytes += total
          }
        }
        if (userFiles && !Object.values(filestore.stores ?? {}).includes(userFiles)) {
          let total = 0
          let token
          for (;;) {
            const res = await client.send(
              new ListObjectsV2Command({
                Bucket: userFiles,
                ContinuationToken: token,
              })
            )
            for (const obj of res.Contents ?? []) total += obj.Size ?? 0
            if (!res.IsTruncated || !res.NextContinuationToken) break
            token = res.NextContinuationToken
          }
          filesBytes += total
        }
      } catch (err) {
        logger.error({ err }, 'Failed to measure S3 bucket sizes')
      }
      await upsertStat({
        statKey: 's3_storage',
        day,
        values: [filesBytes, historyBytes],
        generatedAt,
      })
    }
  }

  // ---- System tab ----------------------------------------------------------

  await upsertStat({
    statKey: 'system_memory',
    day,
    values: [usedMemoryBytes()],
    generatedAt,
  })
  await upsertStat({
    statKey: 'cpu_load',
    day,
    values: [cpuLoad()],
    generatedAt,
  })
  await upsertStat({
    statKey: 'uptime',
    day,
    values: [uptimeSeconds()],
    generatedAt,
  })
  await upsertStat({
    statKey: 'disk_usage',
    day,
    values: await diskUsageBytes(),
    generatedAt,
  })

  // Network: /proc/net/dev counters are cumulative, so store cumulative
  // counters under private statKeys and publish the day-over-day delta.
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

    const prev = await InstanceStat.findOne({ statKey: 'network_counters' })
      .sort({ day: -1 })
      .lean()
    let netIn = 0
    let netOut = 0
    if (Array.isArray(prev?.values) && prev.values.length === 2) {
      netIn = Math.max(0, rxTotal - (prev.values[0] || 0))
      netOut = Math.max(0, txTotal - (prev.values[1] || 0))
    }
    await upsertStat({
      statKey: 'network_counters',
      day,
      values: [rxTotal, txTotal],
      generatedAt,
    })
    await upsertStat({
      statKey: 'network_io',
      day,
      values: [netIn, netOut],
      generatedAt,
    })

    // Top interface by received bytes
    if (topIface) {
      const ifPrev = await InstanceStat.findOne({
        statKey: `netif_counters:${topIface}`,
      })
        .sort({ day: -1 })
        .lean()
      const [ifRx, ifTx] = perIface.get(topIface)
      let ifIn = 0
      let ifOut = 0
      if (Array.isArray(ifPrev?.values) && ifPrev.values.length === 2) {
        ifIn = Math.max(0, ifRx - (ifPrev.values[0] || 0))
        ifOut = Math.max(0, ifTx - (ifPrev.values[1] || 0))
      }
      await upsertStat({
        statKey: `netif_counters:${topIface}`,
        day,
        values: [ifRx, ifTx],
        generatedAt,
      })
      await upsertStat({
        statKey: 'network_if_top',
        day,
        values: [ifIn, ifOut],
        generatedAt,
      })
    }
  }

  // Disk I/O: cumulative counters under a private statKey, delta published.
  const diskCounters = cumulativeDiskIoBytes()
  if (diskCounters) {
    const diskPrev = await InstanceStat.findOne({ statKey: 'disk_counters' })
      .sort({ day: -1 })
      .lean()
    let diskRead = 0
    let diskWrite = 0
    if (
      Array.isArray(diskPrev?.values) &&
      diskPrev.values.length === 2
    ) {
      diskRead = Math.max(0, diskCounters[0] - (diskPrev.values[0] || 0))
      diskWrite = Math.max(0, diskCounters[1] - (diskPrev.values[1] || 0))
    }
    await upsertStat({
      statKey: 'disk_counters',
      day,
      values: diskCounters,
      generatedAt,
    })
    await upsertStat({
      statKey: 'disk_io',
      day,
      values: [diskRead, diskWrite],
      generatedAt,
    })
  }
}

async function main() {
  if (!Settings.instanceStats?.enabled) {
    logger.info({ enabled: false }, 'Instance stats collection disabled')
    return
  }

  await mongoose.connectionPromise

  const now = new Date()
  const day = toUtcMidnight(now)

  logger.info({ day }, 'Collecting instance statistics')
  await collectForDay({ day })
  logger.info({ day }, 'Collected instance statistics')
}

main()
  .then(() => process.exit(0))
  .catch(err => {
    logger.err({ err }, 'Failed collecting instance statistics')
    process.exit(1)
  })
