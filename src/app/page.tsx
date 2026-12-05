import React from 'react';
import Link from 'next/link';
import { Terminal, Award, BookMarked, Settings, Zap } from 'lucide-react';

export default function Home() {
  return (
    <div className="relative min-h-screen bg-zinc-950 text-zinc-100 overflow-hidden flex flex-col font-sans">
      {/* Glow blobs */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] rounded-full bg-violet-600/10 blur-3xl -z-10" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] rounded-full bg-indigo-600/10 blur-3xl -z-10" />

      {/* Header */}
      <header className="border-b border-zinc-900 bg-zinc-950/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-violet-600 rounded-lg flex items-center justify-center font-bold text-white shadow-lg shadow-violet-600/30">
              O
            </div>
            <span className="font-bold tracking-tight text-white text-lg">OneStop</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/login" className="text-sm text-zinc-400 hover:text-white transition-all">
              Sign In
            </Link>
            <Link
              href="/signup"
              className="text-sm px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-lg font-medium transition-all shadow-md shadow-violet-600/10 active:scale-[0.98]"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-20 flex flex-col items-center text-center justify-center relative z-10 w-full">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-zinc-900 border border-zinc-800 rounded-full text-zinc-400 text-xs mb-6 sm:mb-8 max-w-full">
          <Zap className="w-3.5 h-3.5 text-violet-400 shrink-0" />
          <span className="truncate">The Ultimate Competitive Programming & Dev Companion</span>
        </div>

        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white max-w-4xl leading-tight sm:leading-none">
          Track Your Coding Stats <br className="hidden sm:inline" />
          <span className="bg-gradient-to-r from-violet-400 to-indigo-400 bg-clip-text text-transparent">
            All in One Unified Dashboard
          </span>
        </h1>

        <p className="text-zinc-400 mt-5 sm:mt-6 text-base sm:text-xl max-w-2xl leading-relaxed">
          Connect your GitHub, Codeforces, LeetCode, and CodeChef handles. Access consolidated stats, test solutions, and launch scripts securely from a single, blazing-fast workspace.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mt-8 sm:mt-10 w-full sm:w-auto">
          <Link
            href="/signup"
            className="px-8 py-3.5 sm:py-4 bg-violet-600 hover:bg-violet-500 text-white font-medium rounded-xl transition-all shadow-lg shadow-violet-600/20 text-base active:scale-[0.98] text-center"
          >
            Create Free Account
          </Link>
          <Link
            href="/login"
            className="px-8 py-3.5 sm:py-4 bg-zinc-900 hover:bg-zinc-800 text-white border border-zinc-800 font-medium rounded-xl transition-all text-base active:scale-[0.98] text-center"
          >
            View Dashboard Demo
          </Link>
        </div>

        {/* Feature Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 mt-14 sm:mt-24 w-full">
          {/* Feature 1 */}
          <div className="bg-zinc-900/40 border border-zinc-900 rounded-2xl p-6 text-left hover:border-zinc-800 transition-all hover:bg-zinc-900/50">
            <div className="w-10 h-10 bg-violet-500/10 border border-violet-500/20 rounded-xl flex items-center justify-center text-violet-400 mb-4">
              <Award className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-lg text-white">Consolidated Stats</h3>
            <p className="text-sm text-zinc-400 mt-2 leading-relaxed">
              Resilient adapters for Codeforces, LeetCode, CodeChef, and GitHub feed into a cached database for instant profile rendering.
            </p>
          </div>

          {/* Feature 2 */}
          <div className="bg-zinc-900/40 border border-zinc-900 rounded-2xl p-6 text-left hover:border-zinc-800 transition-all hover:bg-zinc-900/50">
            <div className="w-10 h-10 bg-violet-500/10 border border-violet-500/20 rounded-xl flex items-center justify-center text-violet-400 mb-4">
              <Terminal className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-lg text-white">Test-Before-Submit</h3>
            <p className="text-sm text-zinc-400 mt-2 leading-relaxed">
              Integrated Monaco-powered code editor with rapid Judge0 compilation to run, output, and verify sample cases before submitting.
            </p>
          </div>

          {/* Feature 3 */}
          <div className="bg-zinc-900/40 border border-zinc-900 rounded-2xl p-6 text-left hover:border-zinc-800 transition-all hover:bg-zinc-900/50">
            <div className="w-10 h-10 bg-violet-500/10 border border-violet-500/20 rounded-xl flex items-center justify-center text-violet-400 mb-4">
              <BookMarked className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-lg text-white">Problem Tracker & Heatmap</h3>
            <p className="text-sm text-zinc-400 mt-2 leading-relaxed">
              Bookmark target challenges, track solves, and view synced daily coding streaks overlapping commit history and platform resolves.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-900 py-8 text-center text-zinc-500 text-xs mt-auto">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row justify-between items-center gap-4">
          <p>© {new Date().getFullYear()} OneStop. Built for developers and competitive programmers.</p>
          <div className="flex gap-4">
            <a href="#" className="hover:text-zinc-400">Privacy Policy</a>
            <a href="#" className="hover:text-zinc-400">Terms of Service</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
