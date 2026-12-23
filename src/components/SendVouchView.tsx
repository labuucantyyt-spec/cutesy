import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Heart,
  ImagePlus,
  Link2,
  RefreshCw,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ASSET_PROOF_BANNER,
  BOT_INVITE_URL,
  buildMessageContent,
  isValidDiscordWebhook,
} from '../lib/defaults';
import type { BotConfig, PendingImageFile, VouchLog } from '../types';
import { DiscordEmbedPreview } from './DiscordEmbedPreview';

interface SendVouchViewProps {
  config: BotConfig;
  isSignedIn: boolean;
  onChangeConfig: (next: BotConfig) => void;
  onSaveConfig: () => Promise<void>;
  onCreateLog: (
    entry: Omit<VouchLog, 'id' | 'ownerId' | 'createdAtMs' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
}

const MAX_IMAGES = 4;
const MAX_FILE_BYTES = 4 * 1024 * 1024;

export function SendVouchView({
  config,
  isSignedIn,
  onChangeConfig,
  onSaveConfig,
  onCreateLog,
}: SendVouchViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [recipientHandle, setRecipientHandle] = useState('@aฅ^..^₎.♡');
  const [recipientId, setRecipientId] = useState('');
  const [orderNumber, setOrderNumber] = useState('#8313');
  const [orderItem, setOrderItem] = useState('dekors');
  const [reason, setReason] = useState('fast & reliable!');
  const [rating, setRating] = useState(5);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [imageUrls, setImageUrls] = useState<string[]>([ASSET_PROOF_BANNER]);
  const [pendingFiles, setPendingFiles] = useState<PendingImageFile[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [isSavingLog, setIsSavingLog] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [channelSaved, setChannelSaved] = useState(false);
  const [deliveryMode, setDeliveryMode] = useState<'bot' | 'webhook'>('webhook');
  const [botConfigured, setBotConfigured] = useState(false);
  const [webhookEnvConfigured, setWebhookEnvConfigured] = useState(false);
  const [botChannels, setBotChannels] = useState<{ id: string; name: string; guildName: string }[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(false);
  const [fetchedUserAvatar, setFetchedUserAvatar] = useState('');

  const loadBotChannels = async () => {
    setLoadingChannels(true);
    try {
      const [statusRes, chRes] = await Promise.all([
        fetch('/api/discord/status'),
        fetch('/api/discord/channels'),
      ]);
      const statusData = await statusRes.json();
      setWebhookEnvConfigured(Boolean(statusData.webhookConfigured));
      const data = await chRes.json();
      setBotConfigured(Boolean(data.botConfigured));
      if (data.botConfigured && Array.isArray(data.channels)) {
        setBotChannels(data.channels);
        if (data.channels.length > 0 && !config.channelId) {
          onChangeConfig({
            ...config,
            channelId: data.channels[0].id,
            channelName: data.channels[0].name,
          });
        }
        setDeliveryMode('bot');
      }
    } catch {
      // Ignore silent channel fetch error on initial boot
    } finally {
      setLoadingChannels(false);
    }
  };

  useEffect(() => {
    void loadBotChannels();
  }, []);

  useEffect(() => {
    const cleanId = recipientId.replace(/[^0-9]/g, '');
    if (!botConfigured || cleanId.length < 15) {
      setFetchedUserAvatar('');
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/discord/user-avatar?userId=${encodeURIComponent(cleanId)}`);
        const data = await res.json();
        setFetchedUserAvatar(typeof data.avatarUrl === 'string' ? data.avatarUrl : '');
      } catch {
        setFetchedUserAvatar('');
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [botConfigured, recipientId]);

  const totalImages = pendingFiles.length + imageUrls.length;
  const previewImages = [
    ...pendingFiles.map((f) => f.previewUrl),
    ...imageUrls,
  ].slice(0, MAX_IMAGES);

  const handleAddFiles = async (fileList: FileList | null) => {
    if (!fileList) return;
    setFeedback(null);
    const remaining = MAX_IMAGES - (pendingFiles.length + imageUrls.length);
    if (remaining <= 0) {
      setFeedback({ type: 'err', text: 'You can attach up to 4 proof images per vouch.' });
      return;
    }

    const validTypes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);
    const chosen = Array.from(fileList).slice(0, remaining);
    const added: PendingImageFile[] = [];

    for (const file of chosen) {
      if (!validTypes.has(file.type)) {
        setFeedback({ type: 'err', text: `${file.name} must be a PNG, JPG, WebP, or GIF image.` });
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        setFeedback({ type: 'err', text: `${file.name} exceeds the 4 MB limit per proof image.` });
        continue;
      }
      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });
      added.push({
        id: `file_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        filename: file.name,
        mimeType: file.type,
        previewUrl: dataBase64,
        dataBase64,
        sizeBytes: file.size,
      });
    }

    if (added.length > 0) {
      setPendingFiles((prev) => [...prev, ...added].slice(0, MAX_IMAGES));
    }
  };

  const handleAddUrl = () => {
    setFeedback(null);
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    if (totalImages >= MAX_IMAGES) {
      setFeedback({ type: 'err', text: 'Maximum of 4 proof images reached.' });
      return;
    }
    if (
      !trimmed.startsWith('https://') &&
      !trimmed.startsWith('http://') &&
      !trimmed.startsWith('/assets/') &&
      !trimmed.startsWith('/src/assets/')
    ) {
      setFeedback({ type: 'err', text: 'Please enter a valid https:// image URL.' });
      return;
    }
    setImageUrls((prev) => [...prev, trimmed].slice(0, MAX_IMAGES));
    setImageUrlInput('');
  };

  const handleSaveChannelSettings = async () => {
    setFeedback(null);
    await onSaveConfig();
    setChannelSaved(true);
    window.setTimeout(() => setChannelSaved(false), 1800);
  };

  const handleSaveLogOnly = async () => {
    setFeedback(null);
    if (!orderItem.trim() || !reason.trim() || !recipientHandle.trim()) {
      setFeedback({ type: 'err', text: 'Fill in customer handle, order item, and reason first.' });
      return;
    }
    setIsSavingLog(true);
    try {
      await onCreateLog({
        orderNumber: orderNumber.trim(),
        recipientHandle: recipientHandle.trim(),
        recipientId: recipientId.replace(/[^0-9]/g, ''),
        orderItem: orderItem.trim(),
        reason: reason.trim(),
        rating,
        channelName: config.channelName || '#vouches',
        channelId: config.channelId,
        embedHex: '#ffffff',
        laceStyle: config.laceStyle,
        imageUrls: imageUrls.slice(0, MAX_IMAGES),
        status: 'logged',
        discordMessageId: '',
      });
      setFeedback({
        type: 'ok',
        text: isSignedIn
          ? 'Vouch saved to your logs.'
          : 'Vouch added to your preview logs. Sign in to save permanently.',
      });
    } catch {
      setFeedback({ type: 'err', text: 'Could not save vouch log. Check your connection and try again.' });
    } finally {
      setIsSavingLog(false);
    }
  };

  const handleSendToDiscord = async () => {
    setFeedback(null);
    if (deliveryMode === 'bot') {
      if (!botConfigured) {
        setFeedback({
          type: 'err',
          text: 'Add your DISCORD_TOKEN in Settings → Secrets first, or switch to Webhook URL.',
        });
        return;
      }
      if (!config.channelId) {
        setFeedback({
          type: 'err',
          text: 'Pick a vouch channel from the dropdown first.',
        });
        return;
      }
    } else if (!isValidDiscordWebhook(config.webhookUrl) && !webhookEnvConfigured) {
      setFeedback({
        type: 'err',
        text: 'Paste a valid HTTPS Discord webhook URL, or add DISCORD_WEBHOOK_URL in Settings → Secrets.',
      });
      return;
    }
    if (!orderItem.trim() || !reason.trim()) {
      setFeedback({ type: 'err', text: 'Enter an order item and review reason before sending.' });
      return;
    }

    setIsSending(true);
    const mentionTag = recipientId.trim()
      ? `<@${recipientId.replace(/[^0-9]/g, '')}>`
      : recipientHandle.startsWith('@')
        ? recipientHandle
        : `@${recipientHandle}`;

    try {
      const res = await fetch('/api/send-vouch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: deliveryMode,
          channelId: config.channelId,
          recipientId: recipientId.replace(/[^0-9]/g, ''),
          webhookUrl: config.webhookUrl.trim(),
          username: config.botName || 'maizo',
          avatarUrl: config.botAvatarUrl,
          content: buildMessageContent(config, mentionTag),
          orderItem: orderItem.trim(),
          orderLabel: config.orderLabel,
          reason: reason.trim(),
          reasonPrefix: config.reasonPrefix,
          thumbnailUrl: config.thumbnailUrl || fetchedUserAvatar,
          laceStyle: config.laceStyle,
          showFooterHeart: config.showFooterHeart,
          footerText: config.footerText,
          customHeartEmoji: config.customHeartEmoji,
          imageUrls: imageUrls.filter((u) => u.startsWith('https://')),
          attachments: pendingFiles.map((f) => ({
            filename: f.filename,
            mimeType: f.mimeType,
            dataBase64: f.dataBase64,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data?.error || 'Discord webhook request failed.' });
        return;
      }

      if (config.autoLogOnSend) {
        const returnedUrls = Array.isArray(data.attachmentUrls) && data.attachmentUrls.length > 0
          ? data.attachmentUrls
          : imageUrls;
        await onCreateLog({
          orderNumber: orderNumber.trim(),
          recipientHandle: recipientHandle.trim() || '@user',
          recipientId: recipientId.replace(/[^0-9]/g, ''),
          orderItem: orderItem.trim(),
          reason: reason.trim(),
          rating,
          channelName: config.channelName || '#vouches',
          channelId: data.channelId || config.channelId,
          embedHex: '#ffffff',
          laceStyle: config.laceStyle,
          imageUrls: returnedUrls.slice(0, MAX_IMAGES),
          status: 'sent',
          discordMessageId: String(data.messageId || ''),
        });
      }

      setPendingFiles([]);
      setFeedback({
        type: 'ok',
        text: `Sent cute #ffffff vouch embed to ${config.channelName || 'your Discord channel'}!`,
      });
    } catch {
      setFeedback({ type: 'err', text: 'Network error while reaching Discord webhook.' });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display-serif text-3xl sm:text-4xl font-semibold text-[#1D1B1C] tracking-tight">
          Send vouch
        </h1>
        <p className="text-sm text-[#6B6568] mt-1">
          Configure your destination Discord channel, attach up to 4 proof images, and deliver a cute #ffffff embed.
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          className={`px-4 py-3 rounded-xl border text-sm ${
            feedback.type === 'ok'
              ? 'bg-[#F4F8F5] border-[#CBE0D0] text-[#1E4A28]'
              : 'bg-[#FDF4F4] border-[#EBCACA] text-[#842029]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Form column */}
        <div className="xl:col-span-6 space-y-6">
          {/* Channel delivery settings */}
          <div className="bg-white border border-[#E8E5E3] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#1D1B1C]">Where to send</h2>
                <p className="text-xs text-[#6B6568] mt-0.5">
                  Pick one method — you never need both.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveChannelSettings}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4C474A] hover:text-[#1D1B1C] underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                {channelSaved ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    Saved
                  </>
                ) : (
                  'Save setting'
                )}
              </button>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#EAE6E3] rounded-lg w-fit">
              <button
                type="button"
                onClick={() => setDeliveryMode('webhook')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  deliveryMode === 'webhook' ? 'bg-white text-[#1D1B1C] shadow-sm' : 'text-[#565053]'
                }`}
              >
                Webhook URL (Easiest)
              </button>
              <button
                type="button"
                onClick={() => setDeliveryMode('bot')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  deliveryMode === 'bot' ? 'bg-white text-[#1D1B1C] shadow-sm' : 'text-[#565053]'
                }`}
              >
                Bot Token
              </button>
            </div>

            {deliveryMode === 'webhook' ? (
              <div className="space-y-3">
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-[#4C474A]">Discord Webhook URL</span>
                  <input
                    type="password"
                    maxLength={300}
                    value={config.webhookUrl}
                    onChange={(e) => onChangeConfig({ ...config, webhookUrl: e.target.value })}
                    placeholder={
                      webhookEnvConfigured
                        ? 'Using DISCORD_WEBHOOK_URL secret (paste here to override)'
                        : 'https://discord.com/api/webhooks/...'
                    }
                    autoComplete="off"
                    className="w-full px-3 py-2 text-xs font-mono bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
                  />
                  <span className="block text-[11px] text-[#6B6568] leading-relaxed">
                    {webhookEnvConfigured
                      ? 'Your DISCORD_WEBHOOK_URL secret is ready — you can leave this blank and send directly.'
                      : 'A webhook already knows its channel — no Channel ID needed. You can also store it as DISCORD_WEBHOOK_URL in Settings → Secrets.'}
                  </span>
                </label>
              </div>
            ) : (
              <div className="space-y-3">
                {botConfigured ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#4C474A]">Choose vouch channel</span>
                      <button
                        type="button"
                        onClick={() => void loadBotChannels()}
                        className="inline-flex items-center gap-1 text-[11px] text-[#565053] hover:text-[#1D1B1C] cursor-pointer"
                      >
                        <RefreshCw className={`w-3 h-3 ${loadingChannels ? 'animate-spin' : ''}`} aria-hidden="true" />
                        Refresh
                      </button>
                    </div>
                    {botChannels.length > 0 ? (
                      <select
                        value={config.channelId}
                        onChange={(e) => {
                          const found = botChannels.find((c) => c.id === e.target.value);
                          onChangeConfig({
                            ...config,
                            channelId: e.target.value,
                            channelName: found ? found.name : config.channelName,
                          });
                        }}
                        className="w-full px-3 py-2 text-sm bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
                      >
                        {botChannels.map((ch) => (
                          <option key={ch.id} value={ch.id}>
                            {ch.guildName} · {ch.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <p className="text-xs text-[#6B6568] leading-relaxed">
                        Bot connected, but no text channels were found yet.{' '}
                        <a
                          href={BOT_INVITE_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#5865F2] underline underline-offset-2 hover:text-[#4752C4]"
                        >
                          Invite your bot
                        </a>{' '}
                        to your server.
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#565053] bg-[#FAF9F8] border border-[#E8E5E3] rounded-lg p-3 leading-relaxed">
                    To send directly as your bot, add <span className="font-mono text-[#1D1B1C]">DISCORD_TOKEN</span> inside AI Studio <strong>Settings → Secrets</strong>. Your channels will then appear here automatically.
                  </p>
                )}
              </div>
            )}

            <label className="inline-flex items-center gap-2 text-sm text-[#1D1B1C] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={config.autoLogOnSend}
                onChange={(e) => onChangeConfig({ ...config, autoLogOnSend: e.target.checked })}
                className="accent-[#1D1B1C] w-4 h-4 rounded"
              />
              Automatically save sent vouches to logs
            </label>
          </div>

          {/* Review composer */}
          <div className="bg-white border border-[#E8E5E3] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#1D1B1C]">Vouch details</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-[#4C474A]">Customer display handle</span>
                <input
                  type="text"
                  maxLength={100}
                  value={recipientHandle}
                  onChange={(e) => setRecipientHandle(e.target.value)}
                  placeholder="@aฅ^..^₎.♡"
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
                />
              </label>
              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-[#4C474A]">Discord user ID (optional ping)</span>
                <input
                  type="text"
                  maxLength={32}
                  value={recipientId}
                  onChange={(e) => setRecipientId(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="109283746501928374"
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-[#4C474A]">Order #</span>
                <input
                  type="text"
                  maxLength={32}
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  placeholder="#8313"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
                />
              </label>
              <label className="sm:col-span-2 space-y-1.5 block">
                <span className="text-xs font-medium text-[#4C474A]">Order item</span>
                <input
                  type="text"
                  maxLength={120}
                  value={orderItem}
                  onChange={(e) => setOrderItem(e.target.value)}
                  placeholder="dekors"
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
                />
              </label>
            </div>

            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#4C474A]">Review reason</span>
              <textarea
                rows={2}
                maxLength={600}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="fast & reliable!"
                className="w-full px-3 py-2 text-sm bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
              />
            </label>

            {/* Rating hearts */}
            <div className="flex items-center justify-between gap-4 pt-1">
              <span className="text-xs font-medium text-[#4C474A]">Heart rating</span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    aria-label={`Set rating to ${n} out of 5`}
                    className="p-1 cursor-pointer transition-transform hover:scale-110"
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        n <= rating
                          ? 'fill-[#1D1B1C] text-[#1D1B1C]'
                          : 'text-[#C6BFC2]'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Proof image attachments */}
            <div className="pt-4 border-t border-[#EFECE9] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#4C474A]">
                  Proof image attachments
                </span>
                <span className="text-xs text-[#6B6568] tabular-nums">
                  {totalImages} / {MAX_IMAGES}
                </span>
              </div>

              {/* Drop zone */}
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  void handleAddFiles(e.dataTransfer.files);
                }}
                className="border border-dashed border-[#CFC9C6] rounded-xl bg-[#FAF9F8] p-4 flex flex-col sm:flex-row items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 text-left">
                  <Upload className="w-4 h-4 text-[#6B6568] shrink-0" aria-hidden="true" />
                  <p className="text-xs text-[#565053]">
                    Upload PNG, JPG, WebP, or GIF proof screenshots (max 4 MB each).
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void handleAddFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={totalImages >= MAX_IMAGES}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-[#DED9D6] text-[#1D1B1C] rounded-lg hover:bg-[#F4F2F0] disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  Choose Files
                </button>
              </div>

              {/* Add URL row */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Link2 className="w-3.5 h-3.5 text-[#8A8285] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="url"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddUrl();
                      }
                    }}
                    placeholder="Or paste https:// proof image URL"
                    className="w-full pl-8 pr-3 py-2 text-xs font-mono bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
                  />
                </div>
                <button
                  type="button"
                  disabled={!imageUrlInput.trim() || totalImages >= MAX_IMAGES}
                  onClick={handleAddUrl}
                  className="px-3 py-2 text-xs font-medium bg-[#F4F2F0] text-[#1D1B1C] rounded-lg hover:bg-[#EAE6E3] disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Add URL
                </button>
              </div>

              {/* Attached preview strip */}
              {(pendingFiles.length > 0 || imageUrls.length > 0) && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                  {pendingFiles.map((file) => (
                    <div key={file.id} className="relative group aspect-square rounded-lg overflow-hidden border border-[#E2DEDB] bg-[#F4F2F0]">
                      <img
                        src={file.previewUrl}
                        alt={file.filename}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setPendingFiles((prev) => prev.filter((f) => f.id !== file.id))}
                        aria-label={`Remove ${file.filename}`}
                        className="absolute top-1.5 right-1.5 p-1 rounded-md bg-black/70 text-white hover:bg-black cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                  {imageUrls.map((url, idx) => (
                    <div key={`${url}-${idx}`} className="relative group aspect-square rounded-lg overflow-hidden border border-[#E2DEDB] bg-[#F4F2F0]">
                      <img
                        src={url}
                        alt={`Proof link ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setImageUrls((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Remove proof image ${idx + 1}`}
                        className="absolute top-1.5 right-1.5 p-1 rounded-md bg-black/70 text-white hover:bg-black cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Primary action buttons */}
            <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-[#EFECE9]">
              <button
                type="button"
                disabled={isSending}
                onClick={handleSendToDiscord}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#1D1B1C] text-white rounded-lg hover:bg-[#332F31] disabled:opacity-55 transition-colors cursor-pointer whitespace-nowrap flex-1 sm:flex-none"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                {isSending ? 'Sending...' : 'Send to Discord'}
              </button>
              <button
                type="button"
                disabled={isSavingLog}
                onClick={async () => {
                  setFeedback(null);
                  if (!orderItem.trim() || !reason.trim() || !recipientHandle.trim()) {
                    setFeedback({ type: 'err', text: 'Fill in customer handle, order item, and reason first.' });
                    return;
                  }
                  setIsSavingLog(true);
                  try {
                    await onCreateLog({
                      orderNumber: orderNumber.trim(),
                      recipientHandle: recipientHandle.trim(),
                      recipientId: recipientId.replace(/[^0-9]/g, ''),
                      orderItem: orderItem.trim(),
                      reason: reason.trim(),
                      rating,
                      channelName: config.channelName || '#vouches',
                      channelId: config.channelId,
                      embedHex: '#ffffff',
                      laceStyle: config.laceStyle,
                      imageUrls: imageUrls.slice(0, MAX_IMAGES),
                      status: 'queued',
                      discordMessageId: '',
                    });
                    setFeedback({
                      type: 'ok',
                      text: 'Added to your vouch queue! Dispatch anytime from the Queue tab.',
                    });
                  } catch {
                    setFeedback({ type: 'err', text: 'Could not queue vouch.' });
                  } finally {
                    setIsSavingLog(false);
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium bg-white border border-[#DED9D6] text-[#1D1B1C] rounded-lg hover:bg-[#F4F2F0] disabled:opacity-55 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Clock className="w-4 h-4" aria-hidden="true" />
                Add to Queue
              </button>
              <button
                type="button"
                disabled={isSavingLog}
                onClick={handleSaveLogOnly}
                className="inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium bg-[#F4F2F0] text-[#1D1B1C] rounded-lg hover:bg-[#EAE6E3] disabled:opacity-55 transition-colors cursor-pointer whitespace-nowrap"
              >
                {isSavingLog ? 'Saving...' : 'Save to Logs'}
              </button>
            </div>
          </div>
        </div>

        {/* Live preview column */}
        <div className="xl:col-span-6 space-y-4 xl:sticky xl:top-8">
          <h2 className="font-display-serif text-2xl font-semibold text-[#1D1B1C]">
            Outgoing message preview
          </h2>
          <DiscordEmbedPreview
            config={config}
            recipientHandle={recipientHandle}
            recipientId={recipientId}
            userAvatarUrl={fetchedUserAvatar}
            orderItem={orderItem}
            reason={reason}
            imageUrls={previewImages}
          />
          <p className="text-xs text-[#6B6568] leading-relaxed">
            When you click Send to Discord, uploaded proof images and your scalloped lace divider PNG are attached directly to your pure <span className="font-mono text-[#1D1B1C]">#ffffff</span> embed.
          </p>
        </div>
      </div>
    </div>
  );
}
