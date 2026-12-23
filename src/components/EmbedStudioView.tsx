import React, { useState } from 'react';
import { Bookmark, Check, RotateCcw, Trash2 } from 'lucide-react';
import {
  ASSET_PROOF_BANNER,
  ASSET_REFERENCE_SHOT,
  BUILT_IN_PRESETS,
  LACE_OPTIONS,
  USER_DEFAULT_HEART,
  USER_EXACT_HEADER,
  USER_EXACT_MENTION,
} from '../lib/defaults';
import type { BotConfig, EmbedTemplate, LaceStyle } from '../types';
import { DiscordEmbedPreview } from './DiscordEmbedPreview';

interface EmbedStudioViewProps {
  config: BotConfig;
  savedTemplates: EmbedTemplate[];
  isSignedIn: boolean;
  isSaving: boolean;
  onChangeConfig: (next: BotConfig) => void;
  onSaveConfig: () => Promise<void>;
  onSavePreset: (name: string) => Promise<void>;
  onDeletePreset: (id: string) => Promise<void>;
}

export function EmbedStudioView({
  config,
  savedTemplates,
  isSignedIn,
  isSaving,
  onChangeConfig,
  onSaveConfig,
  onSavePreset,
  onDeletePreset,
}: EmbedStudioViewProps) {
  const [presetName, setPresetName] = useState('');
  const [compareRef, setCompareRef] = useState(false);
  const [previewOrder, setPreviewOrder] = useState('dekors');
  const [previewReason, setPreviewReason] = useState('fast & reliable!');
  const [previewUser, setPreviewUser] = useState('@aฅ^..^₎.♡');
  const [justSaved, setJustSaved] = useState(false);

  const handleSaveClick = async () => {
    await onSaveConfig();
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1800);
  };

  const handleApplyPreset = (preset: {
    headerTemplate: string;
    mentionTemplate: string;
    orderLabel: string;
    reasonPrefix: string;
    laceStyle: LaceStyle;
    customHeartEmoji: string;
    thumbnailUrl: string;
    showTopBow: boolean;
  }) => {
    onChangeConfig({
      ...config,
      embedHex: '#ffffff',
      headerTemplate: preset.headerTemplate,
      mentionTemplate: preset.mentionTemplate,
      orderLabel: preset.orderLabel,
      reasonPrefix: preset.reasonPrefix,
      laceStyle: preset.laceStyle,
      customHeartEmoji: preset.customHeartEmoji,
      thumbnailUrl: preset.thumbnailUrl,
      showTopBow: preset.showTopBow,
    });
  };

  const handleResetToExact = () => {
    onChangeConfig({
      ...config,
      embedHex: '#ffffff',
      headerTemplate: USER_EXACT_HEADER,
      mentionTemplate: USER_EXACT_MENTION,
      customHeartEmoji: USER_DEFAULT_HEART,
      orderLabel: 'order:',
      reasonPrefix: '⋯  ༷',
      laceStyle: 'black-bow',
      showTopBow: true,
      showFooterHeart: true,
      thumbnailUrl: '',
    });
  };

  const insertToken = (field: 'headerTemplate' | 'mentionTemplate', token: string) => {
    onChangeConfig({
      ...config,
      [field]: `${config[field]} ${token}`,
    });
  };

  return (
    <div className="space-y-8">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display-serif text-3xl sm:text-4xl font-semibold text-[#1D1B1C] tracking-tight">
            Embed studio
          </h1>
          <p className="text-sm text-[#6B6568] mt-1">
            Configure your exact coquette template, scalloped lace divider, and pure #ffffff embed layout.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleResetToExact}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium bg-white border border-[#E2DEDB] text-[#1D1B1C] rounded-lg hover:bg-[#F4F2F0] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset Template
          </button>
          <button
            type="button"
            onClick={handleSaveClick}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#1D1B1C] text-white rounded-lg hover:bg-[#332F31] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            {justSaved ? (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                Saved
              </>
            ) : isSaving ? (
              'Saving...'
            ) : isSignedIn ? (
              'Save Config'
            ) : (
              'Apply Locally'
            )}
          </button>
        </div>
      </div>

      {/* Main split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Controls Column */}
        <div className="xl:col-span-6 space-y-6 bg-white border border-[#E8E5E3] rounded-2xl p-6">
          {/* Locked Pure White Hex */}
          <div className="flex items-center justify-between gap-4 pb-5 border-b border-[#EFECE9]">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-lg bg-white border border-[#D4CFCB] shrink-0"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-[#1D1B1C]">
                  Embed Hex Color
                </p>
                <p className="text-xs text-[#6B6568]">
                  Locked to cute pure white embeds only
                </p>
              </div>
            </div>
            <span className="font-mono text-sm font-medium text-[#1D1B1C] tabular-nums">
              #ffffff
            </span>
          </div>

          {/* Bot identity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#4C474A]">Bot display name</span>
              <input
                type="text"
                maxLength={64}
                value={config.botName}
                onChange={(e) => onChangeConfig({ ...config, botName: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D1B1C]/15 focus:border-[#1D1B1C]"
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#4C474A]">Custom heart emoji</span>
              <input
                type="text"
                maxLength={120}
                value={config.customHeartEmoji}
                onChange={(e) => onChangeConfig({ ...config, customHeartEmoji: e.target.value })}
                placeholder="<:hrt:1505693474425540718>"
                className="w-full px-3 py-2 text-xs font-mono bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D1B1C]/15 focus:border-[#1D1B1C]"
              />
            </label>
          </div>

          {/* Header text template */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#4C474A]">Header text template</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => insertToken('headerTemplate', '{heart}')}
                  className="text-[11px] font-mono text-[#565053] hover:text-[#1D1B1C] underline underline-offset-2 cursor-pointer"
                >
                  +{'{heart}'}
                </button>
              </div>
            </div>
            <textarea
              rows={2}
              maxLength={1000}
              value={config.headerTemplate}
              onChange={(e) => onChangeConfig({ ...config, headerTemplate: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D1B1C]/15 focus:border-[#1D1B1C] resize-y"
            />
          </div>

          {/* Mention quote template */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#4C474A]">Mention quote line</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => insertToken('mentionTemplate', '{user}')}
                  className="text-[11px] font-mono text-[#565053] hover:text-[#1D1B1C] underline underline-offset-2 cursor-pointer"
                >
                  +{'{user}'}
                </button>
                <button
                  type="button"
                  onClick={() => insertToken('mentionTemplate', '{heart}')}
                  className="text-[11px] font-mono text-[#565053] hover:text-[#1D1B1C] underline underline-offset-2 cursor-pointer"
                >
                  +{'{heart}'}
                </button>
              </div>
            </div>
            <textarea
              rows={2}
              maxLength={500}
              value={config.mentionTemplate}
              onChange={(e) => onChangeConfig({ ...config, mentionTemplate: e.target.value })}
              className="w-full px-3 py-2 text-xs font-mono bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D1B1C]/15 focus:border-[#1D1B1C] resize-y"
            />
          </div>

          {/* Order label & reason prefix */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#4C474A]">Order label</span>
              <input
                type="text"
                maxLength={64}
                value={config.orderLabel}
                onChange={(e) => onChangeConfig({ ...config, orderLabel: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D1B1C]/15 focus:border-[#1D1B1C]"
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#4C474A]">Reason prefix</span>
              <input
                type="text"
                maxLength={64}
                value={config.reasonPrefix}
                onChange={(e) => onChangeConfig({ ...config, reasonPrefix: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D1B1C]/15 focus:border-[#1D1B1C]"
              />
            </label>
          </div>

          {/* Lace divider picker */}
          <div className="space-y-2.5 pt-2">
            <span className="text-xs font-medium text-[#4C474A]">Scalloped lace divider</span>
            <div className="space-y-2">
              {LACE_OPTIONS.map((opt) => {
                const active = config.laceStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeConfig({ ...config, laceStyle: opt.id })}
                    className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#1D1B1C] bg-[#FAF9F8]'
                        : 'border-[#E8E5E3] bg-white hover:bg-[#FAF9F8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-sm font-medium text-[#1D1B1C]">{opt.label}</span>
                      {active && (
                        <Check className="w-4 h-4 text-[#1D1B1C] shrink-0" aria-hidden="true" />
                      )}
                    </div>
                    {opt.imageUrl ? (
                      <div className="bg-[#2B2D31] rounded-md px-3 py-2">
                        <img
                          src={opt.imageUrl}
                          alt={opt.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-auto max-h-10 object-contain"
                        />
                      </div>
                    ) : (
                      <p className="text-xs text-[#6B6568]">{opt.subtitle}</p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Thumbnail: vouched user's profile picture (default) or custom URL override */}
          <div className="space-y-3 pt-2 border-t border-[#EFECE9]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#4C474A]">Right thumbnail</span>
              <button
                type="button"
                onClick={() => onChangeConfig({ ...config, thumbnailUrl: '' })}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  !config.thumbnailUrl
                    ? 'bg-[#1D1B1C] text-white border-[#1D1B1C]'
                    : 'bg-white text-[#4C474A] border-[#E2DEDB] hover:bg-[#F4F2F0]'
                }`}
              >
                User&apos;s profile (auto)
              </button>
            </div>
            <label className="space-y-1.5 block">
              <input
                type="url"
                maxLength={512}
                value={config.thumbnailUrl}
                onChange={(e) => onChangeConfig({ ...config, thumbnailUrl: e.target.value })}
                placeholder="Auto: uses vouched user's Discord avatar (or paste custom https:// URL)"
                className="w-full px-3 py-2 text-xs font-mono bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D1B1C]/15 focus:border-[#1D1B1C]"
              />
              <span className="block text-[11px] text-[#6B6568]">
                Leave blank to automatically show the vouched user&apos;s Discord profile picture on every vouch.
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-6 pt-2">
              <label className="inline-flex items-center gap-2 text-sm text-[#1D1B1C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showTopBow}
                  onChange={(e) => onChangeConfig({ ...config, showTopBow: e.target.checked })}
                  className="accent-[#1D1B1C] w-4 h-4 rounded"
                />
                Top ribbon bow
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-[#1D1B1C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showFooterHeart}
                  onChange={(e) => onChangeConfig({ ...config, showFooterHeart: e.target.checked })}
                  className="accent-[#1D1B1C] w-4 h-4 rounded"
                />
                Heart above embed
              </label>
            </div>

            <label className="space-y-1.5 block pt-1">
              <span className="text-xs font-medium text-[#4C474A]">Optional footer text</span>
              <input
                type="text"
                maxLength={120}
                value={config.footerText}
                onChange={(e) => onChangeConfig({ ...config, footerText: e.target.value })}
                placeholder="thank you for trusting our shop"
                className="w-full px-3 py-2 text-sm bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D1B1C]/15 focus:border-[#1D1B1C]"
              />
            </label>
          </div>
        </div>

        {/* Live Preview Column */}
        <div className="xl:col-span-6 space-y-5 xl:sticky xl:top-8">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display-serif text-2xl font-semibold text-[#1D1B1C]">
              Live preview
            </h2>
            <div className="flex items-center gap-1 p-1 bg-[#EAE6E3] rounded-lg">
              <button
                type="button"
                onClick={() => setCompareRef(false)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  !compareRef ? 'bg-white text-[#1D1B1C] shadow-sm' : 'text-[#565053]'
                }`}
              >
                Live Embed
              </button>
              <button
                type="button"
                onClick={() => setCompareRef(true)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  compareRef ? 'bg-white text-[#1D1B1C] shadow-sm' : 'text-[#565053]'
                }`}
              >
                Your Reference
              </button>
            </div>
          </div>

          {compareRef ? (
            <div className="rounded-xl overflow-hidden border border-[#E2DEDB] bg-[#1E1F22] p-4 flex justify-center">
              <img
                src={ASSET_REFERENCE_SHOT}
                alt="Your uploaded reference Discord vouch screenshot"
                referrerPolicy="no-referrer"
                className="max-h-[520px] w-auto rounded-lg object-contain"
              />
            </div>
          ) : (
            <DiscordEmbedPreview
              config={config}
              recipientHandle={previewUser}
              orderItem={previewOrder}
              reason={previewReason}
              imageUrls={[ASSET_PROOF_BANNER]}
            />
          )}

          {/* Quick sample text controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={previewUser}
              onChange={(e) => setPreviewUser(e.target.value)}
              placeholder="@user"
              aria-label="Preview recipient handle"
              className="px-3 py-2 text-xs bg-white border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
            />
            <input
              type="text"
              value={previewOrder}
              onChange={(e) => setPreviewOrder(e.target.value)}
              placeholder="dekors"
              aria-label="Preview order item"
              className="px-3 py-2 text-xs bg-white border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
            />
            <input
              type="text"
              value={previewReason}
              onChange={(e) => setPreviewReason(e.target.value)}
              placeholder="fast & reliable!"
              aria-label="Preview review reason"
              className="px-3 py-2 text-xs bg-white border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
            />
          </div>

          {/* Preset library */}
          <div className="bg-white border border-[#E8E5E3] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-[#1D1B1C]">Saved presets</h3>
              <span className="text-xs text-[#6B6568] tabular-nums">
                {BUILT_IN_PRESETS.length + savedTemplates.length} templates
              </span>
            </div>

            <div className="space-y-2">
              {BUILT_IN_PRESETS.map((preset) => (
                <div
                  key={preset.id}
                  className="flex items-center justify-between gap-3 py-2 border-b border-[#F2EFED] last:border-b-0"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#1D1B1C] truncate">{preset.name}</p>
                    <p className="text-xs text-[#6B6568]">
                      Built-in · {preset.laceStyle === 'black-bow' ? 'Black bow lace' : preset.laceStyle === 'white-bow' ? 'Ivory bow lace' : 'Plain white'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    className="px-3 py-1.5 text-xs font-medium bg-[#F4F2F0] text-[#1D1B1C] rounded-md hover:bg-[#EAE6E3] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Load
                  </button>
                </div>
              ))}

              {savedTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex items-center justify-between gap-3 py-2 border-b border-[#F2EFED] last:border-b-0"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#1D1B1C] truncate">{tpl.name}</p>
                    <p className="text-xs text-[#6B6568]">Saved preset</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleApplyPreset(tpl)}
                      className="px-3 py-1.5 text-xs font-medium bg-[#F4F2F0] text-[#1D1B1C] rounded-md hover:bg-[#EAE6E3] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Load
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePreset(tpl.id)}
                      aria-label={`Delete ${tpl.name}`}
                      className="p-1.5 text-[#7B7477] hover:text-[#B91C1C] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-[#EFECE9]">
              <input
                type="text"
                maxLength={80}
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="Save current layout as..."
                className="flex-1 min-w-0 px-3 py-2 text-sm bg-[#FAF9F8] border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
              />
              <button
                type="button"
                disabled={!presetName.trim() || !isSignedIn}
                onClick={async () => {
                  if (!presetName.trim()) return;
                  await onSavePreset(presetName.trim());
                  setPresetName('');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium bg-[#1D1B1C] text-white rounded-lg hover:bg-[#332F31] disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                Save Preset
              </button>
            </div>
            {!isSignedIn && (
              <p className="text-xs text-[#6B6568]">Sign in with Discord to save custom presets to your library.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
