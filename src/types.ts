export type LaceStyle = 'black-bow' | 'white-bow' | 'none';
export type VouchStatus = 'queued' | 'logged' | 'sent' | 'failed';
export type OrderQueueStatus = 'in_progress' | 'done';
export type NavTab = 'overview' | 'designer' | 'send' | 'queue' | 'logs' | 'code';

export interface DiscordUser {
  id: string;
  username: string;
  globalName: string | null;
  avatarUrl: string;
}

export interface OrderQueueEntry {
  id: string;
  ownerId: string;
  task: string;
  recipientHandle: string;
  recipientId: string;
  status: OrderQueueStatus;
  channelId: string;
  discordMessageId: string;
  createdAtMs: number;
  updatedAt?: string;
}

export interface BotConfig {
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
  laceStyle: LaceStyle;
  showTopBow: boolean;
  showFooterHeart: boolean;
  footerText: string;
  customHeartEmoji: string;
  autoLogOnSend: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VouchLog {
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
  laceStyle: LaceStyle;
  imageUrls: string[];
  status: VouchStatus;
  discordMessageId: string;
  createdAtMs: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EmbedTemplate {
  id: string;
  ownerId: string;
  name: string;
  headerTemplate: string;
  mentionTemplate: string;
  orderLabel: string;
  reasonPrefix: string;
  laceStyle: LaceStyle;
  customHeartEmoji: string;
  thumbnailUrl: string;
  showTopBow: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PendingImageFile {
  id: string;
  filename: string;
  mimeType: string;
  previewUrl: string;
  dataBase64: string;
  sizeBytes: number;
}
