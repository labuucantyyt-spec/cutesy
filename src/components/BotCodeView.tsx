import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, ExternalLink } from 'lucide-react';
import {
  generateBotEnvExample,
  generateDiscohookConfig,
  generateDiscordJsBotCode,
  generateEmbedJsonPayload,
} from '../lib/codeGenerator';
import { ASSET_LACE_BLACK_BOW, ASSET_LACE_WHITE_BOW, BOT_INVITE_URL } from '../lib/defaults';
import type { BotConfig } from '../types';

interface BotCodeViewProps {
  config: BotConfig;
}

type CodeTab = 'discordjs' | 'env' | 'json' | 'discohook';

export function BotCodeView({ config }: BotCodeViewProps) {
  const [tab, setTab] = useState<CodeTab>('discordjs');
  const [copied, setCopied] = useState(false);

  const codeOptions = useMemo(
    () => ({
      sampleOrder: 'dekors',
      sampleReason: 'fast & reliable!',
      sampleUserId: '123456789012345678',
      sampleProofUrl: '',
    }),
    []
  );

  const codeOutput = useMemo(() => {
    if (tab === 'env') return generateBotEnvExample(config);
    if (tab === 'json') return generateEmbedJsonPayload(config, codeOptions);
    if (tab === 'discohook') return generateDiscohookConfig(config, codeOptions);
    return generateDiscordJsBotCode(config, codeOptions);
  }, [tab, config, codeOptions]);

  const filename =
    tab === 'discordjs'
      ? 'vouch-bot.mjs'
      : tab === 'env'
        ? '.env.example'
        : tab === 'json'
          ? 'vouch-embed.json'
          : 'discohook-backup.json';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeOutput);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([codeOutput], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display-serif text-3xl sm:text-4xl font-semibold text-[#1D1B1C] tracking-tight">
            Bot configuration code
          </h1>
          <p className="text-sm text-[#6B6568] mt-1">
            Live-synced with your pure <span className="font-mono text-[#1D1B1C]">#ffffff</span> template, heart emoji, channel ID, and lace divider.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#1D1B1C] text-white rounded-lg hover:bg-[#332F31] transition-colors cursor-pointer whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" aria-hidden="true" />
                Copy Code
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium bg-white border border-[#E2DEDB] text-[#1D1B1C] rounded-lg hover:bg-[#F4F2F0] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            {filename}
          </button>
        </div>
      </div>

      {/* Format Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#EAE6E3] rounded-lg w-fit">
        {(
          [
            { id: 'discordjs', label: 'discord.js v14 Bot' },
            { id: 'env', label: '.env.example' },
            { id: 'json', label: 'Webhook JSON' },
            { id: 'discohook', label: 'Discohook Backup' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tab === item.id ? 'bg-white text-[#1D1B1C] shadow-sm' : 'text-[#565053]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Code viewport */}
      <div className="rounded-2xl bg-[#1A1A1C] border border-[#2D2C2F] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 bg-[#222225] border-b border-[#2F2E32] text-xs font-mono text-[#A8A3A6]">
          <span>{filename}</span>
          <span className="tabular-nums">color: #ffffff (16777215)</span>
        </div>
        <pre className="p-5 overflow-x-auto text-[12.5px] leading-relaxed font-mono text-[#ECEAE8] max-h-[540px] studio-scroll">
          <code>{codeOutput}</code>
        </pre>
      </div>

      {/* Compact setup guide + downloadable lace assets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E8E5E3] rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-[#1D1B1C]">Quick bot setup</h2>
          <ol className="space-y-2 text-sm text-[#4C474A] list-decimal list-inside leading-relaxed">
            <li>
              Run <span className="font-mono text-xs bg-[#F4F2F0] px-1.5 py-0.5 rounded">npm install discord.js dotenv</span> in your bot folder.
            </li>
            <li>
              Add <span className="font-mono text-xs bg-[#F4F2F0] px-1.5 py-0.5 rounded">DISCORD_TOKEN=your_bot_token</span> to a <span className="font-mono text-xs">.env</span> file.
            </li>
            <li>
              Download your chosen lace PNG below into <span className="font-mono text-xs bg-[#F4F2F0] px-1.5 py-0.5 rounded">./assets/</span> and run <span className="font-mono text-xs bg-[#F4F2F0] px-1.5 py-0.5 rounded">node vouch-bot.mjs</span>.
            </li>
          </ol>
          <div className="pt-2">
            <a
              href={BOT_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#5865F2] text-white rounded-lg hover:bg-[#4752C4] transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              Invite Bot on Discord
            </a>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E8E5E3] rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-[#1D1B1C]">Lace divider assets</h2>
          <div className="space-y-3">
            <a
              href={ASSET_LACE_BLACK_BOW}
              download="lace_black_bow.png"
              className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-[#2B2D31] hover:bg-[#35373C] transition-colors"
            >
              <img
                src={ASSET_LACE_BLACK_BOW}
                alt="Black bow lace divider"
                referrerPolicy="no-referrer"
                className="h-7 w-auto object-contain"
              />
              <span className="text-xs font-mono text-white shrink-0">lace_black_bow.png</span>
            </a>
            <a
              href={ASSET_LACE_WHITE_BOW}
              download="lace_white_bow.png"
              className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-[#2B2D31] hover:bg-[#35373C] transition-colors"
            >
              <img
                src={ASSET_LACE_WHITE_BOW}
                alt="Ivory bow lace divider"
                referrerPolicy="no-referrer"
                className="h-7 w-auto object-contain"
              />
              <span className="text-xs font-mono text-white shrink-0">lace_white_bow.png</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
