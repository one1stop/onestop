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
  PanelLeftOpen,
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
  onToggleCollapse?: () => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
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
  onToggleCollapse,
  mobileOpen = false,
  onMobileClose,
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

  const closeHandler = onMobileClose || onClose;
  // On mobile drawer we always render expanded labels; on desktop md+ we collapse to icon-only rail when !isOpen
  const isCollapsedDesktop = !isOpen && !mobileOpen;

  return (
    <>
      {/* Mobile Backdrop (GPU opacity fade) */}
      <div
        onClick={closeHandler}
        className={`fixed inset-0 bg-black/60 z-40 md:hidden transition-opacity duration-200 ease-out ${
          mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden="true"
      />

      <aside
        aria-label="Application Sidebar"
        className={`fixed inset-y-0 left-0 z-50 md:static flex w-64 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0 ${
          isOpen ? 'md:w-[248px]' : 'md:w-[76px]'
        } border-r border-zinc-900 bg-zinc-950/95 md:bg-zinc-950/80 flex-col shrink-0 h-full select-none overflow-hidden transition-[transform,width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[transform,width] ${className}`}
      >
        {/* ── Brand / Logo Area ────────────────────────────────────── */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-zinc-900 shrink-0">
          <Link
            href="/dashboard"
            onClick={onMobileClose}
            className={`flex items-center overflow-hidden transition-[opacity,max-width,gap] duration-200 ease-out group ${
              isCollapsedDesktop ? 'max-w-0 opacity-0 gap-0 pointer-events-none' : 'max-w-[170px] opacity-100 gap-3'
            }`}
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center font-bold text-white shadow-lg shadow-violet-600/30 group-hover:scale-105 transition-transform shrink-0">
              O
            </div>
            <span className="font-bold tracking-tight text-white text-lg group-hover:text-violet-300 transition-colors whitespace-nowrap">
              OneStop
            </span>
          </Link>

          {/* Desktop Collapse / Expand Toggle Button */}
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
              title={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
              className={`hidden md:flex items-center justify-center w-11 h-10 text-zinc-400 hover:text-white hover:bg-zinc-900 rounded-xl transition-colors shrink-0 ${
                isCollapsedDesktop ? 'mx-auto' : ''
              }`}
            >
              {isOpen ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeftOpen className="w-5 h-5 text-violet-400" />
              )}
            </button>
          )}

          {/* Mobile Drawer Close Button */}
          {closeHandler && (
            <button
              type="button"
              onClick={closeHandler}
              aria-label="Close Sidebar"
              className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-900 rounded-lg transition-colors md:hidden shrink-0"
              title="Close Sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* ── Navigation Items ─────────────────────────────────────── */}
        <nav className="flex-1 px-3 py-6 space-y-1.5 overflow-y-auto overflow-x-hidden">
          {NAV_ITEMS.map((item) => {
            const active = isRouteActive(item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onMobileClose}
                title={item.name}
                aria-label={item.name}
                className={`flex items-center h-11 px-[15px] rounded-xl transition-colors duration-150 text-sm overflow-hidden ${
                  isCollapsedDesktop ? 'gap-0' : 'gap-3'
                } ${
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
                <span
                  className={`whitespace-nowrap overflow-hidden transition-[opacity,max-width] duration-150 ease-out ${
                    isCollapsedDesktop ? 'max-w-0 opacity-0' : 'max-w-[160px] opacity-100'
                  }`}
                >
                  {item.name}
                </span>
              </Link>
            );
          })}
        </nav>

      {/* ── Bottom User Profile Area ─────────────────────────────── */}
      <div className="p-3 border-t border-zinc-900 space-y-2.5 shrink-0 overflow-hidden">
        {profile ? (
          <>
            <div
              title={displayName}
              className={`flex items-center px-[7px] py-1 transition-[gap] duration-200 ${
                isCollapsedDesktop ? 'gap-0' : 'gap-3'
              }`}
            >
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
              <div
                className={`overflow-hidden min-w-0 transition-[opacity,max-width] duration-150 ease-out ${
                  isCollapsedDesktop ? 'max-w-0 opacity-0' : 'max-w-[150px] opacity-100 flex-1'
                }`}
              >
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
              title="Log Out"
              aria-label="Log Out"
              className={`w-full flex items-center h-11 px-[15px] text-zinc-400 hover:text-rose-400 hover:bg-rose-500/5 border border-transparent hover:border-rose-500/10 rounded-xl transition-colors duration-150 text-sm font-medium overflow-hidden ${
                isCollapsedDesktop ? 'gap-0' : 'gap-3'
              }`}
            >
              <LogOut className="w-5 h-5 shrink-0" />
              <span
                className={`whitespace-nowrap overflow-hidden transition-[opacity,max-width] duration-150 ease-out ${
                  isCollapsedDesktop ? 'max-w-0 opacity-0' : 'max-w-[120px] opacity-100'
                }`}
              >
                Log Out
              </span>
            </button>
          </>
        ) : (
          <div className="px-1 py-1">
            <Link
              href="/login"
              title="Sign In"
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 rounded-xl transition-colors text-sm font-medium whitespace-nowrap"
            >
              <span>{isCollapsedDesktop ? '→' : 'Sign In'}</span>
            </Link>
          </div>
        )}
      </div>
      </aside>
    </>
  );
}
