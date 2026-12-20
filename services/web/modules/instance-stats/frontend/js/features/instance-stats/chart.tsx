import React from 'react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { SeriesPoint, StatConfig, WindowKey } from './types'

export function isFastWindow(window: WindowKey): boolean {
  return (
    window === 'hour' ||
    window === '6h' ||
    window === 'day' ||
    window === 'week'
  )
}

function fmtXTick(t: number, fast: boolean): string {
  const d = new Date(t)
  return fast
    ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString([], { day: 'numeric', month: 'short' })
}

function fmtNumber(value: number): string {
  if (value === 0) return '0'
  const abs = Math.abs(value)
  if (abs >= 1000) return value.toLocaleString(undefined, { maximumFractionDigits: 0 })
  if (abs >= 10) return value.toLocaleString(undefined, { maximumFractionDigits: 1 })
  if (abs >= 1) return value.toLocaleString(undefined, { maximumFractionDigits: 2 })
  return value.toLocaleString(undefined, { maximumFractionDigits: 3 })
}

function fmtXFull(t: number, fast: boolean): string {
  const d = new Date(t)
  return fast
    ? d.toLocaleString([], {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : d.toLocaleDateString([], {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
}

interface StatChartProps {
  stat: StatConfig
  points: SeriesPoint[]
  window: WindowKey
}

export function StatChart({ stat, points, window }: StatChartProps) {
  const fast = isFastWindow(window)
  const hasData = (i: number) => points.some(p => p.values[i] !== null && p.values[i] !== undefined)
  const series = stat.labels
    .map((label, i) => ({ label, i }))
    .filter(s => hasData(s.i))
  const data = points.map(p => {
    const row: Record<string, number | null> = { day: p.day }
    for (const s of series) {
      const v = p.values[s.i]
      row[s.label] = v === null || v === undefined ? null : v
    }
    return row
  })

  return (
    <div style={{ width: '100%', height: 380 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 10, right: 24, bottom: 10, left: 16 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e3e3e3" />
          <XAxis
            dataKey="day"
            type="number"
            domain={['dataMin', 'dataMax']}
            tickFormatter={(t: number) => fmtXTick(t, fast)}
            tick={{ fontSize: 12 }}
            minTickGap={24}
          />
          <YAxis
            tickFormatter={(v: unknown) =>
              typeof v === 'number' ? fmtNumber(stat.transform(v)) : String(v)
            }
            width={stat.ylabel ? 80 : 60}
            tick={{ fontSize: 12 }}
            label={
              stat.ylabel
                ? { value: stat.ylabel, angle: -90, position: 'insideLeft', style: { fontSize: 12, fill: '#555' } }
                : undefined
            }
          />
          <Tooltip
            labelFormatter={(l: unknown) =>
              fmtXFull(Number(l), fast)
            }
            formatter={(value: unknown, name: unknown) => [
              typeof value === 'number' && !Number.isNaN(value)
                ? fmtNumber(stat.transform(value))
                : '—',
              String(name),
            ]}
          />
          {series.length > 1 && (
            <Legend wrapperStyle={{ fontSize: 12 }} />
          )}
          {series.map((s, i) => (
            <Line
              key={s.label}
              type="monotone"
              dataKey={s.label}
              stroke={stat.colors[s.i % stat.colors.length]}
              strokeWidth={2}
              dot={{ r: 4, strokeWidth: 0, fill: stat.colors[s.i % stat.colors.length] }}
              activeDot={{ r: 7 }}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export default StatChart
