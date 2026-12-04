import { NextResponse } from 'next/server';
import bcrypt from 'bcrypt';
import { connectToDatabase } from '@/lib/db';
import User from '@/models/User';

const MAX_ATTEMPTS = 5;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = (body.email || '').trim().toLowerCase();
    const code = (body.code || '').trim();

    if (!email || !code) {
      return NextResponse.json(
        { success: false, message: 'Email and verification code are required.' },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const user = await User.findOne({ email });

    // Use a generic message to avoid revealing whether the email exists
    const notFoundMsg = 'Invalid or expired verification code.';

    if (!user) {
      return NextResponse.json({ success: false, message: notFoundMsg }, { status: 400 });
    }

    if (user.isVerified) {
      return NextResponse.json(
        { success: false, message: 'This account is already verified. Please log in.' },
        { status: 400 }
      );
    }

    // Rate-limit attempts
    if ((user.verificationAttempts ?? 0) >= MAX_ATTEMPTS) {
      return NextResponse.json(
        {
          success: false,
          message: 'Too many incorrect attempts. Please request a new verification code.',
        },
        { status: 429 }
      );
    }

    // Check expiry
    if (!user.verificationCodeExpiresAt || user.verificationCodeExpiresAt < new Date()) {
      return NextResponse.json(
        { success: false, message: 'Verification code has expired. Please request a new one.' },
        { status: 400 }
      );
    }

    // Verify code
    if (!user.verificationCodeHash) {
      return NextResponse.json({ success: false, message: notFoundMsg }, { status: 400 });
    }

    const isMatch = await bcrypt.compare(code, user.verificationCodeHash);

    if (!isMatch) {
      // Increment attempt counter
      await User.updateOne({ _id: user._id }, { $inc: { verificationAttempts: 1 } });
      return NextResponse.json({ success: false, message: notFoundMsg }, { status: 400 });
    }

    // ── Success: mark verified and clear code fields ───────────────────────
    await User.updateOne(
      { _id: user._id },
      {
        $set: { isVerified: true },
        $unset: {
          verificationCodeHash: '',
          verificationCodeExpiresAt: '',
          verificationAttempts: '',
        },
      }
    );

    return NextResponse.json(
      { success: true, message: 'Email verified successfully. You can now log in.' },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('[verify-email] Error:', error);
    return NextResponse.json(
      { success: false, message: 'Something went wrong. Please try again.' },
      { status: 500 }
    );
  }
}
