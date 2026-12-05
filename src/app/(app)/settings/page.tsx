'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { 
  ArrowLeft, 
  Settings, 
  Github, 
  Code, 
  User, 
  Check, 
  AlertTriangle, 
  Loader2, 
  Save 
} from 'lucide-react';

export default function SettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Handles state
  const [github, setGithub] = useState('');
  const [codeforces, setCodeforces] = useState('');
  const [leetcode, setLeetcode] = useState('');
  const [codechef, setCodechef] = useState('');

  useEffect(() => {
    // Load current handles on mount
    const fetchUser = async () => {
      try {
        const res = await fetch('/api/auth/me');
        if (!res.ok) {
          if (res.status === 401) {
            router.push('/login');
            return;
          }
          throw new Error('Failed to load settings');
        }
        const data = await res.json();
        if (data.user) {
          setGithub(data.user.githubUsername || '');
          setCodeforces(data.user.codeforcesHandle || '');
          setLeetcode(data.user.leetcodeUsername || '');
          setCodechef(data.user.codechefUsername || '');
        }
      } catch (err: any) {
        setError(err.message || 'Error loading profile settings');
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, [router]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);

    try {
      const res = await fetch('/api/profiles', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          githubUsername: github,
          codeforcesHandle: codeforces,
          leetcodeUsername: leetcode,
          codechefUsername: codechef,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to save settings');
      }

      setSuccess('Profile handles updated and stats cached successfully!');
      window.dispatchEvent(new Event('user-profile-updated'));
      
      // Update form values with normalized usernames returned from API
      if (data.user) {
        setGithub(data.user.githubUsername || '');
        setCodeforces(data.user.codeforcesHandle || '');
        setLeetcode(data.user.leetcodeUsername || '');
        setCodechef(data.user.codechefUsername || '');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to validate handles. Check spelling and retry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 min-w-0">
      {/* Main Content Area */}
      <main className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="max-w-5xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-white tracking-tight">Settings</h1>
            <p className="text-sm text-zinc-400 mt-1">Manage linked profiles and competitive programming accounts</p>
          </div>

          {loading ? (
            <div className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800 rounded-2xl p-8 shadow-xl space-y-6 animate-pulse">
              <div className="h-6 w-40 bg-zinc-800 rounded" />
              <div className="h-4 w-3/4 bg-zinc-800/70 rounded" />
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-14 bg-zinc-800/50 rounded-xl" />
              ))}
            </div>
          ) : (
          <div className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800 rounded-2xl p-5 sm:p-8 shadow-xl">
            <h2 className="text-xl font-bold text-white mb-2">Link Profiles</h2>
            <p className="text-sm text-zinc-400 mb-8 leading-relaxed">
              Link your developer and competitive programming profiles. We will query and cache your statistics on a periodic interval. When adding/changing a username, we perform a validation check to make sure it exists on the platform.
            </p>

          {error && (
            <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 px-4 py-3 rounded-xl flex items-start gap-3 mb-6 text-sm">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-4 py-3 rounded-xl flex items-start gap-3 mb-6 text-sm">
              <Check className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-6">
            {/* GitHub Field */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center border-b border-zinc-800/50 pb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-zinc-800/80 rounded-xl flex items-center justify-center text-zinc-300">
                  <Github className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-white text-sm">GitHub</h4>
                  <p className="text-xs text-zinc-500">Repository count</p>
                </div>
              </div>
              <div className="md:col-span-2">
                <input
                  type="text"
                  value={github}
                  onChange={(e) => setGithub(e.target.value)}
                  placeholder="Enter GitHub username"
                  className="w-full px-4 py-3 bg-zinc-950/50 border border-zinc-800 rounded-xl focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all text-sm font-mono"
                />
              </div>
            </div>

            {/* Codeforces Field */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center border-b border-zinc-800/50 pb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-zinc-800/80 rounded-xl flex items-center justify-center text-zinc-300">
                  <Code className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-white text-sm">Codeforces</h4>
                  <p className="text-xs text-zinc-500">Rating, Rank, solves</p>
                </div>
              </div>
              <div className="md:col-span-2">
                <input
                  type="text"
                  value={codeforces}
                  onChange={(e) => setCodeforces(e.target.value)}
                  placeholder="Enter Codeforces handle"
                  className="w-full px-4 py-3 bg-zinc-950/50 border border-zinc-800 rounded-xl focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all text-sm font-mono"
                />
              </div>
            </div>

            {/* LeetCode Field */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center border-b border-zinc-800/50 pb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-zinc-800/80 rounded-xl flex items-center justify-center text-zinc-300">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-white text-sm">LeetCode</h4>
                  <p className="text-xs text-zinc-500">Contest rating, solves</p>
                </div>
              </div>
              <div className="md:col-span-2">
                <input
                  type="text"
                  value={leetcode}
                  onChange={(e) => setLeetcode(e.target.value)}
                  placeholder="Enter LeetCode username"
                  className="w-full px-4 py-3 bg-zinc-950/50 border border-zinc-800 rounded-xl focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all text-sm font-mono"
                />
              </div>
            </div>

            {/* CodeChef Field */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center pb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-zinc-800/80 rounded-xl flex items-center justify-center text-zinc-300">
                  <Code className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-white text-sm">CodeChef</h4>
                  <p className="text-xs text-zinc-500">Stars, global rank</p>
                </div>
              </div>
              <div className="md:col-span-2">
                <input
                  type="text"
                  value={codechef}
                  onChange={(e) => setCodechef(e.target.value)}
                  placeholder="Enter CodeChef username"
                  className="w-full px-4 py-3 bg-zinc-950/50 border border-zinc-800 rounded-xl focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all text-sm font-mono"
                />
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 sm:gap-4 pt-6 border-t border-zinc-800/80">
              <Link
                href="/dashboard"
                className="w-full sm:w-auto text-center px-6 py-2.5 bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white rounded-xl transition-all text-sm font-medium"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 bg-violet-600 hover:bg-violet-500 disabled:bg-violet-700 disabled:cursor-not-allowed text-white rounded-xl transition-all text-sm font-medium shadow-md shadow-violet-600/10 active:scale-[0.98]"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Handles</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
          )}
        </div>
      </main>
    </div>
  );
}
