import React from 'react';
import { Heart } from 'lucide-react';
import {
  ASSET_BOT_AVATAR,
  getLaceImage,
} from '../lib/defaults';
import type { BotConfig } from '../types';

interface DiscordEmbedPreviewProps {
  config: BotConfig;
  recipientHandle?: string;
  recipientId?: string;
  userAvatarUrl?: string;
  orderItem?: string;
  reason?: string;
  imageUrls?: string[];
  timestampLabel?: string;
  showComparisonToggle?: boolean;
  comparingRef?: boolean;
  onToggleCompare?: () => void;
  compact?: boolean;
}

function renderFormattedText(line: string, heartToken: string, mentionLabel: string) {
  const parts = line.split(/(\{heart\}|\{user\}|<:[a-zA-Z0-9_]+:\d+>)/g);
  return parts.map((part, idx) => {
    if (part === '{heart}' || (heartToken && part === heartToken) || /^<:[a-zA-Z0-9_]+:\d+>$/.test(part)) {
      return (
        <span
          key={idx}
          className="inline-flex items-center align-middle mx-0.5 text-white"
          title={heartToken || part}
        >
          <Heart className="w-3.5 h-3.5 fill-white text-white inline-block" aria-hidden="true" />
        </span>
      );
    }
    if (part === '{user}') {
      return (
        <span
          key={idx}
          className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#5865F2]/30 text-[#C9CDFB] font-medium text-[13px] tracking-tight"
        >
          {mentionLabel}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function WhiteBowSvg() {
  return (
    <svg
      viewBox="0 0 180 42"
      className="w-28 h-7 mx-auto drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
      aria-hidden="true"
    >
      <path
        d="M84 18 C64 4, 34 6, 36 20 C38 30, 68 26, 84 20 Z"
        fill="#FFFFFF"
        stroke="#E4E0DE"
        strokeWidth="1.2"
      />
      <path
        d="M96 18 C116 4, 146 6, 144 20 C142 30, 112 26, 96 20 Z"
        fill="#FFFFFF"
        stroke="#E4E0DE"
        strokeWidth="1.2"
      />
      <path
        d="M83 22 C66 28, 44 33, 28 36 L34 29 L24 27 C42 23, 66 20, 83 18 Z"
        fill="#F8F7F7"
        stroke="#E4E0DE"
        strokeWidth="1"
      />
      <path
        d="M97 22 C114 28, 136 33, 152 36 L146 29 L156 27 C138 23, 114 20, 97 18 Z"
        fill="#F8F7F7"
        stroke="#E4E0DE"
        strokeWidth="1"
      />
      <rect x="82" y="13" width="16" height="11" rx="4" fill="#FFFFFF" stroke="#DCD8D6" strokeWidth="1.2" />
    </svg>
  );
}

export function DiscordEmbedPreview({
  config,
  recipientHandle = '@aฅ^..^₎.♡',
  recipientId,
  userAvatarUrl,
  orderItem = 'dekors',
  reason = 'fast & reliable!',
  imageUrls = [],
  timestampLabel = 'Today at 7:19 PM',
  compact = false,
}: DiscordEmbedPreviewProps) {
  const laceSrc = getLaceImage(config.laceStyle);
  const avatarSrc = config.botAvatarUrl || ASSET_BOT_AVATAR;
  const thumbSrc = config.thumbnailUrl.trim() || userAvatarUrl?.trim() || '';
  const initialChar = (recipientHandle.replace(/^@/, '').trim()[0] || 'U').toUpperCase();
  const cleanMention = recipientHandle.startsWith('@')
    ? recipientHandle
    : recipientId
      ? `@${recipientHandle}`
      : `@${recipientHandle}`;

  const headerDisplay = config.headerTemplate.replace(/^_ _/, '').trim();
  const mentionDisplay = config.mentionTemplate
    .replace(/^>\s*-#\s*/, '')
    .replace(/_ _/g, '')
    .trim();

  const safeImages = imageUrls.filter(Boolean).slice(0, 4);

  return (
    <div className="rounded-xl bg-[#1E1F22] border border-[#2F3136] overflow-hidden text-[#DBDEE1] discord-embed-font">
      {/* Subtle Discord channel top strip */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-[#26282C] border-b border-[#32343A] text-xs text-[#949BA4]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-[#B5BAC1] truncate">
            {config.channelName || '#vouches'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-[#949BA4] tabular-nums whitespace-nowrap shrink-0">
            #ffffff
          </span>
        </div>
        <span className="text-[11px] text-[#949BA4] whitespace-nowrap shrink-0">
          Discord preview
        </span>
      </div>

      {/* Message Body */}
      <div className={compact ? 'p-4' : 'p-5 sm:p-6'}>
        <div className="flex items-start gap-3.5">
          {/* Bot Avatar */}
          <div className="w-10 h-10 rounded-full overflow-hidden bg-[#2B2D31] shrink-0">
            <img
              src={avatarSrc}
              alt={`${config.botName} avatar`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = ASSET_BOT_AVATAR;
              }}
            />
          </div>

          <div className="min-w-0 flex-1">
            {/* Bot name + APP tag + timestamp */}
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="text-[15px] font-medium text-[#F2F3F5] leading-none">
                {config.botName || 'maizo'}
              </span>
              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#5865F2] text-white text-[10px] font-semibold tracking-wide leading-none">
                APP
              </span>
              <span className="text-[11px] text-[#949BA4] tabular-nums leading-none">
                {timestampLabel}
              </span>
            </div>

            {/* Optional Top White Ribbon Bow */}
            {config.showTopBow && (
              <div className="mb-1.5 -ml-2 max-w-[360px]">
                <WhiteBowSvg />
              </div>
            )}

            {/* Header text line + right-side anime thumbnail */}
            <div className="flex items-start justify-between gap-3 max-w-[440px] mb-2">
              <div className="min-w-0 flex-1 space-y-2.5 pt-1">
                <p className="text-[14px] text-[#F2F3F5] leading-relaxed whitespace-pre-wrap break-words">
                  {renderFormattedText(headerDisplay, config.customHeartEmoji, cleanMention)}
                </p>

                {/* Quote mention line */}
                <div className="flex items-center gap-2 pl-2.5 border-l-2 border-[#4E5058]/70 text-[12.5px] text-[#B5BAC1] leading-snug">
                  <span className="whitespace-pre-wrap break-words">
                    {renderFormattedText(mentionDisplay, config.customHeartEmoji, cleanMention)}
                  </span>
                </div>

                {config.showFooterHeart && (
                  <div className="pl-14 pt-0.5">
                    <Heart className="w-3.5 h-3.5 fill-white text-white" aria-hidden="true" />
                  </div>
                )}
              </div>

              {/* Right-side thumbnail: vouched user's profile picture */}
              <div
                className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-lg overflow-hidden bg-[#2B2D31] border border-[#3E4147] shrink-0 mt-1 flex items-center justify-center"
                title={thumbSrc ? 'Vouched user profile picture' : 'User profile picture (auto on send)'}
              >
                {thumbSrc ? (
                  <img
                    src={thumbSrc}
                    alt={`${recipientHandle} profile`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-center px-1">
                    <span className="text-base font-semibold text-[#F2F3F5] leading-none">
                      {initialChar}
                    </span>
                    <span className="text-[9px] text-[#949BA4] mt-1 leading-tight">
                      user pfp
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Pure #FFFFFF Embed Card */}
            <div
              className="max-w-[440px] rounded-[4px] bg-[#2B2D31] overflow-hidden mt-2"
              style={{ boxShadow: 'inset 4px 0 0 0 #FFFFFF' }}
            >
              <div className="pl-5 pr-4 pt-3.5 pb-3 space-y-3">
                {/* Order + Reason Italicized Subtext */}
                <div className="space-y-1 text-center sm:text-left sm:pl-12">
                  <p className="text-[13px] italic text-[#B5BAC1] leading-snug break-words">
                    {config.orderLabel} {orderItem || 'dekors'}
                  </p>
                  <p className="text-[13px] italic text-[#D5D8DC] leading-snug break-words">
                    <span className="not-italic text-[#949BA4] mr-1">{config.reasonPrefix}</span>
                    {reason || 'fast & reliable!'}
                  </p>
                </div>

                {/* Proof Images Collage */}
                {safeImages.length > 0 && (
                  <div
                    className={`grid gap-1.5 rounded-lg overflow-hidden ${
                      safeImages.length === 1
                        ? 'grid-cols-1'
                        : safeImages.length === 2
                          ? 'grid-cols-2'
                          : safeImages.length === 3
                            ? 'grid-cols-2 grid-rows-2'
                            : 'grid-cols-2'
                    }`}
                  >
                    {safeImages.map((src, i) => (
                      <div
                        key={`${src}-${i}`}
                        className={`relative bg-[#202225] overflow-hidden rounded-md ${
                          safeImages.length === 1
                            ? 'aspect-[16/10]'
                            : safeImages.length === 3 && i === 0
                              ? 'row-span-2 min-h-[172px]'
                              : 'aspect-[4/3]'
                        }`}
                      >
                        <img
                          src={src}
                          alt={`Vouch proof ${i + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {/* Scalloped Lace Bow Divider */}
                {laceSrc && (
                  <div className="pt-1 pb-0.5 flex justify-center">
                    <img
                      src={laceSrc}
                      alt="Scalloped lace divider"
                      referrerPolicy="no-referrer"
                      className="w-full max-w-[390px] h-auto object-contain lace-preview-shadow"
                    />
                  </div>
                )}

                {config.footerText && (
                  <p className="text-[11px] text-[#949BA4] pt-0.5">
                    {config.footerText}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
