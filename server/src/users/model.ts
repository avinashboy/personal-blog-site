// The User record as stored in MongoDB. The password hash never leaves the server.
import mongoose, { type InferSchemaType } from 'mongoose';

export const ROLES = ['writer', 'admin'] as const;

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String, required: true },
    // Goes up with every new password and every suspension; a login session only counts while it carries the current number.
    passwordVersion: { type: Number, default: 0, required: true },
    role: { type: String, enum: ROLES, default: 'writer', required: true },
    suspended: { type: Boolean, default: false, required: true },
    // Set once a confirmed Delete account has begun, so no new password can be set on an account that is going away.
    deleting: { type: Boolean, default: false, required: true },
    failedLogins: { type: Number, default: 0, required: true },
    failedLoginsSince: { type: Date, default: null },
    lockUntil: { type: Date, default: null },
    // When reset emails went out in the last hour; the cap is checked and recorded here in one atomic update.
    resetEmailsAt: { type: [Date], default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export type UserDoc = InferSchemaType<typeof userSchema> & { _id: mongoose.Types.ObjectId };

export const User = mongoose.model('User', userSchema);
