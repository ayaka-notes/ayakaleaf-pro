/**
 * One-off backfill of *count-based* instance statistics from the current
 * database state (timestamp histograms). Fill in the past days for:
 *
 *   user_count, active_users, project_count, active_projects,
 *   dormant_projects, deleted_volume
 *
 * Storage / system / network metrics cannot be reconstructed historically —
 * they only have real points from the first collection run onward.
 *
 * Days that already contain real data are skipped (existing documents win).
 *
 * Usage (from services/web):
 *   node modules/instance-stats/app/src/backfillInstanceStats.mjs
 *   INSTANCE_STATS_BACKFILL_DAYS=90 node .../backfillInstanceStats.mjs
 */
import logger from '@overleaf/logger'
import Settings from '@overleaf/settings'
import mongoose from '../../../../app/src/infrastructure/Mongoose.mjs'
import { InstanceStat } from './models/InstanceStat.mjs'

function toUtcMidnight(date) {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  )
}

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Histogram over a date field using the day grid
 * [dayStarts[i], dayStarts[i+1]) -> bucket i.
 * Returns an array aligned with `dayStarts`.
 */
async function histogramByDay(collection, field, dayStarts) {
  const boundaries = [...dayStarts, new Date(dayStarts[dayStarts.length - 1].getTime() + DAY_MS)]
  const rows = await collection
    .aggregate([
      { $match: { [field]: { $ne: null, $type: 'date' } } },
      {
        $bucket: {
          groupBy: `$${field}`,
          boundaries,
          default: '__future__',
          output: { n: { $sum: 1 } },
        },
      },
    ])
    .toArray()
  const byBoundary = new Map(
    rows.filter(r => r._id !== '__future__').map(r => [r._id.getTime(), r.n])
  )
  return dayStarts.map((start, i) => byBoundary.get(boundaries[i + 1].getTime()) ?? 0)
}

/** Prefix sums of per-day increments -> cumulative counts aligned with dayStarts. */
function cumulative(daily) {
  const out = []
  let sum = 0
  for (const v of daily) {
    sum += v
    out.push(sum)
  }
  return out
}

async function main() {
  await mongoose.connectionPromise

  const retentionDays = Settings.instanceStats?.retentionDays || 365
  const days = Math.max(
    parseInt(process.env.INSTANCE_STATS_BACKFILL_DAYS || String(retentionDays), 10),
    1
  )

  const now = new Date()
  // Backfill up to (and including) yesterday; today is owned by the collector.
  const todayStart = toUtcMidnight(now)
  const dayStarts = []
  for (let d = days; d >= 1; d--) {
    dayStarts.push(new Date(todayStart.getTime() - d * DAY_MS))
  }
  const n = dayStarts.length

  const db = mongoose.connection.db
  const users = db.collection('users')
  const projects = db.collection('projects')

  logger.info({ days: n }, 'Backfilling instance statistics (counts)')

  // ---- users ---------------------------------------------------------------
  const userCount = cumulative(await histogramByDay(users, 'createdAt', dayStarts))
  const activeUsers = await histogramByDay(users, 'lastActive', dayStarts)

  // ---- projects ------------------------------------------------------------
  const projectCount = cumulative(await histogramByDay(projects, 'lastUpdated', dayStarts))
  const activeProjects = await histogramByDay(projects, 'lastUpdated', dayStarts)

  // ---- dormant projects per day (needs one count query per day) ------------
  const dormantProjects = []
  for (const start of dayStarts) {
    const cutoff = new Date(start.getTime() - 180 * DAY_MS)
    dormantProjects.push(
      await projects.countDocuments({ lastUpdated: { $lt: cutoff } })
    )
  }

  // ---- deleted volume -------------------------------------------------------
  const trashedNow = await projects.countDocuments({ trashed: { $ne: [] } })
  const deletedProjects = cumulative(
    await histogramByDay(db.collection('deletedProjects'), 'deletedAt', dayStarts)
  )
  const deletedUsers = cumulative(
    await histogramByDay(db.collection('deletedUsers'), 'deletedAt', dayStarts)
  )

  // ---- write (never overwrite existing real data) ---------------------------
  const existing = await InstanceStat.distinct('statKey', {})
  const existingCount = await InstanceStat.countDocuments({})
  const ops = []
  const push = (statKey, day, values) => {
    ops.push({
      updateOne: {
        filter: { statKey, day },
        update: { $set: { values, generatedAt: new Date() } },
        upsert: true,
      },
    })
  }

  // Only backfill statKeys that do not exist at all yet — if a key already
  // has real daily points, leave the whole metric untouched.
  const writeStats = {
    user_count: userCount,
    active_users: activeUsers,
    project_count: projectCount,
    active_projects: activeProjects,
    dormant_projects: dormantProjects,
    deleted_volume: dayStarts.map((_, i) => [
      trashedNow,
      deletedProjects[i],
      deletedUsers[i],
    ]),
  }

  for (const [statKey, valuesByDay] of Object.entries(writeStats)) {
    if (existing.includes(statKey)) {
      logger.info({ statKey }, 'Skipping backfill, metric already has data')
      continue
    }
    dayStarts.forEach((day, i) => push(statKey, day, valuesByDay[i]))
  }

  logger.info({ ops: ops.length, existingBefore: existingCount }, 'Applying backfill')
  if (ops.length > 0) {
    await InstanceStat.bulkWrite(ops, { ordered: false })
  }
  logger.info('Backfill completed')
}

main()
  .then(() => process.exit(0))
  .catch(err => {
    logger.err({ err }, 'Failed to backfill instance statistics')
    process.exit(1)
  })
