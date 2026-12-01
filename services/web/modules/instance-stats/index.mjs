import logger from '@overleaf/logger'
import Settings from '@overleaf/settings'

let InstanceStatsModule = {}

if (Settings.instanceStats?.enabled) {
  logger.debug({}, 'Enabling instance-stats module')
  const { default: InstanceStatsRouter } = await import(
    './app/src/InstanceStatsRouter.mjs'
  )
  const { registerInstanceStatsMetrics } = await import('./app/src/metrics.mjs')
  registerInstanceStatsMetrics()
  InstanceStatsModule = {
    router: InstanceStatsRouter,
  }
}

export default InstanceStatsModule
