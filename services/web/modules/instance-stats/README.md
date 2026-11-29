# instance-stats

Overleaf instance statistics: a daily snapshot of instance usage and storage,
shown to site admins under **Admin → Instance Statistics** (`/admin/instance-stats`).

## What is collected

Each day (UTC midnight bucket) a cron job inside the web container records:

| Metric                | Meaning                                                        |
| --------------------- | -------------------------------------------------------------- |
| `active_projects`     | projects updated in the last 24 h                               |
| `active_users`        | users active in the last 24 h                                   |
| `user_count`          | total registered users                                          |
| `project_count`       | total projects                                                  |
| `file_count`          | total docs/files                                                |
| `dormant_projects`    | projects with no update for 180+ days                           |
| `deleted_volume`      | `[trashed projects, deleted projects, deleted users]`           |
| `mongodb_storage`     | `dbStats.totalSize` (bytes)                                     |
| `overleaf_storage`    | `du` of `/var/lib/overleaf` (bytes)                             |
| `redis_storage`       | `[disk (AOF bytes), ram (used_memory bytes)]`                   |
| `s3_storage`          | `[filestore bytes, history bytes]` across the configured S3 buckets (only when the S3 filestore backend is on) |
| `top10_projects`      | total file bytes of the 10 largest projects (filestore, S3 or fs) |
| `file_sizes`          | `[files 10–100 MB, files > 100 MB]`                              |
| `system_memory`       | used memory (bytes, `MemTotal - MemAvailable`) — **10-minute buckets**        |
| `cpu_load`            | 1-minute load average — **10-minute buckets**                                  |
| `uptime`              | seconds since boot — **10-minute buckets**                                     |
| `disk_usage`          | `[used /, used /var/lib/overleaf, used /tmp]` (bytes, `df -B1`) — **10-minute** |
| `disk_io`             | `[read bytes, write bytes]` per 10 min (delta of /proc/diskstats)              |
| `network_io`          | `[in bytes, out bytes]` per 10 min (delta of /proc/net/dev)                    |
| `network_if_top`      | same per 10 min for the busiest interface by received bytes                    |

**Two granularities**: the daily collector writes `granularity: 'day'`
(UTC-midnight buckets); the fast collector
(`collectFastStats.mjs`, cron `*/10 * * * *`) writes the seven System-tab
metrics into 10-minute buckets (`granularity: '10m'`). Fast buckets are
pruned after `INSTANCE_STATS_FAST_RETENTION_DAYS` (default 14).

The Storage-tab S3/file metrics additionally reconstruct their history from
S3 object `LastModified` dates on every daily run (cumulative series), so
"S3 buckets", "Top-10 projects" and "Large files" have real history even on
day one. `file_count`/storage of the local data directory cannot be
reconstructed.

The API exposes `window=hour|6h|day|week|all` for the 10-minute metrics and
`window=month|6m|year|all` for the daily ones (the page's window selector
switches per tab).

Values are stored in the `instanceStats` Mongo collection (unique per
`statKey` + day, upserted on re-runs).

Not covered: compile counts (this build does not persist compile timestamps
in Mongo) — noted as a known gap.

## Historical data / backfill

Count-based metrics can be reconstructed from the current database timestamps
(`createdAt`, `lastActive`, `lastUpdated`, `deletedAt`). Run once after
enabling to fill the past:

```bash
# backfill the retention window (default 365 days) up to yesterday
node modules/instance-stats/app/src/backfillInstanceStats.mjs
INSTANCE_STATS_BACKFILL_DAYS=90 node modules/instance-stats/app/src/backfillInstanceStats.mjs
```

Storage and system metrics cannot be backfilled; they accumulate real points
day by day from the first collection run. Days that already contain real
data are never overwritten by the backfill.

## Enabling

The module is **off by default**. Set in the web container environment:

```
INSTANCE_STATS_ENABLED=true
```

Optional:

```
INSTANCE_STATS_RETENTION_DAYS=365              # data window for the "All" chart
INSTANCE_STATS_USER_SEGMENTATION_ENABLED=false # split users into standard/guest
```

Notes:

- User segmentation splits `active_users`/`user_count` into
  `[standard, guest]` using users whose `adminRoles` array contains
  `guest-user`. If this deployment has no such role, the guest series is
  always 0 — leave the option off.
- Enabling requires an image build (the Dockerfile installs the crontab).
- The chart page loads Plotly from `https://cdn.plot.ly` — instances without
  internet egress will get a working page but no charts.

## Cron

`server-ce/config/crontab-instance-stats`:

```
50 * * * * root bash /overleaf/cron/collect-instance-stats.sh >> /var/log/overleaf/cron-instance-stats.log 2>&1
*/10 * * * * root bash /overleaf/cron/collect-fast-stats.sh >> /var/log/overleaf/cron-fast-stats.log 2>&1
```

The daily job is idempotent (upserts today's bucket, refreshes S3 history
for days without data). The fast job upserts the current 10-minute bucket
and prunes old fast buckets.

## Manual helpers

Run from `services/web` (inside the container: `docker exec -w /overleaf/services/web <web-container> node ...`):

```bash
# collect today's daily snapshot (incl. S3 history reconstruction)
node modules/instance-stats/app/src/collectInstanceStats.mjs

# collect one 10-minute system bucket now (cron does this every 10 min)
node modules/instance-stats/app/src/collectFastStats.mjs

# fill historical count metrics from DB timestamps (see above)
node modules/instance-stats/app/src/backfillInstanceStats.mjs

# seed ~400 days of fake data for testing (clears real data first!)
INSTANCE_STATS_SEED_DAYS=400 node modules/instance-stats/app/src/seedInstanceStats.mjs

# sanity-check stored shapes against the segmentation setting
node modules/instance-stats/app/src/verifyInstanceStats.mjs

# wipe the collection (refuses to run without explicit confirmation)
INSTANCE_STATS_CLEAR_CONFIRM=YES node modules/instance-stats/app/src/clearInstanceStats.mjs
# ... or pass --confirm=YES as an argument
```

## Routes

Both routes require site-admin (session login):

- `GET /admin/instance-stats` — the chart page
- `GET /admin/instance-stats/api/series?metric=<key>&window=month|6m|year|all`
