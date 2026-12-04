import mongoose, { Schema } from 'mongoose';

export interface IFeaturedProject {
  repoId: number;
  name: string;
  fullName: string;
  description?: string;
  url: string;
  language?: string;
  topics?: string[];
  stars?: number;
  forks?: number;
  updatedAt?: Date;
}

export interface IEducation {
  institution: string;
  degree: string;
  fieldOfStudy?: string;
  startYear?: number;
  endYear?: number;
}

export interface IExperience {
  company: string;
  role: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  current?: boolean;
}

export interface IUser {
  name: string;
  displayName?: string;
  username?: string;
  email: string;
  passwordHash: string;

  profilePicture?: string;
  headline?: string;
  bio?: string;
  location?: string;
  country?: string;

  linkedinUrl?: string;
  portfolioUrl?: string;

  skills?: string[];
  featuredProjects?: IFeaturedProject[];
  education?: IEducation[];
  experience?: IExperience[];

  isVerified: boolean;

  verificationCodeHash?: string;
  verificationCodeExpiresAt?: Date;
  verificationAttempts?: number;

  resetCodeHash?: string;
  resetCodeExpiresAt?: Date;

  githubUsername?: string;
  codeforcesHandle?: string;
  leetcodeUsername?: string;
  codechefUsername?: string;

  createdAt: Date;
  updatedAt: Date;
}

const FeaturedProjectSchema = new Schema<IFeaturedProject>(
  {
    repoId: { type: Number, required: true },
    name: { type: String, required: true },
    fullName: { type: String, required: true },
    description: { type: String, default: '' },
    url: { type: String, required: true },
    language: { type: String, default: '' },
    topics: { type: [String], default: [] },
    stars: { type: Number, default: 0 },
    forks: { type: Number, default: 0 },
    updatedAt: { type: Date, default: null },
  },
  { _id: false }
);

const EducationSchema = new Schema<IEducation>(
  {
    institution: { type: String, required: true, trim: true },
    degree: { type: String, required: true, trim: true },
    fieldOfStudy: { type: String, default: '', trim: true },
    startYear: { type: Number },
    endYear: { type: Number },
  },
  { _id: false }
);

const ExperienceSchema = new Schema<IExperience>(
  {
    company: { type: String, required: true, trim: true },
    role: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    startDate: { type: String, default: '' },
    endDate: { type: String, default: '' },
    current: { type: Boolean, default: false },
  },
  { _id: false }
);

const UserSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    displayName: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    username: {
      type: String,
      trim: true,
      lowercase: true,
      sparse: true,
      maxlength: 30,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },

    profilePicture: {
      type: String,
      default: '',
    },
    headline: {
      type: String,
      trim: true,
      maxlength: 150,
      default: '',
    },
    bio: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    location: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    country: {
      type: String,
      trim: true,
      maxlength: 10,
      default: '',
    },

    linkedinUrl: {
      type: String,
      trim: true,
      default: '',
    },
    portfolioUrl: {
      type: String,
      trim: true,
      default: '',
    },

    skills: {
      type: [String],
      default: [],
    },
    featuredProjects: {
      type: [FeaturedProjectSchema],
      default: [],
    },
    education: {
      type: [EducationSchema],
      default: [],
    },
    experience: {
      type: [ExperienceSchema],
      default: [],
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    verificationCodeHash: { type: String, default: undefined },
    verificationCodeExpiresAt: { type: Date, default: undefined },
    verificationAttempts: { type: Number, default: 0 },

    resetCodeHash: { type: String, default: undefined },
    resetCodeExpiresAt: { type: Date, default: undefined },

    githubUsername: { type: String, default: '' },
    codeforcesHandle: { type: String, default: '' },
    leetcodeUsername: { type: String, default: '' },
    codechefUsername: { type: String, default: '' },
  },
  {
    timestamps: true, // adds createdAt + updatedAt automatically
  }
);

// Indexes
UserSchema.index({ username: 1 }, { unique: true, sparse: true });

if (process.env.NODE_ENV === 'development' && mongoose.models.User) {
  delete (mongoose.models as any).User;
}

export default mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
