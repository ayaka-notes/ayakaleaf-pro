import logger from '@overleaf/logger'
import Settings from '@overleaf/settings'
import mongoose from '../../../../app/src/infrastructure/Mongoose.mjs'
import { InstanceStat } from './models/InstanceStat.mjs'
import RedisWrapper from '../../../../app/src/infrastructure/RedisWrapper.mjs'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

const DAY_MS = 24 * 60 * 60 * 1000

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
  try {
    // timeout: a wedged filesystem must not hang the daily collector forever
    const { stdout } = await execFileAsync('du', ['-b0s', path], { timeout: 60_000 })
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
// S3 file statistics (incl. history reconstruction from LastModified)
// ---------------------------------------------------------------------------

function fileStoreBuckets() {
  const filestore = Settings.filestore
  if (!filestore?.stores) return null
  const buckets = []
  for (const [key, bucket] of Object.entries(filestore.stores)) {
    if (bucket) buckets.push(bucket)
  }
  const userFiles = process.env.OVERLEAF_FILESTORE_USER_FILES_BUCKET_NAME
  if (userFiles && !buckets.includes(userFiles)) buckets.push(userFiles)
  return buckets.length > 0 ? buckets : null
}

/**
 * List all configured buckets once; return per-object entries:
 * [{ key, size, lm (ms), history (bool) }] or null.
 */
async function listS3Objects() {
  const filestore = Settings.filestore
  if (filestore?.backend !== 's3' || !filestore?.s3) return null
  const buckets = fileStoreBuckets()
  if (!buckets) return null
  const { S3Client, ListObjectsV2Command } = await import('@aws-sdk/client-s3')
  const client = new S3Client({
    region: filestore.s3.region || 'us-east-1',
    endpoint: filestore.s3.endpoint,
    forcePathStyle: Boolean(filestore.s3.pathStyle),
    credentials: {
      accessKeyId: filestore.s3.key,
      secretAccessKey: filestore.s3.secret,
    },
  })
  const entries = []
  for (const bucket of buckets) {
    let token
    for (;;) {
      const res = await client.send(
        new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token })
      )
      for (const obj of res.Contents ?? []) {
        entries.push({
          key: obj.Key ?? '',
          size: obj.Size ?? 0,
          lm: obj.LastModified ? new Date(obj.LastModified).getTime() : 0,
          history: /blob|chunk/.test(bucket) || /blob|chunk/.test(obj.Key ?? ''),
        })
      }
      if (!res.IsTruncated || !res.NextContinuationToken) break
      token = res.NextContinuationToken
    }
  }
  return entries
}

/**
 * Cumulative series over day ends from (time, amount) pairs.
 * returns values[i] = sum(amount) where time <= dayEnds[i]
 */
function cumulativeSeries(pairs, dayEnds) {
  const sorted = pairs.filter(p => p[0] > 0).sort((a, b) => a[0] - b[0])
  const times = sorted.map(p => p[0])
  const prefix = []
  let sum = 0
  for (const [, amount] of sorted) {
    sum += amount
    prefix.push(sum)
  }
  // count of entries with time <= end
  const countAt = end => {
    let lo = 0
    let hi = times.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (times[mid] <= end) lo = mid + 1
      else hi = mid
    }
    return lo
  }
  return dayEnds.map(end => (countAt(end) > 0 ? prefix[countAt(end) - 1] : 0))
}

