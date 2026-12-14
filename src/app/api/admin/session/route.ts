import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_SESSION_COOKIE,
  checkLoginRateLimit,
  clearFailedLoginAttempts,
  createSessionToken,
  getServerAdminSession,
  getSessionCookieOptions,
  isServerAdminConfigured,
  recordFailedLoginAttempt,
  verifyServerAdminCredentials,
} from '../../../../lib/admin-auth';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
};

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim() || 'unknown';
  }
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

function isSecureRequest(req: NextRequest): boolean {
  const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  if (forwardedProto) {
    return forwardedProto === 'https';
  }
  return req.nextUrl.protocol === 'https:';
}

export async function GET() {
  const session = await getServerAdminSession();
  return NextResponse.json(session, { status: 200, headers: NO_STORE_HEADERS });
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rateLimit = checkLoginRateLimit(ip);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many failed login attempts. Please try again later.' },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          'Retry-After': String(rateLimit.retryAfterSeconds),
        },
      }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid request payload.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const email = typeof (body as { email?: unknown })?.email === 'string'
    ? (body as { email: string }).email.trim()
    : '';
  const password = typeof (body as { password?: unknown })?.password === 'string'
    ? (body as { password: string }).password
    : '';

  if (!email || !password || email.length > 254 || password.length > 128) {
    return NextResponse.json(
      { error: 'Valid email and password are required.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (!isServerAdminConfigured()) {
    return NextResponse.json(
      { error: 'Server admin credentials are not configured.' },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  if (!verifyServerAdminCredentials(email, password)) {
    recordFailedLoginAttempt(ip);
    return NextResponse.json(
      { error: 'Invalid admin email or password.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  clearFailedLoginAttempts(ip);
  const normalizedEmail = email.toLowerCase();
  const token = createSessionToken(normalizedEmail);
  const res = NextResponse.json(
    { authenticated: true, email: normalizedEmail },
    { status: 200, headers: NO_STORE_HEADERS }
  );
  res.cookies.set({
    ...getSessionCookieOptions(undefined, isSecureRequest(req)),
    value: token,
  });
  return res;
}

export async function DELETE(req: NextRequest) {
  const res = NextResponse.json(
    { authenticated: false },
    { status: 200, headers: NO_STORE_HEADERS }
  );
  res.cookies.set({
    ...getSessionCookieOptions(0, isSecureRequest(req)),
    name: ADMIN_SESSION_COOKIE,
    value: '',
  });
  return res;
}
