import mongoose from 'mongoose';

const clinicianSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    specialty: {
      type: String,
      required: true,
      trim: true,
    },
    department: {
      type: String,
      required: true,
      trim: true,
    },
    bio: {
      type: String,
      trim: true,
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

clinicianSchema.index({ specialty: 1, isActive: 1 });
clinicianSchema.index({ department: 1, isActive: 1 });
clinicianSchema.index({ fullName: 'text', specialty: 'text', department: 'text' });

export const Clinician =
  mongoose.models.Clinician || mongoose.model('Clinician', clinicianSchema);