async function collectS3StorageAndHistory({ day, generatedAt }) {
  // The full bucket listing is the expensive part. The collector runs hourly
  // to keep the day's counts fresh; re-listing every hour would multiply the
  // S3/API load for no benefit. If this day's S3-derived stats already exist,
  // skip the listing (idempotent; first run of the day still collects).
  const dayStats = await InstanceStat.find(
    { statKey: { $in: ['s3_storage', 'top10_projects', 'file_sizes'] }, day },
    { statKey: 1 }
  ).lean()
  if (dayStats.length === 3) {
    logger.debug({ day }, 'S3 stats already collected for this day — skipping bucket listing')
    return
  }
  let entries
  try {
    entries = await listS3Objects()
  } catch (err) {
    logger.error({ err }, 'Failed to list S3 objects')
    return
  }
  if (!entries || entries.length === 0) {
    // still record zero buckets when S3 is configured
    await upsertStat({
      statKey: 's3_storage',
      day,
      values: [0, 0],
      generatedAt,
    })
    return
  }

  const MB = 1024 * 1024
  const isMid = size => size > 10 * MB && size <= 100 * MB
  const isLarge = size => size > 100 * MB

  // ---- today's values -------------------------------------------------------
  let filesBytes = 0
  let historyBytes = 0
  const perProject = new Map() // project -> [lm, size] pairs
  let midCount = 0
  let largeCount = 0
  const midPairs = []
  const largePairs = []
  for (const e of entries) {
    if (e.history) historyBytes += e.size
    else filesBytes += e.size
    const projectId = e.key.split('/')[0] || '(root)'
    const pairs = perProject.get(projectId) || []
    pairs.push([e.lm, e.size])
    perProject.set(projectId, pairs)
    if (isMid(e.size)) {
      midCount += 1
      midPairs.push([e.lm, 1])
    } else if (isLarge(e.size)) {
      largeCount += 1
      largePairs.push([e.lm, 1])
    }
  }
  const top10Today = [...perProject.values()]
    .map(pairs => pairs.reduce((s, [, size]) => s + size, 0))
    .sort((a, b) => b - a)
    .slice(0, 10)
    .reduce((s, v) => s + v, 0)

  await upsertStat({ statKey: 's3_storage', day, values: [filesBytes, historyBytes], generatedAt })
  await upsertStat({ statKey: 'top10_projects', day, values: [top10Today], generatedAt })
  await upsertStat({ statKey: 'file_sizes', day, values: [midCount, largeCount], generatedAt })

  // ---- history reconstruction from LastModified -----------------------------
  const retentionDays = Settings.instanceStats?.retentionDays || 365
  const days = Math.min(
    Math.max(
      parseInt(process.env.INSTANCE_STATS_S3_HISTORY_DAYS, 10) || retentionDays,
      1
    ),
    730
  )
  const todayStart = toUtcMidnight(new Date())
  const dayStarts = []
  for (let d = days; d >= 1; d--) {
    dayStarts.push(new Date(todayStart.getTime() - d * DAY_MS))
  }
  const dayEnds = dayStarts.map(s => new Date(s.getTime() + DAY_MS))

  const filesPairs = entries.filter(e => !e.history).map(e => [e.lm, e.size])
  const historyPairs = entries.filter(e => e.history).map(e => [e.lm, e.size])
  const s3Series = [
    cumulativeSeries(filesPairs, dayEnds),
    cumulativeSeries(historyPairs, dayEnds),
  ]

  // per-project cumulative values at each day end -> top-10 sum
  const projectSeries = [...perProject.entries()].map(([proj, pairs]) => ({
    proj,
    times: pairs.map(p => p[0]).sort((a, b) => a - b),
    prefix: (() => {
      const s = [...pairs].sort((a, b) => a[0] - b[0])
      const out = []
      let acc = 0
      for (const [, size] of s) {
        acc += size
        out.push(acc)
      }
      return out
    })(),
  }))
  const valueAt = (projEntry, end) => {
    const { times, prefix } = projEntry
    let lo = 0
    let hi = times.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (times[mid] <= end) lo = mid + 1
      else hi = mid
    }
    return lo > 0 ? prefix[lo - 1] : 0
  }
  const top10Series = dayEnds.map(end =>
    projectSeries
      .map(p => valueAt(p, end))
      .sort((a, b) => b - a)
      .slice(0, 10)
      .reduce((s, v) => s + v, 0)
  )

  const midSeries = cumulativeSeries(midPairs, dayEnds)
  const largeSeries = cumulativeSeries(largePairs, dayEnds)

  // ---- write history (skip days that already have data) ----------------------
  const existing = new Set(
    (
      await InstanceStat.find(
        {
          granularity: 'day',
          day: { $in: dayStarts },
          statKey: { $in: ['s3_storage', 'top10_projects', 'file_sizes'] },
        },
        { statKey: 1, day: 1 }
      ).lean()
    ).map(d => `${d.statKey}:${d.day.getTime()}`)
  )
  const ops = []
  dayStarts.forEach((start, i) => {
    const push = (statKey, values) => {
      if (existing.has(`${statKey}:${start.getTime()}`)) return
      ops.push({
        updateOne: {
          filter: { statKey, granularity: 'day', day: start },
          update: { $set: { values, generatedAt: new Date() } },
          upsert: true,
        },
      })
    }
    push('s3_storage', [s3Series[0][i], s3Series[1][i]])
    push('top10_projects', [top10Series[i]])
    push('file_sizes', [midSeries[i], largeSeries[i]])
  })
  if (ops.length > 0) {
    await InstanceStat.bulkWrite(ops, { ordered: false })
    logger.info({ days: dayStarts.length }, 'Backfilled S3 storage history')
  }
}

