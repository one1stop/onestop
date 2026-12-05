'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';
import Sidebar, { UserProfileSummary } from './Sidebar';

interface AppShellContextValue {
  sidebarOpen: boolean;
  setSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
  toggleSidebar: () => void;
  mobileOpen: boolean;
  setMobileOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

const AppShellContext = createContext<AppShellContextValue | null>(null);

export function useAppShell() {
  const ctx = useContext(AppShellContext);
  if (!ctx) {
    throw new Error('useAppShell must be used inside AppShell');
  }
  return ctx;
}

export default function AppShell({
  initialUser,
  children,
}: {
  initialUser?: UserProfileSummary | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close mobile drawer automatically after navigation
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const toggleSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setMobileOpen((prev) => !prev);
    } else {
      setSidebarOpen((prev) => !prev);
    }
  };

  const isSolveRoute = pathname === '/solve';

  return (
    <AppShellContext.Provider
      value={{ sidebarOpen, setSidebarOpen, toggleSidebar, mobileOpen, setMobileOpen }}
    >
      <div className="min-h-screen md:h-screen bg-[#09090b] text-zinc-100 flex flex-col md:flex-row md:overflow-hidden overflow-x-hidden font-sans relative">
        {/* Mobile Top Navigation Bar (hidden on /solve which has its own compact header) */}
        {!isSolveRoute && (
          <div className="md:hidden h-14 px-4 border-b border-zinc-900 bg-zinc-950/90 backdrop-blur-xl flex items-center justify-between shrink-0 sticky top-0 z-30">
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center font-bold text-white shadow-lg shadow-violet-600/30">
                O
              </div>
              <span className="font-bold tracking-tight text-white text-base">OneStop</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Persistent Sidebar (desktop inline + mobile drawer) */}
        <Sidebar
          user={initialUser}
          isOpen={sidebarOpen}
          onToggleCollapse={() => setSidebarOpen((prev) => !prev)}
          mobileOpen={mobileOpen}
          onMobileClose={() => setMobileOpen(false)}
        />

        {/* Active Route Content */}
        <div
          className={`flex-1 min-w-0 flex flex-col min-h-0 ${
            isSolveRoute ? 'h-screen overflow-hidden' : 'md:overflow-y-auto'
          }`}
        >
          {children}
        </div>
      </div>
    </AppShellContext.Provider>
  );
}
