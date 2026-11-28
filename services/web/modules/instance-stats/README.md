# instance-stats

Overleaf instance statistics: a daily snapshot of instance usage and storage,
shown to site admins under **Admin → Instance Statistics** (`/admin/instance-stats`).

## What is collected

Each day (UTC midnight bucket) a cron job inside the web container records:

| Metric             | Meaning                                                        |
| ------------------ | -------------------------------------------------------------- |
| `active_projects`  | projects updated in the last 24 h                               |
| `active_users`     | users active in the last 24 h                                   |
| `user_count`       | total registered users                                          |
| `project_count`    | total projects                                                  |
| `file_count`       | total docs/files                                                |
| `mongodb_storage`  | `dbStats.totalSize` (bytes)                                     |
| `overleaf_storage` | `du` of `/var/lib/overleaf` (bytes)                             |
| `redis_storage`    | `[disk (AOF bytes), ram (used_memory bytes)]`                   |

Values are stored in the `instanceStats` Mongo collection (unique per
`statKey` + day, upserted on re-runs).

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

`server-ce/config/crontab-instance-stats` runs at 50 min past every hour:

```
50 * * * * root bash /overleaf/cron/collect-instance-stats.sh >> /var/log/overleaf/cron-instance-stats.log 2>&1
```

The script is idempotent: it upserts today's snapshot, so hourly re-runs just
refresh the same day bucket.

## Manual helpers

Run from `services/web` (inside the container: `docker exec -w /overleaf/services/web <web-container> node ...`):

```bash
# collect today's snapshot now
node modules/instance-stats/app/src/collectInstanceStats.mjs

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
