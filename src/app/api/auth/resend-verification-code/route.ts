import { NextResponse } from 'next/server';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { connectToDatabase } from '@/lib/db';
import User from '@/models/User';
import { sendVerificationEmail } from '@/lib/email';

const VERIFICATION_EXPIRY_MINUTES = 15;
const COOLDOWN_MINUTES = 2;

export async function POST(request: Request) {
  try {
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

    if (!user) {
      // Generic response — do not reveal whether account exists
      return NextResponse.json(
        { success: true, message: 'If an unverified account exists for this email, a new code has been sent.' },
        { status: 200 }
      );
    }

    if (user.isVerified) {
      return NextResponse.json(
        { success: false, message: 'This account is already verified. Please log in.' },
        { status: 400 }
      );
    }

    // ── Cooldown check ────────────────────────────────────────────────────────
    if (user.verificationCodeExpiresAt) {
      const sentAt = new Date(user.verificationCodeExpiresAt.getTime() - VERIFICATION_EXPIRY_MINUTES * 60 * 1000);
      const cooldownEnd = new Date(sentAt.getTime() + COOLDOWN_MINUTES * 60 * 1000);
      if (new Date() < cooldownEnd) {
        const secondsLeft = Math.ceil((cooldownEnd.getTime() - Date.now()) / 1000);
        return NextResponse.json(
          {
            success: false,
            message: `Please wait ${secondsLeft} seconds before requesting another code.`,
            secondsLeft,
          },
          { status: 429 }
        );
      }
    }

    // ── Generate new code ─────────────────────────────────────────────────────
    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = await bcrypt.hash(code, 10);
    const expiresAt = new Date(Date.now() + VERIFICATION_EXPIRY_MINUTES * 60 * 1000);

    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          verificationCodeHash: codeHash,
          verificationCodeExpiresAt: expiresAt,
          verificationAttempts: 0, // reset attempt counter on fresh code
        },
      }
    );

    try {
      await sendVerificationEmail(email, user.name, code, VERIFICATION_EXPIRY_MINUTES);
    } catch (emailErr) {
      console.error('[resend-verification] Failed to send email:', emailErr);
      return NextResponse.json(
        { success: false, message: 'Failed to send verification email. Please try again.' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, message: 'A new verification code has been sent to your email.' },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('[resend-verification] Error:', error);
    return NextResponse.json(
      { success: false, message: 'Something went wrong. Please try again.' },
      { status: 500 }
    );
  }
}
