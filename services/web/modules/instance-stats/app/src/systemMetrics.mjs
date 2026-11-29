/**
 * Shared system-metric readers (/proc based) + cumulative-counter delta
 * helpers, used by both the daily and the 10-minute collectors.
 */
import { readFileSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

function readProcIntKb(text, key) {
  const m = text.match(new RegExp(`^${key}:\\s+(\\d+)\\s+kB`, 'm'))
  return m ? parseInt(m[1], 10) * 1024 : 0
}

/** Used system memory in bytes (MemTotal - MemAvailable). */
export function usedMemoryBytes() {
  try {
    const text = readFileSync('/proc/meminfo', 'utf8')
    const total = readProcIntKb(text, 'MemTotal')
    const available = readProcIntKb(text, 'MemAvailable')
    return Math.max(0, total - available)
  } catch {
    return 0
  }
}

/** 1-minute load average. */
export function cpuLoad() {
  try {
    return parseFloat(readFileSync('/proc/loadavg', 'utf8').split(/\s+/)[0])
  } catch {
    return 0
  }
}

/** Seconds since boot. */
export function uptimeSeconds() {
  try {
    return parseFloat(readFileSync('/proc/uptime', 'utf8').split(/\s+/)[0])
  } catch {
    return 0
  }
}

/**
 * Per-interface cumulative bytes: Map<iface, [rx, tx]> for all non-loopback
 * interfaces, or null when /proc/net/dev is not readable.
 */
export function cumulativeNetworkPerInterface() {
  try {
    const lines = readFileSync('/proc/net/dev', 'utf8')
      .trim()
      .split('\n')
      .slice(2)
    const result = new Map()
    for (const line of lines) {
      const sep = line.indexOf(':')
      if (sep < 0) continue
      const iface = line.slice(0, sep).trim()
      if (iface === 'lo') continue
      const fields = line
        .slice(sep + 1)
        .trim()
        .split(/\s+/)
        .map(Number)
      const rx = Number.isFinite(fields[0]) ? fields[0] : 0
      const tx = Number.isFinite(fields[8]) ? fields[8] : 0
      result.set(iface, [rx, tx])
    }
    return result
  } catch {
    return null
  }
}

const SECTOR_SIZE = 512
const DISK_NAME_RE =
  /^(sd[a-z]+$|vd[a-z]+$|nvme\d+n\d+p?\d*$|dm-\d+$|xvd[a-z]+$|mmcblk\d+$)/

/** Cumulative disk I/O bytes [read, write] over whole-disk devices. */
export function cumulativeDiskIoBytes() {
  try {
    const lines = readFileSync('/proc/diskstats', 'utf8').trim().split('\n')
    let read = 0
    let write = 0
    for (const line of lines) {
      const f = line.trim().split(/\s+/)
      if (f.length < 10) continue
      if (!DISK_NAME_RE.test(f[2])) continue
      read += (Number(f[5]) || 0) * SECTOR_SIZE
      write += (Number(f[9]) || 0) * SECTOR_SIZE
    }
    return [read, write]
  } catch {
    return null
  }
}

/** Used bytes [/, /var/lib/overleaf, /tmp] (zeros on failure). */
export async function diskUsageBytes() {
  try {
    const { stdout } = await execFileAsync('df', [
      '-B1',
      '/',
      '/var/lib/overleaf',
      '/tmp',
    ])
    const lines = stdout.trim().split('\n').slice(1)
    const used = lines.map(l => {
      // df -B1 output: Filesystem, 1B-blocks, Used, Available, Capacity, Mount
      const f = l.trim().split(/\s+/)
      return Number.isFinite(Number(f[2])) ? Number(f[2]) : 0
    })
    return [used[0] || 0, used[1] || 0, used[2] || 0]
  } catch {
    return [0, 0, 0]
  }
}
