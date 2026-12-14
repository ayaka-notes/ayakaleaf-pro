import mongoose from '../../../../../app/src/infrastructure/Mongoose.mjs'

const { Schema } = mongoose

const InstanceStatSchema = new Schema(
  {
    // Metric identifier
    statKey: { type: String, required: true, index: true },
    // Collection bucket: day metrics use UTC midnight, fast (system)
    // metrics use 10-minute aligned timestamps.
    day: { type: Date, required: true, index: true },
    // Bucket granularity: 'day' (default) or '10m'
    granularity: { type: String, required: true, default: 'day', index: true },
    // Values for the stacked bar series.
    // For 1-series metrics: [y1]
    // For 2+ series metrics: [y1, y2, ...]
    values: { type: [Number], required: true, default: [] },
    generatedAt: { type: Date, required: true, default: () => new Date() },
  },
  { minimize: false }
)

InstanceStatSchema.index(
  { statKey: 1, granularity: 1, day: 1 },
  { unique: true }
)

export const InstanceStat = mongoose.model(
  'InstanceStat',
  InstanceStatSchema,
  'instanceStats'
)
