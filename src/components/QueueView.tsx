import React, { useEffect, useState } from 'react';
import {
  Clock,
  Eye,
  Heart,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildMessageContent,
  DEFAULT_QUEUE_CHANNEL_ID,
  DEFAULT_VOUCH_CHANNEL_ID,
  formatRelativeTime,
  isValidDiscordWebhook,
} from '../lib/defaults';
import type {
  BotConfig,
  OrderQueueEntry,
  OrderQueueStatus,
  VouchLog,
  VouchStatus,
} from '../types';
import { DiscordEmbedPreview } from './DiscordEmbedPreview';

interface QueueViewProps {
  config: BotConfig;
  vouches: VouchLog[];
  queueEntries: OrderQueueEntry[];
  isSignedIn: boolean;
  onCreateQueueEntry: (entry: {
    task: string;
    recipientHandle: string;
    recipientId: string;
    status: OrderQueueStatus;
    channelId: string;
    discordMessageId: string;
  }) => Promise<OrderQueueEntry>;
  onUpdateQueueEntry: (
    id: string,
    updates: Partial<{
      task: string;
      recipientHandle: string;
      recipientId: string;
      status: OrderQueueStatus;
      channelId: string;
      discordMessageId: string;
    }>
  ) => Promise<void>;
  onDeleteQueueEntry: (id: string) => Promise<void>;
  onCreateQueueItem: (
    entry: Omit<VouchLog, 'id' | 'ownerId' | 'createdAtMs' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateStatus: (
    id: string,
    updates: {
      status: VouchStatus;
      discordMessageId: string;
      channelName: string;
      channelId: string;
    }
  ) => Promise<void>;
  onDeleteVouch: (id: string) => Promise<void>;
}

type QueueSection = 'orders' | 'vouches';

export function QueueView({
  config,
  vouches,
  queueEntries,
  isSignedIn,
  onCreateQueueEntry,
  onUpdateQueueEntry,
  onDeleteQueueEntry,
  onCreateQueueItem,
  onUpdateStatus,
  onDeleteVouch,
}: QueueViewProps) {
  const [section, setSection] = useState<QueueSection>('orders');

  // Actual order queue composer state
  const [taskInput, setTaskInput] = useState('server revamp');
  const [userHandleInput, setUserHandleInput] = useState('');
  const [userIdInput, setUserIdInput] = useState('');
  const [statusInput, setStatusInput] = useState<OrderQueueStatus>('in_progress');
  const [savingOrder, setSavingOrder] = useState(false);
  const [postingOrder, setPostingOrder] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [orderFeedback, setOrderFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Queued vouch batch sender state
  const queueItems = vouches
    .filter((v) => v.status === 'queued')
    .sort((a, b) => a.createdAtMs - b.createdAtMs);

  const [showAddForm, setShowAddForm] = useState(false);
  const [recipientHandle, setRecipientHandle] = useState('');
  const [recipientId, setRecipientId] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [orderItem, setOrderItem] = useState('dekors');
  const [reason, setReason] = useState('fast & reliable!');
  const [proofUrl, setProofUrl] = useState('');
  const [rating, setRating] = useState(5);

  const [botConfigured, setBotConfigured] = useState(false);
  const [webhookEnvConfigured, setWebhookEnvConfigured] = useState(false);
  const [queueWebhookEnvConfigured, setQueueWebhookEnvConfigured] = useState(false);
  const [targetChannel, setTargetChannel] = useState<'queue' | 'vouch'>('queue');
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [isSendingAll, setIsSendingAll] = useState(false);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [previewItem, setPreviewItem] = useState<VouchLog | null>(null);

  // Queue password lock state (token held strictly in React memory)
  const [gateLoading, setGateLoading] = useState(true);
  const [gateConfigured, setGateConfigured] = useState(true);
  const [queueToken, setQueueToken] = useState<string | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [gateError, setGateError] = useState<string | null>(null);
  const [gateSubmitting, setGateSubmitting] = useState(false);

  useEffect(() => {
    fetch('/api/queue/status')
      .then((r) => r.json())
      .then((d) => {
        setGateConfigured(Boolean(d.configured));
      })
      .catch(() => {})
      .finally(() => setGateLoading(false));

    fetch('/api/discord/status')
      .then((r) => r.json())
      .then((d) => {
        setBotConfigured(Boolean(d.botConfigured));
        setWebhookEnvConfigured(Boolean(d.webhookConfigured));
        setQueueWebhookEnvConfigured(Boolean(d.queueWebhookConfigured));
      })
      .catch(() => {});
  }, []);

  const isLocked = !queueToken;

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGateError(null);
    if (!passwordInput) {
      setGateError('Incorrect password.');
      return;
    }
    setGateSubmitting(true);
    try {
      const endpoint = gateConfigured ? '/api/queue/verify' : '/api/queue/claim';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok || !data.token) {
        setGateError(gateConfigured ? 'Incorrect password.' : data?.error || 'Could not set password.');
        return;
      }
      setGateConfigured(true);
      setQueueToken(String(data.token));
      setPasswordInput('');
    } catch {
      setGateError('Could not verify password.');
    } finally {
      setGateSubmitting(false);
    }
  };

