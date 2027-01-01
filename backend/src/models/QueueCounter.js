import mongoose from 'mongoose';

const queueCounterSchema = new mongoose.Schema({
  _id: {
    type: String,
    required: true,
    match: [/^\d{4}-\d{2}-\d{2}$/, 'Counter ID must use YYYY-MM-DD format.'],
  },
  seq: {
    type: Number,
    required: true,
    default: 0,
    min: 0,
    validate: {
      validator: Number.isSafeInteger,
      message: 'Counter sequence must be a non-negative safe integer.',
    },
  },
});

export const QueueCounter =
  mongoose.models.QueueCounter || mongoose.model('QueueCounter', queueCounterSchema);
