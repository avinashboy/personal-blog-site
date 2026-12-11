// Data access for password reset tokens. Only a SHA-256 hash of each token is stored; the token itself lives in the email.
import mongoose from 'mongoose';

export const TOKEN_LIFETIME_MS = 60 * 60 * 1000;

const resetTokenSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  createdAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
  usedAt: { type: Date, default: null },
});
// MongoDB removes a token once it has expired; until then it still counts towards the hourly email cap.
resetTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const ResetToken = mongoose.model('ResetToken', resetTokenSchema);

export async function saveResetToken(userId: mongoose.Types.ObjectId, tokenHash: string, now: Date): Promise<void> {
  await ResetToken.create({ userId, tokenHash, createdAt: now, expiresAt: new Date(now.getTime() + TOKEN_LIFETIME_MS) });
}

/** Reset emails sent to this account in the hour before `now`. */
export function countRecentTokens(userId: mongoose.Types.ObjectId, now: Date): Promise<number> {
  return ResetToken.countDocuments({ userId, createdAt: { $gt: new Date(now.getTime() - TOKEN_LIFETIME_MS) } });
}

/** Marks a live token used, in one atomic step so it works only once. Returns its user, or null when expired, used or unknown. */
export async function useResetToken(tokenHash: string, now: Date): Promise<mongoose.Types.ObjectId | null> {
  const token = await ResetToken.findOneAndUpdate(
    { tokenHash, usedAt: null, expiresAt: { $gt: now } },
    { $set: { usedAt: now } },
  ).lean();
  return token?.userId ?? null;
}

/** Retires every other link still waiting for this account. */
export async function retireResetTokens(userId: mongoose.Types.ObjectId, now: Date): Promise<void> {
  await ResetToken.updateMany({ userId, usedAt: null }, { $set: { usedAt: now } });
}

export async function deleteResetTokens(userId: mongoose.Types.ObjectId): Promise<void> {
  await ResetToken.deleteMany({ userId });
}
