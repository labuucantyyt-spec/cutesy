import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  buildDiscordAvatarUrl,
  consumeOAuthState,
  createOAuthState,
  deleteSession,
  getRedirectUri,
  getSession,
  isAllowedRequestOrigin,
  parseCookies,
  renderOAuthCallbackHtml,
  resolveSafeCallbackOrigin,
  saveSession,
} from './server/oauthHelpers.ts';
import {
  addWorkspaceQueueEntry,
  addWorkspaceTemplate,
  addWorkspaceVouch,
  deleteWorkspaceQueueEntry,
  deleteWorkspaceTemplate,
  deleteWorkspaceVouch,
  getUserWorkspace,
  saveWorkspaceConfig,
  updateWorkspaceQueueEntry,
  updateWorkspaceVouchStatus,
} from './server/workspaceStore.ts';

const DISCORD_AUTHORIZE_URL = 'https://discord.com/oauth2/authorize';
const DISCORD_TOKEN_URL = 'https://discord.com/api/oauth2/token';
const DISCORD_USER_URL = 'https://discord.com/api/v10/users/@me';
const DISCORD_SCOPE = 'identify';

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_WEBHOOK_HOSTS = new Set([
  'discord.com',
  'discordapp.com',
  'canary.discord.com',
  'ptb.discord.com',
]);

const WEBHOOK_PATH_REGEX = /^\/api\/webhooks\/(\d{5,30})\/([A-Za-z0-9_\-]{10,200})$/;

const LACE_FILE_MAP: Record<string, string> = {
  'black-bow': 'image_052a052e.png',
  'white-bow': 'image_2e663400.png',
};

const ALLOWED_IMAGE_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

interface AttachmentInput {
  filename?: string;
  mimeType?: string;
  dataBase64?: string;
}

interface SendVouchBody {
  mode?: 'webhook' | 'bot';
  targetChannel?: 'vouch' | 'queue';
  channelId?: string;
  recipientId?: string;
  webhookUrl?: string;
  username?: string;
  avatarUrl?: string;
  content?: string;
  orderItem?: string;
  orderLabel?: string;
  reason?: string;
  reasonPrefix?: string;
  thumbnailUrl?: string;
  laceStyle?: string;
  showFooterHeart?: boolean;
  footerText?: string;
  customHeartEmoji?: string;
  imageUrls?: string[];
  attachments?: AttachmentInput[];
}

const CHANNEL_ID_REGEX = /^\d{5,30}$/;

function isSafeHttpsUrl(raw: string | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function validateDiscordWebhookUrl(raw: string | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_WEBHOOK_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    if (!WEBHOOK_PATH_REGEX.test(parsed.pathname)) return null;
    return `https://${parsed.hostname}${parsed.pathname}?wait=true`;
  } catch {
    return null;
  }
}

