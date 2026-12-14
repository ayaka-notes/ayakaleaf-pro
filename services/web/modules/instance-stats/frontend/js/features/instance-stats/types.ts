export type WindowKey =
  | 'month'
  | '6m'
  | 'year'
  | 'all'
  | 'hour'
  | '6h'
  | 'day'
  | 'week'

export type WindowGroup = 'daily' | 'fast'

export type TabId = 'user' | 'project' | 'storage' | 'system'

export type StatKey =
  | 'active_projects'
  | 'active_users'
  | 'user_count'
  | 'project_count'
  | 'file_count'
  | 'invitations'
  | 'mongodb_storage'
  | 'overleaf_storage'
  | 'redis_storage'
  | 's3_storage'
  | 'top10_projects'
  | 'file_sizes'
  | 'dormant_projects'
  | 'deleted_volume'
  | 'system_memory'
  | 'cpu_load'
  | 'uptime'
  | 'disk_usage'
  | 'disk_io'
  | 'network_io'
  | 'network_if_top'

export interface SeriesPoint {
  day: number
  values: number[]
}

export interface SeriesResponse {
  metric: StatKey
  window: WindowKey
  points: SeriesPoint[]
}

export interface CurrentData {
  asAt: number | null
  values: Record<string, number[] | null>
}

export interface StatConfig {
  id: string
  metric: StatKey
  tabId: TabId
  title: string
  ylabel?: string
  /** 'stack' (default) sums the series; 'group' shows them side by side. */
  barmode?: 'stack' | 'group'
  transform: (value: number) => number
  colors: string[]
  labels: string[]
  /** 'daily' metrics (day buckets) or 'fast' (10-minute system metrics). */
  windowGroup?: WindowGroup
  /** Only render when the deployment has a filestore configured. */
  onlyWhenFileStats?: boolean
}
