import mongoose from 'mongoose';

export const QUEUE_STATUSES = [
  'waiting',
  'called',
  'in_consultation',
  'completed',
  'skipped',
];

const queueSchema = new mongoose.Schema(
  {
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      required: true,
    },
    clinicianId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Clinician',
      required: true,
    },
    queueDate: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Queue date must use YYYY-MM-DD format.'],
    },
    ticketNumber: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: QUEUE_STATUSES,
      default: 'waiting',
      required: true,
    },
    checkedInAt: {
      type: Date,
      required: true,
    },
    calledAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    handledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

queueSchema.index({ appointmentId: 1 }, { unique: true });
queueSchema.index({ queueDate: 1, ticketNumber: 1 }, { unique: true });
queueSchema.index({ clinicianId: 1, queueDate: 1, status: 1, checkedInAt: 1 });

export const Queue = mongoose.models.Queue || mongoose.model('Queue', queueSchema);
