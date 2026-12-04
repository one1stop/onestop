'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  User,
  Calendar as CalendarIcon,
  Terminal,
  BookMarked,
  Settings,
  LogOut,
  PanelLeftClose,
} from 'lucide-react';

export interface UserProfileSummary {
  id?: string;
  name?: string;
  displayName?: string;
  username?: string;
  email?: string;
  profilePicture?: string;
}

interface SidebarProps {
  user?: UserProfileSummary | null;
  isOpen?: boolean;
  onClose?: () => void;
  className?: string;
}

const NAV_ITEMS = [
  {
    name: 'Dashboard',
    href: '/dashboard',
    icon: LayoutDashboard,
  },
  {
    name: 'Profile',
    href: '/profile',
    icon: User,
  },
  {
    name: 'Contest Calendar',
    href: '/contest-calendar',
    icon: CalendarIcon,
  },
  {
    name: 'Solve & Submit',
    href: '/solve',
    icon: Terminal,
  },
  {
    name: 'Problem Tracker',
    href: '/tracker',
    icon: BookMarked,
  },
  {
    name: 'Settings',
    href: '/settings',
    icon: Settings,
  },
];

function getInitials(nameOrEmail: string): string {
  if (!nameOrEmail) return 'U';
  const parts = nameOrEmail.trim().split(/\s+/);
  if (parts.length >= 2 && parts[0] && parts[1]) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return nameOrEmail.substring(0, 2).toUpperCase();
}

export default function Sidebar({
  user: propUser,
  isOpen = true,
  onClose,
  className = '',
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfileSummary | null>(propUser || null);

  const fetchProfile = useCallback(async () => {
    try {
      const res = await fetch('/api/profile', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setProfile(data);
        return;
      }
      // Fallback to /api/auth/me if /api/profile returned non-200
      const authRes = await fetch('/api/auth/me', { cache: 'no-store' });
      if (authRes.ok) {
        const authData = await authRes.json();
        if (authData.user) {
          setProfile(authData.user);
        }
      }
    } catch (err) {
      console.error('Error fetching profile in Sidebar:', err);
    }
  }, []);

  useEffect(() => {
    if (propUser) {
      setProfile(propUser);
    } else {
      fetchProfile();
    }
  }, [propUser, fetchProfile]);

  // Re-fetch profile when route changes or when a profile update event occurs
  useEffect(() => {
    fetchProfile();
  }, [pathname, fetchProfile]);

  useEffect(() => {
    const handleProfileUpdate = () => {
      fetchProfile();
    };
    window.addEventListener('user-profile-updated', handleProfileUpdate);
    return () => {
      window.removeEventListener('user-profile-updated', handleProfileUpdate);
    };
  }, [fetchProfile]);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
    } catch (err) {
      console.error('Logout error:', err);
      router.push('/login');
    }
  };

  const isRouteActive = (href: string) => {
    if (href === '/dashboard') {
      return pathname === '/dashboard';
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  // Safe fallback values
  const displayName =
    profile?.displayName ||
    profile?.name ||
    (profile?.email ? profile.email.split('@')[0] : 'Developer');

  const username =
    profile?.username ||
    (profile?.email ? profile.email.split('@')[0] : 'developer');

  const initials = getInitials(displayName || profile?.email || '');

  // If collapsible mode is active and closed
  if (!isOpen) {
    return null;
  }

  return (
    <aside
      aria-label="Application Sidebar"
      className={`w-64 border-r border-zinc-900 bg-zinc-950/50 backdrop-blur-xl flex flex-col shrink-0 h-full select-none ${className}`}
    >
      {/* ── Brand / Logo Area ────────────────────────────────────── */}
      <div className="h-16 flex items-center justify-between px-6 border-b border-zinc-900 shrink-0">
        <Link href="/dashboard" className="flex items-center gap-3 group">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center font-bold text-white shadow-lg shadow-violet-600/30 group-hover:scale-105 transition-transform">
            O
          </div>
          <span className="font-bold tracking-tight text-white text-lg group-hover:text-violet-300 transition-colors">
            OneStop
          </span>
        </Link>
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Collapse Sidebar"
            className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-900 rounded-lg transition-colors md:hidden"
            title="Collapse Sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* ── Navigation Items ─────────────────────────────────────── */}
      <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const active = isRouteActive(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all text-sm ${
                active
                  ? 'bg-violet-600/10 border border-violet-500/20 text-violet-400 font-medium'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-900 border border-transparent'
              }`}
            >
              <Icon
                className={`w-5 h-5 shrink-0 ${
                  active ? 'text-violet-400' : 'text-zinc-400'
                }`}
              />
              <span className="truncate">{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* ── Bottom User Profile Area ─────────────────────────────── */}
      <div className="p-4 border-t border-zinc-900 space-y-3 shrink-0">
        {profile ? (
          <>
            <div className="flex items-center gap-3 px-2 py-1">
              {profile.profilePicture ? (
                <img
                  src={profile.profilePicture}
                  alt={displayName}
                  className="w-9 h-9 rounded-full object-cover border border-zinc-800 shrink-0"
                />
              ) : (
                <div className="w-9 h-9 bg-zinc-800 rounded-full flex items-center justify-center font-bold text-zinc-300 text-sm shrink-0 border border-zinc-700/50">
                  {initials}
                </div>
              )}
              <div className="overflow-hidden min-w-0 flex-1">
                <p className="text-sm font-semibold text-white truncate leading-snug">
                  {displayName}
                </p>
                <p className="text-xs text-zinc-500 truncate leading-snug">
                  @{username}
                </p>
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-3 text-zinc-400 hover:text-rose-400 hover:bg-rose-500/5 border border-transparent hover:border-rose-500/10 rounded-xl transition-all text-sm font-medium"
            >
              <LogOut className="w-5 h-5 shrink-0" />
              <span>Log Out</span>
            </button>
          </>
        ) : (
          <div className="px-2 py-2">
            <Link
              href="/login"
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 rounded-xl transition-all text-sm font-medium"
            >
              <span>Sign In</span>
            </Link>
          </div>
        )}
      </div>
    </aside>
  );
}
