import React from 'react';
import { ArrowRight, Send, Sparkles } from 'lucide-react';
import { ASSET_LACE_BLACK_BOW, formatRelativeTime } from '../lib/defaults';
import type { BotConfig, NavTab, VouchLog } from '../types';
import { DiscordEmbedPreview } from './DiscordEmbedPreview';

interface OverviewViewProps {
  config: BotConfig;
  vouches: VouchLog[];
  isSignedIn: boolean;
  onNavigate: (tab: NavTab) => void;
  onSignIn: () => void;
}

export function OverviewView({
  config,
  vouches,
  isSignedIn,
  onNavigate,
  onSignIn,
}: OverviewViewProps) {
  const sentCount = vouches.filter((v) => v.status === 'sent').length;
  const proofCount = vouches.reduce((sum, v) => sum + v.imageUrls.length, 0);
  const latestVouch = vouches[0];

  return (
    <div className="space-y-8">
      {/* Main 2-column balanced split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-stretch">
        {/* Left editorial column */}
        <div className="xl:col-span-6 flex flex-col justify-between bg-white border border-[#E8E5E3] rounded-2xl p-6 sm:p-8">
          <div className="space-y-5">
            <p className="text-xs text-[#6B6568] tracking-wide">
              Pure #ffffff embeds · Lace divider studio
            </p>
            <h1 className="font-display-serif text-4xl sm:text-[46px] font-semibold text-[#1D1B1C] leading-[1.06] tracking-tight [text-wrap:balance]">
              Soft, cutesy vouches for your Discord shop.
            </h1>
            <p className="text-[15px] text-[#565053] leading-relaxed max-w-lg">
              Customize your exact Unicode header template, attach proof screenshots, send pure white{' '}
              <span className="font-mono text-[13px] text-[#1D1B1C]">#ffffff</span> embeds straight into your channel, and keep every review logged.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('send')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#1D1B1C] text-white rounded-lg hover:bg-[#332F31] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                Post a Vouch
              </button>
              <button
                type="button"
                onClick={() => onNavigate('designer')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#F4F2F0] text-[#1D1B1C] rounded-lg hover:bg-[#EAE6E3] transition-colors cursor-pointer whitespace-nowrap"
              >
                Customize Embed
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              {!isSignedIn && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="text-sm font-medium text-[#565053] hover:text-[#1D1B1C] underline underline-offset-4 px-2 py-2 cursor-pointer whitespace-nowrap"
                >
                  Sign in with Discord
                </button>
              )}
            </div>
          </div>

          <div className="pt-8 mt-8 border-t border-[#ECE9E7] flex flex-col gap-3">
            <img
              src={ASSET_LACE_BLACK_BOW}
              alt="Scalloped white lace trim with bow"
              referrerPolicy="no-referrer"
              className="w-full max-w-[360px] h-auto object-contain opacity-90"
            />
            <p className="text-xs text-[#6B6568]">
              Channel target: <span className="font-mono text-[#1D1B1C]">{config.channelName || '#vouches'}</span>
              <span aria-hidden="true"> · </span>
              {config.webhookUrl ? 'Webhook ready' : 'Add webhook in Send Vouch'}
            </p>
          </div>
        </div>

        {/* Right live embed preview */}
        <div className="xl:col-span-6 flex flex-col justify-center">
          <DiscordEmbedPreview
            config={config}
            recipientHandle={latestVouch?.recipientHandle || '@aฅ^..^₎.♡'}
            orderItem={latestVouch?.orderItem || 'dekors'}
            reason={latestVouch?.reason || 'fast & reliable!'}
            imageUrls={latestVouch?.imageUrls || []}
            timestampLabel={latestVouch ? formatRelativeTime(latestVouch.createdAtMs) : '12/13/2026 7:19 PM'}
          />
        </div>
      </div>

      {/* Full-width 4-column summary strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-b border-[#E5E2E0] py-6 gap-y-6 gap-x-8">
        <div>
          <p className="text-xs text-[#6B6568]">Logged vouches</p>
          <p className="mt-1 font-display-serif text-3xl font-semibold text-[#1D1B1C] tabular-nums">
            {vouches.length}
          </p>
          <p className="mt-0.5 text-xs text-[#6B6568]">
            {isSignedIn ? 'Synced with Discord' : 'Sample preview'}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#6B6568]">Sent to channel</p>
          <p className="mt-1 font-display-serif text-3xl font-semibold text-[#1D1B1C] tabular-nums">
            {sentCount}
          </p>
          <p className="mt-0.5 text-xs text-[#6B6568]">
            Delivered via webhook
          </p>
        </div>
        <div>
          <p className="text-xs text-[#6B6568]">Proof images</p>
          <p className="mt-1 font-display-serif text-3xl font-semibold text-[#1D1B1C] tabular-nums">
            {proofCount}
          </p>
          <p className="mt-0.5 text-xs text-[#6B6568]">
            Up to 4 per review
          </p>
        </div>
        <div>
          <p className="text-xs text-[#6B6568]">Embed color</p>
          <div className="mt-1 flex items-center gap-2.5">
            <span
              className="w-5 h-5 rounded-full bg-white border border-[#D4CFCB] shrink-0"
              aria-hidden="true"
            />
            <span className="font-mono text-xl font-medium text-[#1D1B1C] tabular-nums">
              #ffffff
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#6B6568]">
            Locked pure white
          </p>
        </div>
      </div>

      {/* Recent Vouch Activity */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display-serif text-2xl font-semibold text-[#1D1B1C]">
            Recent vouches
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('logs')}
            className="text-sm font-medium text-[#565053] hover:text-[#1D1B1C] underline underline-offset-4 cursor-pointer whitespace-nowrap"
          >
            View all logs
          </button>
        </div>

        <div className="bg-white border border-[#E8E5E3] rounded-2xl overflow-hidden">
          {vouches.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <Sparkles className="w-5 h-5 text-[#9A9295] mx-auto" aria-hidden="true" />
              <p className="text-sm text-[#565053]">No vouches logged yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('send')}
                className="px-4 py-2 text-sm font-medium bg-[#1D1B1C] text-white rounded-lg hover:bg-[#332F31] transition-colors cursor-pointer"
              >
                Log First Vouch
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#ECE9E7] text-xs font-medium text-[#6B6568]">
                    <th className="py-3 px-5">Order</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Item</th>
                    <th className="py-3 px-4">Review</th>
                    <th className="py-3 px-4">Proofs</th>
                    <th className="py-3 px-4">Channel</th>
                    <th className="py-3 px-5 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EDEB] text-sm">
                  {vouches.slice(0, 5).map((v) => (
                    <tr
                      key={v.id}
                      className="hover:bg-[#FAF9F8] transition-colors"
                    >
                      <td className="py-3 px-5 font-mono text-xs text-[#6B6568] tabular-nums whitespace-nowrap">
                        {v.orderNumber || '—'}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#1D1B1C] whitespace-nowrap">
                        {v.recipientHandle}
                      </td>
                      <td className="py-3 px-4 text-[#4C474A] whitespace-nowrap">
                        {v.orderItem}
                      </td>
                      <td className="py-3 px-4 text-[#4C474A] max-w-[260px] truncate italic">
                        {v.reason}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#6B6568] tabular-nums whitespace-nowrap">
                        {v.imageUrls.length} {v.imageUrls.length === 1 ? 'img' : 'imgs'}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#6B6568] whitespace-nowrap">
                        {v.channelName}
                      </td>
                      <td className="py-3 px-5 text-right text-xs text-[#6B6568] tabular-nums whitespace-nowrap">
                        {formatRelativeTime(v.createdAtMs)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
