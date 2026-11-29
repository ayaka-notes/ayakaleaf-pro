import React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Tab } from 'bootstrap'
import { fetchSeries } from '../features/instance-stats/api'
import { STAT_CONFIG } from '../features/instance-stats/config'
import StatChart from '../features/instance-stats/chart'
import CurrentValues from '../features/instance-stats/current-values'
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
  const first = hash.split('-')[0]
  if (first === 'user' || first === 'project' || first === 'storage' || first === 'system')
    return first
  return 'user'
}

/** Id of the chart shown in the active main tab + sub-tab. */
function activeStatId(): string | null {
  const hash = (window.location.hash || '').replace(/^#/, '')
  let statId = null
  const m = hash.match(/^(user|project|storage|system)-(.+)$/)
  if (m) {
    statId = m[2]
  } else {
    // no (sub)tab hash yet → first active sub-pane of the visible main tab
    const pane = document.getElementById(hash || 'user')
    statId = (pane?.querySelector('.tab-pane.active .stat-chart') as HTMLElement | null)?.id || null
  }
  return statId && STAT_CONFIG.some(s => s.id === statId) ? statId : null
}

function fileStatsEnabled(root: HTMLElement): boolean {
  return root.dataset.fileStats === 'true'
}

function visibleStats(root: HTMLElement) {
  return STAT_CONFIG.filter(
    stat => !stat.onlyWhenFileStats || fileStatsEnabled(root)
  )
}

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
    options.some(o => o.value === select.options[0]?.value) &&
    options.some(o => o.value === current)
  ) {
    return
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
  if (
    Object.values(WINDOW_SETS).some(set => set.some(o => o.value === value))
  ) {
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

type StatRoot = { root: Root; unmounted: boolean }
const chartRoots = new Map<string, StatRoot>()

function mountChart(container: HTMLElement, stat: (typeof STAT_CONFIG)[number], points: { day: number; values: number[] }[], window: WindowKey) {
  if (!chartRoots.has(stat.id)) {
    chartRoots.set(stat.id, { root: createRoot(container), unmounted: false })
  }
  const entry = chartRoots.get(stat.id)!
  entry.root.render(
    <StatChart stat={stat} points={points} window={window} />
  )
}

async function renderChartFor(stat: (typeof STAT_CONFIG)[number], window: WindowKey) {
  const container = document.getElementById(stat.id)
  if (!container) return
  try {
    const series = await fetchSeries(stat.metric, window)
    if (series.points.length === 0) {
      renderEmpty(container, stat.title)
      return
    }
    mountChart(container, stat, series.points, window)
  } catch {
    renderEmpty(container, stat.title)
  }
}

let renderSeq = 0

async function renderActive(window: WindowKey, root: HTMLElement, select: HTMLSelectElement) {
  const mySeq = ++renderSeq
  const tabId = getTabIdFromHash()
  syncWindowSelect(select, windowGroupForTab(root, tabId))
  const statId = activeStatId()
  const stat = STAT_CONFIG.find(s => s.id === statId)
  if (stat && !(stat.onlyWhenFileStats && !fileStatsEnabled(root))) {
    await renderChartFor(stat, window)
  }
  if (mySeq !== renderSeq) return
}

function initInstanceStatsPage() {
  const root = document.getElementById('instance-stats-root')
  const select = document.getElementById('timeFilter') as HTMLSelectElement | null
  if (!root || !select) return

  // current-values panel (System tab)
  const currentPanel = document.getElementById('current-values')
  if (currentPanel) {
    const panelRoot = createRoot(currentPanel)
    panelRoot.render(<CurrentValues />)
  }

  // Sub-nav: make sub-tabs bookmarkable (same pattern as the main tabset) —
  // clicking one sets the hash, which triggers the render below.
  root.querySelectorAll('.subnav a[href^="#"]').forEach(a => {
    a.addEventListener('click', () => {
      const target = (a.getAttribute('href') || '').replace(/^#/, '')
      if (target && target !== window.location.hash.replace(/^#/, '')) {
        window.location.hash = target
      }
    })
  })

  const renderActiveTab = () => {
    const tabId = getTabIdFromHash()
    syncWindowSelect(select, windowGroupForTab(root, tabId))
    // Keep the pill links AND the panes in sync with the hash, via
    // Bootstrap's Tab API (a plain class toggle desyncs them and leaves two
    // panes visible).
    const hash = (window.location.hash || '').replace(/^#/, '')
    const subMatch = hash.match(/^(user|project|storage|system)-(.+)$/)
    if (subMatch) {
      const mainLink = root.querySelector(
        `[data-ol-bookmarkable-tab][href="#${subMatch[1]}"]`
      ) as HTMLElement | null
      if (mainLink && !mainLink.classList.contains('active')) {
        new Tab(mainLink).show()
      }
      const subLink = root.querySelector(
        `#${subMatch[1]} a[href="#${hash}"]`
      ) as HTMLElement | null
      if (subLink && !subLink.classList.contains('active')) {
        new Tab(subLink).show()
      }
    } else if (hash) {
      const first = root.querySelector(`#${hash} .subnav a`) as HTMLElement | null
      if (first && !first.classList.contains('active')) {
        new Tab(first).show()
      }
    }
    void renderActive(getWindowValue(select), root, select)
  }

  select.addEventListener('change', renderActiveTab)
  window.addEventListener('hashchange', renderActiveTab)
  renderActiveTab()
}

initInstanceStatsPage()
