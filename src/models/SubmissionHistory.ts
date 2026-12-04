import mongoose, { Schema } from 'mongoose';

export interface ISubmissionHistory {
  userId: mongoose.Types.ObjectId;
  platform: 'github' | 'codeforces' | 'leetcode' | 'codechef';
  problemId: string;
  problemName: string;
  problemUrl: string;
  verdict: string; // 'Accepted' | 'Wrong Answer' | 'Committed' | etc.
  language?: string;
  submittedAt: Date;
}

const SubmissionHistorySchema = new Schema<ISubmissionHistory>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  platform: { type: String, enum: ['github', 'codeforces', 'leetcode', 'codechef'], required: true },
  problemId: { type: String, required: true },
  problemName: { type: String, required: true },
  problemUrl: { type: String, required: true },
  verdict: { type: String, required: true },
  language: { type: String, default: '' },
  submittedAt: { type: Date, required: true },
});

// Index to query recent submissions for a user
SubmissionHistorySchema.index({ userId: 1, submittedAt: -1 });
// Unique constraint to avoid duplicating records
SubmissionHistorySchema.index({ userId: 1, platform: 1, problemId: 1, submittedAt: 1 }, { unique: true });

export default mongoose.models.SubmissionHistory || mongoose.model<ISubmissionHistory>('SubmissionHistory', SubmissionHistorySchema);
