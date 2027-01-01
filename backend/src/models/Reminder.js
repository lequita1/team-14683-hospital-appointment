import mongoose from 'mongoose';

export const REMINDER_CHANNELS = ['email', 'sms', 'in_app'];
export const REMINDER_STATUSES = ['pending', 'sent', 'failed', 'cancelled'];
export const REMINDER_MODES = ['sandbox'];

const reminderLogSchema = new mongoose.Schema(
  {
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      required: true,
    },
    channel: {
      type: String,
      enum: REMINDER_CHANNELS,
      required: true,
    },
    scheduledFor: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: REMINDER_STATUSES,
      default: 'pending',
      required: true,
    },
    sentAt: {
      type: Date,
      default: null,
    },
    attemptCount: {
      type: Number,
      default: 0,
      min: 0,
      required: true,
    },
    mode: {
      type: String,
      enum: REMINDER_MODES,
      default: 'sandbox',
      required: true,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    createdBy: {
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

reminderLogSchema.index({ appointmentId: 1, createdAt: -1 });
reminderLogSchema.index({ status: 1, scheduledFor: 1 });

export const Reminder =
  mongoose.models.Reminder || mongoose.model('Reminder', reminderLogSchema);
