'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { 
  ArrowLeft, 
  Save, 
  Plus, 
  Trash2, 
  Github, 
  Linkedin, 
  Globe, 
  GraduationCap, 
  Briefcase, 
  Code2, 
  Sparkles, 
  Loader2, 
  AlertCircle, 
  Check, 
  ExternalLink,
  Search,
  Upload,
  ChevronDown,
  X
} from 'lucide-react';
import { COUNTRIES, CountryFlag, getCountryName, searchCountries } from '@/lib/countries';

interface GitHubRepo {
  repoId: number;
  name: string;
  fullName: string;
  description?: string;
  url: string;
  language?: string;
  topics?: string[];
  stars?: number;
  forks?: number;
  updatedAt?: string;
}

interface EducationItem {
  institution: string;
  degree: string;
  fieldOfStudy?: string;
  startYear?: number | '';
  endYear?: number | '';
}

interface ExperienceItem {
  company: string;
  role: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  current?: boolean;
}

// ── Searchable Country Select Component ─────────────────────────────────────
function SearchableCountrySelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (code: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const filteredCountries = searchCountries(searchQuery);
  const selectedName = getCountryName(value);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isOpen]);

  const handleSelect = (code: string) => {
    onChange(code);
    setIsOpen(false);
    setSearchQuery('');
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="w-full min-h-[42px] px-3.5 py-2 bg-zinc-950/70 border border-zinc-800 hover:border-zinc-700 rounded-xl text-sm text-white flex items-center justify-between cursor-pointer transition-all"
      >
        {value ? (
          <div className="flex items-center gap-2">
            <CountryFlag code={value} className="w-5 h-3.5 object-cover rounded-xs shadow-xs" />
            <span className="font-medium text-white">{selectedName}</span>
          </div>
        ) : (
          <span className="text-zinc-500">Select Country (Optional)</span>
        )}

        <div className="flex items-center gap-1.5 text-zinc-500">
          {value && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 hover:text-rose-400 transition-colors"
              title="Clear country"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180 text-violet-400' : ''}`}
          />
        </div>
      </div>

      {isOpen && (
        <div className="absolute z-50 left-0 right-0 mt-2 bg-zinc-900 border border-zinc-700/80 rounded-2xl shadow-2xl overflow-hidden backdrop-blur-2xl">
          <div className="p-2.5 border-b border-zinc-800 bg-zinc-950/60">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-zinc-500" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search country..."
                className="w-full pl-9 pr-3 py-1.5 bg-zinc-900 border border-zinc-700/60 rounded-lg text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-violet-500 transition-all"
              />
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
            {filteredCountries.length === 0 ? (
              <div className="px-4 py-3 text-xs text-zinc-500 text-center">
                No countries found for "{searchQuery}"
              </div>
            ) : (
              filteredCountries.map((c) => {
                const isSelected = value.toUpperCase() === c.code.toUpperCase();
                return (
                  <div
                    key={c.code}
                    onClick={() => handleSelect(c.code)}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-violet-600/20 text-violet-300 font-semibold'
                        : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <CountryFlag code={c.code} className="w-4 h-3 object-cover rounded-xs shrink-0 shadow-xs" />
                      <span>{c.name}</span>
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-violet-400" />}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function EditProfilePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageError, setImageError] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Form Fields
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [profilePicture, setProfilePicture] = useState('');
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [country, setCountry] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');

  // Skills
  const [skills, setSkills] = useState<string[]>([]);
  const [newSkill, setNewSkill] = useState('');
  const [skillError, setSkillError] = useState('');

  // GitHub Repos & Featured Projects
  const [githubConnected, setGithubConnected] = useState(false);
  const [githubUsername, setGithubUsername] = useState<string | null>(null);
  const [availableRepos, setAvailableRepos] = useState<GitHubRepo[]>([]);
  const [selectedProjects, setSelectedProjects] = useState<GitHubRepo[]>([]);
  const [repoSearch, setRepoSearch] = useState('');
  const [loadingRepos, setLoadingRepos] = useState(false);

  // Education & Experience
  const [education, setEducation] = useState<EducationItem[]>([]);
  const [experience, setExperience] = useState<ExperienceItem[]>([]);

  useEffect(() => {
    async function loadData() {
      try {
        // 1. Fetch Profile Data
        const profileRes = await fetch('/api/profile');
        if (!profileRes.ok) {
          if (profileRes.status === 401) {
            router.push('/login?next=/profile/edit');
            return;
          }
          throw new Error('Failed to load profile');
        }
        const profileData = await profileRes.json();

        setUsername(profileData.username || '');
        setDisplayName(profileData.displayName || '');
        setProfilePicture(profileData.profilePicture || '');
        setHeadline(profileData.headline || '');
        setBio(profileData.bio || '');
        setCountry(profileData.country || '');
        setLinkedinUrl(profileData.links?.linkedin || '');
        setPortfolioUrl(profileData.links?.portfolio || '');
        setSkills(profileData.skills || []);
        setSelectedProjects(profileData.featuredProjects || []);
        setEducation(profileData.education || []);
        setExperience(profileData.experience || []);

        // 2. Fetch GitHub Repositories
        setLoadingRepos(true);
        const repoRes = await fetch('/api/github/repositories');
        if (repoRes.ok) {
          const repoData = await repoRes.json();
          setGithubConnected(repoData.connected);
          setGithubUsername(repoData.githubUsername);
          setAvailableRepos(repoData.repositories || []);
        }
      } catch (err: any) {
        console.error('Error initializing edit page:', err);
        setError(err.message || 'Failed to load profile data');
      } finally {
        setLoading(false);
        setLoadingRepos(false);
      }
    }

    loadData();
  }, []);

  // Image Upload Handler
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImageError('');
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (!allowedTypes.includes(file.type.toLowerCase())) {
      setImageError('Please select a valid JPG, PNG, or WEBP image.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setImageError('Image size exceeds the 5 MB limit.');
      return;
    }

    // Immediate local preview
    const previewUrl = URL.createObjectURL(file);
    setProfilePicture(previewUrl);

    // Upload to backend
    try {
      setUploadingImage(true);
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/profile/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to upload image.');
      }

      setProfilePicture(data.url);
    } catch (err: any) {
      console.error('Image upload error:', err);
      setImageError(err.message || 'Failed to upload image. Please try again.');
    } finally {
      setUploadingImage(false);
    }
  };

  // Skill Handlers
  const handleAddSkill = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSkillError('');
    const trimmed = newSkill.trim();
    if (!trimmed) return;

    if (skills.length >= 12) {
      setSkillError('Maximum 12 skills allowed. Remove an existing skill to add another.');
      return;
    }

    const lower = trimmed.toLowerCase();
    if (skills.some((s) => s.toLowerCase() === lower)) {
      setSkillError(`"${trimmed}" is already in your skills list.`);
      return;
    }

    setSkills([...skills, trimmed]);
    setNewSkill('');
  };

  const handleRemoveSkill = (index: number) => {
    setSkillError('');
    setSkills(skills.filter((_, i) => i !== index));
  };

  // Featured Projects Handlers
  const toggleProject = (repo: GitHubRepo) => {
    const isSelected = selectedProjects.some((p) => p.repoId === repo.repoId);
    if (isSelected) {
      setSelectedProjects(selectedProjects.filter((p) => p.repoId !== repo.repoId));
    } else {
      if (selectedProjects.length >= 3) {
        alert('You can select a maximum of 3 featured projects.');
        return;
      }
      setSelectedProjects([...selectedProjects, repo]);
    }
  };

  // Education Handlers
  const addEducation = () => {
    setEducation([
      ...education,
      { institution: '', degree: '', fieldOfStudy: '', startYear: '', endYear: '' },
    ]);
  };

  const updateEducation = (index: number, field: keyof EducationItem, val: any) => {
    const updated = [...education];
    updated[index] = { ...updated[index], [field]: val };
    setEducation(updated);
  };

  const removeEducation = (index: number) => {
    setEducation(education.filter((_, i) => i !== index));
  };

  // Experience Handlers
  const addExperience = () => {
    setExperience([
      ...experience,
      { company: '', role: '', description: '', startDate: '', endDate: '', current: false },
    ]);
  };

  const updateExperience = (index: number, field: keyof ExperienceItem, val: any) => {
    const updated = [...experience];
    updated[index] = { ...updated[index], [field]: val };
    setExperience(updated);
  };

  const removeExperience = (index: number) => {
    setExperience(experience.filter((_, i) => i !== index));
  };

  // Form Submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const payload = {
        username: username.trim(),
        displayName: displayName.trim(),
        profilePicture: profilePicture.trim(),
        headline: headline.trim(),
        bio: bio.trim(),
        country: country.trim(),
        linkedinUrl: linkedinUrl.trim(),
        portfolioUrl: portfolioUrl.trim(),
        skills,
        featuredProjects: selectedProjects.slice(0, 3),
        education,
        experience,
      };

      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update profile');
      }

      setSuccess('Profile updated successfully! Redirecting...');
      setTimeout(() => {
        router.refresh();
        router.push('/profile');
      }, 500);
    } catch (err: any) {
      console.error('Save profile error:', err);
      setError(err.message || 'An error occurred while saving.');
    } finally {
      setSaving(false);
    }
  };

  const filteredRepos = availableRepos.filter((r) =>
    r.name.toLowerCase().includes(repoSearch.toLowerCase()) ||
    (r.description && r.description.toLowerCase().includes(repoSearch.toLowerCase()))
  );

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 font-sans pb-24">
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-30 bg-zinc-950/80 backdrop-blur-xl border-b border-zinc-800/80 px-4 sm:px-6 py-3 sm:py-4">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/profile"
              className="w-9 h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center transition-all border border-zinc-800 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-white tracking-tight truncate">Edit Profile & Portfolio</h1>
              <p className="text-xs text-zinc-400 hidden sm:block">Personalize your developer identity</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 ml-auto">
            <Link
              href="/profile"
              className="px-3 sm:px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl text-xs font-semibold border border-zinc-800 transition-all"
            >
              Cancel
            </Link>
            <button
              onClick={handleSubmit}
              disabled={saving}
              className="flex items-center gap-2 px-4 sm:px-5 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-violet-600/30 transition-all disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Form Content */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 mt-6 sm:mt-8 space-y-6 sm:space-y-8">
        {error && (
          <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-2xl flex items-start gap-3 text-sm">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 rounded-2xl flex items-start gap-3 text-sm">
            <Check className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <span>{success}</span>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="w-8 h-8 animate-spin text-violet-500" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-8">
            {/* ── Top Miniature Profile Preview ─────────────────────────────── */}
            <div className="relative bg-gradient-to-b from-zinc-900/90 to-zinc-900/50 border border-zinc-800/80 rounded-3xl p-6 md:p-8 shadow-2xl backdrop-blur-xl overflow-hidden space-y-5">
              <div className="flex items-center justify-between border-b border-zinc-800/60 pb-3">
                <div className="flex items-center gap-2 text-xs font-bold text-violet-400 uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Profile Preview</span>
                </div>
                <span className="text-[11px] text-zinc-500 font-medium">Live preview</span>
              </div>

              <div className="flex flex-col md:flex-row items-center md:items-start gap-6 text-center md:text-left">
                {/* Avatar Preview & Image Controls */}
                <div className="flex flex-col items-center gap-3 shrink-0">
                  <div className="relative w-24 h-24 rounded-full bg-gradient-to-tr from-violet-600 via-indigo-600 to-purple-700 flex items-center justify-center text-2xl font-extrabold text-white shadow-xl shadow-violet-600/30 border-2 border-white/10 overflow-hidden">
                    {profilePicture ? (
                      <img
                        src={profilePicture}
                        alt={displayName || 'Avatar'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{displayName ? displayName.substring(0, 2).toUpperCase() : 'U'}</span>
                    )}
                    {uploadingImage && (
                      <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                        <Loader2 className="w-5 h-5 animate-spin text-violet-400" />
                      </div>
                    )}
                  </div>

                  {/* Hidden File Input */}
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/jpeg,image/png,image/webp,image/jpg"
                    onChange={handleFileSelect}
                    className="hidden"
                  />

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingImage}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white rounded-xl text-xs font-semibold border border-zinc-700/80 transition-all disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5 text-violet-400" />
                      <span>{profilePicture ? 'Change Image' : 'Upload Image'}</span>
                    </button>

                    {profilePicture && (
                      <button
                        type="button"
                        onClick={() => {
                          setProfilePicture('');
                          setImageError('');
                        }}
                        disabled={uploadingImage}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800/60 hover:bg-rose-500/10 text-zinc-400 hover:text-rose-400 rounded-xl text-xs font-semibold border border-zinc-800 hover:border-rose-500/20 transition-all disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                        <span>Remove Picture</span>
                      </button>
                    )}
                  </div>

                  {imageError && (
                    <p className="text-[11px] text-rose-400 font-medium text-center max-w-[200px]">
                      {imageError}
                    </p>
                  )}
                </div>

                {/* Info */}
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                    <h2 className="text-xl md:text-2xl font-black text-white tracking-tight">
                      {displayName || 'Your Display Name'}
                    </h2>
                    {username && (
                      <span className="px-2.5 py-0.5 rounded-full bg-zinc-800/80 text-zinc-400 text-xs font-mono font-medium border border-zinc-700/50">
                        @{username}
                      </span>
                    )}
                  </div>

                  {headline && (
                    <p className="text-xs md:text-sm text-zinc-300 font-medium max-w-lg leading-relaxed">
                      {headline}
                    </p>
                  )}

                  {country && (
                    <div className="flex items-center justify-center md:justify-start gap-1.5 text-xs text-zinc-300 font-medium">
                      <CountryFlag code={country} className="w-4 h-3 object-cover rounded-xs shadow-xs" />
                      <span>{getCountryName(country)}</span>
                    </div>
                  )}

                  {/* Professional Links (conditionally displayed if present) */}
                  {(githubUsername || linkedinUrl || portfolioUrl) && (
                    <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 pt-2">
                      {githubUsername && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-zinc-950/70 border border-zinc-800 text-xs text-zinc-300">
                          <Github className="w-3.5 h-3.5 text-zinc-400" />
                          <span>GitHub</span>
                        </span>
                      )}
                      {linkedinUrl && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-zinc-950/70 border border-zinc-800 text-xs text-blue-300">
                          <Linkedin className="w-3.5 h-3.5 text-blue-400" />
                          <span>LinkedIn</span>
                        </span>
                      )}
                      {portfolioUrl && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-zinc-950/70 border border-zinc-800 text-xs text-purple-300">
                          <Globe className="w-3.5 h-3.5 text-purple-400" />
                          <span>Portfolio</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ── Section 1: Personal Information ──────────────────────────── */}
            <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-3xl p-6 shadow-xl backdrop-blur-xl space-y-6">
              <div className="flex items-center gap-2 text-xs font-bold text-violet-400 uppercase tracking-wider">
                <Sparkles className="w-4 h-4" />
                <span>Personal Information</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Username */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-300">
                    Username <span className="text-violet-400">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-xs font-mono text-zinc-500">
                      @
                    </span>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      required
                      placeholder="username"
                      className="w-full pl-8 pr-4 py-2.5 bg-zinc-950/70 border border-zinc-800 rounded-xl text-sm font-mono text-white focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all"
                    />
                  </div>
                </div>

                {/* Display Name */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-300">
                    Display Name <span className="text-violet-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                    placeholder="e.g. Ronak Katakiya"
                    className="w-full px-4 py-2.5 bg-zinc-950/70 border border-zinc-800 rounded-xl text-sm text-white focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all"
                  />
                </div>
              </div>

              {/* Searchable Country Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300">
                  Country (Optional)
                </label>
                <SearchableCountrySelect
                  value={country}
                  onChange={(code) => setCountry(code)}
                />
              </div>

              {/* Headline */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-zinc-300">
                    Professional Headline (Optional)
                  </label>
                  <span className="text-[11px] text-zinc-500">
                    {headline.length} / 150
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={150}
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="e.g. Computer Science Student | Full-Stack Developer & Competitive Programmer"
                  className="w-full px-4 py-2.5 bg-zinc-950/70 border border-zinc-800 rounded-xl text-sm text-white focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all"
                />
              </div>

              {/* Bio / About */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-zinc-300">
                    About / Bio (Optional)
                  </label>
                  <span className="text-[11px] text-zinc-500">
                    {bio.length} / 300
                  </span>
                </div>
                <textarea
                  rows={4}
                  maxLength={300}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Share a brief overview of your background, interests, and technical passion..."
                  className="w-full px-4 py-2.5 bg-zinc-950/70 border border-zinc-800 rounded-xl text-sm text-white focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all resize-none"
                />
              </div>
            </div>

            {/* ── Section 2: Skills ─────────────────────────────────────────── */}
            <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-3xl p-6 shadow-xl backdrop-blur-xl space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-violet-400 uppercase tracking-wider">
                  <Code2 className="w-4 h-4" />
                  <span>Skills</span>
                </div>
                <span className="text-xs font-bold text-zinc-400 font-mono">
                  {skills.length} / 12 skills
                </span>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSkill();
                    }
                  }}
                  disabled={skills.length >= 12}
                  placeholder={skills.length >= 12 ? 'Maximum 12 skills reached' : 'Type skill (e.g. React, C++, Next.js) and press Enter'}
                  className="flex-1 px-4 py-2.5 bg-zinc-950/70 border border-zinc-800 rounded-xl text-sm text-white focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={handleAddSkill}
                  disabled={skills.length >= 12 || !newSkill.trim()}
                  className="flex items-center gap-1.5 px-4 py-2.5 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-bold transition-all disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add</span>
                </button>
              </div>

              {skillError && (
                <p className="text-xs text-rose-400 font-medium">{skillError}</p>
              )}

              <div className="flex flex-wrap gap-2 pt-2">
                {skills.map((skill, index) => (
                  <span
                    key={index}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-800 border border-zinc-700/80 text-xs font-medium text-zinc-200"
                  >
                    <span>{skill}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(index)}
                      className="w-4 h-4 rounded-full bg-zinc-700 hover:bg-rose-500 hover:text-white flex items-center justify-center text-[10px] transition-colors"
                    >
                      ✕
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* ── Section 3: Professional Links ─────────────────────────────── */}
            <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-3xl p-6 shadow-xl backdrop-blur-xl space-y-5">
              <div className="flex items-center gap-2 text-xs font-bold text-violet-400 uppercase tracking-wider">
                <Globe className="w-4 h-4" />
                <span>Professional Links</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* LinkedIn */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                    <Linkedin className="w-3.5 h-3.5 text-blue-400" />
                    <span>LinkedIn Profile URL</span>
                  </label>
                  <input
                    type="url"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="https://linkedin.com/in/username"
                    className="w-full px-4 py-2.5 bg-zinc-950/70 border border-zinc-800 rounded-xl text-sm text-white focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all font-mono"
                  />
                </div>

                {/* Portfolio Website */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-purple-400" />
                    <span>Personal Portfolio URL</span>
                  </label>
                  <input
                    type="url"
                    value={portfolioUrl}
                    onChange={(e) => setPortfolioUrl(e.target.value)}
                    placeholder="https://myportfolio.dev"
                    className="w-full px-4 py-2.5 bg-zinc-950/70 border border-zinc-800 rounded-xl text-sm text-white focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all font-mono"
                  />
                </div>
              </div>
            </div>

            {/* ── Section 4: Featured GitHub Projects ───────────────────────── */}
            <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-3xl p-6 shadow-xl backdrop-blur-xl space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-violet-400 uppercase tracking-wider">
                  <Github className="w-4 h-4" />
                  <span>Featured GitHub Projects</span>
                </div>
                <span className="text-xs font-bold text-zinc-400 font-mono">
                  {selectedProjects.length} / 3 selected
                </span>
              </div>

              {!githubConnected ? (
                <div className="p-6 bg-zinc-950/60 border border-zinc-800 rounded-2xl text-center space-y-3">
                  <Github className="w-8 h-8 text-zinc-500 mx-auto" />
                  <h4 className="text-sm font-bold text-white">GitHub Account Not Connected</h4>
                  <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                    Connect your GitHub account in Settings to select up to 3 repositories to showcase on your portfolio.
                  </p>
                  <Link
                    href="/settings"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-violet-600/30 transition-all"
                  >
                    <span>Connect GitHub</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Search bar */}
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3.5 top-3 text-zinc-500" />
                    <input
                      type="text"
                      value={repoSearch}
                      onChange={(e) => setRepoSearch(e.target.value)}
                      placeholder="Search your GitHub repositories..."
                      className="w-full pl-10 pr-4 py-2.5 bg-zinc-950/70 border border-zinc-800 rounded-xl text-sm text-white focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all"
                    />
                  </div>

                  {loadingRepos ? (
                    <div className="flex items-center justify-center py-8 text-xs text-zinc-400 gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
                      <span>Loading GitHub repositories...</span>
                    </div>
                  ) : availableRepos.length === 0 ? (
                    <p className="text-xs text-zinc-500 text-center py-4">
                      No public repositories found for @{githubUsername}.
                    </p>
                  ) : (
                    <div className="max-h-72 overflow-y-auto space-y-2.5 pr-2">
                      {filteredRepos.map((repo) => {
                        const isSelected = selectedProjects.some((p) => p.repoId === repo.repoId);
                        return (
                          <div
                            key={repo.repoId}
                            onClick={() => toggleProject(repo)}
                            className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                              isSelected
                                ? 'bg-violet-600/15 border-violet-500/40 shadow-md shadow-violet-600/10'
                                : 'bg-zinc-950/50 border-zinc-800/80 hover:border-zinc-700'
                            }`}
                          >
                            <div className="space-y-1 overflow-hidden">
                              <div className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => {}} // handled by parent div onClick
                                  className="rounded text-violet-600 focus:ring-violet-500 bg-zinc-900 border-zinc-700"
                                />
                                <span className="font-bold text-white text-xs truncate">
                                  {repo.name}
                                </span>
                                {repo.language && (
                                  <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-[10px] font-medium text-zinc-300">
                                    {repo.language}
                                  </span>
                                )}
                              </div>
                              {repo.description && (
                                <p className="text-xs text-zinc-400 line-clamp-1 pl-6">
                                  {repo.description}
                                </p>
                              )}
                            </div>

                            <a
                              href={repo.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-zinc-500 hover:text-white p-1 rounded-lg hover:bg-zinc-800 transition-colors"
                              title="Open in GitHub"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* ── Section 5: Education ──────────────────────────────────────── */}
            <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-3xl p-6 shadow-xl backdrop-blur-xl space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-violet-400 uppercase tracking-wider">
                  <GraduationCap className="w-4 h-4" />
                  <span>Education</span>
                </div>
                <button
                  type="button"
                  onClick={addEducation}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white rounded-xl text-xs font-semibold transition-all border border-zinc-700/60"
                >
                  <Plus className="w-3.5 h-3.5 text-violet-400" />
                  <span>Add Education</span>
                </button>
              </div>

              {education.length === 0 ? (
                <p className="text-xs text-zinc-500 italic">No education records added yet.</p>
              ) : (
                <div className="space-y-4">
                  {education.map((edu, index) => (
                    <div
                      key={index}
                      className="p-4 bg-zinc-950/70 border border-zinc-800 rounded-2xl space-y-3 relative group"
                    >
                      <button
                        type="button"
                        onClick={() => removeEducation(index)}
                        className="absolute top-4 right-4 text-zinc-500 hover:text-rose-400 transition-colors p-1"
                        title="Remove education"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pr-8">
                        <div>
                          <label className="text-[11px] font-semibold text-zinc-400">Institution / University</label>
                          <input
                            type="text"
                            value={edu.institution}
                            onChange={(e) => updateEducation(index, 'institution', e.target.value)}
                            placeholder="e.g. XYZ University"
                            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white focus:outline-none focus:border-violet-500 mt-1"
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-semibold text-zinc-400">Degree</label>
                          <input
                            type="text"
                            value={edu.degree}
                            onChange={(e) => updateEducation(index, 'degree', e.target.value)}
                            placeholder="e.g. B.Tech"
                            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white focus:outline-none focus:border-violet-500 mt-1"
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-semibold text-zinc-400">Field of Study</label>
                          <input
                            type="text"
                            value={edu.fieldOfStudy}
                            onChange={(e) => updateEducation(index, 'fieldOfStudy', e.target.value)}
                            placeholder="e.g. Computer Science & Engineering"
                            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white focus:outline-none focus:border-violet-500 mt-1"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[11px] font-semibold text-zinc-400">Start Year</label>
                            <input
                              type="number"
                              value={edu.startYear || ''}
                              onChange={(e) => updateEducation(index, 'startYear', e.target.value)}
                              placeholder="2024"
                              className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white focus:outline-none focus:border-violet-500 mt-1 font-mono"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] font-semibold text-zinc-400">End Year</label>
                            <input
                              type="number"
                              value={edu.endYear || ''}
                              onChange={(e) => updateEducation(index, 'endYear', e.target.value)}
                              placeholder="2028"
                              className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white focus:outline-none focus:border-violet-500 mt-1 font-mono"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* ── Section 6: Experience ─────────────────────────────────────── */}
            <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-3xl p-6 shadow-xl backdrop-blur-xl space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-violet-400 uppercase tracking-wider">
                  <Briefcase className="w-4 h-4" />
                  <span>Experience</span>
                </div>
                <button
                  type="button"
                  onClick={addExperience}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white rounded-xl text-xs font-semibold transition-all border border-zinc-700/60"
                >
                  <Plus className="w-3.5 h-3.5 text-violet-400" />
                  <span>Add Experience</span>
                </button>
              </div>

              {experience.length === 0 ? (
                <p className="text-xs text-zinc-500 italic">No experience records added yet.</p>
              ) : (
                <div className="space-y-4">
                  {experience.map((exp, index) => (
                    <div
                      key={index}
                      className="p-4 bg-zinc-950/70 border border-zinc-800 rounded-2xl space-y-3 relative group"
                    >
                      <button
                        type="button"
                        onClick={() => removeExperience(index)}
                        className="absolute top-4 right-4 text-zinc-500 hover:text-rose-400 transition-colors p-1"
                        title="Remove experience"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pr-8">
                        <div>
                          <label className="text-[11px] font-semibold text-zinc-400">Company / Organization</label>
                          <input
                            type="text"
                            value={exp.company}
                            onChange={(e) => updateExperience(index, 'company', e.target.value)}
                            placeholder="e.g. ABC Technologies"
                            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white focus:outline-none focus:border-violet-500 mt-1"
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-semibold text-zinc-400">Role / Title</label>
                          <input
                            type="text"
                            value={exp.role}
                            onChange={(e) => updateExperience(index, 'role', e.target.value)}
                            placeholder="e.g. Software Development Intern"
                            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white focus:outline-none focus:border-violet-500 mt-1"
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-semibold text-zinc-400">Start Date</label>
                          <input
                            type="text"
                            value={exp.startDate}
                            onChange={(e) => updateExperience(index, 'startDate', e.target.value)}
                            placeholder="e.g. May 2026"
                            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white focus:outline-none focus:border-violet-500 mt-1 font-mono"
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-semibold text-zinc-400">End Date</label>
                          <div className="flex items-center gap-3 mt-1">
                            <input
                              type="text"
                              value={exp.endDate}
                              disabled={exp.current}
                              onChange={(e) => updateExperience(index, 'endDate', e.target.value)}
                              placeholder={exp.current ? 'Present' : 'e.g. July 2026'}
                              className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white focus:outline-none focus:border-violet-500 font-mono disabled:opacity-50"
                            />
                            <label className="flex items-center gap-1.5 text-xs text-zinc-400 whitespace-nowrap cursor-pointer">
                              <input
                                type="checkbox"
                                checked={exp.current || false}
                                onChange={(e) => updateExperience(index, 'current', e.target.checked)}
                                className="rounded text-violet-600 focus:ring-violet-500 bg-zinc-900 border-zinc-700"
                              />
                              <span>Current</span>
                            </label>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="text-[11px] font-semibold text-zinc-400">Description</label>
                        <textarea
                          rows={2}
                          value={exp.description}
                          onChange={(e) => updateExperience(index, 'description', e.target.value)}
                          placeholder="Key responsibilities, technologies used, and accomplishments..."
                          className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white focus:outline-none focus:border-violet-500 mt-1 resize-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Bottom Actions */}
            <div className="flex items-center justify-end gap-3 pt-4">
              <Link
                href="/profile"
                className="px-6 py-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl text-xs font-semibold border border-zinc-800 transition-all"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 px-8 py-3 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-violet-600/30 transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{saving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
