import mongoose from 'mongoose';

export const SLOT_STATUSES = ['available', 'booked', 'blocked'];

const slotSchema = new mongoose.Schema(
  {
    clinicianId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Clinician',
      required: true,
    },
    scheduleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Schedule',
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
    status: {
      type: String,
      enum: SLOT_STATUSES,
      default: 'available',
      required: true,
    },
    activeAppointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      default: null,
    },
    version: {
      type: Number,
      default: 0,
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

slotSchema.index({ clinicianId: 1, startAt: 1 }, { unique: true });
slotSchema.index({ clinicianId: 1, status: 1, startAt: 1 });

export const Slot = mongoose.models.Slot || mongoose.model('Slot', slotSchema);
