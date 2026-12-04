import mongoose, { Schema } from 'mongoose';

export interface IPlatformStats {
  userId: mongoose.Types.ObjectId;
  platform: 'github' | 'codeforces' | 'leetcode' | 'codechef';
  handle: string;
  rating: number | null;
  maxRating: number | null;
  rank: string | null;
  problemsSolved: number;
  contestsAttended: number;
  status: 'connected' | 'error' | 'pending';
  fetchedAt: Date;
}

const PlatformStatsSchema = new Schema<IPlatformStats>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  platform: { type: String, enum: ['github', 'codeforces', 'leetcode', 'codechef'], required: true },
  handle: { type: String, required: true },
  rating: { type: Number, default: null },
  maxRating: { type: Number, default: null },
  rank: { type: String, default: null },
  problemsSolved: { type: Number, default: 0 },
  contestsAttended: { type: Number, default: 0 },
  status: { type: String, enum: ['connected', 'error', 'pending'], default: 'pending' },
  fetchedAt: { type: Date, default: Date.now },
});

// Compound index to speed up retrieving latest stats or stats history per user
PlatformStatsSchema.index({ userId: 1, platform: 1, fetchedAt: -1 });

export default mongoose.models.PlatformStats || mongoose.model<IPlatformStats>('PlatformStats', PlatformStatsSchema);
