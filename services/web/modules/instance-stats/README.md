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
| `system_memory`       | used memory (bytes) via `systeminformation` — **10-minute buckets**          |
| `cpu_load`            | 1-minute load average — **10-minute buckets**                                 |
| `uptime`              | seconds since boot — **10-minute buckets**                                    |
| `disk_usage`          | `[used /, used /var/lib/overleaf, used /tmp]` (bytes, `si.fsUsage()`) — **10-minute** |
| `disk_io`             | `[read bytes, write bytes]` per 10 min (double-sampled `si.fsStats()` rate × 600 s) |
| `network_io`          | `[in bytes, out bytes]` per 10 min (double-sampled `si.networkStats()` rate × 600 s) |
| `network_if_top`      | same per 10 min for the busiest interface by received bytes                   |

**Two granularities**: the daily collector writes `granularity: 'day'`
(UTC-midnight buckets); the fast collector
(`collectFastStats.mjs`, cron `*/10 * * * *`) writes the seven System-tab
metrics into 10-minute buckets (`granularity: '10m'`). Fast buckets are
pruned after `INSTANCE_STATS_FAST_RETENTION_DAYS` (default 14).

The Storage-tab S3/file metrics additionally reconstruct their history from
S3 object `LastModified` dates on the first collection run of each day
(cumulative series), so
"S3 buckets", "Top-10 projects" and "Large files" have real history even on
day one. `file_count`/storage of the local data directory cannot be
reconstructed.

The API exposes `window=hour|6h|day|week|all` for the 10-minute metrics and
`window=month|6m|year|all` for the daily ones (the page's window selector
switches per tab).

Values are stored in the `instanceStats` Mongo collection (unique per
`statKey` + `granularity` + day, upserted on re-runs).

## Prometheus (standardized data acquisition)

The module is Prometheus-native in both directions:

**1. The overleaf container exposes all instance stats itself** (turnkey —
no exporter/sensor sidecars needed). The web process registers prom-client
gauges on the app's existing `/metrics` endpoint (already served by
`@overleaf/metrics`): `overleaf_instance_users_total/_active`,
`_projects_total/_active`, `_files_total`, `_storage_bytes{component}`
(mongodb, redis_ram, redis_disk, overleaf_dir, filestore),
`_top10_projects_bytes`, `_file_size_counts{bucket}`,
`_dormant_projects`, `_deleted_volume{kind}`, and live host metrics from
`systeminformation` (`_memory_used_bytes`, `_cpu_load1`,
`_uptime_seconds`, `_disk_used_bytes{mount}`,
`_disk_io_bytes_per_second{direction}`, `_network_bytes_per_second{iface,direction}`
with `iface="busiest"`). Live gauges are computed on scrape; I/O rates are
in-process deltas between scrapes. Any standard Prometheus only needs:

```yaml
- job_name: overleaf
  static_configs:
    - targets: ['overleaf:3000']   # container name on the shared docker network
```

**2. Chart history comes from a Prometheus TSDB — by default the one
shipped *inside the overleaf container*.** The image installs a pinned
Prometheus binary and runs it as a supervised runit service
(`instance-stats-prometheus`) on `127.0.0.1:9090`, scraping the app's own
probes at `127.0.0.1:3000` (config: `/etc/instance-stats/prometheus.yml`,
data: `/var/lib/overleaf/prometheus`, 30 d retention). The admin UI
therefore needs **no external Prometheus, no exporters, no sensors** — the
probes, the history store and the query API all live in the one container.

> Caveats: the TSDB assumes a **single container per data volume** (two
> Prometheus instances on the same volume would corrupt it). The service
> logs to container stdout — if you don't cap docker logs
> (`--log-opt max-size`/`max-file`), long-running deployments should set
> them, as the stream is not covered by the app's logrotate.

The API maps each UI stat to the matching `overleaf_instance_*` series
(`query_range`/`query`) and **falls back to the local `instanceStats`
collection automatically** when Prometheus is unavailable, so the module
stays fully functional even if the service is stopped or stripped from a
custom image. The "current values" panel uses instant queries and polls
every 10 s while the System tab is visible (plus manual Refresh buttons).

Pointing the charts at a *shared/external* Prometheus instead (e.g. for
longer retention or alerting): set `INSTANCE_STATS_PROMETHEUS_URL`
(reachable from the overleaf container) and, when the same metric names
are scraped from multiple stacks, `INSTANCE_STATS_PROMETHEUS_JOB` (injected
into every promql matcher). Set `INSTANCE_STATS_PROMETHEUS_URL=""` to
disable Prometheus entirely and use the local collection as the history
source. Minimal compose (default = fully self-contained, in-container
Prometheus):

```yaml
environment:
  INSTANCE_STATS_ENABLED: "true"
```

> Note: `INSTANCE_STATS_ENABLED` and the Prometheus settings are read at
> process start — change any of them and restart the overleaf container.
> (The cron collectors read the same defaults in their own process, so they
> pick up changes on the next run.)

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

The stats job is idempotent (upserts today's bucket) and runs **hourly at
:50** — cheap count-based stats refresh every hour, while the expensive full
S3 bucket listing runs **once per day** (skipped when the day's S3 stats
already exist). The fast job upserts the current 10-minute bucket and prunes
old fast buckets.

## Manual helpers

Run from `services/web` (inside the container: `docker exec -w /overleaf/services/web <web-container> node ...`):

```bash
# collect today's daily snapshot (incl. S3 history reconstruction)
node modules/instance-stats/app/src/collectInstanceStats.mjs

# collect one 10-minute system bucket now (cron does this every 10 min)
node modules/instance-stats/app/src/collectFastStats.mjs

# fill historical count metrics from DB timestamps (see above)
node modules/instance-stats/app/src/backfillInstanceStats.mjs

# seed ~400 days of fake data for testing (additive by default; the explicit
# INSTANCE_STATS_SEED_CLEAR=true flag wipes the whole collection first)
INSTANCE_STATS_SEED_DAYS=400 node modules/instance-stats/app/src/seedInstanceStats.mjs
# INSTANCE_STATS_SEED_CLEAR=true INSTANCE_STATS_SEED_DAYS=400 node ... # destructive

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
