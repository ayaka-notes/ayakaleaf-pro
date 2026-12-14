/**
 * Turnkey Prometheus gauges for instance statistics.
 *
 * The Overleaf web process already exposes a Prometheus endpoint at
 * /metrics (@overleaf/metrics, prom-client registry). This module registers
 * collectable gauges on that shared registry, so a standard Prometheus
 * (or any scraper) only needs one scrape target: the overleaf container.
 * No exporter or sensor sidecar containers required.
 *
 * Sources:
 *  - live: MongoDB counts/stats, Redis INFO, systeminformation (mem, load,
 *    uptime, disk usage, disk/network I/O rates — rates are computed from
 *    in-process deltas between scrapes, which works because the web process
 *    is long-lived).
 *  - latest collector values (instanceStats collection, refreshed by cron):
 *    overleaf data dir size, S3/filestore sizes, top-10 projects, file-size
 *    distribution, dormant projects, deleted volume.
 */
import logger from '@overleaf/logger'
import Metrics from '@overleaf/metrics'
import si from 'systeminformation'
import mongoose from '../../../../app/src/infrastructure/Mongoose.mjs'
import RedisWrapper from '../../../../app/src/infrastructure/RedisWrapper.mjs'
import { InstanceStat } from './models/InstanceStat.mjs'

let registered = false

const SCRAPE_TIMEOUT_MS = 8000

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(resolve, ms, { label })),
  ])
}

function parseRedisInfoInt(info, key) {
  const line = (info || '').split('\n').find(l => l.startsWith(`${key}:`))
  return line ? parseInt(line.split(':')[1], 10) || 0 : 0
}

function latestStatValue(statKey) {
  return InstanceStat.findOne(
    { statKey },
    { values: 1 }
  )
    .sort({ day: -1 })
    .lean()
    .then(doc => (doc ? doc.values : null))
    .catch(() => null)
}

function makeGauge(def, collect) {
  return new Metrics.prom.Gauge({
    name: def.name,
    help: def.help,
    labelNames: def.labels || [],
    registers: [Metrics.register],
    // NOTE: must be a plain function so prom-client binds `this` to the metric
    collect: async function () {
      const gauge = this
      try {
        const set = def.labels
          ? (labels, value) => {
              if (value === null || value === undefined || Number.isNaN(value)) return
              gauge.labels(labels).set(value)
            }
          : value => {
              if (value === null || value === undefined || Number.isNaN(value)) return
              gauge.set(value)
            }
        await withTimeout(collect(set), SCRAPE_TIMEOUT_MS, def.name)
      } catch (err) {
        logger.warn({ err: String(err), metric: def.name }, 'Instance stats gauge collect failed')
      }
    },
  })
}

