import mongoose from 'mongoose';

const LOCAL_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const scheduleSchema = new mongoose.Schema(
  {
    clinicianId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Clinician',
      required: true,
    },
    dayOfWeek: {
      type: Number,
      min: 0,
      max: 6,
      validate: {
        validator(value) {
          return Number.isInteger(value);
        },
        message: 'Day of week must be an integer between 0 and 6.',
      },
    },
    effectiveFrom: {
      type: Date,
    },
    effectiveTo: {
      type: Date,
    },
    startTime: {
      type: String,
      required: true,
      match: [LOCAL_TIME_PATTERN, 'Start time must be in 24-hour HH:mm format.'],
    },
    endTime: {
      type: String,
      required: true,
      match: [LOCAL_TIME_PATTERN, 'End time must be in 24-hour HH:mm format.'],
      validate: {
        validator(value) {
          const hasEffectiveFrom = this.effectiveFrom != null;
          const hasEffectiveTo = this.effectiveTo != null;
          const hasEffectiveRange = hasEffectiveFrom && hasEffectiveTo;
          const hasNoPartialRange = hasEffectiveFrom === hasEffectiveTo;
          const validEffectiveRange =
            !hasEffectiveRange || this.effectiveTo >= this.effectiveFrom;

          return (
            LOCAL_TIME_PATTERN.test(this.startTime) &&
            LOCAL_TIME_PATTERN.test(value) &&
            value > this.startTime &&
            hasNoPartialRange &&
            validEffectiveRange &&
            (this.dayOfWeek != null || hasEffectiveRange)
          );
        },
        message:
          'Provide a day of week or a complete effective date range, and ensure the schedule range and times are ordered.',
      },
    },
    slotDurationMinutes: {
      type: Number,
      required: true,
      min: 10,
      max: 120,
      validate: {
        validator(value) {
          return Number.isInteger(value);
        },
        message: 'Slot duration must be an integer number of minutes.',
      },
    },
    isActive: {
      type: Boolean,
      default: true,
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

scheduleSchema.index({ clinicianId: 1, isActive: 1, dayOfWeek: 1 });

export const Schedule = mongoose.models.Schedule || mongoose.model('Schedule', scheduleSchema);