  const handleLockQueue = async () => {
    const token = queueToken;
    setQueueToken(null);
    setGateError(null);
    setPasswordInput('');
    if (token) {
      try {
        await fetch('/api/queue/lock', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Already cleared locally
      }
    }
  };

  const formatPreviewUser = (handle: string, id: string): string => {
    const cleanHandle = handle.trim();
    if (cleanHandle) {
      return cleanHandle.startsWith('@') || cleanHandle.startsWith('<@')
        ? cleanHandle
        : `@${cleanHandle}`;
    }
    const digits = id.replace(/[^0-9]/g, '');
    return digits ? `<@${digits}>` : '@user';
  };

  const formatStatusLabel = (st: OrderQueueStatus) => (st === 'done' ? 'done' : 'in progress');

  const handleAddOrderQueue = async (sendToDiscord: boolean) => {
    setOrderFeedback(null);
    const task = taskInput.trim() || 'server revamp';
    const cleanId = userIdInput.replace(/[^0-9]/g, '');
    const handle = userHandleInput.trim() || (cleanId ? `@${cleanId}` : '');
    if (!handle && !cleanId) {
      setOrderFeedback({ type: 'err', text: 'Enter the customer username or Discord user ID.' });
      return;
    }

    if (sendToDiscord) {
      setPostingOrder(true);
    } else {
      setSavingOrder(true);
    }

    try {
      let channelId = DEFAULT_QUEUE_CHANNEL_ID;
      let discordMessageId = '';

      if (sendToDiscord) {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (queueToken) headers.Authorization = `Bearer ${queueToken}`;
        const res = await fetch('/api/queue-board/post', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            channelId: DEFAULT_QUEUE_CHANNEL_ID,
            task,
            recipientHandle: handle,
            recipientId: cleanId,
            status: statusInput,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setOrderFeedback({
            type: 'err',
            text: data?.error || 'Could not post queue line to Discord.',
          });
          return;
        }
        channelId = String(data.channelId || DEFAULT_QUEUE_CHANNEL_ID);
        discordMessageId = String(data.messageId || '');
      }

      await onCreateQueueEntry({
        task,
        recipientHandle: handle,
        recipientId: cleanId,
        status: statusInput,
        channelId,
        discordMessageId,
      });

      setUserHandleInput('');
      setUserIdInput('');
      setStatusInput('in_progress');
      setOrderFeedback({
        type: 'ok',
        text: sendToDiscord
          ? 'Posted to #queue and saved.'
          : isSignedIn
            ? 'Added to your queue.'
            : 'Added to preview queue. Sign in with Discord to save permanently.',
      });
    } catch {
      setOrderFeedback({ type: 'err', text: 'Could not save queue item.' });
    } finally {
      setSavingOrder(false);
      setPostingOrder(false);
    }
  };

  const handleOrderStatusChange = async (entry: OrderQueueEntry, nextStatus: OrderQueueStatus) => {
    setOrderFeedback(null);
    setBusyOrderId(entry.id);
    try {
      await onUpdateQueueEntry(entry.id, { status: nextStatus });

      if (entry.discordMessageId && entry.channelId && botConfigured) {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (queueToken) headers.Authorization = `Bearer ${queueToken}`;
        const res = await fetch('/api/queue-board/status', {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            channelId: entry.channelId,
            messageId: entry.discordMessageId,
            task: entry.task,
            recipientHandle: entry.recipientHandle,
            recipientId: entry.recipientId,
            status: nextStatus,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setOrderFeedback({
            type: 'err',
            text: data?.error || 'Saved locally, but Discord message could not be edited.',
          });
          return;
        }
        setOrderFeedback({
          type: 'ok',
          text: `Updated in #queue to ${formatStatusLabel(nextStatus)}.`,
        });
      } else {
        setOrderFeedback({
          type: 'ok',
          text: `Marked as ${formatStatusLabel(nextStatus)}.`,
        });
      }
    } catch {
      setOrderFeedback({ type: 'err', text: 'Could not update status.' });
    } finally {
      setBusyOrderId(null);
    }
  };

  const handlePostExistingOrder = async (entry: OrderQueueEntry) => {
    setOrderFeedback(null);
    setBusyOrderId(entry.id);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (queueToken) headers.Authorization = `Bearer ${queueToken}`;
      const res = await fetch('/api/queue-board/post', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          channelId: entry.channelId || DEFAULT_QUEUE_CHANNEL_ID,
          task: entry.task,
          recipientHandle: entry.recipientHandle,
          recipientId: entry.recipientId,
          status: entry.status,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOrderFeedback({
          type: 'err',
          text: data?.error || 'Could not post queue item to #queue.',
        });
        return;
      }
      await onUpdateQueueEntry(entry.id, {
        channelId: String(data.channelId || DEFAULT_QUEUE_CHANNEL_ID),
        discordMessageId: String(data.messageId || ''),
      });
      setOrderFeedback({ type: 'ok', text: 'Posted to #queue.' });
    } catch {
      setOrderFeedback({ type: 'err', text: 'Network error while posting to #queue.' });
    } finally {
      setBusyOrderId(null);
    }
  };

  const activeChannelId =
    targetChannel === 'queue'
      ? DEFAULT_QUEUE_CHANNEL_ID
      : config.channelId || DEFAULT_VOUCH_CHANNEL_ID;
  const activeChannelName =
    targetChannel === 'queue' ? '#queue' : config.channelName || '#vouches';

  const canSendViaBot = botConfigured && Boolean(activeChannelId);
  const canSendViaWebhook =
    isValidDiscordWebhook(config.webhookUrl) ||
    (targetChannel === 'queue'
      ? queueWebhookEnvConfigured || webhookEnvConfigured
      : webhookEnvConfigured);

  const dispatchSingle = async (item: VouchLog): Promise<{ ok: boolean; error?: string }> => {
    const useBot = canSendViaBot && !canSendViaWebhook ? true : canSendViaBot && Boolean(item.recipientId);
    const mode: 'bot' | 'webhook' = useBot ? 'bot' : 'webhook';

    if (mode === 'bot' && !canSendViaBot) {
      return {
        ok: false,
        error: 'Set DISCORD_TOKEN in Secrets and pick a channel in Send Vouch, or set DISCORD_WEBHOOK_URL.',
      };
    }
    if (mode === 'webhook' && !canSendViaWebhook) {
      return {
        ok: false,
        error: 'Paste a webhook URL in Send Vouch or set DISCORD_WEBHOOK_URL in Settings → Secrets.',
      };
    }

    const mentionTag = item.recipientId
      ? `<@${item.recipientId.replace(/[^0-9]/g, '')}>`
      : item.recipientHandle.startsWith('@')
        ? item.recipientHandle
        : `@${item.recipientHandle}`;

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (queueToken) {
        headers.Authorization = `Bearer ${queueToken}`;
      }
      const res = await fetch('/api/send-vouch', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mode,
          targetChannel,
          channelId: activeChannelId,
          recipientId: item.recipientId,
          webhookUrl: config.webhookUrl.trim(),
          username: config.botName || 'maizo',
          avatarUrl: config.botAvatarUrl,
          content: buildMessageContent(config, mentionTag),
          orderItem: item.orderItem,
          orderLabel: config.orderLabel,
          reason: item.reason,
          reasonPrefix: config.reasonPrefix,
          thumbnailUrl: config.thumbnailUrl,
          laceStyle: item.laceStyle || config.laceStyle,
          showFooterHeart: config.showFooterHeart,
          footerText: config.footerText,
          customHeartEmoji: config.customHeartEmoji,
          imageUrls: item.imageUrls.filter((u) => u.startsWith('https://')),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data?.error || 'Discord rejected the vouch.' };
      }

      await onUpdateStatus(item.id, {
        status: 'sent',
        discordMessageId: String(data.messageId || ''),
        channelName: activeChannelName,
        channelId: String(data.channelId || activeChannelId),
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while reaching Discord.' };
    }
  };

  const handleSendOne = async (item: VouchLog) => {
    setFeedback(null);
    setSendingId(item.id);
    const result = await dispatchSingle(item);
    setSendingId(null);
    if (result.ok) {
      setFeedback({ type: 'ok', text: `Sent ${item.recipientHandle}'s vouch to Discord.` });
    } else {
      setFeedback({ type: 'err', text: result.error || 'Could not send queued vouch.' });
    }
  };

  const handleSendAll = async () => {
    if (queueItems.length === 0) return;
    setFeedback(null);
    setIsSendingAll(true);
    let sentCount = 0;

    for (let i = 0; i < queueItems.length; i += 1) {
      const item = queueItems[i];
      setSendingId(item.id);
      setProgressText(`Sending ${i + 1} of ${queueItems.length}…`);
      const res = await dispatchSingle(item);
      if (!res.ok) {
        setFeedback({
          type: 'err',
          text: `Stopped after ${sentCount} sent: ${res.error || 'delivery error'}.`,
        });
        break;
      }
      sentCount += 1;
      if (i < queueItems.length - 1) {
        await new Promise((r) => window.setTimeout(r, 1500));
      }
    }

    setSendingId(null);
    setProgressText(null);
    setIsSendingAll(false);
    if (sentCount === queueItems.length) {
      setFeedback({
        type: 'ok',
        text: `Delivered all ${sentCount} queued ${sentCount === 1 ? 'vouch' : 'vouches'} with #ffffff embeds.`,
      });
    }
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!recipientHandle.trim() || !orderItem.trim() || !reason.trim()) {
      setFeedback({ type: 'err', text: 'Enter customer handle, order item, and reason.' });
      return;
    }

    const cleanUrl = proofUrl.trim();
    const imageUrls =
      cleanUrl && (cleanUrl.startsWith('https://') || cleanUrl.startsWith('http://'))
        ? [cleanUrl]
        : [];

    await onCreateQueueItem({
      orderNumber: orderNumber.trim(),
      recipientHandle: recipientHandle.trim(),
      recipientId: recipientId.replace(/[^0-9]/g, ''),
      orderItem: orderItem.trim(),
      reason: reason.trim(),
      rating,
      channelName: activeChannelName,
      channelId: activeChannelId,
      embedHex: '#ffffff',
      laceStyle: config.laceStyle,
      imageUrls,
      status: 'queued',
      discordMessageId: '',
    });

    setRecipientHandle('');
    setRecipientId('');
    setOrderNumber('');
    setProofUrl('');
    setShowAddForm(false);
    setFeedback({
      type: 'ok',
      text: isSignedIn
        ? 'Added to your vouch queue.'
        : 'Added to preview queue. Sign in to keep it synced.',
    });
  };

