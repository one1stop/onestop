import mongoose, { Schema, Document } from 'mongoose';

export interface ILeetcodeProblem extends Document {
  questionNo: number;
  title: string;
  slug: string;
  difficulty: string;
  url: string;
  statement?: string;
  constraints?: string[];
  examples?: any[];
  inputFormat?: string;
  outputFormat?: string;
  functionSignature?: string;
  codeSnippets?: Record<string, string>;
  sampleTestCases?: Array<{
    id: number;
    name: string;
    input: string;
    expectedOutput: string;
  }>;
  topicTags?: string[];
  isPremium: boolean;
  source: string;
  lastSyncedAt: Date;
}

const LeetcodeProblemSchema = new Schema<ILeetcodeProblem>(
  {
    questionNo: {
      type: Number,
      required: true,
      unique: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      index: true,
      trim: true,
    },
    difficulty: {
      type: String,
      default: 'Medium',
    },
    url: {
      type: String,
      required: true,
    },
    statement: {
      type: String,
      default: '',
    },
    constraints: {
      type: [String],
      default: [],
    },
    examples: {
      type: Schema.Types.Mixed,
      default: [],
    },
    inputFormat: {
      type: String,
      default: '',
    },
    outputFormat: {
      type: String,
      default: '',
    },
    functionSignature: {
      type: String,
      default: '',
    },
    codeSnippets: {
      type: Schema.Types.Mixed,
      default: {},
    },
    sampleTestCases: [
      {
        id: { type: Number, required: true },
        name: { type: String, required: true },
        input: { type: String, default: '' },
        expectedOutput: { type: String, default: '' },
      },
    ],
    topicTags: {
      type: [String],
      default: [],
    },
    isPremium: {
      type: Boolean,
      default: false,
    },
    source: {
      type: String,
      default: 'leetcode',
    },
    lastSyncedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: 'leetcodeProblems',
    timestamps: true,
  }
);

// Unique index on questionNo to strictly prevent duplicate problem entries
LeetcodeProblemSchema.index({ questionNo: 1 }, { unique: true });
LeetcodeProblemSchema.index({ slug: 1 });

export default mongoose.models.LeetcodeProblem ||
  mongoose.model<ILeetcodeProblem>('LeetcodeProblem', LeetcodeProblemSchema);
