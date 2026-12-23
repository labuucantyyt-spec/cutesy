import crypto from 'node:crypto';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_SESSIONS = 5000;

export interface DiscordSessionUser {
  id: string;
  username: string;
  globalName: string | null;
  avatarUrl: string;
}

interface PendingStateEntry {
  nonceHash: string;
  redirectUri: string;
  expiresAt: number;
}

interface SessionEntry {
  accessToken: string;
  user: DiscordSessionUser;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __oauthPendingStates?: Map<string, PendingStateEntry>;
  __oauthSessions?: Map<string, SessionEntry>;
};

const pendingStates = (globalStore.__oauthPendingStates ??= new Map());
const sessions = (globalStore.__oauthSessions ??= new Map());

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';

// Exact allowlisted published origins (reverse proxy may differ from injected APP_URL).
const EXTRA_ALLOWED_ORIGINS: readonly string[] = [
  'https://ellaroug.ai.studio',
  'https://ellaroug-413756608131.asia-east1.run.app',
];

export function getAppUrl(): string {
  const raw = (process.env['APP_URL'] || 'http://localhost:3000').trim();
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function getAllowedOrigins(): Set<string> {
  const allowed = new Set<string>([getExpectedOrigin(), ...EXTRA_ALLOWED_ORIGINS]);
  return allowed;
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  return Boolean(originHeader && getAllowedOrigins().has(originHeader));
}

export function resolveSafeCallbackOrigin(
  originHeader: string | undefined,
  forwardedHostHeader: string | string[] | undefined,
  hostHeader: string | undefined,
): string {
  const allowed = getAllowedOrigins();
  if (originHeader && allowed.has(originHeader)) {
    return originHeader;
  }
  const rawFwdHost = Array.isArray(forwardedHostHeader) ? forwardedHostHeader[0] : forwardedHostHeader;
  const candidateHost = (rawFwdHost || hostHeader || '').split(',')[0].trim().toLowerCase();
  if (candidateHost) {
    const httpsCandidate = `https://${candidateHost}`;
    if (allowed.has(httpsCandidate)) {
      return httpsCandidate;
    }
  }
  return getExpectedOrigin();
}

export function getRedirectUri(callbackPath = '/auth/callback', origin?: string): string {
  const base = origin && getAllowedOrigins().has(origin) ? origin : getAppUrl();
  return `${base.replace(/\/+$/, '')}${callbackPath}`;
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (!key) continue;
    const rawVal = part.slice(eqIdx + 1).trim();
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createOAuthState(redirectUri: string): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    redirectUri,
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined,
): { valid: boolean; redirectUri: string | null } {
  if (!incomingState || !cookieNonce) return { valid: false, redirectUri: null };
  const entry = pendingStates.get(incomingState);
  if (!entry) return { valid: false, redirectUri: null };
  pendingStates.delete(incomingState); // Single-use
  if (entry.expiresAt <= Date.now()) return { valid: false, redirectUri: null };

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  const match =
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf);
  return { valid: match, redirectUri: match ? entry.redirectUri : null };
}

export function saveSession(
  sessionId: string,
  accessToken: string,
  user: DiscordSessionUser,
): void {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  sessions.set(sessionId, {
    accessToken,
    user,
    expiresAt: now + SESSION_TTL_MS,
  });
}

export function getSession(sessionId: string | undefined): {
  accessToken: string;
  user: DiscordSessionUser;
} | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return { accessToken: entry.accessToken, user: entry.user };
}

export function deleteSession(sessionId: string | undefined): void {
  if (sessionId) sessions.delete(sessionId);
}

export function buildDiscordAvatarUrl(
  userId: string,
  avatarHash: string | null | undefined,
): string {
  if (avatarHash && /^[a-zA-Z0-9_]+$/.test(avatarHash)) {
    const ext = avatarHash.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${userId}/${avatarHash}.${ext}?size=256`;
  }
  try {
    const index = Number((BigInt(userId) >> 22n) % 6n);
    return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
  } catch {
    return 'https://cdn.discordapp.com/embed/avatars/0.png';
  }
}

export function renderOAuthCallbackHtml(
  success: boolean,
  errorMessage?: string,
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Authentication failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Signed in with Discord. This window will close automatically.'
    : 'Discord sign-in failed. You can close this window and try again.';

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>Discord Sign-In</title></head>
  <body>
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
