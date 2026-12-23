import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface StoredBotConfig {
  ownerId: string;
  botName: string;
  botAvatarUrl: string;
  embedHex: '#ffffff';
  channelName: string;
  channelId: string;
  webhookUrl: string;
  headerTemplate: string;
  mentionTemplate: string;
  orderLabel: string;
  reasonPrefix: string;
  thumbnailUrl: string;
  laceStyle: 'black-bow' | 'white-bow' | 'none';
  showTopBow: boolean;
  showFooterHeart: boolean;
  footerText: string;
  customHeartEmoji: string;
  autoLogOnSend: boolean;
  updatedAt?: string;
}

export type StoredVouchStatus = 'queued' | 'logged' | 'sent' | 'failed';

export interface StoredVouchLog {
  id: string;
  ownerId: string;
  orderNumber: string;
  recipientHandle: string;
  recipientId: string;
  orderItem: string;
  reason: string;
  rating: number;
  channelName: string;
  channelId: string;
  embedHex: '#ffffff';
  laceStyle: 'black-bow' | 'white-bow' | 'none';
  imageUrls: string[];
  status: StoredVouchStatus;
  discordMessageId: string;
  createdAtMs: number;
  updatedAt?: string;
}

export interface StoredEmbedTemplate {
  id: string;
  ownerId: string;
  name: string;
  headerTemplate: string;
  mentionTemplate: string;
  orderLabel: string;
  reasonPrefix: string;
  laceStyle: 'black-bow' | 'white-bow' | 'none';
  customHeartEmoji: string;
  thumbnailUrl: string;
  showTopBow: boolean;
  createdAt: string;
}

export type StoredOrderQueueStatus = 'in_progress' | 'done';

export interface StoredOrderQueueEntry {
  id: string;
  ownerId: string;
  task: string;
  recipientHandle: string;
  recipientId: string;
  status: StoredOrderQueueStatus;
  channelId: string;
  discordMessageId: string;
  createdAtMs: number;
  updatedAt?: string;
}

export interface UserWorkspace {
  config: StoredBotConfig | null;
  vouches: StoredVouchLog[];
  templates: StoredEmbedTemplate[];
  queueEntries: StoredOrderQueueEntry[];
}

const DATA_DIR = path.resolve('.data');
const DATA_FILE = path.join(DATA_DIR, 'workspaces.json');
const MAX_VOUCHES_PER_USER = 500;
const MAX_TEMPLATES_PER_USER = 100;
const MAX_QUEUE_ENTRIES_PER_USER = 200;

const ALLOWED_LACE_STYLES = new Set(['black-bow', 'white-bow', 'none']);
const ALLOWED_STATUSES = new Set(['queued', 'logged', 'sent', 'failed']);
const ALLOWED_QUEUE_STATUSES = new Set(['in_progress', 'done']);

type StoreMap = Record<string, UserWorkspace>;

let cache: StoreMap | null = null;

function ensureStoreLoaded(): StoreMap {
  if (cache) return cache;
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        cache = parsed as StoreMap;
        return cache;
      }
    }
  } catch (err) {
    console.error('Failed to read workspace store:', err instanceof Error ? err.message : 'unknown');
  }
  cache = {};
  return cache;
}

