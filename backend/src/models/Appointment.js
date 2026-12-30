import mongoose from 'mongoose';

export const APPOINTMENT_STATUSES = [
  'booked',
  'checked_in',
  'completed',
  'cancelled',
  'rescheduled',
  'no_show',
];

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: APPOINTMENT_STATUSES,
      required: true,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reason: {
      type: String,
      trim: true,
    },
    changedAt: {
      type: Date,
      required: true,
    },
  },
  { _id: false }
);

const reminderSchema = new mongoose.Schema(
  {
    channel: {
      type: String,
      enum: ['email', 'sms', 'in_app'],
      required: true,
    },
    scheduledFor: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'sent', 'failed', 'cancelled'],
      required: true,
    },
    sentAt: {
      type: Date,
    },
  },
  { _id: false }
);

const noteSchema = new mongoose.Schema(
  {
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    authorRole: {
      type: String,
      enum: ['clinician', 'receptionist'],
      required: true,
    },
    visibility: {
      type: String,
      enum: ['clinician_only', 'staff_internal'],
      required: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
    },
    createdAt: {
      type: Date,
      required: true,
    },
  },
  { _id: false }
);

const appointmentSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
    },
    clinicianId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Clinician',
      required: true,
    },
    slotId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Slot',
      required: true,
    },
    startAt: {
      type: Date,
      required: true,
    },
    endAt: {
      type: Date,
      required: true,
      validate: {
        validator(value) {
          return this.startAt instanceof Date && value > this.startAt;
        },
        message: 'End time must be later than start time.',
      },
    },
    reasonForVisit: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    status: {
      type: String,
      enum: APPOINTMENT_STATUSES,
      default: 'booked',
      required: true,
    },
    statusHistory: {
      type: [statusHistorySchema],
      required: true,
      validate: {
        validator(history) {
          return history.length > 0;
        },
        message: 'At least one status history entry is required.',
      },
    },
    reminder: {
      type: reminderSchema,
    },
    notes: {
      type: [noteSchema],
      default: [],
      select: false,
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

appointmentSchema.index(
  { slotId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['booked', 'checked_in', 'completed'] },
    },
  }
);
appointmentSchema.index({ patientId: 1, createdAt: -1 });
appointmentSchema.index({ clinicianId: 1, status: 1, createdAt: -1 });

export const Appointment =
  mongoose.models.Appointment || mongoose.model('Appointment', appointmentSchema);
