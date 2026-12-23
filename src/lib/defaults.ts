import type { BotConfig, EmbedTemplate, LaceStyle, VouchLog } from '../types';

export const ASSET_BOT_AVATAR = '/src/assets/images/coquette_vouch_avatar_1797851118521.jpg';
export const ASSET_ANIME_THUMB = '/src/assets/images/coquette_anime_thumb_1797851117930.jpg';
export const ASSET_PROOF_BANNER = '/src/assets/images/coquette_proof_banner_1797851118532.jpg';
export const ASSET_LACE_BLACK_BOW = '/assets/aistudio/image_052a052e.png';
export const ASSET_LACE_WHITE_BOW = '/assets/aistudio/image_2e663400.png';
export const ASSET_REFERENCE_SHOT = '/assets/aistudio/Screenshot_20261221_190059_84eed062.jpg';

export const DEFAULT_GUILD_ID = '1582607882904539249';
export const DEFAULT_VOUCH_CHANNEL_ID = '1584520297900679281';
export const DEFAULT_QUEUE_CHANNEL_ID = '1584531359773499482';
export const BOT_INVITE_URL =
  'https://discord.com/oauth2/authorize?client_id=1566046818960285857&permissions=8&integration_type=0&scope=bot%20applications.commands';

export const USER_EXACT_HEADER =
  '_ _݂     {heart}     ༷          ₍₋︨︡ₒ₋︧︠₎   ݁　    ˖ 𝚟𝚘𝚞𝚌𝚑';

export const USER_EXACT_MENTION =
  '> -# ⠀⠀⠀⠀⠀⠀⠀ ۪⠀   ݁  {user}⠀ .._ _  ݁　　　　　˖　　　　 {heart}';

export const USER_DEFAULT_HEART = '<:hrt:1505693474425540718>';

export const LACE_OPTIONS: {
  id: LaceStyle;
  label: string;
  subtitle: string;
  imageUrl: string | null;
}[] = [
  {
    id: 'black-bow',
    label: 'Scalloped Lace · Black Bow',
    subtitle: 'Matches your reference screenshot divider',
    imageUrl: ASSET_LACE_BLACK_BOW,
  },
  {
    id: 'white-bow',
    label: 'Scalloped Lace · Ivory Ribbon',
    subtitle: 'Softer pastel-white scalloped bow trim',
    imageUrl: ASSET_LACE_WHITE_BOW,
  },
  {
    id: 'none',
    label: 'Clean Pure White',
    subtitle: 'Minimal #ffffff embed without bottom trim',
    imageUrl: null,
  },
];

export function getLaceImage(style: LaceStyle): string | null {
  if (style === 'black-bow') return ASSET_LACE_BLACK_BOW;
  if (style === 'white-bow') return ASSET_LACE_WHITE_BOW;
  return null;
}

export function createDefaultConfig(ownerId = 'preview'): BotConfig {
  return {
    ownerId,
    botName: 'maizo',
    botAvatarUrl: ASSET_BOT_AVATAR,
    embedHex: '#ffffff',
    channelName: '#vouches',
    channelId: DEFAULT_VOUCH_CHANNEL_ID,
    webhookUrl: '',
    headerTemplate: USER_EXACT_HEADER,
    mentionTemplate: USER_EXACT_MENTION,
    orderLabel: 'order:',
    reasonPrefix: '⋯  ༷',
    thumbnailUrl: '',
    laceStyle: 'black-bow',
    showTopBow: true,
    showFooterHeart: true,
    footerText: '',
    customHeartEmoji: USER_DEFAULT_HEART,
    autoLogOnSend: true,
  };
}

