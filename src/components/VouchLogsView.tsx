import React, { useMemo, useState } from 'react';
import { Download, Heart, Search, Trash2, X } from 'lucide-react';
import { formatRelativeTime } from '../lib/defaults';
import type { BotConfig, VouchLog, VouchStatus } from '../types';
import { DiscordEmbedPreview } from './DiscordEmbedPreview';

interface VouchLogsViewProps {
  config: BotConfig;
  vouches: VouchLog[];
  isSignedIn: boolean;
  onDeleteVouch: (id: string) => Promise<void>;
  onGoToSend: () => void;
}

export function VouchLogsView({
  config,
  vouches,
  isSignedIn,
  onDeleteVouch,
  onGoToSend,
}: VouchLogsViewProps) {
  const [queryText, setQueryText] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | VouchStatus>('all');
  const [viewMode, setViewMode] = useState<'table' | 'gallery'>('table');
  const [selected, setSelected] = useState<VouchLog | null>(null);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return vouches.filter((v) => {
      if (statusFilter !== 'all' && v.status !== statusFilter) return false;
      if (!q) return true;
      return (
        v.recipientHandle.toLowerCase().includes(q) ||
        v.orderItem.toLowerCase().includes(q) ||
        v.orderNumber.toLowerCase().includes(q) ||
        v.reason.toLowerCase().includes(q) ||
        v.channelName.toLowerCase().includes(q)
      );
    });
  }, [vouches, queryText, statusFilter]);

  const handleExportCsv = () => {
    const header = ['Order', 'Customer', 'Item', 'Reason', 'Rating', 'Channel', 'Status', 'Images'];
    const escape = (s: string) => `"${String(s).replace(/"/g, '""')}"`;
    const rows = filtered.map((v) =>
      [
        escape(v.orderNumber),
        escape(v.recipientHandle),
        escape(v.orderItem),
        escape(v.reason),
        String(v.rating),
        escape(v.channelName),
        escape(v.status),
        escape(v.imageUrls.join(' | ')),
      ].join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'maizo-logs.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display-serif text-3xl sm:text-4xl font-semibold text-[#1D1B1C] tracking-tight">
            Vouch logs
          </h1>
          <p className="text-sm text-[#6B6568] mt-1">
            {filtered.length} {filtered.length === 1 ? 'record' : 'records'}
            <span aria-hidden="true"> · </span>
            {isSignedIn ? 'Synced privately to your Discord account' : 'Showing sample preview logs'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium bg-white border border-[#E2DEDB] text-[#1D1B1C] rounded-lg hover:bg-[#F4F2F0] disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download CSV
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#8A8285] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search handle, order #, item, or review..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E2DEDB] rounded-lg focus:outline-none focus:border-[#1D1B1C]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Status filter segmented control */}
          <div className="flex items-center gap-1 p-1 bg-[#EAE6E3] rounded-lg">
            {(['all', 'queued', 'sent', 'logged'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === st ? 'bg-white text-[#1D1B1C] shadow-sm' : 'text-[#565053]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {/* View mode toggle */}
          <div className="flex items-center gap-1 p-1 bg-[#EAE6E3] rounded-lg">
            {(['table', 'gallery'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === m ? 'bg-white text-[#1D1B1C] shadow-sm' : 'text-[#565053]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E8E5E3] rounded-2xl p-12 text-center space-y-3">
          <p className="font-display-serif text-2xl text-[#1D1B1C]">No matching vouches</p>
          <p className="text-sm text-[#6B6568]">
            {vouches.length === 0
              ? 'Post or log your first cute #ffffff vouch to start tracking reviews.'
              : 'Try adjusting your search query or status filter.'}
          </p>
          <button
            type="button"
            onClick={onGoToSend}
            className="px-4 py-2 text-sm font-medium bg-[#1D1B1C] text-white rounded-lg hover:bg-[#332F31] transition-colors cursor-pointer"
          >
            Post a Vouch
          </button>
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-white border border-[#E8E5E3] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#ECE9E7] text-xs font-medium text-[#6B6568]">
                  <th className="py-3 px-5">Order</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Item</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Proofs</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Channel</th>
                  <th className="py-3 px-4 text-right">Date</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EDEB] text-sm">
                {filtered.map((v) => (
                  <tr
                    key={v.id}
                    onClick={() => setSelected(v)}
                    className="hover:bg-[#FAF9F8] transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-5 font-mono text-xs text-[#6B6568] tabular-nums whitespace-nowrap">
                      {v.orderNumber || '—'}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#1D1B1C] whitespace-nowrap">
                      {v.recipientHandle}
                    </td>
                    <td className="py-3 px-4 text-[#4C474A] whitespace-nowrap">{v.orderItem}</td>
                    <td className="py-3 px-4 text-[#4C474A] max-w-[240px] truncate italic">
                      {v.reason}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#6B6568] tabular-nums whitespace-nowrap">
                      {v.imageUrls.length}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#4C474A] capitalize whitespace-nowrap">
                      {v.status === 'sent'
                        ? 'Sent'
                        : v.status === 'queued'
                          ? 'Queued'
                          : v.status === 'failed'
                            ? 'Failed'
                            : 'Logged'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#6B6568] whitespace-nowrap">
                      {v.channelName}
                    </td>
                    <td className="py-3 px-4 text-right text-xs text-[#6B6568] tabular-nums whitespace-nowrap">
                      {formatRelativeTime(v.createdAtMs)}
                    </td>
                    <td
                      className="py-3 px-5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onDeleteVouch(v.id)}
                        aria-label={`Delete vouch ${v.orderNumber || v.recipientHandle}`}
                        className="p-1.5 text-[#7B7477] hover:text-[#B91C1C] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setSelected(v)}
              className="text-left bg-white border border-[#E8E5E3] rounded-2xl overflow-hidden hover:border-[#C9C2BE] transition-colors cursor-pointer flex flex-col"
            >
              {v.imageUrls[0] ? (
                <div className="aspect-[16/10] bg-[#1E1F22] overflow-hidden">
                  <img
                    src={v.imageUrls[0]}
                    alt={`Proof for ${v.orderItem}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="aspect-[16/10] bg-[#1E1F22] flex items-center justify-center text-xs font-mono text-[#949BA4]">
                  #ffffff · no image attached
                </div>
              )}
              <div className="p-4 space-y-1.5 flex-1">
                <p className="text-xs text-[#6B6568] tabular-nums">
                  {v.orderNumber || 'Order'} · {v.channelName} · {formatRelativeTime(v.createdAtMs)}
                </p>
                <p className="text-sm font-semibold text-[#1D1B1C] truncate">{v.recipientHandle}</p>
                <p className="text-xs text-[#4C474A] italic line-clamp-2">
                  {v.orderItem} — {v.reason}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-white rounded-2xl border border-[#E5E2E0] max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 studio-scroll"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#6B6568] tabular-nums">
                  {selected.orderNumber || 'Vouch'} · {selected.status === 'sent' ? 'Sent to Discord' : 'Saved log'} · {formatRelativeTime(selected.createdAtMs)}
                </p>
                <h2 className="font-display-serif text-2xl font-semibold text-[#1D1B1C] mt-0.5">
                  {selected.recipientHandle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close detail preview"
                className="p-1.5 text-[#6B6568] hover:text-[#1D1B1C] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <Heart
                  key={n}
                  className={`w-3.5 h-3.5 ${
                    n <= selected.rating ? 'fill-[#1D1B1C] text-[#1D1B1C]' : 'text-[#D4CFCB]'
                  }`}
                  aria-hidden="true"
                />
              ))}
              <span className="text-xs text-[#6B6568] ml-2 tabular-nums">
                {selected.rating}/5 · {selected.imageUrls.length} attached {selected.imageUrls.length === 1 ? 'image' : 'images'}
              </span>
            </div>

            <DiscordEmbedPreview
              config={{
                ...config,
                channelName: selected.channelName || config.channelName,
                laceStyle: selected.laceStyle,
              }}
              recipientHandle={selected.recipientHandle}
              recipientId={selected.recipientId}
              orderItem={selected.orderItem}
              reason={selected.reason}
              imageUrls={selected.imageUrls}
              timestampLabel={formatRelativeTime(selected.createdAtMs)}
              compact
            />

            <div className="flex items-center justify-between pt-2 border-t border-[#EFECE9]">
              <button
                type="button"
                onClick={async () => {
                  const id = selected.id;
                  setSelected(null);
                  await onDeleteVouch(id);
                }}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#842029] hover:text-[#5C151B] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                Delete Vouch
              </button>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-4 py-2 text-sm font-medium bg-[#1D1B1C] text-white rounded-lg hover:bg-[#332F31] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
