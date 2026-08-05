import { randomBytes } from 'node:crypto';

const AUTH_ENDPOINT  = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';

export interface GoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture: string | null;
}

export function clientId(): string {
  return process.env.GOOGLE_CLIENT_ID ?? '';
}

function clientSecret(): string {
  return process.env.GOOGLE_CLIENT_SECRET ?? '';
}

/** Public origin the app is served from, e.g. https://telechiz.example.com */
export function baseUrl(): string {
  return (process.env.BASE_URL ?? `http://localhost:${process.env.PORT ?? 8000}`).replace(/\/$/, '');
}

export function redirectUri(): string {
  return `${baseUrl()}/auth/google/callback`;
}

/** Google login is only offered when both credentials are present. */
export function isConfigured(): boolean {
  return Boolean(clientId() && clientSecret());
}

export function randomState(): string {
  return randomBytes(16).toString('hex');
}

export function buildAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: clientId(),
    redirect_uri: redirectUri(),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  return `${AUTH_ENDPOINT}?${params.toString()}`;
}

/**
 * Decodes the JWT payload without verifying the signature.
 *
 * Safe here because the token is not read from the browser — it comes back over
 * TLS from a direct server-to-server POST to Google's token endpoint, which is
 * the case Google explicitly exempts from local validation. Never reuse this on
 * a token that arrived via the client.
 */
function decodeIdToken(idToken: string): Record<string, unknown> {
  const payload = idToken.split('.')[1];
  if (!payload) throw new Error('malformed id_token');
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<string, unknown>;
}

/** Exchanges an authorization code for the signed-in user's profile. */
export async function exchangeCode(code: string): Promise<GoogleProfile> {
  const res = await fetch(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId(),
      client_secret: clientSecret(),
      redirect_uri: redirectUri(),
      grant_type: 'authorization_code',
    }).toString(),
  });

  if (!res.ok) {
    throw new Error(`token exchange failed (${res.status}): ${await res.text()}`);
  }

  const token = await res.json() as { id_token?: string };
  if (!token.id_token) throw new Error('no id_token in token response');

  const claims = decodeIdToken(token.id_token);
  const sub   = typeof claims.sub   === 'string' ? claims.sub   : '';
  const email = typeof claims.email === 'string' ? claims.email : '';
  if (!sub || !email) throw new Error('id_token missing sub or email');

  return {
    sub,
    email: email.toLowerCase(),
    emailVerified: claims.email_verified === true,
    name: firstName(claims, email),
    picture: typeof claims.picture === 'string' ? claims.picture : null,
  };
}

/**
 * Google reports a full legal-ish name; the app only wants something to label a
 * person in a list of friends. Prefer the `given_name` claim, fall back to the
 * first word of `name`, then the email local part. Users can rename themselves
 * afterwards in /settings, and that choice is never overwritten by a later login.
 */
function firstName(claims: Record<string, unknown>, email: string): string {
  const given = typeof claims.given_name === 'string' ? claims.given_name.trim() : '';
  if (given) return given;

  const full = typeof claims.name === 'string' ? claims.name.trim() : '';
  if (full) return full.split(/\s+/)[0];

  return email.split('@')[0];
}
