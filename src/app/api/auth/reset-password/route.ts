import { NextResponse } from 'next/server';
import bcrypt from 'bcrypt';
import { connectToDatabase } from '@/lib/db';
import User from '@/models/User';
import { cookies } from 'next/headers';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = (body.email || '').trim().toLowerCase();
    const code = (body.code || '').trim();
    const newPassword = body.newPassword || '';
    const confirmPassword = body.confirmPassword || '';

    // ── Validate inputs ───────────────────────────────────────────────────────
    if (!email || !code || !newPassword || !confirmPassword) {
      return NextResponse.json(
        { success: false, message: 'All fields are required.' },
        { status: 400 }
      );
    }
    if (newPassword.length < 8) {
      return NextResponse.json(
        { success: false, message: 'Password must be at least 8 characters.' },
        { status: 400 }
      );
    }
    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { success: false, message: 'Passwords do not match.' },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const user = await User.findOne({ email });

    const invalidMsg = 'Invalid or expired reset code.';

    if (!user) {
      return NextResponse.json({ success: false, message: invalidMsg }, { status: 400 });
    }

    if (!user.resetCodeHash || !user.resetCodeExpiresAt) {
      return NextResponse.json({ success: false, message: invalidMsg }, { status: 400 });
    }

    // ── Check expiry ──────────────────────────────────────────────────────────
    if (user.resetCodeExpiresAt < new Date()) {
      return NextResponse.json(
        { success: false, message: 'Reset code has expired. Please request a new one.' },
        { status: 400 }
      );
    }

    // ── Verify code ───────────────────────────────────────────────────────────
    const isMatch = await bcrypt.compare(code, user.resetCodeHash);
    if (!isMatch) {
      return NextResponse.json({ success: false, message: invalidMsg }, { status: 400 });
    }

    // ── Hash new password ─────────────────────────────────────────────────────
    const passwordHash = await bcrypt.hash(newPassword, 12);

    // ── Update user & clear reset fields ──────────────────────────────────────
    await User.updateOne(
      { _id: user._id },
      {
        $set: { passwordHash },
        $unset: { resetCodeHash: '', resetCodeExpiresAt: '' },
      }
    );

    // ── Invalidate existing auth session ──────────────────────────────────────
    const cookieStore = await cookies();
    cookieStore.set('token', '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 0,
      path: '/',
    });

    return NextResponse.json(
      { success: true, message: 'Password reset successfully. Please log in with your new password.' },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('[reset-password] Error:', error);
    return NextResponse.json(
      { success: false, message: 'Something went wrong. Please try again.' },
      { status: 500 }
    );
  }
}
