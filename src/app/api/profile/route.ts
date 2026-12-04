import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { connectToDatabase } from '@/lib/db';
import User from '@/models/User';

function isValidUrl(urlString: string): boolean {
  if (!urlString) return true;
  try {
    const url = new URL(urlString.startsWith('http') ? urlString : `https://${urlString}`);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (_) {
    return false;
  }
}

function normalizeUrl(urlString: string): string {
  if (!urlString) return '';
  const trimmed = urlString.trim();
  if (!trimmed) return '';
  if (!/^https?:\/\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    const authUser = await getAuthUser();
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();
    const user = await User.findById(authUser._id).select('-passwordHash -verificationCodeHash -resetCodeHash');

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Default username and display name fallbacks
    const fallbackUsername = user.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '');
    const username = user.username || fallbackUsername;
    const displayName = user.displayName || user.name || 'Developer';

    // Build connected platform accounts
    const platformAccounts = [];
    if (user.githubUsername) {
      platformAccounts.push({
        platform: 'github',
        name: 'GitHub',
        handle: user.githubUsername,
        url: `https://github.com/${user.githubUsername}`,
      });
    }
    if (user.codeforcesHandle) {
      platformAccounts.push({
        platform: 'codeforces',
        name: 'Codeforces',
        handle: user.codeforcesHandle,
        url: `https://codeforces.com/profile/${user.codeforcesHandle}`,
      });
    }
    if (user.leetcodeUsername) {
      platformAccounts.push({
        platform: 'leetcode',
        name: 'LeetCode',
        handle: user.leetcodeUsername,
        url: `https://leetcode.com/u/${user.leetcodeUsername}`,
      });
    }
    if (user.codechefUsername) {
      platformAccounts.push({
        platform: 'codechef',
        name: 'CodeChef',
        handle: user.codechefUsername,
        url: `https://www.codechef.com/users/${user.codechefUsername}`,
      });
    }

    return NextResponse.json({
      id: user._id,
      username,
      displayName,
      email: user.email,
      profilePicture: user.profilePicture || '',
      headline: user.headline || '',
      bio: user.bio || '',
      country: user.country || '',
      links: {
        github: user.githubUsername ? `https://github.com/${user.githubUsername}` : '',
        linkedin: user.linkedinUrl || '',
        portfolio: user.portfolioUrl || '',
      },
      skills: user.skills || [],
      featuredProjects: user.featuredProjects || [],
      education: user.education || [],
      experience: user.experience || [],
      platformAccounts,
      githubUsername: user.githubUsername || '',
      createdAt: user.createdAt,
    });
  } catch (error: any) {
    console.error('Error fetching profile:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const authUser = await getAuthUser();
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      username,
      displayName,
      profilePicture,
      headline,
      bio,
      country,
      linkedinUrl,
      portfolioUrl,
      skills,
      featuredProjects,
      education,
      experience,
    } = body;

    await connectToDatabase();
    const dbUser = await User.findById(authUser._id);
    if (!dbUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // 1. Validate & normalize username
    if (username) {
      const trimmedUsername = username.trim().toLowerCase();
      if (!/^[a-z0-9_-]{3,30}$/.test(trimmedUsername)) {
        return NextResponse.json(
          { error: 'Username must be 3-30 characters containing only letters, numbers, hyphens, and underscores.' },
          { status: 400 }
        );
      }

      // Check uniqueness
      const existing = await User.findOne({
        username: trimmedUsername,
        _id: { $ne: dbUser._id },
      });
      if (existing) {
        return NextResponse.json(
          { error: `Username "@${trimmedUsername}" is already taken.` },
          { status: 400 }
        );
      }

      dbUser.username = trimmedUsername;
    }

    // 2. Validate Display Name
    if (displayName !== undefined) {
      const trimmedDisplay = displayName.trim();
      if (!trimmedDisplay) {
        return NextResponse.json({ error: 'Display Name cannot be empty.' }, { status: 400 });
      }
      dbUser.displayName = trimmedDisplay;
      dbUser.name = trimmedDisplay; // sync default name
    }

    // 3. Bio & Headline length constraints
    if (bio !== undefined) {
      const trimmedBio = bio.trim();
      if (trimmedBio.length > 300) {
        return NextResponse.json({ error: 'About description cannot exceed 300 characters.' }, { status: 400 });
      }
      dbUser.bio = trimmedBio;
    }

    if (headline !== undefined) {
      const trimmedHeadline = headline.trim();
      if (trimmedHeadline.length > 150) {
        return NextResponse.json({ error: 'Headline cannot exceed 150 characters.' }, { status: 400 });
      }
      dbUser.headline = trimmedHeadline;
    }

    if (country !== undefined) {
      dbUser.country = typeof country === 'string' ? country.trim().toUpperCase() : '';
    }

    if (profilePicture !== undefined) {
      dbUser.profilePicture = profilePicture.trim();
    }

    // 4. Professional Links validation
    if (linkedinUrl !== undefined) {
      const trimmed = linkedinUrl.trim();
      if (trimmed && !isValidUrl(trimmed)) {
        return NextResponse.json({ error: 'Please enter a valid LinkedIn URL.' }, { status: 400 });
      }
      dbUser.linkedinUrl = normalizeUrl(trimmed);
    }

    if (portfolioUrl !== undefined) {
      const trimmed = portfolioUrl.trim();
      if (trimmed && !isValidUrl(trimmed)) {
        return NextResponse.json({ error: 'Please enter a valid Portfolio URL.' }, { status: 400 });
      }
      dbUser.portfolioUrl = normalizeUrl(trimmed);
    }

    // 5. Skills validation (max 12, case-insensitive deduplication)
    if (skills !== undefined && Array.isArray(skills)) {
      const uniqueSkills: string[] = [];
      const seen = new Set<string>();

      for (const item of skills) {
        if (typeof item !== 'string') continue;
        const s = item.trim();
        if (!s) continue;
        const lower = s.toLowerCase();
        if (!seen.has(lower)) {
          seen.add(lower);
          uniqueSkills.push(s);
        }
      }

      if (uniqueSkills.length > 12) {
        return NextResponse.json(
          { error: 'Maximum 12 skills allowed. Remove an existing skill to add another.' },
          { status: 400 }
        );
      }

      dbUser.skills = uniqueSkills;
    }

    // 6. Featured Projects validation (max 3)
    if (featuredProjects !== undefined && Array.isArray(featuredProjects)) {
      if (featuredProjects.length > 3) {
        return NextResponse.json(
          { error: 'Maximum 3 featured projects allowed.' },
          { status: 400 }
        );
      }

      dbUser.featuredProjects = featuredProjects.slice(0, 3).map((p: any) => ({
        repoId: Number(p.repoId),
        name: String(p.name || ''),
        fullName: String(p.fullName || ''),
        description: String(p.description || ''),
        url: String(p.url || ''),
        language: String(p.language || ''),
        topics: Array.isArray(p.topics) ? p.topics : [],
        stars: Number(p.stars || 0),
        forks: Number(p.forks || 0),
        updatedAt: p.updatedAt ? new Date(p.updatedAt) : null,
      }));
    }

    // 7. Education records
    if (education !== undefined && Array.isArray(education)) {
      dbUser.education = education
        .filter((e: any) => e && (e.institution || e.degree))
        .map((e: any) => ({
          institution: String(e.institution || '').trim(),
          degree: String(e.degree || '').trim(),
          fieldOfStudy: String(e.fieldOfStudy || '').trim(),
          startYear: e.startYear ? Number(e.startYear) : undefined,
          endYear: e.endYear ? Number(e.endYear) : undefined,
        }));
    }

    // 8. Experience records
    if (experience !== undefined && Array.isArray(experience)) {
      dbUser.experience = experience
        .filter((exp: any) => exp && (exp.company || exp.role))
        .map((exp: any) => ({
          company: String(exp.company || '').trim(),
          role: String(exp.role || '').trim(),
          description: String(exp.description || '').trim(),
          startDate: String(exp.startDate || '').trim(),
          endDate: String(exp.endDate || '').trim(),
          current: Boolean(exp.current),
        }));
    }

    await dbUser.save();

    return NextResponse.json({
      message: 'Profile updated successfully',
      user: {
        id: dbUser._id,
        username: dbUser.username,
        displayName: dbUser.displayName || dbUser.name,
        email: dbUser.email,
        profilePicture: dbUser.profilePicture,
        headline: dbUser.headline,
        bio: dbUser.bio,
        country: dbUser.country,
        skills: dbUser.skills,
        featuredProjects: dbUser.featuredProjects,
        education: dbUser.education,
        experience: dbUser.experience,
      },
    });
  } catch (error: any) {
    console.error('Error saving profile:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to update profile' },
      { status: 500 }
    );
  }
}
