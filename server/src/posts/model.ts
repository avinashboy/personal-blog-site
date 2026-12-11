// The Post record as stored in MongoDB. Dates are BSON dates, which MongoDB always keeps in UTC.
import mongoose, { type InferSchemaType } from 'mongoose';

export const POST_STATUSES = ['draft', 'published'] as const;

const postSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, default: '' },
    slug: { type: String, required: true },
    markdown: { type: String, default: '' },
    excerpt: { type: String, default: '' },
    status: { type: String, enum: POST_STATUSES, default: 'draft', required: true },
    hidden: { type: Boolean, default: false, required: true },
    deletedAt: { type: Date, default: null },
    firstPublishedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// One slug per writer, trashed posts included, so a restore never clashes.
postSchema.index({ userId: 1, slug: 1 }, { unique: true });
postSchema.index({ userId: 1, createdAt: -1 });
// Trashed posts are removed for good this long after deletion. MongoDB's TTL monitor skips posts whose deletedAt is null.
export const TRASH_DAYS = 30;
postSchema.index({ deletedAt: 1 }, { expireAfterSeconds: TRASH_DAYS * 24 * 60 * 60 });

export type PostDoc = InferSchemaType<typeof postSchema> & { _id: mongoose.Types.ObjectId; createdAt: Date; updatedAt: Date };

export const Post = mongoose.model('Post', postSchema);