export function registerInstanceStatsMetrics() {
  if (registered) return
  registered = true
  logger.info({}, 'Registering instance-stats Prometheus gauges')

  // Preheat systeminformation (its first calls do a full system scan and can
  // exceed the per-scrape collect timeout, which would drop the gauges from
  // the first scrape after a container restart).
  const warmup = Promise.all([
    si.mem(),
    si.currentLoad(),
    si.time(),
    si.fsSize(),
    si.fsStats(),
    si.networkStats(),
  ])
  warmup.catch(() => {})

  // One shared Redis client for the gauges (RedisWrapper.client() creates a
  // NEW connection on every call — creating one per scrape would leak
  // connections and shutdown drainers).
  const redis = RedisWrapper.client('instance_stats')

  const db = () => mongoose.connection.db

  // --- live app statistics -------------------------------------------------
  const countDocuments = (collection, filter) =>
    db().collection(collection).countDocuments(filter || {})

  makeGauge(
    { name: 'overleaf_instance_users_total', help: 'Total registered users.' },
    async set => set(await countDocuments('users'))
  )
  makeGauge(
    {
      name: 'overleaf_instance_users_active',
      help: 'Users active in the last 24 h.',
    },
    async set => {
      const since = new Date(Date.now() - 24 * 3600 * 1000)
      set(await countDocuments('users', { lastActive: { $gte: since } }))
    }
  )
  makeGauge(
    { name: 'overleaf_instance_projects_total', help: 'Total projects.' },
    async set => set(await countDocuments('projects'))
  )
  makeGauge(
    {
      name: 'overleaf_instance_projects_active',
      help: 'Projects updated in the last 24 h.',
    },
    async set => {
      const since = new Date(Date.now() - 24 * 3600 * 1000)
      set(await countDocuments('projects', { lastUpdated: { $gte: since } }))
    }
  )
  makeGauge(
    {
      name: 'overleaf_instance_files_total',
      help: 'Total files (docs).',
    },
    async set => set(await countDocuments('docs'))
  )
  makeGauge(
    {
      name: 'overleaf_instance_invitations',
      help: 'Pending invitations. kind: users (invitations + teamInvites) | projects (projectInvites).',
      labels: ['kind'],
    },
    async set => {
      const [inv, team, proj] = await Promise.all([
        countDocuments('invitations'),
        countDocuments('teamInvites'),
        countDocuments('projectInvites'),
      ])
      set({ kind: 'users' }, (inv || 0) + (team || 0))
      set({ kind: 'projects' }, proj || 0)
    }
  )

  // --- live storage ----------------------------------------------------------
  makeGauge(
    {
      name: 'overleaf_instance_storage_bytes',
      help: 'Storage used in bytes. component: mongodb | redis_ram | redis_disk | overleaf_dir | filestore.',
      labels: ['component'],
    },
    async set => {
      const jobs = []
      jobs.push(
        db()
          .command({ dbStats: 1 })
          .then(s => set({ component: 'mongodb' }, s.totalSize ?? s.size ?? s.dataSize))
          .catch(err =>
            logger.warn({ err: String(err) }, 'instance stats: mongo dbStats failed')
          )
      )
      jobs.push(
        (async () => {
          try {
            const [infoMemory, infoAof] = await Promise.all([
              redis.info('memory'),
              redis.info('persistence'),
            ])
            set({ component: 'redis_ram' }, parseRedisInfoInt(infoMemory, 'used_memory'))
            set({ component: 'redis_disk' }, parseRedisInfoInt(infoAof, 'aof_current_size'))
          } catch (err) {
            logger.warn({ err: String(err) }, 'instance stats: redis INFO failed')
          }
        })()
      )
      jobs.push(
        latestStatValue('overleaf_storage').then(v => v && set({ component: 'overleaf_dir' }, v[0]))
      )
      jobs.push(
        latestStatValue('s3_storage').then(v => v && set({ component: 'filestore' }, v.reduce((a, b) => a + b, 0)))
      )
      await Promise.all(jobs)
    }
  )

  // --- collector-computed app statistics ------------------------------------
  makeGauge(
    {
      name: 'overleaf_instance_top10_projects_bytes',
      help: 'File storage of the 10 largest projects (bytes).',
    },
    set =>
      latestStatValue('top10_projects').then(v => {
        if (v && v[0] !== undefined) set(v[0])
      })
  )
  makeGauge(
    {
      name: 'overleaf_instance_file_size_counts',
      help: 'File count by size bucket. bucket: mid (10-100 MB) | large (>100 MB).',
      labels: ['bucket'],
    },
    set =>
      latestStatValue('file_sizes').then(v => {
        if (!v) return
        set({ bucket: 'mid' }, v[0] || 0)
        set({ bucket: 'large' }, v[1] || 0)
      })
  )
  makeGauge(
    {
      name: 'overleaf_instance_dormant_projects',
      help: 'Projects with no update in 180 days.',
    },
    set => latestStatValue('dormant_projects').then(v => v && set(v[0]))
  )
  makeGauge(
    {
      name: 'overleaf_instance_deleted_volume',
      help: 'Trashed/deleted volume, reclaimable by cleanup. kind: projects_trashed | projects_deleted | users_deleted.',
      labels: ['kind'],
    },
    set =>
      latestStatValue('deleted_volume').then(v => {
        if (!v) return
        set({ kind: 'projects_trashed' }, v[0] || 0)
        set({ kind: 'projects_deleted' }, v[1] || 0)
        set({ kind: 'users_deleted' }, v[2] || 0)
      })
  )

  // --- live host statistics (systeminformation) ------------------------------
  makeGauge(
    {
      name: 'overleaf_instance_memory_used_bytes',
      help: 'Used host memory, bytes (total - available; reclaimable cache excluded).',
    },
    async set => {
      const mem = await si.mem()
      set(Math.max(0, mem.total - mem.available))
    }
  )
  makeGauge(
    {
      name: 'overleaf_instance_memory_total_bytes',
      help: 'Total host memory, bytes (reference).',
    },
    async set => {
      const mem = await si.mem()
      set(mem.total)
    }
  )
  makeGauge(
    { name: 'overleaf_instance_cpu_load1', help: 'Host 1-minute load average.' },
    async set => {
      set((await si.currentLoad()).currentLoad)
    }
  )
  makeGauge(
    { name: 'overleaf_instance_uptime_seconds', help: 'Host uptime (seconds).' },
    async set => {
      set((await si.time()).uptime)
    }
  )
  makeGauge(
    {
      name: 'overleaf_instance_disk_used_bytes',
      help: 'Disk used (bytes) per mountpoint.',
      labels: ['mount'],
    },
    async set => {
      const usage = await si.fsSize()
      for (const mount of ['/', '/var/lib/overleaf', '/tmp']) {
        const entry = usage.find(f => f.mount === mount)
        if (entry) set({ mount }, entry.used)
      }
    }
  )
  makeGauge(
    {
      name: 'overleaf_instance_disk_io_bytes_per_second',
      help: 'Disk I/O rate (bytes/sec). direction: read | write.',
      labels: ['direction'],
    },
    async set => {
      // systeminformation 5.33: single object with per-second rates (null on the
      // first call within a process)
      const fs = await si.fsStats()
      set({ direction: 'read' }, fs.rx_sec ?? 0)
      set({ direction: 'write' }, fs.wx_sec ?? 0)
    }
  )
  makeGauge(
    {
      name: 'overleaf_instance_network_bytes_per_second',
      help: 'Network traffic rate (bytes/sec). iface="busiest" = highest received.',
      labels: ['iface', 'direction'],
    },
    async set => {
      const net = await si.networkStats()
      for (const n of net) {
        if (n.iface === 'lo') continue
        set({ iface: n.iface, direction: 'in' }, n.rx_sec ?? 0)
        set({ iface: n.iface, direction: 'out' }, n.tx_sec ?? 0)
      }
      const top = net
        .filter(n => n.iface !== 'lo')
        .sort((a, b) => (b.rx_sec ?? 0) - (a.rx_sec ?? 0))[0]
      if (top) {
        set({ iface: 'busiest', direction: 'in' }, top.rx_sec ?? 0)
        set({ iface: 'busiest', direction: 'out' }, top.tx_sec ?? 0)
      }
    }
  )

  logger.info({}, 'Registered instance-stats Prometheus gauges')
}
