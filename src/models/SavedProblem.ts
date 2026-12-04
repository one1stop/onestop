import mongoose, { Schema } from 'mongoose';

export interface ISavedProblem {
  userId: mongoose.Types.ObjectId;
  platform: 'github' | 'codeforces' | 'leetcode' | 'codechef';
  problemId: string;
  problemName: string;
  problemUrl: string;
  difficulty: 'easy' | 'medium' | 'hard';
  tags: string[];
  status: 'solved' | 'unsolved';
  bookmarkedAt: Date;
}

const SavedProblemSchema = new Schema<ISavedProblem>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  platform: { type: String, enum: ['github', 'codeforces', 'leetcode', 'codechef'], required: true },
  problemId: { type: String, required: true },
  problemName: { type: String, required: true },
  problemUrl: { type: String, required: true },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
  tags: { type: [String], default: [] },
  status: { type: String, enum: ['solved', 'unsolved'], default: 'unsolved' },
  bookmarkedAt: { type: Date, default: Date.now },
});

// Avoid duplicate bookmarks
SavedProblemSchema.index({ userId: 1, platform: 1, problemId: 1 }, { unique: true });

export default mongoose.models.SavedProblem || mongoose.model<ISavedProblem>('SavedProblem', SavedProblemSchema);