  const inProgressCount = queueEntries.filter((q) => q.status === 'in_progress').length;
  const doneCount = queueEntries.filter((q) => q.status === 'done').length;

  return (
    <div className="relative min-h-[540px]">
      <div
        className={`space-y-6 transition-all duration-200 ${
          isLocked ? 'blur-md pointer-events-none select-none opacity-75' : ''
        }`}
        aria-hidden={isLocked}
      >
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display-serif text-3xl sm:text-4xl font-semibold text-[#1D1B1C] tracking-tight">
              Queue
            </h1>
            <p className="text-sm text-[#6B6568] mt-1 tabular-nums">
              {section === 'orders'
                ? `${inProgressCount} in progress · ${doneCount} done · posts to #queue`
                : `${queueItems.length} waiting · ${
                    canSendViaBot
                      ? `Ready via bot token (${activeChannelName})`
                      : canSendViaWebhook
                        ? 'Ready via webhook URL'
                        : 'Add DISCORD_TOKEN or webhook in Secrets'
                  }`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleLockQueue()}
              title="Lock queue"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#E2DEDB] text-[#565053] hover:text-[#1D1B1C] rounded-lg hover:bg-[#F4F2F0] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              Lock
            </button>

            <div className="flex items-center gap-1 p-1 bg-[#EAE6E3] rounded-lg">
              <button
                type="button"
                onClick={() => setSection('orders')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  section === 'orders' ? 'bg-white text-[#1D1B1C] shadow-sm' : 'text-[#565053]'
                }`}
              >
                Order Queue ({inProgressCount})
              </button>
              <button
                type="button"
                onClick={() => setSection('vouches')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  section === 'vouches' ? 'bg-white text-[#1D1B1C] shadow-sm' : 'text-[#565053]'
                }`}
              >
                Queued Vouches ({queueItems.length})
              </button>
            </div>
          </div>
        </div>

        {section === 'orders' ? (
          <div className="space-y-6">
            {orderFeedback && (
              <div
                role="status"
                className={`px-4 py-3 rounded-xl border text-sm ${
                  orderFeedback.type === 'ok'
                    ? 'bg-[#F4F8F5] border-[#CBE0D0] text-[#1E4A28]'
                    : 'bg-[#FDF4F4] border-[#EBCACA] text-[#842029]'
                }`}
              >
                {orderFeedback.text}
              </div>
            )}

            {/* Order Queue Composer */}
            <div className="bg-white border border-[#E8E5E3] rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <label className="md:col-span-4 space-y-1.5 block">
                  <span className="text-xs font-medium text-[#4C474A]">Order / task</span>
                  <input
                    type="text"
                    maxLength={120}
                    value={taskInput}
                    onChange={(e) => setTaskInput(e.target.value)}
                    placeholder="server revamp"
                    className="w-full px-3 py-2 text-sm bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
                  />
                </label>

                <label className="md:col-span-3 space-y-1.5 block">
                  <span className="text-xs font-medium text-[#4C474A]">User (@handle)</span>
                  <input
                    type="text"
                    maxLength={100}
                    value={userHandleInput}
                    onChange={(e) => setUserHandleInput(e.target.value)}
                    placeholder="@mimi.lace"
                    className="w-full px-3 py-2 text-sm bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
                  />
                </label>

                <label className="md:col-span-3 space-y-1.5 block">
                  <span className="text-xs font-medium text-[#4C474A]">Discord ID (for ping)</span>
                  <input
                    type="text"
                    maxLength={30}
                    value={userIdInput}
                    onChange={(e) => setUserIdInput(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="109283746501928374"
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
                  />
                </label>

                <label className="md:col-span-2 space-y-1.5 block">
                  <span className="text-xs font-medium text-[#4C474A]">Status</span>
                  <select
                    value={statusInput}
                    onChange={(e) => setStatusInput(e.target.value as OrderQueueStatus)}
                    className="w-full px-3 py-2 text-sm bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C] cursor-pointer"
                  >
                    <option value="in_progress">In progress</option>
                    <option value="done">Done</option>
                  </select>
                </label>
              </div>

              {/* Exact Discord Quote Preview */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                <div className="flex-1 rounded-xl bg-[#313338] px-4 py-3 text-sm text-[#DBDEE1] font-sans overflow-x-auto">
                  <div className="border-l-[3px] border-[#4E5058] pl-3 whitespace-nowrap">
                    queue : {taskInput.trim() || 'server revamp'} for{' '}
                    <span className={userIdInput ? 'text-[#C9CDFB] bg-[#5865F2]/25 px-1 rounded' : 'text-[#F2F3F5] font-medium'}>
                      {formatPreviewUser(userHandleInput, userIdInput)}
                    </span>{' '}
                    — <span className="font-semibold text-white">{formatStatusLabel(statusInput)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={savingOrder || postingOrder}
                    onClick={() => void handleAddOrderQueue(false)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium bg-white border border-[#E2DEDB] text-[#1D1B1C] rounded-lg hover:bg-[#F4F2F0] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    {savingOrder ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    type="button"
                    disabled={savingOrder || postingOrder || !botConfigured}
                    onClick={() => void handleAddOrderQueue(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-[#1D1B1C] text-white rounded-lg hover:bg-[#332F31] disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    {postingOrder ? 'Posting...' : 'Post to #queue'}
                  </button>
                </div>
              </div>
            </div>

            {/* Active Order Queue List */}
            <div className="bg-white border border-[#E8E5E3] rounded-2xl overflow-hidden">
              {queueEntries.length === 0 ? (
                <div className="p-12 text-center space-y-2.5">
                  <Clock className="w-6 h-6 text-[#9A9295] mx-auto" aria-hidden="true" />
                  <p className="font-display-serif text-2xl text-[#1D1B1C]">No orders in queue</p>
                  <p className="text-sm text-[#6B6568] max-w-md mx-auto">
                    Add an order above to post <span className="font-mono text-xs">&gt; queue : server revamp for @user</span> straight into <span className="font-mono text-xs">#queue</span>.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#F0EDEB]">
                  {queueEntries.map((entry, idx) => {
                    const busy = busyOrderId === entry.id;
                    const userDisplay = formatPreviewUser(entry.recipientHandle, entry.recipientId);
                    return (
                      <div
                        key={entry.id}
                        className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAF9F8] transition-colors"
                      >
                        <div className="flex items-start gap-4 min-w-0">
                          <span className="font-mono text-xs text-[#8A8285] tabular-nums pt-0.5 shrink-0">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="min-w-0 space-y-1">
                            <p
                              className={`text-sm text-[#1D1B1C] border-l-2 pl-2.5 ${
                                entry.status === 'done'
                                  ? 'border-[#3E7B4F] text-[#565053] line-through decoration-[#9BB9A3]'
                                  : 'border-[#1D1B1C]'
                              }`}
                            >
                              queue : {entry.task} for <span className="font-semibold">{userDisplay}</span>
                            </p>
                            <p className="text-[11px] text-[#8A8285] tabular-nums pl-3">
                              {entry.discordMessageId ? 'Posted to #queue' : 'Not posted to #queue yet'}
                              <span aria-hidden="true"> · </span>
                              {formatRelativeTime(entry.createdAtMs)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 pl-8 sm:pl-0">
                          <select
                            aria-label={`Status for ${entry.task}`}
                            disabled={busy}
                            value={entry.status}
                            onChange={(e) =>
                              void handleOrderStatusChange(entry, e.target.value as OrderQueueStatus)
                            }
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg border focus:outline-none cursor-pointer disabled:opacity-50 ${
                              entry.status === 'done'
                                ? 'bg-[#F4F8F5] border-[#CBE0D0] text-[#1E4A28]'
                                : 'bg-[#FAF9F8] border-[#D8D2CE] text-[#1D1B1C]'
                            }`}
                          >
                            <option value="in_progress">In progress</option>
                            <option value="done">Done</option>
                          </select>

                          {!entry.discordMessageId && (
                            <button
                              type="button"
                              disabled={busy || !botConfigured}
                              onClick={() => void handlePostExistingOrder(entry)}
                              title="Post to #queue"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#1D1B1C] text-white rounded-lg hover:bg-[#332F31] disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Send className="w-3 h-3" aria-hidden="true" />
                              Post
                            </button>
                          )}

                          {busy && (
                            <RefreshCw className="w-3.5 h-3.5 text-[#8A8285] animate-spin shrink-0" aria-hidden="true" />
                          )}

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void onDeleteQueueEntry(entry.id)}
                            aria-label={`Remove ${entry.task} from queue`}
                            className="p-2 text-[#7B7477] hover:text-[#B91C1C] rounded-lg hover:bg-[#FDF4F4] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Queued Vouches Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-[#EAE6E3] rounded-lg">
                <button
                  type="button"
                  onClick={() => setTargetChannel('queue')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    targetChannel === 'queue' ? 'bg-white text-[#1D1B1C] shadow-sm' : 'text-[#565053]'
                  }`}
                >
                  #queue
                </button>
                <button
                  type="button"
                  onClick={() => setTargetChannel('vouch')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    targetChannel === 'vouch' ? 'bg-white text-[#1D1B1C] shadow-sm' : 'text-[#565053]'
                  }`}
                >
                  #vouches
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm((s) => !s)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium bg-white border border-[#E2DEDB] text-[#1D1B1C] rounded-lg hover:bg-[#F4F2F0] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Add Vouch
                </button>
                <button
                  type="button"
                  disabled={queueItems.length === 0 || isSendingAll}
                  onClick={() => void handleSendAll()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#1D1B1C] text-white rounded-lg hover:bg-[#332F31] disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  {progressText || `Send All (${queueItems.length})`}
                </button>
              </div>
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

            {/* Quick add inline form */}
            {showAddForm && (
              <form
                onSubmit={handleQuickAdd}
                className="bg-white border border-[#E8E5E3] rounded-2xl p-6 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-[#1D1B1C]">Queue a new vouch</h2>
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    aria-label="Close form"
                    className="p-1 text-[#6B6568] hover:text-[#1D1B1C] cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <label className="space-y-1.5 block">
                    <span className="text-xs font-medium text-[#4C474A]">Customer handle</span>
                    <input
                      type="text"
                      maxLength={100}
                      value={recipientHandle}
                      onChange={(e) => setRecipientHandle(e.target.value)}
                      placeholder="@mimi.lace"
                      required
                      className="w-full px-3 py-2 text-sm bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
                    />
                  </label>
                  <label className="space-y-1.5 block">
                    <span className="text-xs font-medium text-[#4C474A]">Discord user ID (optional)</span>
                    <input
                      type="text"
                      maxLength={32}
                      value={recipientId}
                      onChange={(e) => setRecipientId(e.target.value.replace(/[^0-9]/g, ''))}
                      placeholder="109283746501928374"
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
                    />
                  </label>
                  <label className="space-y-1.5 block">
                    <span className="text-xs font-medium text-[#4C474A]">Order #</span>
                    <input
                      type="text"
                      maxLength={32}
                      value={orderNumber}
                      onChange={(e) => setOrderNumber(e.target.value)}
                      placeholder="#8314"
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
                    />
                  </label>
                  <label className="space-y-1.5 block">
                    <span className="text-xs font-medium text-[#4C474A]">Order item</span>
                    <input
                      type="text"
                      maxLength={120}
                      value={orderItem}
                      onChange={(e) => setOrderItem(e.target.value)}
                      placeholder="dekors"
                      required
                      className="w-full px-3 py-2 text-sm bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="space-y-1.5 block">
                    <span className="text-xs font-medium text-[#4C474A]">Review reason</span>
                    <input
                      type="text"
                      maxLength={600}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="fast & reliable!"
                      required
                      className="w-full px-3 py-2 text-sm bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
                    />
                  </label>
                  <label className="space-y-1.5 block">
                    <span className="text-xs font-medium text-[#4C474A]">Proof image URL (optional)</span>
                    <input
                      type="url"
                      maxLength={512}
                      value={proofUrl}
                      onChange={(e) => setProofUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-3 py-2 text-xs font-mono bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRating(n)}
                        aria-label={`Set rating to ${n}`}
                        className="p-1 cursor-pointer"
                      >
                        <Heart
                          className={`w-4 h-4 ${
                            n <= rating ? 'fill-[#1D1B1C] text-[#1D1B1C]' : 'text-[#C6BFC2]'
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>

                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#1D1B1C] text-white rounded-lg hover:bg-[#332F31] cursor-pointer whitespace-nowrap"
                  >
                    Save to Queue
                  </button>
                </div>
              </form>
            )}

            {/* Queue list */}
            <div className="bg-white border border-[#E8E5E3] rounded-2xl overflow-hidden">
              {queueItems.length === 0 ? (
                <div className="p-12 text-center space-y-3">
                  <Clock className="w-6 h-6 text-[#9A9295] mx-auto" aria-hidden="true" />
                  <p className="font-display-serif text-2xl text-[#1D1B1C]">No queued vouches</p>
                  <p className="text-sm text-[#6B6568] max-w-md mx-auto">
                    Line up completed reviews here and send them all at once with clean spacing so Discord never rate-limits your embeds.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowAddForm(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#1D1B1C] text-white rounded-lg hover:bg-[#332F31] transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Queue First Vouch
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#F0EDEB]">
                  {queueItems.map((item, idx) => {
                    const busy = sendingId === item.id;
                    return (
                      <div
                        key={item.id}
                        className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAF9F8] transition-colors"
                      >
                        <div className="flex items-start gap-4 min-w-0">
                          <span className="font-mono text-xs text-[#8A8285] tabular-nums pt-0.5 shrink-0">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-sm font-semibold text-[#1D1B1C] truncate">
                              {item.recipientHandle}
                              {item.orderNumber && (
                                <span className="ml-2 font-mono text-xs font-normal text-[#6B6568] tabular-nums">
                                  {item.orderNumber}
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-[#4C474A] italic truncate">
                              {config.orderLabel} {item.orderItem} · {item.reason}
                            </p>
                            <p className="text-[11px] text-[#8A8285] tabular-nums">
                              {item.channelName || config.channelName || '#vouches'} · {item.imageUrls.length} {item.imageUrls.length === 1 ? 'proof' : 'proofs'} · queued {formatRelativeTime(item.createdAtMs)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 pl-8 sm:pl-0">
                          <button
                            type="button"
                            onClick={() => setPreviewItem(item)}
                            aria-label={`Preview ${item.recipientHandle}`}
                            className="p-2 text-[#565053] hover:text-[#1D1B1C] rounded-lg hover:bg-[#EFECE9] transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={isSendingAll || busy}
                            onClick={() => void handleSendOne(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1D1B1C] text-white rounded-lg hover:bg-[#332F31] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Send className="w-3 h-3" aria-hidden="true" />
                            {busy ? 'Sending...' : 'Send Now'}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void onDeleteVouch(item.id)}
                            aria-label={`Remove ${item.recipientHandle} from queue`}
                            className="p-2 text-[#7B7477] hover:text-[#B91C1C] rounded-lg hover:bg-[#FDF4F4] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Preview Modal */}
        {previewItem && (
          <div
            className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
            onClick={() => setPreviewItem(null)}
          >
            <div
              className="bg-white rounded-2xl border border-[#E5E2E0] max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 studio-scroll"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display-serif text-2xl font-semibold text-[#1D1B1C]">
                  Queued embed preview
                </h2>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  aria-label="Close preview"
                  className="p-1.5 text-[#6B6568] hover:text-[#1D1B1C] cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <DiscordEmbedPreview
                config={{
                  ...config,
                  channelName: previewItem.channelName || config.channelName,
                  laceStyle: previewItem.laceStyle,
                }}
                recipientHandle={previewItem.recipientHandle}
                recipientId={previewItem.recipientId}
                orderItem={previewItem.orderItem}
                reason={previewItem.reason}
                imageUrls={previewItem.imageUrls}
                compact
              />
            </div>
          </div>
        )}
      </div>

      {/* Blurred password lock overlay */}
      {isLocked && (
        <div className="absolute inset-0 z-20 flex items-center justify-center p-4">
          <form
            onSubmit={handleUnlockSubmit}
            className="w-full max-w-sm bg-white border border-[#E5E2E0] rounded-2xl p-6 sm:p-7 shadow-[0_18px_48px_rgba(29,27,28,0.12)] space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-[#1D1B1C] shrink-0" aria-hidden="true" />
              <h2 className="font-display-serif text-2xl font-semibold text-[#1D1B1C]">
                {gateLoading
                  ? 'Queue'
                  : gateConfigured
                    ? 'What is password?'
                    : 'Set queue password'}
              </h2>
            </div>

            {!gateLoading && (
              <>
                <input
                  type="password"
                  autoFocus
                  autoComplete="off"
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (gateError) setGateError(null);
                  }}
                  aria-label="Password"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F8] border border-[#DDD8D5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D1B1C]/15 focus:border-[#1D1B1C]"
                />

                {gateError && (
                  <p role="alert" className="text-xs text-[#842029]">
                    {gateError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={gateSubmitting}
                  className="w-full py-2.5 text-sm font-medium bg-[#1D1B1C] text-white rounded-lg hover:bg-[#332F31] disabled:opacity-55 transition-colors cursor-pointer"
                >
                  {gateSubmitting
                    ? 'Checking...'
                    : gateConfigured
                      ? 'Unlock'
                      : 'Save Password'}
                </button>
              </>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