function persistStore(store: StoreMap): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpFile = `${DATA_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(store), 'utf8');
    fs.renameSync(tmpFile, DATA_FILE);
  } catch (err) {
    console.error('Failed to persist workspace store:', err instanceof Error ? err.message : 'unknown');
  }
}

function cleanStr(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.slice(0, maxLen);
}

function cleanLaceStyle(val: unknown): 'black-bow' | 'white-bow' | 'none' {
  if (typeof val === 'string' && ALLOWED_LACE_STYLES.has(val)) {
    return val as 'black-bow' | 'white-bow' | 'none';
  }
  return 'black-bow';
}

function cleanStatus(val: unknown): StoredVouchStatus {
  if (typeof val === 'string' && ALLOWED_STATUSES.has(val)) {
    return val as StoredVouchStatus;
  }
  return 'logged';
}

function cleanUrl(val: unknown, maxLen = 512): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim().slice(0, maxLen);
  if (!trimmed) return '';
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/src/assets/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return parsed.toString();
  } catch {
    return '';
  }
  return '';
}

function cleanQueueStatus(val: unknown): StoredOrderQueueStatus {
  if (typeof val === 'string' && ALLOWED_QUEUE_STATUSES.has(val)) {
    return val as StoredOrderQueueStatus;
  }
  return 'in_progress';
}

function getOrCreateWorkspace(userId: string): UserWorkspace {
  const store = ensureStoreLoaded();
  if (!store[userId]) {
    store[userId] = { config: null, vouches: [], templates: [], queueEntries: [] };
  }
  if (!Array.isArray(store[userId].queueEntries)) {
    store[userId].queueEntries = [];
  }
  return store[userId];
}

export function getUserWorkspace(userId: string): UserWorkspace {
  const ws = getOrCreateWorkspace(userId);
  return {
    config: ws.config,
    vouches: ws.vouches,
    templates: ws.templates,
    queueEntries: ws.queueEntries,
  };
}

export function saveWorkspaceConfig(userId: string, input: unknown): StoredBotConfig {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const config: StoredBotConfig = {
    ownerId: userId,
    botName: cleanStr(raw['botName'], 80, 'maizo'),
    botAvatarUrl: cleanUrl(raw['botAvatarUrl']),
    embedHex: '#ffffff',
    channelName: cleanStr(raw['channelName'], 80, '#vouches'),
    channelId: cleanStr(raw['channelId'], 40, ''),
    webhookUrl: cleanUrl(raw['webhookUrl']),
    headerTemplate: cleanStr(raw['headerTemplate'], 600),
    mentionTemplate: cleanStr(raw['mentionTemplate'], 600),
    orderLabel: cleanStr(raw['orderLabel'], 64, 'order:'),
    reasonPrefix: cleanStr(raw['reasonPrefix'], 64, '⋯  ༷'),
    thumbnailUrl: cleanUrl(raw['thumbnailUrl']),
    laceStyle: cleanLaceStyle(raw['laceStyle']),
    showTopBow: raw['showTopBow'] !== false,
    showFooterHeart: raw['showFooterHeart'] !== false,
    footerText: cleanStr(raw['footerText'], 120),
    customHeartEmoji: cleanStr(raw['customHeartEmoji'], 120),
    autoLogOnSend: raw['autoLogOnSend'] !== false,
    updatedAt: new Date().toISOString(),
  };

  const store = ensureStoreLoaded();
  const ws = getOrCreateWorkspace(userId);
  ws.config = config;
  persistStore(store);
  return config;
}

export function addWorkspaceVouch(userId: string, input: unknown): StoredVouchLog {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const rawUrls = Array.isArray(raw['imageUrls']) ? raw['imageUrls'] : [];
  const safeUrls = rawUrls
    .map((u) => cleanUrl(u, 1024))
    .filter((u): u is string => Boolean(u))
    .slice(0, 4);

  const ratingNum = typeof raw['rating'] === 'number' ? raw['rating'] : 5;
  const clampedRating = Math.max(1, Math.min(5, Math.round(ratingNum)));

  const vouch: StoredVouchLog = {
    id: `vouch_${crypto.randomBytes(10).toString('hex')}`,
    ownerId: userId,
    orderNumber: cleanStr(raw['orderNumber'], 40),
    recipientHandle: cleanStr(raw['recipientHandle'], 100),
    recipientId: cleanStr(raw['recipientId'], 40),
    orderItem: cleanStr(raw['orderItem'], 120),
    reason: cleanStr(raw['reason'], 600),
    rating: clampedRating,
    channelName: cleanStr(raw['channelName'], 80, '#vouches'),
    channelId: cleanStr(raw['channelId'], 40),
    embedHex: '#ffffff',
    laceStyle: cleanLaceStyle(raw['laceStyle']),
    imageUrls: safeUrls,
    status: cleanStatus(raw['status']),
    discordMessageId: cleanStr(raw['discordMessageId'], 40),
    createdAtMs: Date.now(),
  };

  const store = ensureStoreLoaded();
  const ws = getOrCreateWorkspace(userId);
  ws.vouches = [vouch, ...ws.vouches].slice(0, MAX_VOUCHES_PER_USER);
  persistStore(store);
  return vouch;
}

export function updateWorkspaceVouchStatus(
  userId: string,
  vouchId: string,
  input: unknown,
): StoredVouchLog | null {
  const store = ensureStoreLoaded();
  const ws = getOrCreateWorkspace(userId);
  const idx = ws.vouches.findIndex((v) => v.id === vouchId && v.ownerId === userId);
  if (idx === -1) return null;

  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const updated: StoredVouchLog = {
    ...ws.vouches[idx],
    status: cleanStatus(raw['status']),
    discordMessageId: cleanStr(raw['discordMessageId'], 40),
    channelName: cleanStr(raw['channelName'], 80, ws.vouches[idx].channelName),
    channelId: cleanStr(raw['channelId'], 40, ws.vouches[idx].channelId),
    updatedAt: new Date().toISOString(),
  };
  ws.vouches[idx] = updated;
  persistStore(store);
  return updated;
}

export function deleteWorkspaceVouch(userId: string, vouchId: string): boolean {
  const store = ensureStoreLoaded();
  const ws = getOrCreateWorkspace(userId);
  const before = ws.vouches.length;
  ws.vouches = ws.vouches.filter((v) => !(v.id === vouchId && v.ownerId === userId));
  if (ws.vouches.length === before) return false;
  persistStore(store);
  return true;
}

export function addWorkspaceTemplate(
  userId: string,
  name: unknown,
  configInput: unknown,
): StoredEmbedTemplate {
  const raw = (configInput && typeof configInput === 'object' ? configInput : {}) as Record<string, unknown>;
  const template: StoredEmbedTemplate = {
    id: `tpl_${crypto.randomBytes(8).toString('hex')}`,
    ownerId: userId,
    name: cleanStr(name, 80, 'Untitled Preset').trim() || 'Untitled Preset',
    headerTemplate: cleanStr(raw['headerTemplate'], 600),
    mentionTemplate: cleanStr(raw['mentionTemplate'], 600),
    orderLabel: cleanStr(raw['orderLabel'], 64, 'order:'),
    reasonPrefix: cleanStr(raw['reasonPrefix'], 64, '⋯  ༷'),
    laceStyle: cleanLaceStyle(raw['laceStyle']),
    customHeartEmoji: cleanStr(raw['customHeartEmoji'], 120),
    thumbnailUrl: cleanUrl(raw['thumbnailUrl']),
    showTopBow: raw['showTopBow'] !== false,
    createdAt: new Date().toISOString(),
  };

  const store = ensureStoreLoaded();
  const ws = getOrCreateWorkspace(userId);
  ws.templates = [template, ...ws.templates].slice(0, MAX_TEMPLATES_PER_USER);
  persistStore(store);
  return template;
}

export function deleteWorkspaceTemplate(userId: string, templateId: string): boolean {
  const store = ensureStoreLoaded();
  const ws = getOrCreateWorkspace(userId);
  const before = ws.templates.length;
  ws.templates = ws.templates.filter((t) => !(t.id === templateId && t.ownerId === userId));
  if (ws.templates.length === before) return false;
  persistStore(store);
  return true;
}

export function addWorkspaceQueueEntry(
  userId: string,
  input: unknown,
): StoredOrderQueueEntry {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const entry: StoredOrderQueueEntry = {
    id: `q_${crypto.randomBytes(10).toString('hex')}`,
    ownerId: userId,
    task: cleanStr(raw['task'], 120, 'server revamp').trim() || 'server revamp',
    recipientHandle: cleanStr(raw['recipientHandle'], 100).trim(),
    recipientId: cleanStr(raw['recipientId'], 40).replace(/[^0-9]/g, ''),
    status: cleanQueueStatus(raw['status']),
    channelId: cleanStr(raw['channelId'], 40).replace(/[^0-9]/g, ''),
    discordMessageId: cleanStr(raw['discordMessageId'], 40).replace(/[^0-9]/g, ''),
    createdAtMs: Date.now(),
  };

  const store = ensureStoreLoaded();
  const ws = getOrCreateWorkspace(userId);
  ws.queueEntries = [entry, ...ws.queueEntries].slice(0, MAX_QUEUE_ENTRIES_PER_USER);
  persistStore(store);
  return entry;
}

export function updateWorkspaceQueueEntry(
  userId: string,
  entryId: string,
  input: unknown,
): StoredOrderQueueEntry | null {
  const store = ensureStoreLoaded();
  const ws = getOrCreateWorkspace(userId);
  const idx = ws.queueEntries.findIndex((e) => e.id === entryId && e.ownerId === userId);
  if (idx === -1) return null;

  const existing = ws.queueEntries[idx];
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const updated: StoredOrderQueueEntry = {
    ...existing,
    task:
      typeof raw['task'] === 'string'
        ? cleanStr(raw['task'], 120).trim() || existing.task
        : existing.task,
    recipientHandle:
      typeof raw['recipientHandle'] === 'string'
        ? cleanStr(raw['recipientHandle'], 100).trim() || existing.recipientHandle
        : existing.recipientHandle,
    recipientId:
      typeof raw['recipientId'] === 'string'
        ? cleanStr(raw['recipientId'], 40).replace(/[^0-9]/g, '')
        : existing.recipientId,
    status:
      typeof raw['status'] === 'string'
        ? cleanQueueStatus(raw['status'])
        : existing.status,
    channelId:
      typeof raw['channelId'] === 'string'
        ? cleanStr(raw['channelId'], 40).replace(/[^0-9]/g, '')
        : existing.channelId,
    discordMessageId:
      typeof raw['discordMessageId'] === 'string'
        ? cleanStr(raw['discordMessageId'], 40).replace(/[^0-9]/g, '')
        : existing.discordMessageId,
    updatedAt: new Date().toISOString(),
  };
  ws.queueEntries[idx] = updated;
  persistStore(store);
  return updated;
}

export function deleteWorkspaceQueueEntry(userId: string, entryId: string): boolean {
  const store = ensureStoreLoaded();
  const ws = getOrCreateWorkspace(userId);
  const before = ws.queueEntries.length;
  ws.queueEntries = ws.queueEntries.filter((e) => !(e.id === entryId && e.ownerId === userId));
  if (ws.queueEntries.length === before) return false;
  persistStore(store);
  return true;
}
