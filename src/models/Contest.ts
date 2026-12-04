import mongoose, { Schema, Document } from 'mongoose';

export interface IContest extends Document {
  platform: string; // 'codeforces' | 'leetcode' | 'codechef' | extensible string
  contestId: string; // Platform-specific unique ID (e.g., '2045', 'weekly-contest-517', 'START253')
  name: string;
  startTime: Date;
  endTime: Date;
  durationSeconds: number;
  url: string;
  status: 'upcoming' | 'running' | 'finished';
  lastUpdated: Date;
}

const ContestSchema = new Schema<IContest>({
  platform: {
    type: String,
    required: true,
    index: true,
  },
  contestId: {
    type: String,
    required: true,
  },
  name: {
    type: String,
    required: true,
  },
  startTime: {
    type: Date,
    required: true,
    index: true,
  },
  endTime: {
    type: Date,
    required: true,
  },
  durationSeconds: {
    type: Number,
    required: true,
  },
  url: {
    type: String,
    required: true,
  },
  status: {
    type: String,
    enum: ['upcoming', 'running', 'finished'],
    default: 'upcoming',
    index: true,
  },
  lastUpdated: {
    type: Date,
    default: Date.now,
  },
});

// Unique compound index to prevent duplicate contests across scheduled refresh jobs
ContestSchema.index({ platform: 1, contestId: 1 }, { unique: true });

// Compound index for time-range filtering and status queries
ContestSchema.index({ startTime: 1, status: 1 });

export default mongoose.models.Contest || mongoose.model<IContest>('Contest', ContestSchema);
