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
  const data = points.map(p => {
    const row: Record<string, number> = { day: p.day }
    stat.labels.forEach((label, i) => {
      row[label] = p.values[i] ?? 0
    })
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
            allowDuplicatedCategory={false}
          />
          <YAxis
            tickFormatter={(v: unknown) =>
              typeof v === 'number' ? fmtNumber(stat.transform(v)) : String(v)
            }
            width={72}
            tick={{ fontSize: 12 }}
          />
          <Tooltip
            labelFormatter={(l: unknown) =>
              fmtXFull(Number(l), fast)
            }
            formatter={(value: unknown, name: unknown) => [
              fmtNumber(stat.transform(Number(value))),
              String(name),
            ]}
          />
          {stat.labels.length > 1 && (
            <Legend wrapperStyle={{ fontSize: 12 }} />
          )}
          {stat.labels.map((label, i) => (
            <Line
              key={label}
              type="monotone"
              dataKey={label}
              stroke={stat.colors[i % stat.colors.length]}
              strokeWidth={2}
              dot={{ r: 2 }}
              activeDot={{ r: 4 }}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export default StatChart