export const BUILT_IN_PRESETS: Omit<EmbedTemplate, 'ownerId' | 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'preset-dekors-classic',
    name: 'Classic Dekors (Your Template)',
    headerTemplate: USER_EXACT_HEADER,
    mentionTemplate: USER_EXACT_MENTION,
    orderLabel: 'order:',
    reasonPrefix: '⋯  ༷',
    laceStyle: 'black-bow',
    customHeartEmoji: USER_DEFAULT_HEART,
    thumbnailUrl: '',
    showTopBow: true,
  },
  {
    id: 'preset-ivory-ribbon',
    name: 'Soft Ivory Ribbon',
    headerTemplate: '_ _݂     {heart}     ༷          ₍ ˶ᵔ ᵕ ᵔ˶ ₎   ݁　    ˖ 𝚛𝚎𝚟𝚒𝚎𝚠',
    mentionTemplate: '> -# ⠀⠀⠀⠀⠀⠀⠀ ۪⠀   ݁  {user}⠀ .._ _  ݁　　　　　˖　　　　 {heart}',
    orderLabel: 'item:',
    reasonPrefix: 'ଓ  ༷',
    laceStyle: 'white-bow',
    customHeartEmoji: USER_DEFAULT_HEART,
    thumbnailUrl: '',
    showTopBow: true,
  },
  {
    id: 'preset-minimal-bunny',
    name: 'Minimal Bunny Note',
    headerTemplate: 'Ꮺ   ˖ 𝐯𝐨𝐮𝐜𝐡   {heart}   ₍₋︨︡ₒ₋︧︠₎',
    mentionTemplate: '> -# ⠀⠀⠀ ݁ {user} ⠀· thank you for ordering!',
    orderLabel: 'order:',
    reasonPrefix: '♡  ',
    laceStyle: 'black-bow',
    customHeartEmoji: '🤍',
    thumbnailUrl: '',
    showTopBow: false,
  },
];

export const SAMPLE_VOUCHES: VouchLog[] = [
  {
    id: 'sample-8312',
    ownerId: 'preview',
    orderNumber: '#8312',
    recipientHandle: '@aฅ^..^₎.♡',
    recipientId: '',
    orderItem: 'dekors',
    reason: 'fast & reliable!',
    rating: 5,
    channelName: '#vouches',
    channelId: '',
    embedHex: '#ffffff',
    laceStyle: 'black-bow',
    imageUrls: [ASSET_REFERENCE_SHOT],
    status: 'sent',
    discordMessageId: '',
    createdAtMs: Date.now() - 1000 * 60 * 42,
  },
  {
    id: 'sample-8311',
    ownerId: 'preview',
    orderNumber: '#8311',
    recipientHandle: '@mimi.lace',
    recipientId: '',
    orderItem: 'avatar frame bundle',
    reason: 'super sweet seller, delivered in 2 mins!',
    rating: 5,
    channelName: '#vouches',
    channelId: '',
    embedHex: '#ffffff',
    laceStyle: 'white-bow',
    imageUrls: [ASSET_PROOF_BANNER],
    status: 'logged',
    discordMessageId: '',
    createdAtMs: Date.now() - 1000 * 60 * 60 * 5,
  },
  {
    id: 'sample-8310',
    ownerId: 'preview',
    orderNumber: '#8310',
    recipientHandle: '@yura.bows',
    recipientId: '',
    orderItem: 'star chart noir frame',
    reason: 'wrapped with care, legit & friendly ♡',
    rating: 5,
    channelName: '#proofs',
    channelId: '',
    embedHex: '#ffffff',
    laceStyle: 'black-bow',
    imageUrls: [ASSET_ANIME_THUMB],
    status: 'sent',
    discordMessageId: '',
    createdAtMs: Date.now() - 1000 * 60 * 60 * 24,
  },
];

export function formatRelativeTime(timestampMs: number): string {
  const diff = Math.max(0, Date.now() - timestampMs);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(timestampMs).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function buildMessageContent(config: BotConfig, userMention: string): string {
  const heart = config.customHeartEmoji || USER_DEFAULT_HEART;
  const line1 = config.headerTemplate.replaceAll('{heart}', heart).replaceAll('{user}', userMention);
  const line2 = config.mentionTemplate.replaceAll('{heart}', heart).replaceAll('{user}', userMention);
  return `${line1}\n${line2}`;
}

export function isValidDiscordWebhook(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  return /^https:\/\/(canary\.|ptb\.)?discord(app)?\.com\/api\/webhooks\/\d{5,30}\/[A-Za-z0-9_\-]{10,200}$/.test(
    trimmed
  );
}