function sanitizeFilename(raw: string | undefined, index: number, mimeType: string): string {
  const ext =
    mimeType === 'image/png'
      ? '.png'
      : mimeType === 'image/webp'
        ? '.webp'
        : mimeType === 'image/gif'
          ? '.gif'
          : '.jpg';
  const base = (raw || `proof_${index + 1}`)
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, 40);
  return `${base || `proof_${index + 1}`}${ext}`;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  // Required behind Nginx TLS termination so Secure SameSite=None cookies are preserved.
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16mb' }));

  const getRequestSession = (req: express.Request) => {
    const cookies = parseCookies(req.headers.cookie);
    return {
      sessionId: cookies[SESSION_COOKIE_NAME],
      session: getSession(cookies[SESSION_COOKIE_NAME]),
    };
  };

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Discord OAuth 2.0 routes
  app.get('/api/auth/status', (req, res) => {
    const clientId = process.env['DISCORD_CLIENT_ID']?.trim() || '';
    const clientSecret = process.env['DISCORD_CLIENT_SECRET']?.trim() || '';
    const { session } = getRequestSession(req);
    const origin = resolveSafeCallbackOrigin(
      req.headers.origin,
      req.headers['x-forwarded-host'],
      req.headers.host,
    );
    res.json({
      authenticated: Boolean(session),
      configured: Boolean(clientId && clientSecret),
      callbackUrl: getRedirectUri('/auth/callback', origin),
      user: session ? session.user : null,
    });
  });

  app.get('/api/auth/url', (req, res) => {
    const clientId = process.env['DISCORD_CLIENT_ID']?.trim() || '';
    const clientSecret = process.env['DISCORD_CLIENT_SECRET']?.trim() || '';
    if (!clientId || !clientSecret) {
      res.status(500).json({
        error: 'Add DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET in Settings → Secrets first.',
      });
      return;
    }

    const origin = resolveSafeCallbackOrigin(
      req.headers.origin,
      req.headers['x-forwarded-host'],
      req.headers.host,
    );
    const redirectUri = getRedirectUri('/auth/callback', origin);
    const { state, nonce } = createOAuthState(redirectUri);
    res.cookie(STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_BASE,
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: DISCORD_SCOPE,
      state,
    });

    res.json({ url: `${DISCORD_AUTHORIZE_URL}?${params.toString()}` });
  });

  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const cookies = parseCookies(req.headers.cookie);
    const stateNonce = cookies[STATE_COOKIE_NAME];

    res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

    const stateCheck = consumeOAuthState(state, stateNonce);
    if (error || !code || !stateCheck.valid || !stateCheck.redirectUri) {
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, error || 'Invalid or expired OAuth state.'));
      return;
    }

    try {
      const tokenResp = await fetch(DISCORD_TOKEN_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: process.env['DISCORD_CLIENT_ID']?.trim() || '',
          client_secret: process.env['DISCORD_CLIENT_SECRET']?.trim() || '',
          code,
          redirect_uri: stateCheck.redirectUri,
        }),
      });

      const tokenData = (await tokenResp.json()) as {
        access_token?: string;
        error?: string;
        error_description?: string;
      };
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
      }

      const userResp = await fetch(DISCORD_USER_URL, {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
        },
      });
      if (!userResp.ok) {
        throw new Error('Could not fetch Discord profile');
      }
      const userData = (await userResp.json()) as {
        id?: string;
        username?: string;
        global_name?: string | null;
        avatar?: string | null;
      };
      if (!userData.id || !CHANNEL_ID_REGEX.test(userData.id) || !userData.username) {
        throw new Error('Invalid Discord user profile');
      }

      const sessionUser = {
        id: userData.id,
        username: userData.username,
        globalName: userData.global_name ?? null,
        avatarUrl: buildDiscordAvatarUrl(userData.id, userData.avatar),
      };

      const sessionId = crypto.randomBytes(32).toString('hex');
      saveSession(sessionId, tokenData.access_token, sessionUser);
      res.cookie(SESSION_COOKIE_NAME, sessionId, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.type('html').send(renderOAuthCallbackHtml(true));
    } catch (err) {
      console.error('Discord OAuth callback error:', err instanceof Error ? err.message : 'unknown');
      // Avoid 502/503/504 so Nginx does not replace the callback with warmup.html.
      res
        .status(500)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'Discord sign-in failed. Please try again.'));
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const { sessionId } = getRequestSession(req);
    deleteSession(sessionId);
    res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
    res.json({ ok: true });
  });

  // Discord-user-scoped workspace routes (requires verified Discord oauth_session)
  app.get('/api/workspace', (req, res) => {
    const { session } = getRequestSession(req);
    if (!session) {
      res.status(401).json({ error: 'Sign in with Discord first.' });
      return;
    }
    res.json(getUserWorkspace(session.user.id));
  });

  app.put('/api/workspace/config', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const { session } = getRequestSession(req);
    if (!session) {
      res.status(401).json({ error: 'Sign in with Discord first.' });
      return;
    }
    const saved = saveWorkspaceConfig(session.user.id, req.body);
    res.json({ config: saved });
  });

  app.post('/api/workspace/vouches', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const { session } = getRequestSession(req);
    if (!session) {
      res.status(401).json({ error: 'Sign in with Discord first.' });
      return;
    }
    const created = addWorkspaceVouch(session.user.id, req.body);
    res.status(201).json({ vouch: created });
  });

  app.patch('/api/workspace/vouches/:id', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const { session } = getRequestSession(req);
    if (!session) {
      res.status(401).json({ error: 'Sign in with Discord first.' });
      return;
    }
    const updated = updateWorkspaceVouchStatus(session.user.id, req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ error: 'Vouch not found.' });
      return;
    }
    res.json({ vouch: updated });
  });

  app.delete('/api/workspace/vouches/:id', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const { session } = getRequestSession(req);
    if (!session) {
      res.status(401).json({ error: 'Sign in with Discord first.' });
      return;
    }
    const deleted = deleteWorkspaceVouch(session.user.id, req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Vouch not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/workspace/templates', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const { session } = getRequestSession(req);
    if (!session) {
      res.status(401).json({ error: 'Sign in with Discord first.' });
      return;
    }
    const created = addWorkspaceTemplate(session.user.id, req.body?.name, req.body?.config);
    res.status(201).json({ template: created });
  });

  app.delete('/api/workspace/templates/:id', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const { session } = getRequestSession(req);
    if (!session) {
      res.status(401).json({ error: 'Sign in with Discord first.' });
      return;
    }
    const deleted = deleteWorkspaceTemplate(session.user.id, req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Preset not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/workspace/queue-entries', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const { session } = getRequestSession(req);
    if (!session) {
      res.status(401).json({ error: 'Sign in with Discord first.' });
      return;
    }
    const created = addWorkspaceQueueEntry(session.user.id, req.body);
    res.status(201).json({ entry: created });
  });

  app.patch('/api/workspace/queue-entries/:id', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const { session } = getRequestSession(req);
    if (!session) {
      res.status(401).json({ error: 'Sign in with Discord first.' });
      return;
    }
    const updated = updateWorkspaceQueueEntry(session.user.id, req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ error: 'Queue item not found.' });
      return;
    }
    res.json({ entry: updated });
  });

  app.delete('/api/workspace/queue-entries/:id', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const { session } = getRequestSession(req);
    if (!session) {
      res.status(401).json({ error: 'Sign in with Discord first.' });
      return;
    }
    const deleted = deleteWorkspaceQueueEntry(session.user.id, req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Queue item not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Queue tab passcode gate (prefers process.env.QUEUE_PASSWORD; one-time scrypt claim fallback when unset)
  let claimedQueueSalt: Buffer | null = null;
  let claimedQueueHash: Buffer | null = null;
  const activeQueueSessions = new Set<string>();

  function safeEqualString(a: string, b: string): boolean {
    const aBuf = Buffer.from(a, 'utf8');
    const bBuf = Buffer.from(b, 'utf8');
    if (aBuf.length !== bBuf.length) {
      crypto.timingSafeEqual(aBuf, aBuf);
      return false;
    }
    return crypto.timingSafeEqual(aBuf, bBuf);
  }

  app.get('/api/queue/status', (_req, res) => {
    const envConfigured = Boolean(process.env.QUEUE_PASSWORD && process.env.QUEUE_PASSWORD.length > 0);
    const claimed = Boolean(claimedQueueHash && claimedQueueSalt);
    res.json({ configured: envConfigured || claimed, envConfigured, claimed });
  });

  app.post('/api/queue/claim', (req, res) => {
    const envPassword = process.env.QUEUE_PASSWORD;
    if (envPassword && envPassword.length > 0) {
      return res.status(409).json({ error: 'Queue password is already configured.' });
    }
    if (claimedQueueHash && claimedQueueSalt) {
      return res.status(409).json({ error: 'Queue password is already set.' });
    }
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!rawPassword || rawPassword.length < 1 || rawPassword.length > 200) {
      return res.status(400).json({ error: 'Please enter a valid password.' });
    }
    const salt = crypto.randomBytes(16);
    const hash = crypto.scryptSync(rawPassword, salt, 64);
    claimedQueueSalt = salt;
    claimedQueueHash = hash;
    const token = crypto.randomBytes(24).toString('hex');
    activeQueueSessions.add(token);
    return res.json({ ok: true, token });
  });

  app.post('/api/queue/verify', (req, res) => {
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!rawPassword || rawPassword.length > 200) {
      return res.status(401).json({ error: 'Incorrect password.' });
    }

    const envPassword = process.env.QUEUE_PASSWORD;
    let valid = false;

    if (envPassword && envPassword.length > 0) {
      valid = safeEqualString(rawPassword, envPassword);
    } else if (claimedQueueHash && claimedQueueSalt) {
      const candidate = crypto.scryptSync(rawPassword, claimedQueueSalt, 64);
      valid = crypto.timingSafeEqual(candidate, claimedQueueHash);
    } else {
      return res.status(400).json({ error: 'Set your queue password first.' });
    }

    if (!valid) {
      return res.status(401).json({ error: 'Incorrect password.' });
    }

    const token = crypto.randomBytes(24).toString('hex');
    activeQueueSessions.add(token);
    return res.json({ ok: true, token });
  });

  app.post('/api/queue/lock', (req, res) => {
    const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (token) activeQueueSessions.delete(token);
    return res.json({ ok: true });
  });

  app.get('/api/discord/status', (_req, res) => {
    const botConfigured = Boolean(process.env.DISCORD_TOKEN && process.env.DISCORD_TOKEN.trim().length > 20);
    const webhookConfigured = Boolean(validateDiscordWebhookUrl(process.env.DISCORD_WEBHOOK_URL));
    const queueWebhookConfigured = Boolean(validateDiscordWebhookUrl(process.env.QUEUE_WEBHOOK_URL));
    res.json({ botConfigured, webhookConfigured, queueWebhookConfigured });
  });

  app.get('/api/discord/channels', async (_req, res) => {
    const token = process.env.DISCORD_TOKEN?.trim();
    if (!token || token.length <= 20) {
      return res.json({ botConfigured: false, channels: [] });
    }
    try {
      const guildsRes = await fetch('https://discord.com/api/v10/users/@me/guilds', {
        headers: { Authorization: `Bot ${token}` },
      });
      if (!guildsRes.ok) {
        return res.status(502).json({
          botConfigured: true,
          error: 'Could not load servers from Discord. Double-check your DISCORD_TOKEN secret.',
          channels: [],
        });
      }
      const guilds = (await guildsRes.json()) as { id: string; name: string }[];
      const channels: { id: string; name: string; guildName: string }[] = [];

      for (const guild of guilds.slice(0, 10)) {
        if (!CHANNEL_ID_REGEX.test(guild.id)) continue;
        const chRes = await fetch(`https://discord.com/api/v10/guilds/${guild.id}/channels`, {
          headers: { Authorization: `Bot ${token}` },
        });
        if (!chRes.ok) continue;
        const list = (await chRes.json()) as { id: string; name: string; type: number }[];
        for (const ch of list) {
          // Type 0 = Guild Text, Type 5 = Announcement channel
          if ((ch.type === 0 || ch.type === 5) && CHANNEL_ID_REGEX.test(ch.id)) {
            channels.push({
              id: ch.id,
              name: `#${ch.name}`,
              guildName: guild.name,
            });
          }
        }
      }

      return res.json({ botConfigured: true, channels });
    } catch {
      return res.status(500).json({
        botConfigured: true,
        error: 'Failed to connect to Discord API.',
        channels: [],
      });
    }
  });

  async function resolveDiscordUserAvatar(userId: string, token: string): Promise<string | null> {
    if (!CHANNEL_ID_REGEX.test(userId) || !token || token.length <= 20) return null;
    try {
      const userRes = await fetch(`https://discord.com/api/v10/users/${userId}`, {
        headers: { Authorization: `Bot ${token}` },
      });
      if (!userRes.ok) return null;
      const user = (await userRes.json()) as {
        id?: string;
        avatar?: string | null;
        discriminator?: string;
      };
      if (!user.id || !CHANNEL_ID_REGEX.test(user.id)) return null;
      if (user.avatar && /^[a-zA-Z0-9_]+$/.test(user.avatar)) {
        const ext = user.avatar.startsWith('a_') ? 'gif' : 'png';
        return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=256`;
      }
      // Discord default avatar index for users without a custom avatar
      const index = Number((BigInt(user.id) >> 22n) % 6n);
      return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
    } catch {
      return null;
    }
  }

  app.get('/api/discord/user-avatar', async (req, res) => {
    const token = process.env.DISCORD_TOKEN?.trim() || '';
    const rawUserId = typeof req.query.userId === 'string' ? req.query.userId.trim() : '';
    if (!token || token.length <= 20) {
      return res.json({ avatarUrl: null, botConfigured: false });
    }
    if (!CHANNEL_ID_REGEX.test(rawUserId)) {
      return res.json({ avatarUrl: null, botConfigured: true });
    }
    const avatarUrl = await resolveDiscordUserAvatar(rawUserId, token);
    return res.json({ avatarUrl, botConfigured: true });
  });

  app.post('/api/send-vouch', async (req, res) => {
    try {
      const body = req.body as SendVouchBody;
      if (body?.targetChannel === 'queue') {
        const hasQueuePassword =
          Boolean(process.env.QUEUE_PASSWORD && process.env.QUEUE_PASSWORD.length > 0) ||
          Boolean(claimedQueueHash && claimedQueueSalt);
        if (hasQueuePassword) {
          const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
          const sessionToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
          if (!sessionToken || !activeQueueSessions.has(sessionToken)) {
            return res.status(401).json({ error: 'Queue is locked. Enter the password first.' });
          }
        }
      }
      const mode = body?.mode === 'bot' ? 'bot' : 'webhook';
      const botToken = process.env.DISCORD_TOKEN?.trim() || '';

      let targetUrl: string | null = null;
      const fetchHeaders: Record<string, string> = {};

      if (mode === 'bot') {
        if (!botToken || botToken.length <= 20) {
          return res.status(400).json({
            error: 'Add DISCORD_TOKEN in Settings → Secrets first, or switch to Webhook URL.',
          });
        }
        const defaultChannel =
          body?.targetChannel === 'queue'
            ? process.env.QUEUE_CHANNEL_ID?.trim() || '1584531359773499482'
            : process.env.VOUCH_CHANNEL_ID?.trim() || '1584520297900679281';
        const safeChannelId = (typeof body?.channelId === 'string' && body.channelId.trim()) || defaultChannel;
        if (!CHANNEL_ID_REGEX.test(safeChannelId)) {
          return res.status(400).json({
            error: 'Pick a Discord channel from the dropdown first.',
          });
        }
        targetUrl = `https://discord.com/api/v10/channels/${safeChannelId}/messages`;
        fetchHeaders.Authorization = `Bot ${botToken}`;
      } else {
        const envWebhook =
          body?.targetChannel === 'queue'
            ? process.env.QUEUE_WEBHOOK_URL?.trim() || process.env.DISCORD_WEBHOOK_URL?.trim() || ''
            : process.env.DISCORD_WEBHOOK_URL?.trim() || '';
        const rawWebhook = (body?.webhookUrl || '').trim() || envWebhook;
        targetUrl = validateDiscordWebhookUrl(rawWebhook);
        if (!targetUrl) {
          return res.status(400).json({
            error: 'Paste a valid HTTPS Discord webhook URL, or set DISCORD_WEBHOOK_URL in Settings → Secrets.',
          });
        }
      }

      const username = typeof body.username === 'string' ? body.username.trim().slice(0, 80) : 'maizo';
      const avatarUrl = isSafeHttpsUrl(body.avatarUrl);
      const content = typeof body.content === 'string' ? body.content.slice(0, 1900) : '';
      const orderItem = typeof body.orderItem === 'string' ? body.orderItem.trim().slice(0, 120) : 'dekors';
      const orderLabel = typeof body.orderLabel === 'string' ? body.orderLabel.trim().slice(0, 64) : 'order:';
      const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 600) : 'fast & reliable!';
      const reasonPrefix = typeof body.reasonPrefix === 'string' ? body.reasonPrefix.trim().slice(0, 64) : '⋯  ༷';
      const customThumbUrl = isSafeHttpsUrl(body.thumbnailUrl);
      const safeRecipientId = typeof body.recipientId === 'string' ? body.recipientId.trim() : '';
      const resolvedUserAvatar =
        !customThumbUrl && safeRecipientId && botToken
          ? await resolveDiscordUserAvatar(safeRecipientId, botToken)
          : null;
      const thumbnailUrl = customThumbUrl || resolvedUserAvatar;
      const laceStyle =
        typeof body.laceStyle === 'string' && body.laceStyle in LACE_FILE_MAP
          ? body.laceStyle
          : body.laceStyle === 'none'
            ? 'none'
            : 'black-bow';
      const footerText =
        typeof body.footerText === 'string' ? body.footerText.trim().slice(0, 120) : '';

      const safeImageUrls = Array.isArray(body.imageUrls)
        ? body.imageUrls
            .map((u) => isSafeHttpsUrl(u))
            .filter((u): u is string => Boolean(u))
            .slice(0, 4)
        : [];

      const rawAttachments = Array.isArray(body.attachments) ? body.attachments.slice(0, 4) : [];
      const formData = new FormData();
      const uploadedAttachmentNames: string[] = [];

      let fileIdx = 0;
      for (const att of rawAttachments) {
        if (!att || typeof att.dataBase64 !== 'string' || typeof att.mimeType !== 'string') continue;
        const mime = att.mimeType.toLowerCase();
        if (!ALLOWED_IMAGE_MIME.has(mime)) continue;
        const base64Clean = att.dataBase64.replace(/^data:image\/[a-zA-Z0-9+.\-]+;base64,/, '');
        const buffer = Buffer.from(base64Clean, 'base64');
        if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) continue;
        const fname = sanitizeFilename(att.filename, fileIdx, mime);
        formData.append(`files[${fileIdx}]`, new Blob([buffer], { type: mime }), fname);
        uploadedAttachmentNames.push(fname);
        fileIdx += 1;
      }

      const laceFileName = LACE_FILE_MAP[laceStyle];
      let hasLaceAttachment = false;
      if (laceFileName) {
        const candidateBases = [
          path.resolve(__dirname, 'public', 'assets', 'aistudio'),
          path.resolve(__dirname, 'dist', 'assets', 'aistudio'),
        ];
        for (const assetsBase of candidateBases) {
          const resolvedLacePath = path.resolve(assetsBase, laceFileName);
          if (
            resolvedLacePath.startsWith(assetsBase + path.sep) &&
            fs.existsSync(resolvedLacePath)
          ) {
            const laceBuf = fs.readFileSync(resolvedLacePath);
            formData.append(`files[${fileIdx}]`, new Blob([laceBuf], { type: 'image/png' }), 'lace_divider.png');
            hasLaceAttachment = true;
            fileIdx += 1;
            break;
          }
        }
      }

      const descriptionLines = [
        `-# ⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀ *${orderLabel} ${orderItem}*`,
        `-# ⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀ ${reasonPrefix}*${reason}*`,
      ];

      const primaryEmbed: Record<string, unknown> = {
        color: 0xffffff, // Pure white #ffffff cute embed
        description: descriptionLines.join('\n'),
      };

      if (thumbnailUrl) {
        primaryEmbed.thumbnail = { url: thumbnailUrl };
      }

      const allImageSources: string[] = [
        ...uploadedAttachmentNames.map((n) => `attachment://${n}`),
        ...safeImageUrls,
      ].slice(0, 4);

      if (allImageSources.length > 0) {
        primaryEmbed.image = { url: allImageSources[0] };
      } else if (hasLaceAttachment) {
        primaryEmbed.image = { url: 'attachment://lace_divider.png' };
      }

      if (footerText) {
        primaryEmbed.footer = { text: footerText };
      }

      const embeds: Record<string, unknown>[] = [primaryEmbed];

      // Add extra proof images into grouped white embeds
      for (let i = 1; i < allImageSources.length; i += 1) {
        embeds.push({
          color: 0xffffff,
          image: { url: allImageSources[i] },
        });
      }

      // Attach the cute scalloped lace divider cleanly at the bottom if proof images took slot 0
      if (allImageSources.length > 0 && hasLaceAttachment) {
        embeds.push({
          color: 0xffffff,
          image: { url: 'attachment://lace_divider.png' },
        });
      }

      const payload: Record<string, unknown> = {
        content,
        embeds,
        allowed_mentions: { parse: ['users'] },
      };

      if (mode === 'webhook') {
        payload.username = username || 'maizo';
        if (avatarUrl) {
          payload.avatar_url = avatarUrl;
        }
      }

      formData.append('payload_json', JSON.stringify(payload));

      const discordRes = await fetch(targetUrl, {
        method: 'POST',
        headers: fetchHeaders,
        body: formData,
      });

      const responseText = await discordRes.text();
      if (!discordRes.ok) {
        return res.status(discordRes.status >= 400 && discordRes.status < 600 ? discordRes.status : 502).json({
          error:
            mode === 'bot'
              ? `Discord rejected the bot message (${discordRes.status}). Make sure the bot is invited and has Send Messages + Attach Files permission.`
              : `Discord rejected the webhook (${discordRes.status}). Check your webhook URL and channel permissions.`,
        });
      }

      let parsedResp: {
        id?: string;
        channel_id?: string;
        attachments?: { url?: string; filename?: string }[];
      } = {};
      try {
        parsedResp = JSON.parse(responseText);
      } catch {
        // Non-JSON success response
      }

      const uploadedCdnUrls = Array.isArray(parsedResp.attachments)
        ? parsedResp.attachments
            .filter((a) => typeof a.url === 'string' && a.filename !== 'lace_divider.png')
            .map((a) => a.url as string)
        : [];

      return res.json({
        ok: true,
        messageId: parsedResp.id || '',
        channelId: parsedResp.channel_id || '',
        attachmentUrls: [...uploadedCdnUrls, ...safeImageUrls].slice(0, 4),
      });
    } catch (err) {
      console.error('Webhook delivery error:', err instanceof Error ? err.message : 'unknown');
      return res.status(500).json({ error: 'Failed to deliver vouch to Discord.' });
    }
  });

  function formatQueueMessageContent(input: {
    task: unknown;
    recipientHandle: unknown;
    recipientId: unknown;
    status: unknown;
  }): { content: string; task: string; recipientHandle: string; recipientId: string; status: 'in_progress' | 'done' } {
    const task =
      (typeof input.task === 'string' ? input.task.trim().slice(0, 120) : '') || 'server revamp';
    const recipientId =
      typeof input.recipientId === 'string' ? input.recipientId.replace(/[^0-9]/g, '').slice(0, 30) : '';
    const rawHandle =
      typeof input.recipientHandle === 'string' ? input.recipientHandle.trim().slice(0, 100) : '';
    const recipientHandle = rawHandle || (recipientId ? `<@${recipientId}>` : '@user');
    const status: 'in_progress' | 'done' = input.status === 'done' ? 'done' : 'in_progress';
    const mention =
      CHANNEL_ID_REGEX.test(recipientId)
        ? `<@${recipientId}>`
        : recipientHandle.startsWith('@') || recipientHandle.startsWith('<@')
          ? recipientHandle
          : `@${recipientHandle}`;
    const label = status === 'done' ? 'done' : 'in progress';
    const content = `> queue : ${task} for ${mention} — **${label}**`;
    return { content, task, recipientHandle, recipientId, status };
  }

  function hasValidQueueAuth(req: express.Request): boolean {
    const hasQueuePassword =
      Boolean(process.env.QUEUE_PASSWORD && process.env.QUEUE_PASSWORD.length > 0) ||
      Boolean(claimedQueueHash && claimedQueueSalt);
    if (!hasQueuePassword) return true;
    const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
    const sessionToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    return Boolean(sessionToken && activeQueueSessions.has(sessionToken));
  }

  app.post('/api/queue-board/post', async (req, res) => {
    try {
      if (!isAllowedRequestOrigin(req.headers.origin)) {
        return res.status(403).json({ error: 'Forbidden origin' });
      }
      if (!hasValidQueueAuth(req)) {
        return res.status(401).json({ error: 'Queue is locked. Enter the password first.' });
      }
      const botToken = process.env.DISCORD_TOKEN?.trim() || '';
      if (!botToken || botToken.length <= 20) {
        return res.status(400).json({ error: 'Add DISCORD_TOKEN in Settings → Secrets first.' });
      }
      const defaultChannel = process.env.QUEUE_CHANNEL_ID?.trim() || '1584531359773499482';
      const channelId =
        typeof req.body?.channelId === 'string' && CHANNEL_ID_REGEX.test(req.body.channelId.trim())
          ? req.body.channelId.trim()
          : defaultChannel;
      if (!CHANNEL_ID_REGEX.test(channelId)) {
        return res.status(400).json({ error: 'Invalid queue channel ID.' });
      }

      const formatted = formatQueueMessageContent(req.body || {});
      const discordRes = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bot ${botToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: formatted.content,
          allowed_mentions: { parse: ['users'] },
        }),
      });
      if (!discordRes.ok) {
        return res
          .status(discordRes.status >= 400 && discordRes.status < 600 ? discordRes.status : 502)
          .json({
            error: `Discord rejected the queue message (${discordRes.status}). Check bot permissions in #queue.`,
          });
      }
      const parsed = (await discordRes.json()) as { id?: string; channel_id?: string };
      return res.json({
        ok: true,
        messageId: parsed.id || '',
        channelId: parsed.channel_id || channelId,
        content: formatted.content,
      });
    } catch {
      return res.status(500).json({ error: 'Failed to post queue item to Discord.' });
    }
  });

  app.patch('/api/queue-board/status', async (req, res) => {
    try {
      if (!isAllowedRequestOrigin(req.headers.origin)) {
        return res.status(403).json({ error: 'Forbidden origin' });
      }
      if (!hasValidQueueAuth(req)) {
        return res.status(401).json({ error: 'Queue is locked. Enter the password first.' });
      }
      const botToken = process.env.DISCORD_TOKEN?.trim() || '';
      if (!botToken || botToken.length <= 20) {
        return res.status(400).json({ error: 'Add DISCORD_TOKEN in Settings → Secrets first.' });
      }
      const channelId = typeof req.body?.channelId === 'string' ? req.body.channelId.trim() : '';
      const messageId = typeof req.body?.messageId === 'string' ? req.body.messageId.trim() : '';
      if (!CHANNEL_ID_REGEX.test(channelId) || !CHANNEL_ID_REGEX.test(messageId)) {
        return res.status(400).json({ error: 'Invalid Discord message reference.' });
      }

      const formatted = formatQueueMessageContent(req.body || {});
      const discordRes = await fetch(
        `https://discord.com/api/v10/channels/${channelId}/messages/${messageId}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bot ${botToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            content: formatted.content,
            allowed_mentions: { parse: ['users'] },
          }),
        },
      );
      if (!discordRes.ok) {
        return res
          .status(discordRes.status >= 400 && discordRes.status < 600 ? discordRes.status : 502)
          .json({
            error: `Could not update Discord queue message (${discordRes.status}).`,
          });
      }
      return res.json({
        ok: true,
        messageId,
        channelId,
        content: formatted.content,
      });
    } catch {
      return res.status(500).json({ error: 'Failed to update queue status in Discord.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`maizo server running on http://localhost:${PORT}`);
  });
}

startServer();