// ---------------------------------------------------------------------------
// Collection
// ---------------------------------------------------------------------------

async function upsertStat({ statKey, day, values, generatedAt, granularity = 'day' }) {
  await InstanceStat.updateOne(
    { statKey, granularity, day },
    { $set: { values, generatedAt, day, granularity } },
    { upsert: true }
  )
}

async function collectForDay({ day }) {
  const now = new Date()
  const oneDayAgo = new Date(now.getTime() - DAY_MS)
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
    activeUsersValues = [activeStandardUsers, activeGuestUsers]
    userCountValues = [standardUsers, guestUsers]
  } else {
    const activeUsers = await users.countDocuments({ lastActive: { $gte: oneDayAgo } })
    const totalUsers = await users.countDocuments()
    activeUsersValues = [activeUsers]
    userCountValues = [totalUsers]
  }

  const projectCount = await projects.countDocuments()
  const fileCount = await docs.countDocuments()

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

  const dormantCutoff = new Date(now.getTime() - 180 * DAY_MS)
  const dormantProjects = await projects.countDocuments({
    lastUpdated: { $lt: dormantCutoff },
  })

  const [trashedProjects, deletedProjects, deletedUsers] = await Promise.all([
    projects.countDocuments({ trashed: { $ne: [] } }),
    db.collection('deletedProjects').countDocuments({}),
    db.collection('deletedUsers').countDocuments({}),
  ])

  const generatedAt = new Date()

  await upsertStat({ statKey: 'active_projects', day, values: [activeProjects], generatedAt })
  await upsertStat({ statKey: 'active_users', day, values: activeUsersValues, generatedAt })
  await upsertStat({ statKey: 'user_count', day, values: userCountValues, generatedAt })
  await upsertStat({ statKey: 'project_count', day, values: [projectCount], generatedAt })
  await upsertStat({ statKey: 'file_count', day, values: [fileCount], generatedAt })
  await upsertStat({ statKey: 'dormant_projects', day, values: [dormantProjects], generatedAt })

  // pending invitations (user + project)
  const userInvites =
    (await db.collection('invitations').countDocuments().catch(() => 0)) +
    (await db.collection('teamInvites').countDocuments().catch(() => 0))
  const projectInvites = await db
    .collection('projectInvites')
    .countDocuments()
    .catch(() => 0)
  await upsertStat(
    { statKey: 'invitations', day, values: [userInvites, projectInvites], generatedAt },
  )
  await upsertStat({ statKey: 'deleted_volume', day, values: [trashedProjects, deletedProjects, deletedUsers], generatedAt })
  await upsertStat({ statKey: 'mongodb_storage', day, values: [mongodbStorageBytes], generatedAt })
  await upsertStat({ statKey: 'overleaf_storage', day, values: [overleafStorageBytes], generatedAt })
  await upsertStat({ statKey: 'redis_storage', day, values: [redisDiskBytes, redisRamBytes], generatedAt })

  // S3/file stats + history reconstruction (no-op when no S3 configured)
  await collectS3StorageAndHistory({ day, generatedAt })
}

async function main() {
  if (!Settings.instanceStats?.enabled) {
    logger.info({ enabled: false }, 'Instance stats collection disabled')
    return
  }

  await mongoose.connectionPromise

  // prune old daily docs (retention), scoped by statKey like the fast pruner
  const retentionDays = Settings.instanceStats?.retentionDays || 365
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000)
  const staleKeys = await InstanceStat.distinct('statKey', {
    granularity: 'day',
    day: { $lt: cutoff },
  })
  if (staleKeys.length > 0) {
    await InstanceStat.deleteMany({
      granularity: 'day',
      day: { $lt: cutoff },
      statKey: { $in: staleKeys },
    })
    logger.info({ cutoff, statKeys: staleKeys }, 'Pruned old instance statistics')
  }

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
