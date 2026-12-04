import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { connectToDatabase } from '@/lib/db';
import User from '@/models/User';

export async function GET() {
  try {
    const authUser = await getAuthUser();
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();
    const user = await User.findById(authUser._id).select('githubUsername');

    if (!user || !user.githubUsername) {
      return NextResponse.json({
        connected: false,
        githubUsername: null,
        repositories: [],
        message: 'GitHub account is not connected. Connect your GitHub in Settings.',
      });
    }

    const githubUsername = user.githubUsername.trim();
    const url = `https://api.github.com/users/${githubUsername}/repos?sort=updated&per_page=100`;

    const res = await fetch(url, {
      headers: {
        'User-Agent': 'OneStop-Dashboard',
        'Accept': 'application/vnd.github.v3+json',
      },
      cache: 'no-store',
    });

    if (!res.ok) {
      if (res.status === 404) {
        return NextResponse.json({
          connected: false,
          githubUsername,
          repositories: [],
          error: `GitHub user "${githubUsername}" not found.`,
        });
      }
      return NextResponse.json({
        connected: true,
        githubUsername,
        repositories: [],
        error: `GitHub API error: ${res.statusText}`,
      });
    }

    const rawRepos = await res.json();
    if (!Array.isArray(rawRepos)) {
      return NextResponse.json({
        connected: true,
        githubUsername,
        repositories: [],
      });
    }

    const repositories = rawRepos.map((repo: any) => ({
      repoId: repo.id,
      name: repo.name,
      fullName: repo.full_name,
      description: repo.description || '',
      url: repo.html_url,
      language: repo.language || '',
      topics: Array.isArray(repo.topics) ? repo.topics : [],
      stars: repo.stargazers_count || 0,
      forks: repo.forks_count || 0,
      updatedAt: repo.updated_at,
      isFork: repo.fork,
    }));

    return NextResponse.json({
      connected: true,
      githubUsername,
      repositories,
    });
  } catch (error: any) {
    console.error('Error fetching GitHub repositories:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch repositories' },
      { status: 500 }
    );
  }
}
