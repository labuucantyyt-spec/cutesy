import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { BotConfig, EmbedTemplate, LaceStyle, VouchLog, VouchStatus } from '../types';
import { createDefaultConfig } from './defaults';
import { db, handleFirestoreError, OperationType } from './firebase';

function sanitizeUrl(val: string, maxLen = 512): string {
  const trimmed = val.trim().slice(0, maxLen);
  if (!trimmed) return '';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/src/assets/')
  ) {
    return trimmed;
  }
  return '';
}

function sanitizeImageUrls(urls: string[]): string[] {
  return urls
    .map((u) => sanitizeUrl(u, 512))
    .filter(Boolean)
    .slice(0, 4);
}

function sanitizeChannelId(val: string): string {
  return val.replace(/[^0-9]/g, '').slice(0, 32);
}

function sanitizeLaceStyle(val: string): LaceStyle {
  if (val === 'black-bow' || val === 'white-bow' || val === 'none') return val;
  return 'black-bow';
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  if (val && typeof val === 'object' && 'seconds' in val && typeof (val as { seconds: number }).seconds === 'number') {
    return (val as { seconds: number }).seconds * 1000;
  }
  return Date.now();
}

export async function fetchUserConfig(uid: string): Promise<BotConfig | null> {
  const safeUid = sanitizeId(uid);
  const path = `configs/${safeUid}`;
  try {
    const snap = await getDoc(doc(db, 'configs', safeUid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      ...createDefaultConfig(safeUid),
      ...data,
      ownerId: safeUid,
      embedHex: '#ffffff',
      laceStyle: sanitizeLaceStyle(String(data.laceStyle || 'black-bow')),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserConfig(uid: string, config: BotConfig): Promise<void> {
  const safeUid = sanitizeId(uid);
  const path = `configs/${safeUid}`;
  const docRef = doc(db, 'configs', safeUid);
  const cleanWebhook = config.webhookUrl.trim().slice(0, 300);
  const validWebhook = /^https:\/\/(canary\.|ptb\.)?discord(app)?\.com\/api\/webhooks\/[0-9]+\/[A-Za-z0-9_\-]+$/.test(
    cleanWebhook
  )
    ? cleanWebhook
    : '';

  const payloadFields = {
    botName: (config.botName.trim() || 'maizo').slice(0, 64),
    botAvatarUrl: sanitizeUrl(config.botAvatarUrl),
    embedHex: '#ffffff' as const,
    channelName: config.channelName.trim().slice(0, 100),
    channelId: sanitizeChannelId(config.channelId),
    webhookUrl: validWebhook,
    headerTemplate: config.headerTemplate.slice(0, 1000),
    mentionTemplate: config.mentionTemplate.slice(0, 500),
    orderLabel: config.orderLabel.slice(0, 64),
    reasonPrefix: config.reasonPrefix.slice(0, 64),
    thumbnailUrl: sanitizeUrl(config.thumbnailUrl),
    laceStyle: sanitizeLaceStyle(config.laceStyle),
    showTopBow: Boolean(config.showTopBow),
    showFooterHeart: Boolean(config.showFooterHeart),
    footerText: config.footerText.slice(0, 120),
    customHeartEmoji: config.customHeartEmoji.slice(0, 120),
    autoLogOnSend: Boolean(config.autoLogOnSend),
  };

  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      await updateDoc(docRef, {
        ...payloadFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ownerId: safeUid,
        ...payloadFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserVouches(uid: string): Promise<VouchLog[]> {
  const safeUid = sanitizeId(uid);
  const path = 'vouches';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', safeUid),
      limit(100)
    );
    const snap = await getDocs(q);
    const items: VouchLog[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: safeUid,
        orderNumber: String(data.orderNumber || ''),
        recipientHandle: String(data.recipientHandle || '@user'),
        recipientId: String(data.recipientId || ''),
        orderItem: String(data.orderItem || 'dekors'),
        reason: String(data.reason || ''),
        rating: typeof data.rating === 'number' ? data.rating : 5,
        channelName: String(data.channelName || '#vouches'),
        channelId: String(data.channelId || ''),
        embedHex: '#ffffff',
        laceStyle: sanitizeLaceStyle(String(data.laceStyle || 'black-bow')),
        imageUrls: Array.isArray(data.imageUrls) ? data.imageUrls.map(String).slice(0, 4) : [],
        status: (['queued', 'logged', 'sent', 'failed'].includes(String(data.status))
          ? data.status
          : 'logged') as VouchStatus,
        discordMessageId: String(data.discordMessageId || ''),
        createdAtMs: toMs(data.createdAt),
      };
    });
    return items.sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createUserVouch(
  uid: string,
  input: Omit<VouchLog, 'id' | 'ownerId' | 'createdAtMs' | 'createdAt' | 'updatedAt'>
): Promise<VouchLog> {
  const safeUid = sanitizeId(uid);
  const docId = sanitizeId(`vouch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const path = `vouches/${docId}`;
  const cleanData = {
    ownerId: safeUid,
    orderNumber: input.orderNumber.trim().slice(0, 32),
    recipientHandle: (input.recipientHandle.trim() || '@user').slice(0, 100),
    recipientId: sanitizeChannelId(input.recipientId),
    orderItem: (input.orderItem.trim() || 'dekors').slice(0, 120),
    reason: (input.reason.trim() || 'fast & reliable!').slice(0, 600),
    rating: Math.min(5, Math.max(1, Math.round(input.rating || 5))),
    channelName: (input.channelName.trim() || '#vouches').slice(0, 100),
    channelId: sanitizeChannelId(input.channelId),
    embedHex: '#ffffff' as const,
    laceStyle: sanitizeLaceStyle(input.laceStyle),
    imageUrls: sanitizeImageUrls(input.imageUrls),
    status: input.status,
    discordMessageId: input.discordMessageId.trim().slice(0, 64),
  };

  try {
    await setDoc(doc(db, 'vouches', docId), {
      ...cleanData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...cleanData,
      id: docId,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserVouchStatus(
  vouchId: string,
  updates: {
    status: VouchStatus;
    discordMessageId: string;
    channelName: string;
    channelId: string;
  }
): Promise<void> {
  const safeId = sanitizeId(vouchId);
  const path = `vouches/${safeId}`;
  try {
    await updateDoc(doc(db, 'vouches', safeId), {
      status: updates.status,
      discordMessageId: updates.discordMessageId.trim().slice(0, 64),
      channelName: (updates.channelName.trim() || '#vouches').slice(0, 100),
      channelId: sanitizeChannelId(updates.channelId),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserVouch(vouchId: string): Promise<void> {
  const safeId = sanitizeId(vouchId);
  const path = `vouches/${safeId}`;
  try {
    await deleteDoc(doc(db, 'vouches', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserTemplates(uid: string): Promise<EmbedTemplate[]> {
  const safeUid = sanitizeId(uid);
  const path = 'templates';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', safeUid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: safeUid,
        name: String(data.name || 'Saved Preset'),
        headerTemplate: String(data.headerTemplate || ''),
        mentionTemplate: String(data.mentionTemplate || ''),
        orderLabel: String(data.orderLabel || 'order:'),
        reasonPrefix: String(data.reasonPrefix || '⋯  ༷'),
        laceStyle: sanitizeLaceStyle(String(data.laceStyle || 'black-bow')),
        customHeartEmoji: String(data.customHeartEmoji || ''),
        thumbnailUrl: String(data.thumbnailUrl || ''),
        showTopBow: Boolean(data.showTopBow),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createUserTemplate(
  uid: string,
  name: string,
  config: BotConfig
): Promise<EmbedTemplate> {
  const safeUid = sanitizeId(uid);
  const docId = sanitizeId(`tpl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const path = `templates/${docId}`;
  const cleanData = {
    ownerId: safeUid,
    name: (name.trim() || 'Cute Preset').slice(0, 80),
    headerTemplate: config.headerTemplate.slice(0, 1000),
    mentionTemplate: config.mentionTemplate.slice(0, 500),
    orderLabel: config.orderLabel.slice(0, 64),
    reasonPrefix: config.reasonPrefix.slice(0, 64),
    laceStyle: sanitizeLaceStyle(config.laceStyle),
    customHeartEmoji: config.customHeartEmoji.slice(0, 120),
    thumbnailUrl: sanitizeUrl(config.thumbnailUrl),
    showTopBow: Boolean(config.showTopBow),
  };

  try {
    await setDoc(doc(db, 'templates', docId), {
      ...cleanData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...cleanData, id: docId };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteUserTemplate(templateId: string): Promise<void> {
  const safeId = sanitizeId(templateId);
  const path = `templates/${safeId}`;
  try {
    await deleteDoc(doc(db, 'templates', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
