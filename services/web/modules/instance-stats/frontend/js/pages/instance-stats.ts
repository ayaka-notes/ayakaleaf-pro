import { fetchSeries } from '../features/instance-stats/api'
import { STAT_CONFIG } from '../features/instance-stats/config'
import { renderChart } from '../features/instance-stats/render'
import type { TabId, WindowGroup, WindowKey } from '../features/instance-stats/types'

const WINDOW_SETS: Record<
  WindowGroup,
  Array<{ value: WindowKey; label: string }>
> = {
  daily: [
    { value: 'month', label: 'Last 1 month' },
    { value: '6m', label: 'Last 6 months' },
    { value: 'year', label: 'Last 1 year' },
    { value: 'all', label: 'All' },
  ],
  fast: [
    { value: 'hour', label: 'Last hour' },
    { value: '6h', label: 'Last 6 hours' },
    { value: 'day', label: 'Last 24 hours' },
    { value: 'week', label: 'Last 7 days' },
    { value: 'all', label: 'All' },
  ],
}

const DEFAULT_WINDOW: Record<WindowGroup, WindowKey> = {
  daily: 'month',
  fast: '6h',
}

function getTabIdFromHash(): TabId {
  const hash = window.location.hash?.replace(/^#/, '') || ''
  if (hash === 'user' || hash === 'project' || hash === 'storage' || hash === 'system')
    return hash
  return 'user'
}

function fileStatsEnabled(root: HTMLElement): boolean {
  return root.dataset.fileStats === 'true'
}

function visibleStats(root: HTMLElement) {
  return STAT_CONFIG.filter(
    stat => !stat.onlyWhenFileStats || fileStatsEnabled(root)
  )
}

/** Window group for a tab: 'fast' when all of its charts are fast metrics. */
function windowGroupForTab(root: HTMLElement, tabId: TabId): WindowGroup {
  const stats = visibleStats(root).filter(stat => stat.tabId === tabId)
  return stats.length > 0 && stats.every(stat => stat.windowGroup === 'fast')
    ? 'fast'
    : 'daily'
}

function syncWindowSelect(select: HTMLSelectElement, group: WindowGroup) {
  const options = WINDOW_SETS[group]
  const current = select.value as WindowKey
  if (
    select.options.length > 0 &&
    [...select.options].some(o => o.value === options[0].value) &&
    options.some(o => o.value === current)
  ) {
    return // same option set already in place
  }
  select.innerHTML = ''
  for (const opt of options) {
    const el = document.createElement('option')
    el.value = opt.value
    el.textContent = opt.label
    select.appendChild(el)
  }
  select.value = options.some(o => o.value === current)
    ? current
    : DEFAULT_WINDOW[group]
}

function getWindowValue(select: HTMLSelectElement): WindowKey {
  const value = select.value as WindowKey
  if (Object.values(WINDOW_SETS).some(set => set.some(o => o.value === value))) {
    return value
  }
  return 'month'
}

function renderEmpty(container: HTMLElement, title: string) {
  container.innerHTML = ''
  const note = document.createElement('p')
  note.className = 'text-muted'
  note.style.padding = '2rem'
  note.textContent = `${title}: no data collected yet.`
  container.appendChild(note)
}

async function initInstanceStatsPage() {
  const root = document.getElementById('instance-stats-root')
  const select = document.getElementById('timeFilter') as HTMLSelectElement | null
  if (!root || !select) return

  let requestId = 0

  const renderWindow = async (window: WindowKey, tabId: TabId) => {
    const myRequestId = ++requestId
    const jobs = visibleStats(root)
      .filter(stat => stat.tabId === tabId)
      .map(async stat => {
        const container = document.getElementById(stat.id)
        if (!container) return
        try {
          const series = await fetchSeries(stat.metric, window)
          if (myRequestId !== requestId) return
          if (series.points.length === 0) {
            renderEmpty(container, stat.title)
            return
          }
          await renderChart(stat, series.points, window)
        } catch (err) {
          renderEmpty(container, stat.title)
        }
      })
    await Promise.allSettled(jobs)
  }

  const renderActiveTab = () => {
    const tabId = getTabIdFromHash()
    syncWindowSelect(select, windowGroupForTab(root, tabId))
    // Delay a tick so the bootstrap tab pane is visible before Plotly sizes
    // the chart container.
    setTimeout(() => void renderWindow(getWindowValue(select), tabId), 0)
  }

  select.addEventListener('change', () => {
    renderActiveTab()
  })

  window.addEventListener('hashchange', () => {
    // Bookmarkable tabs update the hash first; wait a tick before rerender.
    renderActiveTab()
  })

  // Initial render based on current hash.
  renderActiveTab()
}

void initInstanceStatsPage()
