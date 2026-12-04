'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import { 
  LayoutDashboard, 
  Terminal, 
  BookMarked, 
  Settings, 
  LogOut, 
  Calendar as CalendarIcon,
  User as UserIcon,
  Edit3,
  ExternalLink,
  Github,
  Linkedin,
  Globe,
  GraduationCap,
  Briefcase,
  Code2,
  Sparkles,
  Star,
  GitFork,
  CheckCircle2,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { CountryFlag, getCountryName } from '@/lib/countries';

interface FeaturedProject {
  repoId: number;
  name: string;
  fullName: string;
  description?: string;
  url: string;
  language?: string;
  topics?: string[];
  stars?: number;
  forks?: number;
}

interface Education {
  institution: string;
  degree: string;
  fieldOfStudy?: string;
  startYear?: number;
  endYear?: number;
}

interface Experience {
  company: string;
  role: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  current?: boolean;
}

interface PlatformAccount {
  platform: string;
  name: string;
  handle: string;
  url: string;
}

interface ProfileData {
  id: string;
  username: string;
  displayName: string;
  email: string;
  profilePicture?: string;
  headline?: string;
  bio?: string;
  country?: string;
  links: {
    github?: string;
    linkedin?: string;
    portfolio?: string;
  };
  skills: string[];
  featuredProjects: FeaturedProject[];
  education: Education[];
  experience: Experience[];
  platformAccounts: PlatformAccount[];
  createdAt?: string;
}

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/profile', { cache: 'no-store' });
      if (!res.ok) {
        if (res.status === 401) {
          router.push('/login?next=/profile');
          return;
        }
        throw new Error(`Failed to load profile (${res.status})`);
      }
      const data = await res.json();
      setProfile(data);
    } catch (err: any) {
      console.error('Error loading profile:', err);
      setError(err.message || 'Unable to load your profile. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const getInitials = (name: string) => {
    if (!name) return 'U';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  return (
    <div className="flex h-screen bg-[#09090b] text-zinc-100 overflow-hidden font-sans">
      {/* Sidebar Navigation */}
      <Sidebar user={profile} />

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto px-8 py-8">
        {loading ? (
          <div className="max-w-4xl mx-auto space-y-6 animate-pulse">
            <div className="h-64 bg-zinc-900/60 rounded-3xl border border-zinc-800" />
            <div className="h-32 bg-zinc-900/40 rounded-2xl border border-zinc-800" />
            <div className="h-48 bg-zinc-900/40 rounded-2xl border border-zinc-800" />
          </div>
        ) : error ? (
          <div className="max-w-md mx-auto mt-20 p-8 bg-zinc-900/80 border border-zinc-800 rounded-3xl text-center space-y-4">
            <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
            <h3 className="text-lg font-bold text-white">Profile Error</h3>
            <p className="text-sm text-zinc-400">{error}</p>
            <button
              onClick={fetchProfile}
              className="px-6 py-2.5 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-violet-600/30 transition-all"
            >
              Retry
            </button>
          </div>
        ) : profile ? (
          <div className="max-w-4xl mx-auto space-y-8 pb-16">
            {/* ── 1. Profile Header Card ─────────────────────────────────────── */}
            <div className="relative bg-gradient-to-b from-zinc-900/90 to-zinc-900/50 border border-zinc-800/80 rounded-3xl p-8 shadow-2xl backdrop-blur-xl overflow-hidden">
              {/* Background ambient glow */}
              <div className="absolute top-0 right-0 w-80 h-80 bg-violet-600/10 blur-3xl -z-10 rounded-full pointer-events-none" />
              <div className="absolute bottom-0 left-0 w-80 h-80 bg-indigo-600/10 blur-3xl -z-10 rounded-full pointer-events-none" />

              <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-6">
                <div className="flex flex-col md:flex-row items-center gap-6 text-center md:text-left">
                  {/* Avatar */}
                  <div className="relative group">
                    {profile.profilePicture ? (
                      <img
                        src={profile.profilePicture}
                        alt={profile.displayName}
                        className="w-28 h-28 rounded-full object-cover border-2 border-violet-500/40 shadow-2xl"
                      />
                    ) : (
                      <div className="w-28 h-28 rounded-full bg-gradient-to-tr from-violet-600 via-indigo-600 to-purple-700 flex items-center justify-center text-3xl font-extrabold text-white shadow-xl shadow-violet-600/30 border-2 border-white/10">
                        {getInitials(profile.displayName)}
                      </div>
                    )}
                  </div>

                  {/* Name & Headline */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                      <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight">
                        {profile.displayName}
                      </h1>
                      <span className="px-2.5 py-0.5 rounded-full bg-zinc-800/80 text-zinc-400 text-xs font-mono font-medium border border-zinc-700/50">
                        @{profile.username}
                      </span>
                    </div>

                    {profile.headline && (
                      <p className="text-sm text-zinc-300 font-medium max-w-lg leading-relaxed">
                        {profile.headline}
                      </p>
                    )}

                    {profile.country && (
                      <div className="flex items-center justify-center md:justify-start gap-1.5 text-xs text-zinc-300 font-medium">
                        <CountryFlag code={profile.country} className="w-4 h-3 object-cover rounded-xs shadow-xs" />
                        <span>{getCountryName(profile.country)}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Edit Profile Action Button */}
                <div className="shrink-0">
                  <Link
                    href="/profile/edit"
                    className="flex items-center gap-2 px-5 py-2.5 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-violet-600/30 transition-all hover:scale-105 active:scale-95"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit Profile</span>
                  </Link>
                </div>
              </div>

              {/* Professional Links (Rendered ONLY if link exists) */}
              {(profile.links.github || profile.links.linkedin || profile.links.portfolio) && (
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 mt-6 pt-6 border-t border-zinc-800/80">
                  {profile.links.github && (
                    <a
                      href={profile.links.github}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 px-4 py-2 bg-zinc-800/80 hover:bg-zinc-800 text-zinc-200 hover:text-white rounded-xl text-xs font-semibold border border-zinc-700/60 transition-all hover:border-zinc-500"
                    >
                      <Github className="w-4 h-4 text-zinc-300" />
                      <span>GitHub</span>
                      <ExternalLink className="w-3 h-3 text-zinc-400 ml-0.5" />
                    </a>
                  )}

                  {profile.links.linkedin && (
                    <a
                      href={profile.links.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 px-4 py-2 bg-blue-950/40 hover:bg-blue-900/50 text-blue-200 hover:text-white rounded-xl text-xs font-semibold border border-blue-800/40 transition-all hover:border-blue-600"
                    >
                      <Linkedin className="w-4 h-4 text-blue-400" />
                      <span>LinkedIn</span>
                      <ExternalLink className="w-3 h-3 text-blue-300 ml-0.5" />
                    </a>
                  )}

                  {profile.links.portfolio && (
                    <a
                      href={profile.links.portfolio}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 px-4 py-2 bg-purple-950/40 hover:bg-purple-900/50 text-purple-200 hover:text-white rounded-xl text-xs font-semibold border border-purple-800/40 transition-all hover:border-purple-600"
                    >
                      <Globe className="w-4 h-4 text-purple-400" />
                      <span>Portfolio</span>
                      <ExternalLink className="w-3 h-3 text-purple-300 ml-0.5" />
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* ── 2. About Section (Rendered ONLY if bio exists) ───────────── */}
            {profile.bio && (
              <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-3xl p-6 shadow-xl backdrop-blur-xl space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-violet-400 uppercase tracking-wider">
                  <Sparkles className="w-4 h-4" />
                  <span>About</span>
                </div>
                <p className="text-zinc-300 text-sm leading-relaxed whitespace-pre-line">
                  {profile.bio}
                </p>
              </div>
            )}

            {/* ── 3. Skills Section (Rendered ONLY if skills.length > 0) ───── */}
            {profile.skills && profile.skills.length > 0 && (
              <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-3xl p-6 shadow-xl backdrop-blur-xl space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-violet-400 uppercase tracking-wider">
                    <Code2 className="w-4 h-4" />
                    <span>Skills ({profile.skills.length})</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {profile.skills.map((skill, index) => (
                    <span
                      key={index}
                      className="px-3.5 py-1.5 bg-zinc-800/90 hover:bg-zinc-800 border border-zinc-700/60 hover:border-violet-500/40 text-zinc-200 text-xs font-medium rounded-xl transition-all shadow-sm flex items-center gap-1.5"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-violet-400" />
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* ── 4. Featured Projects (Rendered ONLY if featuredProjects.length > 0) */}
            {profile.featuredProjects && profile.featuredProjects.length > 0 && (
              <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-3xl p-6 shadow-xl backdrop-blur-xl space-y-5">
                <div className="flex items-center gap-2 text-xs font-bold text-violet-400 uppercase tracking-wider">
                  <Github className="w-4 h-4" />
                  <span>Featured GitHub Projects ({profile.featuredProjects.length})</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {profile.featuredProjects.map((project) => (
                    <div
                      key={project.repoId}
                      className="bg-zinc-950/70 border border-zinc-800/90 rounded-2xl p-5 flex flex-col justify-between hover:border-violet-500/40 transition-all group shadow-lg"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-bold text-white text-sm group-hover:text-violet-400 transition-colors line-clamp-1">
                            {project.name}
                          </h4>
                          {project.language && (
                            <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-[10px] font-medium text-zinc-300 shrink-0">
                              {project.language}
                            </span>
                          )}
                        </div>

                        {project.description && (
                          <p className="text-xs text-zinc-400 line-clamp-3 leading-relaxed">
                            {project.description}
                          </p>
                        )}

                        {project.topics && project.topics.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {project.topics.slice(0, 3).map((topic, i) => (
                              <span key={i} className="text-[10px] px-1.5 py-0.5 rounded bg-violet-950/50 text-violet-300 border border-violet-800/30">
                                #{topic}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="pt-4 mt-4 border-t border-zinc-900 flex items-center justify-between">
                        <div className="flex items-center gap-3 text-xs text-zinc-500">
                          {project.stars !== undefined && project.stars > 0 && (
                            <span className="flex items-center gap-1">
                              <Star className="w-3 h-3 text-amber-400" />
                              {project.stars}
                            </span>
                          )}
                          {project.forks !== undefined && project.forks > 0 && (
                            <span className="flex items-center gap-1">
                              <GitFork className="w-3 h-3 text-zinc-400" />
                              {project.forks}
                            </span>
                          )}
                        </div>

                        <a
                          href={project.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-xs font-semibold text-violet-400 hover:text-violet-300 transition-colors"
                        >
                          <span>View on GitHub</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── 5. Education Section (Rendered ONLY if education.length > 0) */}
            {profile.education && profile.education.length > 0 && (
              <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-3xl p-6 shadow-xl backdrop-blur-xl space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold text-violet-400 uppercase tracking-wider">
                  <GraduationCap className="w-4 h-4" />
                  <span>Education</span>
                </div>

                <div className="space-y-4">
                  {profile.education.map((edu, index) => (
                    <div
                      key={index}
                      className="p-4 bg-zinc-950/50 border border-zinc-800/70 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-2"
                    >
                      <div className="space-y-0.5">
                        <h4 className="font-bold text-white text-sm">
                          {edu.degree} {edu.fieldOfStudy ? `in ${edu.fieldOfStudy}` : ''}
                        </h4>
                        <p className="text-xs text-zinc-400">{edu.institution}</p>
                      </div>
                      {(edu.startYear || edu.endYear) && (
                        <span className="text-xs font-mono font-medium text-zinc-400 px-3 py-1 bg-zinc-900 rounded-lg border border-zinc-800 shrink-0">
                          {edu.startYear || ''} {edu.startYear && edu.endYear ? '—' : ''} {edu.endYear || ''}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── 6. Experience Section (Rendered ONLY if experience.length > 0) */}
            {profile.experience && profile.experience.length > 0 && (
              <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-3xl p-6 shadow-xl backdrop-blur-xl space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold text-violet-400 uppercase tracking-wider">
                  <Briefcase className="w-4 h-4" />
                  <span>Experience</span>
                </div>

                <div className="space-y-4">
                  {profile.experience.map((exp, index) => (
                    <div
                      key={index}
                      className="p-5 bg-zinc-950/50 border border-zinc-800/70 rounded-2xl space-y-2.5"
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-1">
                        <div>
                          <h4 className="font-bold text-white text-sm">{exp.role}</h4>
                          <p className="text-xs font-medium text-violet-400">{exp.company}</p>
                        </div>
                        {(exp.startDate || exp.endDate || exp.current) && (
                          <span className="text-xs font-mono text-zinc-400 px-3 py-1 bg-zinc-900 rounded-lg border border-zinc-800 shrink-0">
                            {exp.startDate || ''} {exp.startDate && (exp.endDate || exp.current) ? '—' : ''}{' '}
                            {exp.current ? 'Present' : exp.endDate || ''}
                          </span>
                        )}
                      </div>
                      {exp.description && (
                        <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-line">
                          {exp.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── 7. Platform Accounts (Rendered ONLY if connected platforms > 0) */}
            {profile.platformAccounts && profile.platformAccounts.length > 0 && (
              <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-3xl p-6 shadow-xl backdrop-blur-xl space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold text-violet-400 uppercase tracking-wider">
                  <Code2 className="w-4 h-4" />
                  <span>Platform Accounts ({profile.platformAccounts.length})</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5">
                  {profile.platformAccounts.map((account) => (
                    <div
                      key={account.platform}
                      className="p-4 bg-zinc-950/70 border border-zinc-800/80 rounded-2xl flex flex-col justify-between gap-3 hover:border-zinc-700 transition-all"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-white">{account.name}</span>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        </div>
                        <p className="text-xs text-zinc-400 font-mono mt-1 truncate">@{account.handle}</p>
                      </div>

                      <a
                        href={account.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between text-xs font-semibold text-violet-400 hover:text-violet-300 transition-colors pt-2 border-t border-zinc-900"
                      >
                        <span>View Profile</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : null}
      </main>
    </div>
  );
}
