import { NextResponse } from 'next/server';
import bcrypt from 'bcrypt';
import { connectToDatabase } from '@/lib/db';
import User from '@/models/User';
import { signToken } from '@/lib/auth';
import { cookies } from 'next/headers';

// ── In-memory rate limiter ────────────────────────────────────────────────────
// Tracks failed attempts per IP. Resets automatically after the window expires.
const loginAttempts = new Map<string, { count: number; windowStart: number }>();
const MAX_ATTEMPTS = 10;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes

function getClientIp(request: Request): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  );
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSeconds?: number } {
  const now = Date.now();
  const entry = loginAttempts.get(ip);

  if (!entry || now - entry.windowStart > WINDOW_MS) {
    loginAttempts.set(ip, { count: 0, windowStart: now });
    return { allowed: true };
  }

  if (entry.count >= MAX_ATTEMPTS) {
    const retryAfterSeconds = Math.ceil((entry.windowStart + WINDOW_MS - now) / 1000);
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true };
}

function recordFailedAttempt(ip: string) {
  const entry = loginAttempts.get(ip) || { count: 0, windowStart: Date.now() };
  loginAttempts.set(ip, { ...entry, count: entry.count + 1 });
}

function clearAttempts(ip: string) {
  loginAttempts.delete(ip);
}

// ── Route handler ─────────────────────────────────────────────────────────────
export async function POST(request: Request) {
  const ip = getClientIp(request);

  try {
    const rateCheck = checkRateLimit(ip);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: `Too many login attempts. Please try again in ${Math.ceil((rateCheck.retryAfterSeconds ?? 900) / 60)} minute(s).`,
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';

    if (!email || !password) {
      return NextResponse.json(
        { success: false, message: 'Email and password are required.' },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const user = await User.findOne({ email });

    // Use the same generic message for both "not found" and "wrong password"
    // to prevent account enumeration.
    const authError = NextResponse.json(
      { success: false, message: 'Invalid email or password.' },
      { status: 401 }
    );

    if (!user) {
      recordFailedAttempt(ip);
      return authError;
    }

    // Check email verification
    if (!user.isVerified) {
      return NextResponse.json(
        {
          success: false,
          message: 'Please verify your email address before logging in.',
          requiresVerification: true,
          email: user.email,
        },
        { status: 403 }
      );
    }

    const isPasswordMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordMatch) {
      recordFailedAttempt(ip);
      return authError;
    }

    // ── Success: issue JWT cookie ──────────────────────────────────────────
    clearAttempts(ip);

    const token = signToken({ userId: String(user._id), email: user.email });
    const cookieStore = await cookies();
    cookieStore.set('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: '/',
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Login successful.',
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          isVerified: user.isVerified,
          githubUsername: user.githubUsername,
          codeforcesHandle: user.codeforcesHandle,
          leetcodeUsername: user.leetcodeUsername,
          codechefUsername: user.codechefUsername,
        },
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('[login] Error:', error);
    return NextResponse.json(
      { success: false, message: 'Something went wrong. Please try again.' },
      { status: 500 }
    );
  }
}
