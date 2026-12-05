import React from 'react';
import AppShell from '@/components/AppShell';
import { getAuthUser } from '@/lib/auth';
import type { UserProfileSummary } from '@/components/Sidebar';

export const dynamic = 'force-dynamic';

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let initialUser: UserProfileSummary | null = null;

  try {
    const user = await getAuthUser();
    if (user) {
      initialUser = {
        id: String(user._id),
        name: user.name || '',
        displayName: user.displayName || '',
        username: user.username || '',
        email: user.email || '',
        profilePicture: user.profilePicture || '',
      };
    }
  } catch {
    initialUser = null;
  }

  return <AppShell initialUser={initialUser}>{children}</AppShell>;
}
