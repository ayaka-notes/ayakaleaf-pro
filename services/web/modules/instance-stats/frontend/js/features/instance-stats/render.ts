import type { SeriesPoint, StatConfig, WindowKey } from './types'

declare global {
  interface Window {
    Plotly?: {
      newPlot: (
        id: string,
        traces: unknown[],
        layout: Record<string, unknown>,
        config: Record<string, unknown>
      ) => Promise<unknown>
      animate?: (
        id: string,
        frameOrGroupNameOrAnimationDef: Record<string, unknown>,
        animationOpts: Record<string, unknown>
      ) => Promise<unknown>
    }
  }
}

function getSeriesCount(stat: StatConfig, points: SeriesPoint[]) {
  const maxValuesLength = points.reduce(
    (max, point) => Math.max(max, point.values.length),
    0
  )
  return Math.max(1, maxValuesLength)
}

function seriesIndexes(count: number) {
  return Array.from({ length: count }, (_, i) => i)
}

function buildTraces(stat: StatConfig, points: SeriesPoint[]) {
  const x = points.map(point => point.day)
  const count = getSeriesCount(stat, points)
  return seriesIndexes(count).map(index => {
    const y = points.map(point =>
      stat.transform(point.values[index] ?? 0)
    )
    const label = stat.labels[index]
    const hovertemplate =
      label != null
        ? `%{x|%d %b %Y}<br>${label}: %{y}<extra></extra>`
        : '%{x|%d %b %Y}<br>%{y}<extra></extra>'
    return {
      x,
      y,
      type: 'bar',
      name: label,
      showlegend: count > 1,
      marker: { color: stat.colors[index] ?? stat.colors[0] },
      hovertemplate,
    }
  })
}

function buildLayout(
  stat: StatConfig,
  points: SeriesPoint[],
  windowKey: WindowKey
) {
  const count = getSeriesCount(stat, points)
  const indexes = seriesIndexes(count)
  const totals = points.map(point =>
    indexes.reduce((sum, index) => sum + (point.values[index] ?? 0), 0)
  )
  let ymax =
    totals.length > 0
      ? Math.max(...totals.map(t => stat.transform(t)))
      : 0
  if (ymax <= 0) ymax = 1 // avoid plotly's weird auto-range on all-zero data

  const isFast =
    windowKey === 'hour' ||
    windowKey === '6h' ||
    windowKey === 'day' ||
    windowKey === 'week'
  const xaxis: Record<string, unknown> = {
    title: isFast ? 'Time' : 'Date',
    type: 'date',
    tickmode: 'auto',
    nticks: 8,
    ticklabelmode: 'period',
    hoverformat: isFast ? '%d %b %H:%M' : '%d %b %Y',
    automargin: true,
  }
  if (isFast) {
    xaxis.tickformat = windowKey === 'hour' || windowKey === '6h' ? '%H:%M' : '%d %b'
  } else {
    xaxis.tickformatstops = [
      { dtickrange: [null, 24 * 60 * 60 * 1000], value: '%d %b' },
      { dtickrange: [24 * 60 * 60 * 1000, 'M1'], value: '%d %b' },
      { dtickrange: ['M1', 'M12'], value: '%b %Y' },
      { dtickrange: ['M12', null], value: '%Y' },
    ]
  }

  // Few data points collapse the date axis; pad the range around the data
  // using the selected window so the bars and ticks render sanely.
  const RANGE_PAD: Record<string, number> = {
    hour: 60 * 60 * 1000,
    '6h': 6 * 60 * 60 * 1000,
    day: 24 * 60 * 60 * 1000,
    week: 7 * 24 * 60 * 60 * 1000,
    month: 31 * 24 * 60 * 60 * 1000,
    '6m': 180 * 24 * 60 * 60 * 1000,
    year: 365 * 24 * 60 * 60 * 1000,
    all: 365 * 24 * 60 * 60 * 1000,
  }
  if (points.length <= 3) {
    const pad = RANGE_PAD[windowKey] ?? 31 * 24 * 60 * 60 * 1000
    const t0 = Math.min(...points.map(p => p.day))
    const t1 = Math.max(...points.map(p => p.day))
    xaxis.range = [t0 - pad / 2, t1 + pad / 2]
  }

  return {
    title: { text: stat.title },
    font: { family: 'Raleway, sans-serif' },
    bargap: 0.1,
    xaxis,
    yaxis: {
      title: { text: stat.ylabel || '' },
      range: [0, ymax],
    },
    barmode: stat.barmode ?? 'stack',
  }
}

export async function renderChart(
  stat: StatConfig,
  points: SeriesPoint[],
  windowKey: WindowKey = 'month'
) {
  if (!window.Plotly) {
    throw new Error('Plotly is not available on window')
  }
  const traces = buildTraces(stat, points)
  const layout = buildLayout(stat, points, windowKey)
  const initialTraces = traces.map(trace => ({
    ...trace,
    y: (trace.y as number[]).map(() => 0),
  }))

  await window.Plotly.newPlot(stat.id, initialTraces, layout, {
    displayModeBar: false,
  })

  if (typeof window.Plotly.animate === 'function') {
    return window.Plotly.animate(
      stat.id,
      {
        data: traces.map(trace => ({ y: trace.y })),
      },
      {
        transition: { duration: 450, easing: 'cubic-in-out' },
        frame: { duration: 450, redraw: false },
      }
    )
  }

  return undefined
}
