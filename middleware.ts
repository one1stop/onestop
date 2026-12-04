import { NextRequest, NextResponse } from 'next/server';

// Routes that require authentication
const PROTECTED_PATHS = ['/dashboard', '/profile', '/solve', '/tracker', '/settings', '/contest-calendar'];

// Routes that authenticated users should be redirected away from
const AUTH_PATHS = ['/login', '/signup'];

/**
 * Lightweight JWT payload check without importing jsonwebtoken.
 * We only need to verify the cookie exists and the payload isn't obviously
 * tampered with. Full cryptographic verification still happens inside each
 * API route handler via getAuthUser() which runs in the Node.js runtime.
 *
 * For a production deployment that requires cryptographic verification here,
 * replace jsonwebtoken with jose (edge-compatible): npm i jose
 */
function hasValidTokenStructure(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;

    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf-8'));

    // Check basic structure
    if (!payload.userId || !payload.email) return false;

    // Check expiry
    if (payload.exp && payload.exp * 1000 < Date.now()) return false;

    return true;
  } catch {
    return false;
  }
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const token = request.cookies.get('token')?.value;
  const looksAuthenticated = token ? hasValidTokenStructure(token) : false;

  const isProtected = PROTECTED_PATHS.some((p) => pathname.startsWith(p));
  const isAuthPage = AUTH_PATHS.some((p) => pathname.startsWith(p));

  // ── Redirect unauthenticated users away from protected routes ─────────────
  if (isProtected && !looksAuthenticated) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // ── Redirect authenticated users away from login/signup ───────────────────
  if (isAuthPage && looksAuthenticated) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|public/).*)',
  ],
};
