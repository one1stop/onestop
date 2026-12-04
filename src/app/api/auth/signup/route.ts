import { NextResponse } from 'next/server';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { connectToDatabase } from '@/lib/db';
import User from '@/models/User';
import { sendVerificationEmail } from '@/lib/email';

const VERIFICATION_EXPIRY_MINUTES = 15;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = (body.name || '').trim();
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';
    const confirmPassword = body.confirmPassword || '';

    // ── Validate inputs ──────────────────────────────────────────────────────
    if (!name) {
      return NextResponse.json({ success: false, message: 'Name is required.' }, { status: 400 });
    }
    if (name.length > 100) {
      return NextResponse.json({ success: false, message: 'Name must be 100 characters or fewer.' }, { status: 400 });
    }
    if (!email) {
      return NextResponse.json({ success: false, message: 'Email is required.' }, { status: 400 });
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json({ success: false, message: 'Please enter a valid email address.' }, { status: 400 });
    }
    if (!password) {
      return NextResponse.json({ success: false, message: 'Password is required.' }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ success: false, message: 'Password must be at least 8 characters.' }, { status: 400 });
    }
    if (password !== confirmPassword) {
      return NextResponse.json({ success: false, message: 'Passwords do not match.' }, { status: 400 });
    }

    await connectToDatabase();

    // ── Duplicate email check ─────────────────────────────────────────────────
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return NextResponse.json(
        { success: false, message: 'An account with this email already exists.' },
        { status: 409 }
      );
    }

    // ── Hash password ─────────────────────────────────────────────────────────
    const passwordHash = await bcrypt.hash(password, 12);

    // ── Generate 6-digit verification code ───────────────────────────────────
    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = await bcrypt.hash(code, 10);
    const expiresAt = new Date(Date.now() + VERIFICATION_EXPIRY_MINUTES * 60 * 1000);

    // ── Create user ───────────────────────────────────────────────────────────
    const newUser = await User.create({
      name,
      email,
      passwordHash,
      isVerified: false,
      verificationCodeHash: codeHash,
      verificationCodeExpiresAt: expiresAt,
      verificationAttempts: 0,
    });

    // ── Send verification email ───────────────────────────────────────────────
    try {
      await sendVerificationEmail(email, name, code, VERIFICATION_EXPIRY_MINUTES);
    } catch (emailErr) {
      console.error('[signup] Failed to send verification email:', emailErr);
      // We still created the user — don't block signup.
      // User can request a resend from the verify-email page.
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Account created. Please check your email for a verification code.',
        email: newUser.email,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('[signup] Error:', error);
    return NextResponse.json(
      { success: false, message: 'Something went wrong. Please try again.' },
      { status: 500 }
    );
  }
}
