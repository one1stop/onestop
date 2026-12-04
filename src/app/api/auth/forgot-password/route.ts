import { NextResponse } from 'next/server';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { connectToDatabase } from '@/lib/db';
import User from '@/models/User';
import { sendPasswordResetEmail } from '@/lib/email';

const RESET_EXPIRY_MINUTES = 10;
const COOLDOWN_MINUTES = 2;

// In-memory rate limiter (per IP)
const resetRequests = new Map<string, { count: number; windowStart: number }>();
const MAX_REQUESTS = 5;
const WINDOW_MS = 60 * 60 * 1000; // 1 hour

function getClientIp(request: Request): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  );
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = resetRequests.get(ip);
  if (!entry || now - entry.windowStart > WINDOW_MS) {
    resetRequests.set(ip, { count: 1, windowStart: now });
    return true;
  }
  if (entry.count >= MAX_REQUESTS) return false;
  entry.count++;
  return true;
}

const GENERIC_SUCCESS = 'If an account exists for this email, a password reset code has been sent.';

export async function POST(request: Request) {
  const ip = getClientIp(request);

  try {
    if (!checkRateLimit(ip)) {
      // Return the same generic message to avoid enumeration via timing
      return NextResponse.json({ success: true, message: GENERIC_SUCCESS }, { status: 200 });
    }

    const body = await request.json();
    const email = (body.email || '').trim().toLowerCase();

    if (!email) {
      return NextResponse.json(
        { success: false, message: 'Email is required.' },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const user = await User.findOne({ email });

    // Always return the same generic message regardless of whether the user exists
    if (!user || !user.isVerified) {
      return NextResponse.json({ success: true, message: GENERIC_SUCCESS }, { status: 200 });
    }

    // ── Cooldown check ────────────────────────────────────────────────────────
    if (user.resetCodeExpiresAt) {
      const sentAt = new Date(user.resetCodeExpiresAt.getTime() - RESET_EXPIRY_MINUTES * 60 * 1000);
      const cooldownEnd = new Date(sentAt.getTime() + COOLDOWN_MINUTES * 60 * 1000);
      if (new Date() < cooldownEnd) {
        // Still return generic message to prevent enumeration
        return NextResponse.json({ success: true, message: GENERIC_SUCCESS }, { status: 200 });
      }
    }

    // ── Generate reset code ───────────────────────────────────────────────────
    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = await bcrypt.hash(code, 10);
    const expiresAt = new Date(Date.now() + RESET_EXPIRY_MINUTES * 60 * 1000);

    await User.updateOne(
      { _id: user._id },
      { $set: { resetCodeHash: codeHash, resetCodeExpiresAt: expiresAt } }
    );

    try {
      await sendPasswordResetEmail(email, user.name, code, RESET_EXPIRY_MINUTES);
    } catch (emailErr) {
      console.error('[forgot-password] Failed to send reset email:', emailErr);
      // Don't reveal failure — generic response
    }

    return NextResponse.json({ success: true, message: GENERIC_SUCCESS }, { status: 200 });
  } catch (error: any) {
    console.error('[forgot-password] Error:', error);
    return NextResponse.json(
      { success: false, message: 'Something went wrong. Please try again.' },
      { status: 500 }
    );
  }
}
