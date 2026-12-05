'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { 
  LayoutDashboard, 
  Terminal, 
  BookMarked, 
  Settings, 
  LogOut, 
  Calendar as CalendarIcon,
  Github, 
  Code, 
  User, 
  Plus,
  Trash2,
  ExternalLink,
  CheckCircle,
  Clock,
  Loader2,
  AlertTriangle,
  Bookmark
} from 'lucide-react';

export default function TrackerPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [userData, setUserData] = useState<any>(null);
  
  // Bookmarks state
  const [problems, setProblems] = useState<any[]>([]);
  const [filteredProblems, setFilteredProblems] = useState<any[]>([]);

  // Add Form State
  const [platform, setPlatform] = useState('codeforces');
  const [problemId, setProblemId] = useState('');
  const [problemName, setProblemName] = useState('');
  const [problemUrl, setProblemUrl] = useState('');
  const [difficulty, setDifficulty] = useState('medium');
  const [tagsInput, setTagsInput] = useState('');

  // Filters State
  const [filterPlatform, setFilterPlatform] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterDifficulty, setFilterDifficulty] = useState('all');

  const loadData = async () => {
    try {
      const [userRes, problemsRes] = await Promise.all([
        fetch('/api/auth/me'),
        fetch('/api/problems'),
      ]);

      if (!userRes.ok) {
        if (userRes.status === 401) {
          router.push('/login');
          return;
        }
        throw new Error('Failed to load user profile');
      }

      const [userDataJson, problemsJson] = await Promise.all([
        userRes.json(),
        problemsRes.ok ? problemsRes.json() : Promise.resolve(null),
      ]);

      setUserData(userDataJson.user);
      if (problemsJson) {
        setProblems(problemsJson.problems || []);
      }
    } catch (err: any) {
      setError(err.message || 'Error loading bookmarks data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [router]);

  // Apply filters
  useEffect(() => {
    let result = [...problems];

    if (filterPlatform !== 'all') {
      result = result.filter(p => p.platform === filterPlatform);
    }

    if (filterStatus !== 'all') {
      result = result.filter(p => p.status === filterStatus);
    }

    if (filterDifficulty !== 'all') {
      result = result.filter(p => p.difficulty === filterDifficulty);
    }

    setFilteredProblems(result);
  }, [problems, filterPlatform, filterStatus, filterDifficulty]);

  const handleLogout = async () => {
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      if (res.ok) {
        router.push('/');
        router.refresh();
      }
    } catch (err) {
      console.error('Logout failed:', err);
    }
  };

  const handleAddBookmark = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setAdding(true);

    const tags = tagsInput
      .split(',')
      .map(t => t.trim())
      .filter(t => t.length > 0);

    try {
      const res = await fetch('/api/problems', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform,
          problemId,
          problemName,
          problemUrl,
          difficulty,
          tags,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to add bookmark');
      }

      setSuccess('Problem bookmarked successfully!');
      
      // Clear form
      setProblemId('');
      setProblemName('');
      setProblemUrl('');
      setTagsInput('');

      // Reload
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Error adding bookmark');
    } finally {
      setAdding(false);
    }
  };

  const handleDeleteBookmark = async (id: string) => {
    setError('');
    setSuccess('');
    
    try {
      const res = await fetch(`/api/problems?id=${id}`, {
        method: 'DELETE',
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete bookmark');
      }

      setSuccess('Problem removed from bookmarks.');
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Error removing bookmark');
    }
  };

  return (
    <div className="relative flex-1 min-w-0 overflow-x-hidden">
      {/* Decorative glow blobs */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] rounded-full bg-violet-600/5 blur-3xl -z-10 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] rounded-full bg-indigo-600/5 blur-3xl -z-10 pointer-events-none" />

      {/* Main Content */}
      <main className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white tracking-tight">Problem Tracker</h1>
          <p className="text-sm text-zinc-400 mt-1">Bookmark challenges and track solved verdicts</p>
        </div>

        {error && (
          <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 px-4 py-3 rounded-xl flex items-center gap-3 mb-6 text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-4 py-3 rounded-xl flex items-center gap-3 mb-6 text-sm">
            <CheckCircle className="w-5 h-5 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          {/* List Section */}
          <div className="lg:col-span-2 space-y-6">
            {/* Filters */}
            <div className="bg-zinc-900/40 border border-zinc-900 rounded-2xl p-4 flex flex-col sm:flex-row sm:flex-wrap gap-4 sm:items-center justify-between">
              <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-3 w-full sm:w-auto">
                {/* Platform Filter */}
                <div>
                  <label className="block text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-1">Platform</label>
                  <select
                    value={filterPlatform}
                    onChange={(e) => setFilterPlatform(e.target.value)}
                    className="bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-300 focus:outline-none focus:border-violet-500"
                  >
                    <option value="all">All Platforms</option>
                    <option value="github">GitHub</option>
                    <option value="codeforces">Codeforces</option>
                    <option value="leetcode">LeetCode</option>
                    <option value="codechef">CodeChef</option>
                  </select>
                </div>

                {/* Status Filter */}
                <div>
                  <label className="block text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-1">Status</label>
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-300 focus:outline-none focus:border-violet-500"
                  >
                    <option value="all">All Statuses</option>
                    <option value="solved">Solved</option>
                    <option value="unsolved">Unsolved</option>
                  </select>
                </div>

                {/* Difficulty Filter */}
                <div>
                  <label className="block text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-1">Difficulty</label>
                  <select
                    value={filterDifficulty}
                    onChange={(e) => setFilterDifficulty(e.target.value)}
                    className="bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-300 focus:outline-none focus:border-violet-500"
                  >
                    <option value="all">All Levels</option>
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </div>

              <div className="text-xs text-zinc-500 font-medium">
                Showing {filteredProblems.length} bookmarked items
              </div>
            </div>

            {/* Problems List */}
            <div className="space-y-3">
              {loading ? (
                <div className="space-y-3 animate-pulse">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-24 bg-zinc-900/40 border border-zinc-900 rounded-2xl" />
                  ))}
                </div>
              ) : filteredProblems.length > 0 ? (
                filteredProblems.map((problem) => (
                  <div key={problem._id} className="bg-zinc-900/40 border border-zinc-900 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-zinc-800 transition-all">
                    <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
                      {/* Platform icon indicator */}
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-zinc-800/80 ${
                        problem.platform === 'github' ? 'text-zinc-300' :
                        problem.platform === 'codeforces' ? 'text-sky-400' :
                        problem.platform === 'leetcode' ? 'text-amber-500' :
                        'text-amber-700'
                      }`}>
                        {problem.platform === 'github' ? <Github className="w-5 h-5" /> : <Code className="w-5 h-5" />}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={problem.problemUrl} target="_blank" className="font-bold text-white hover:text-violet-400 hover:underline transition-all truncate text-sm flex items-center gap-1.5 max-w-full">
                            <span className="truncate">{problem.problemName}</span>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          </Link>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                            problem.difficulty === 'easy' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/10' :
                            problem.difficulty === 'medium' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/10' :
                            'bg-rose-500/10 text-rose-400 border border-rose-500/10'
                          }`}>
                            {problem.difficulty}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-2.5 mt-2.5">
                          <span className="text-[10px] text-zinc-500 font-mono py-0.5">ID: {problem.problemId}</span>
                          {problem.tags && problem.tags.map((tag: string) => (
                            <span key={tag} className="text-[10px] bg-zinc-950/60 border border-zinc-900 text-zinc-400 px-2 py-0.5 rounded-md">
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 shrink-0 border-t border-zinc-900/80 sm:border-t-0 pt-3 sm:pt-0">
                      {/* Checkoff status */}
                      {problem.status === 'solved' ? (
                        <div className="flex items-center gap-1.5 text-emerald-400 bg-emerald-500/5 px-3 py-1.5 rounded-xl border border-emerald-500/10 text-xs font-semibold">
                          <CheckCircle className="w-4 h-4" />
                          <span>Solved</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-zinc-500 bg-zinc-950/40 px-3 py-1.5 rounded-xl border border-zinc-900 text-xs font-medium">
                          <Clock className="w-4 h-4" />
                          <span>To Solve</span>
                        </div>
                      )}

                      {/* Delete */}
                      <button
                        onClick={() => handleDeleteBookmark(problem._id)}
                        className="w-9 h-9 hover:bg-rose-500/5 hover:border-rose-500/10 hover:text-rose-400 rounded-xl flex items-center justify-center text-zinc-500 border border-transparent transition-all"
                      >
                        <Trash2 className="w-4.5 h-4.5" />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="h-64 flex flex-col items-center justify-center text-zinc-500 bg-zinc-900/10 rounded-2xl border border-zinc-900">
                  <Bookmark className="w-8 h-8 text-zinc-700 mb-2" />
                  <span className="text-sm">No bookmarked problems match the selected filters.</span>
                </div>
              )}
            </div>
          </div>

          {/* Form Section */}
          <div className="space-y-6">
            <div className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800 rounded-2xl p-5 sm:p-6 shadow-xl lg:sticky lg:top-6">
              <div className="flex items-center gap-2 mb-4">
                <Plus className="w-5 h-5 text-violet-400" />
                <h3 className="font-bold text-white">Add Bookmark</h3>
              </div>

              <form onSubmit={handleAddBookmark} className="space-y-4">
                {/* Platform */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">Platform</label>
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                    className="w-full px-3 py-2.5 bg-zinc-950/50 border border-zinc-800 rounded-xl focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 text-sm text-zinc-200"
                  >
                    <option value="github">GitHub</option>
                    <option value="codeforces">Codeforces</option>
                    <option value="leetcode">LeetCode</option>
                    <option value="codechef">CodeChef</option>
                  </select>
                </div>

                {/* Problem ID */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">Problem Code / ID</label>
                  <input
                    type="text"
                    required
                    value={problemId}
                    onChange={(e) => setProblemId(e.target.value)}
                    placeholder="e.g. 158-A or two-sum"
                    className="w-full px-3.5 py-2.5 bg-zinc-950/50 border border-zinc-800 rounded-xl focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 text-sm"
                  />
                </div>

                {/* Problem Name */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">Problem Name</label>
                  <input
                    type="text"
                    required
                    value={problemName}
                    onChange={(e) => setProblemName(e.target.value)}
                    placeholder="e.g. Next Round or Two Sum"
                    className="w-full px-3.5 py-2.5 bg-zinc-950/50 border border-zinc-800 rounded-xl focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 text-sm"
                  />
                </div>

                {/* Problem URL */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">Problem Link URL</label>
                  <input
                    type="url"
                    required
                    value={problemUrl}
                    onChange={(e) => setProblemUrl(e.target.value)}
                    placeholder="https://codeforces.com/problemset/..."
                    className="w-full px-3.5 py-2.5 bg-zinc-950/50 border border-zinc-800 rounded-xl focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 text-sm"
                  />
                </div>

                {/* Difficulty */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">Difficulty</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="w-full px-3 py-2.5 bg-zinc-950/50 border border-zinc-800 rounded-xl focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 text-sm text-zinc-200"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>

                {/* Tags */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">Tags (Comma-separated)</label>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="e.g. dp, greedy, strings"
                    className="w-full px-3.5 py-2.5 bg-zinc-950/50 border border-zinc-800 rounded-xl focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={adding}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-violet-600 hover:bg-violet-500 disabled:bg-violet-700 disabled:cursor-not-allowed text-white font-medium rounded-xl transition-all shadow-lg shadow-violet-600/20 text-sm active:scale-[0.98]"
                >
                  {adding ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Adding...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      <span>Add Bookmark</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
