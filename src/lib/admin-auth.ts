import crypto from 'node:crypto';
import { cookies } from 'next/headers';

export const ADMIN_SESSION_COOKIE = 'oda_admin_session';
const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hours
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_FAILED_ATTEMPTS = 5;

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const globalForAuth = globalThis as typeof globalThis & {
  __odaRuntimeSessionSecret?: string;
  __odaAdminRateLimit?: Map<string, RateLimitEntry>;
};

function getSessionSecret(): string {
  const configured = process.env.ADMIN_SESSION_SECRET?.trim();
  if (configured && configured.length >= 32) {
    return configured;
  }
  if (!globalForAuth.__odaRuntimeSessionSecret) {
    globalForAuth.__odaRuntimeSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return globalForAuth.__odaRuntimeSessionSecret;
}

function getRateLimitStore(): Map<string, RateLimitEntry> {
  if (!globalForAuth.__odaAdminRateLimit) {
    globalForAuth.__odaAdminRateLimit = new Map();
  }
  return globalForAuth.__odaAdminRateLimit;
}

function timingSafeEqualString(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function isServerAdminConfigured(): boolean {
  return Boolean(process.env.ADMIN_EMAIL?.trim() && process.env.ADMIN_PASSWORD);
}

export function verifyServerAdminCredentials(email: string, password: string): boolean {
  const configuredEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const configuredPassword = process.env.ADMIN_PASSWORD;
  if (!configuredEmail || !configuredPassword) {
    return false;
  }

  const normalizedInputEmail = email.trim().toLowerCase();
  const emailMatches = timingSafeEqualString(normalizedInputEmail, configuredEmail);
  const passwordMatches = timingSafeEqualString(password, configuredPassword);
  return emailMatches && passwordMatches;
}

export function checkLoginRateLimit(ip: string): { allowed: boolean; retryAfterSeconds: number } {
  const store = getRateLimitStore();
  const now = Date.now();
  const entry = store.get(ip);

  if (!entry || now >= entry.resetAt) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (entry.count >= MAX_FAILED_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedLoginAttempt(ip: string): void {
  const store = getRateLimitStore();
  const now = Date.now();
  const entry = store.get(ip);

  if (!entry || now >= entry.resetAt) {
    store.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  } else {
    entry.count += 1;
    store.set(ip, entry);
  }
}

export function clearFailedLoginAttempts(ip: string): void {
  getRateLimitStore().delete(ip);
}

export function createSessionToken(email: string): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ email, exp }), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

export function verifySessionToken(token: string | undefined): { valid: boolean; email?: string } {
  if (!token) return { valid: false };
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };

  const [payload, providedSignature] = parts;
  if (!payload || !providedSignature) return { valid: false };

  const expectedSignature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');

  const sigA = Buffer.from(providedSignature, 'utf8');
  const sigB = Buffer.from(expectedSignature, 'utf8');
  if (sigA.length !== sigB.length || !crypto.timingSafeEqual(sigA, sigB)) {
    return { valid: false };
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email?: string;
      exp?: number;
    };
    if (!parsed.email || typeof parsed.exp !== 'number') {
      return { valid: false };
    }
    if (Math.floor(Date.now() / 1000) >= parsed.exp) {
      return { valid: false };
    }
    return { valid: true, email: parsed.email };
  } catch {
    return { valid: false };
  }
}

export async function getServerAdminSession(): Promise<{ authenticated: boolean; email?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  const verified = verifySessionToken(token);
  if (!verified.valid) {
    return { authenticated: false };
  }
  return { authenticated: true, email: verified.email };
}

export function getSessionCookieOptions(maxAge = SESSION_TTL_SECONDS, secure = process.env.NODE_ENV === 'production') {
  return {
    name: ADMIN_SESSION_COOKIE,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure,
    path: '/',
    maxAge,
  };
}
