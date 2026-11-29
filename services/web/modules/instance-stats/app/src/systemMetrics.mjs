/**
 * Local system metrics, based on the `systeminformation` package.
 *
 * Absolute values (memory, load, uptime, disk usage) are read directly.
 * I/O rates (disk, network) are derived by sampling si.fsStats() /
 * si.networkStats() twice with a short interval — these APIs report
 * per-second rates since the previous call within this process.
 */
import si from 'systeminformation'

const sleep = ms => new Promise(r => setTimeout(r, ms))
const SAMPLE_INTERVAL_MS = 2000

function mountUsedBytes(fsUsage, mount) {
  const entry = fsUsage.find(
    f => f.mount === mount || (mount !== '/' && f.mount.startsWith(mount))
  )
  return entry ? entry.used : 0
}

function topNetIface(rates, key) {
  let top = null
  let topVal = -1
  for (const [iface, [rx, tx]] of rates) {
    const val = key === 'rx' ? rx : tx
    if (val > topVal) {
      topVal = val
      top = iface
    }
  }
  return top
}

/**
 * One snapshot of all system metrics.
 * @returns {Promise<{
 *   memoryBytes: number,
 *   cpuLoad: number,
 *   uptimeSeconds: number,
 *   diskUsageBytes: number[],
 *   diskIoPerSec: [number, number],
 *   netTotalPerSec: [number, number],
 *   netIfRates: Map<string, [number, number]>,
 *   topNetIface: string | null,
 * }>}
 */
export async function getSystemSnapshot() {
  const [mem, load, time, fsUsage] = await Promise.all([
    si.mem(),
    si.load(),
    si.time(),
    si.fsUsage(),
  ])

  // I/O rates: sample twice to let si.* establish a baseline
  await si.fsStats()
  await si.networkStats()
  await sleep(SAMPLE_INTERVAL_MS)
  const fs2 = await si.fsStats()
  const net2 = await si.networkStats()

  const diskRead = fs2
    .filter(f => f.fs && !f.fs.startsWith('loop') && !f.fs.startsWith('ram'))
    .reduce((sum, f) => sum + (f.readBytes || 0), 0)
  const diskWrite = fs2
    .filter(f => f.fs && !f.fs.startsWith('loop') && !f.fs.startsWith('ram'))
    .reduce((sum, f) => sum + (f.writeBytes || 0), 0)

  const netIfRates = new Map()
  let rxTotal = 0
  let txTotal = 0
  for (const n of net2) {
    const rx = n.rxBytes || 0
    const tx = n.txBytes || 0
    if (n.iface === 'lo') continue
    netIfRates.set(n.iface, [rx, tx])
    rxTotal += rx
    txTotal += tx
  }

  return {
    memoryBytes: mem.used,
    cpuLoad: load.currentLoad,
    uptimeSeconds: time.uptime,
    diskUsageBytes: [
      mountUsedBytes(fsUsage, '/'),
      mountUsedBytes(fsUsage, '/var/lib/overleaf'),
      mountUsedBytes(fsUsage, '/tmp'),
    ],
    diskIoPerSec: [diskRead, diskWrite],
    netTotalPerSec: [rxTotal, txTotal],
    netIfRates,
    topNetIface: topNetIface(netIfRates, 'rx'),
  }
}
