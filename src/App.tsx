import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clock,
  Code2,
  Heart,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Palette,
  Send,
  X,
} from 'lucide-react';
import { BotCodeView } from './components/BotCodeView';
import { EmbedStudioView } from './components/EmbedStudioView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OverviewView } from './components/OverviewView';
import { QueueView } from './components/QueueView';
import { SendVouchView } from './components/SendVouchView';
import { VouchLogsView } from './components/VouchLogsView';
import {
  ASSET_LACE_WHITE_BOW,
  createDefaultConfig,
  SAMPLE_VOUCHES,
} from './lib/defaults';
import { isTrustedOAuthOrigin } from './lib/oauthOrigin';
import {
  createWorkspaceQueueEntryApi,
  createWorkspaceTemplateApi,
  createWorkspaceVouchApi,
  deleteWorkspaceQueueEntryApi,
  deleteWorkspaceTemplateApi,
  deleteWorkspaceVouchApi,
  fetchAuthStatus,
  fetchDiscordAuthUrl,
  fetchWorkspace,
  logoutDiscord,
  saveWorkspaceConfigApi,
  updateWorkspaceQueueEntryApi,
  updateWorkspaceVouchStatusApi,
} from './lib/workspaceApi';
import type {
  BotConfig,
  DiscordUser,
  EmbedTemplate,
  NavTab,
  OrderQueueEntry,
  OrderQueueStatus,
  VouchLog,
  VouchStatus,
} from './types';

function DiscordIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'designer', label: 'Embed Studio', icon: Palette },
  { id: 'send', label: 'Send Vouch', icon: Send },
  { id: 'queue', label: 'Queue', icon: Clock },
  { id: 'logs', label: 'Vouch Logs', icon: ListChecks },
  { id: 'code', label: 'Bot Code', icon: Code2 },
];

const TAB_TITLES: Record<NavTab, string> = {
  overview: 'Overview',
  designer: 'Embed Studio',
  send: 'Send Vouch',
  queue: 'Queue',
  logs: 'Vouch Logs',
  code: 'Bot Code',
};

function DashboardShell() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<DiscordUser | null>(null);
  const [config, setConfig] = useState<BotConfig>(() => createDefaultConfig('preview'));
  const [vouches, setVouches] = useState<VouchLog[]>(SAMPLE_VOUCHES);
  const [queueEntries, setQueueEntries] = useState<OrderQueueEntry[]>([]);
  const [savedTemplates, setSavedTemplates] = useState<EmbedTemplate[]>([]);
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 3200);
  }, []);

  const stopPopupPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const refreshAuthStatus = useCallback(async (announce = false) => {
    try {
      const status = await fetchAuthStatus();
      setUser(status.authenticated ? status.user : null);
      if (announce && status.authenticated && status.user) {
        showToast(`Signed in as @${status.user.username}.`);
      }
      return status;
    } catch {
      setUser(null);
      return null;
    } finally {
      setAuthReady(true);
    }
  }, [showToast]);

  useEffect(() => {
    void refreshAuthStatus(false);
  }, [refreshAuthStatus]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPopupPolling();
        popupRef.current = null;
        setIsSigningIn(false);
        void refreshAuthStatus(true);
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPopupPolling();
        popupRef.current = null;
        setIsSigningIn(false);
        const msg =
          typeof event.data?.error === 'string' && event.data.error.trim()
            ? event.data.error
            : 'Could not complete Discord sign-in.';
        showToast(msg);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPopupPolling();
    };
  }, [refreshAuthStatus, showToast, stopPopupPolling]);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setConfig(createDefaultConfig('preview'));
      setVouches(SAMPLE_VOUCHES);
      setQueueEntries([]);
      setSavedTemplates([]);
      return;
    }

    let cancelled = false;
    const loadData = async () => {
      setLoadingCloud(true);
      try {
        const ws = await fetchWorkspace();
        if (cancelled) return;
        setConfig(ws.config || createDefaultConfig(user.id));
        setVouches(ws.vouches || []);
        setQueueEntries(ws.queueEntries || []);
        setSavedTemplates(ws.templates || []);
      } catch (err) {
        console.error('Failed to load workspace:', err);
        showToast('Could not load saved workspace data.');
      } finally {
        if (!cancelled) setLoadingCloud(false);
      }
    };

    void loadData();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, showToast]);

  const handleSignIn = async () => {
    if (isSigningIn) return;
    setIsSigningIn(true);
    try {
      const authUrl = await fetchDiscordAuthUrl();
      // Open Discord's authorization URL directly so the popup never hits a container redirect route.
      const popup = window.open(authUrl, 'oauth_popup', 'width=600,height=700');
      if (!popup) {
        setIsSigningIn(false);
        showToast('Sign-in popup was blocked. Allow popups for this site and try again.');
        return;
      }

      popupRef.current = popup;
      stopPopupPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPopupPolling();
        popupRef.current = null;
        setIsSigningIn(false);
        // Re-check auth status in case the popup completed without posting a message.
        await refreshAuthStatus(true);
      }, 500);
    } catch (err) {
      setIsSigningIn(false);
      showToast(err instanceof Error ? err.message : 'Could not start Discord sign-in.');
    }
  };

  const handleSignOut = async () => {
    try {
      await logoutDiscord();
      setUser(null);
      showToast('Signed out of Discord.');
    } catch {
      showToast('Could not sign out.');
    }
  };

  const handleSaveConfig = async () => {
    if (!user) {
      showToast('Applied locally. Sign in with Discord to save permanently.');
      return;
    }
    setIsSavingConfig(true);
    try {
      const saved = await saveWorkspaceConfigApi(config);
      setConfig(saved);
      showToast('Configuration saved.');
    } catch (err) {
      console.error('Save config failed:', err);
      showToast('Could not save config.');
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleCreateLog = async (
    entry: Omit<VouchLog, 'id' | 'ownerId' | 'createdAtMs' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) {
      const localEntry: VouchLog = {
        ...entry,
        id: `local_${Date.now()}`,
        ownerId: 'preview',
        createdAtMs: Date.now(),
      };
      setVouches((prev) => [localEntry, ...prev]);
      return;
    }
    const created = await createWorkspaceVouchApi(entry);
    setVouches((prev) => [created, ...prev]);
  };

  const handleCreateQueueEntry = async (entry: {
    task: string;
    recipientHandle: string;
    recipientId: string;
    status: OrderQueueStatus;
    channelId: string;
    discordMessageId: string;
  }): Promise<OrderQueueEntry> => {
    if (!user) {
      const localEntry: OrderQueueEntry = {
        ...entry,
        id: `local_q_${Date.now()}`,
        ownerId: 'preview',
        createdAtMs: Date.now(),
      };
      setQueueEntries((prev) => [localEntry, ...prev]);
      return localEntry;
    }
    const created = await createWorkspaceQueueEntryApi(entry);
    setQueueEntries((prev) => [created, ...prev]);
    return created;
  };

  const handleUpdateQueueEntry = async (
    id: string,
    updates: Partial<{
      task: string;
      recipientHandle: string;
      recipientId: string;
      status: OrderQueueStatus;
      channelId: string;
      discordMessageId: string;
    }>
  ) => {
    if (!user) {
      setQueueEntries((prev) =>
        prev.map((e) => (e.id === id ? { ...e, ...updates } : e))
      );
      return;
    }
    const updated = await updateWorkspaceQueueEntryApi(id, updates);
    setQueueEntries((prev) =>
      prev.map((e) => (e.id === id ? updated : e))
    );
  };

  const handleDeleteQueueEntry = async (id: string) => {
    if (!user) {
      setQueueEntries((prev) => prev.filter((e) => e.id !== id));
      showToast('Removed from queue.');
      return;
    }
    try {
      await deleteWorkspaceQueueEntryApi(id);
      setQueueEntries((prev) => prev.filter((e) => e.id !== id));
      showToast('Removed from queue.');
    } catch {
      showToast('Could not remove queue item.');
    }
  };

  const handleUpdateVouchStatus = async (
    id: string,
    updates: {
      status: VouchStatus;
      discordMessageId: string;
      channelName: string;
      channelId: string;
    }
  ) => {
    if (!user) {
      setVouches((prev) =>
        prev.map((v) => (v.id === id ? { ...v, ...updates } : v))
      );
      return;
    }
    const updated = await updateWorkspaceVouchStatusApi(id, updates);
    setVouches((prev) =>
      prev.map((v) => (v.id === id ? updated : v))
    );
  };

  const handleDeleteVouch = async (id: string) => {
    if (!user) {
      setVouches((prev) => prev.filter((v) => v.id !== id));
      showToast('Removed from preview logs.');
      return;
    }
    try {
      await deleteWorkspaceVouchApi(id);
      setVouches((prev) => prev.filter((v) => v.id !== id));
      showToast('Vouch deleted.');
    } catch {
      showToast('Could not delete vouch.');
    }
  };

  const handleSavePreset = async (name: string) => {
    if (!user) {
      showToast('Sign in with Discord to save reusable presets.');
      return;
    }
    try {
      const created = await createWorkspaceTemplateApi(name, config);
      setSavedTemplates((prev) => [created, ...prev]);
      showToast(`Saved preset "${created.name}".`);
    } catch {
      showToast('Could not save preset.');
    }
  };

  const handleDeletePreset = async (id: string) => {
    if (!user) return;
    try {
      await deleteWorkspaceTemplateApi(id);
      setSavedTemplates((prev) => prev.filter((t) => t.id !== id));
      showToast('Preset deleted.');
    } catch {
      showToast('Could not delete preset.');
    }
  };

  const handleNavigate = (tab: NavTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#E8E5E3]">
      {/* Wordmark */}
      <div className="h-16 px-6 flex items-center justify-between border-b border-[#EFECE9]">
        <button
          type="button"
          onClick={() => handleNavigate('overview')}
          className="inline-flex items-center gap-2 font-display-serif text-2xl font-semibold tracking-tight text-[#1D1B1C] cursor-pointer whitespace-nowrap"
        >
          maizo
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1 text-[#6B6568] hover:text-[#1D1B1C] cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Nav links */}
      <nav className="flex-1 px-3 py-5 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#1D1B1C] text-white'
                  : 'text-[#565053] hover:bg-[#F4F2F0] hover:text-[#1D1B1C]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
              {item.id === 'queue' &&
                queueEntries.filter((q) => q.status === 'in_progress').length +
                  vouches.filter((v) => v.status === 'queued').length >
                  0 && (
                  <span
                    className={`ml-auto text-xs font-mono tabular-nums ${
                      active ? 'text-[#C8C3C5]' : 'text-[#8A8285]'
                    }`}
                  >
                    {queueEntries.filter((q) => q.status === 'in_progress').length +
                      vouches.filter((v) => v.status === 'queued').length}
                  </span>
                )}
              {item.id === 'logs' && vouches.length > 0 && (
                <span
                  className={`ml-auto text-xs font-mono tabular-nums ${
                    active ? 'text-[#C8C3C5]' : 'text-[#8A8285]'
                  }`}
                >
                  {vouches.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom delicate lace accent + account */}
      <div className="p-4 border-t border-[#EFECE9] space-y-3">
        <div className="px-2">
          <img
            src={ASSET_LACE_WHITE_BOW}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-full h-auto opacity-85"
          />
          <p className="mt-2 text-[11px] font-mono text-[#6B6568] flex items-center gap-1.5">
            <Heart className="w-3 h-3 fill-[#1D1B1C] text-[#1D1B1C]" aria-hidden="true" />
            <span>#ffffff embeds only</span>
          </p>
        </div>

        {user ? (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F2EFED]">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={user.avatarUrl}
                alt={user.globalName || user.username}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-[#E8E5E3] shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#1D1B1C] truncate">
                  {user.globalName || user.username}
                </p>
                <p className="text-[11px] text-[#6B6568] truncate">@{user.username}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              className="p-2 text-[#6B6568] hover:text-[#1D1B1C] rounded-lg hover:bg-[#F4F2F0] cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleSignIn}
            disabled={isSigningIn}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-[#5865F2] text-white rounded-lg hover:bg-[#4752C4] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <DiscordIcon className="w-3.5 h-3.5 shrink-0" />
            {isSigningIn ? 'Signing in...' : 'Sign in with Discord'}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F6F5] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/35 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-[264px] h-full"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="h-16 bg-[#F7F6F5]/90 backdrop-blur-sm border-b border-[#E8E5E3] px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-[#4C474A] hover:text-[#1D1B1C] cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm text-[#6B6568] whitespace-nowrap truncate">
              <span className="font-display-serif text-lg font-semibold text-[#1D1B1C]">
                maizo
              </span>
              <span aria-hidden="true">/</span>
              <span>{TAB_TITLES[activeTab]}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeTab !== 'send' && (
              <button
                type="button"
                onClick={() => handleNavigate('send')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#1D1B1C] text-white rounded-lg hover:bg-[#332F31] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                Post Vouch
              </button>
            )}
          </div>
        </header>

        {/* Workspace Viewport */}
        <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-8 py-8">
          {loadingCloud ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-10 w-56 bg-[#EAE6E3] rounded-lg" />
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                <div className="h-96 bg-white border border-[#E8E5E3] rounded-2xl" />
                <div className="h-96 bg-[#E6E3E1] rounded-2xl" />
              </div>
            </div>
          ) : activeTab === 'overview' ? (
            <OverviewView
              config={config}
              vouches={vouches}
              isSignedIn={Boolean(user)}
              onNavigate={handleNavigate}
              onSignIn={handleSignIn}
            />
          ) : activeTab === 'designer' ? (
            <EmbedStudioView
              config={config}
              savedTemplates={savedTemplates}
              isSignedIn={Boolean(user)}
              isSaving={isSavingConfig}
              onChangeConfig={setConfig}
              onSaveConfig={handleSaveConfig}
              onSavePreset={handleSavePreset}
              onDeletePreset={handleDeletePreset}
            />
          ) : activeTab === 'send' ? (
            <SendVouchView
              config={config}
              isSignedIn={Boolean(user)}
              onChangeConfig={setConfig}
              onSaveConfig={handleSaveConfig}
              onCreateLog={handleCreateLog}
            />
          ) : activeTab === 'queue' ? (
            <QueueView
              config={config}
              vouches={vouches}
              queueEntries={queueEntries}
              isSignedIn={Boolean(user)}
              onCreateQueueEntry={handleCreateQueueEntry}
              onUpdateQueueEntry={handleUpdateQueueEntry}
              onDeleteQueueEntry={handleDeleteQueueEntry}
              onCreateQueueItem={handleCreateLog}
              onUpdateStatus={handleUpdateVouchStatus}
              onDeleteVouch={handleDeleteVouch}
            />
          ) : activeTab === 'logs' ? (
            <VouchLogsView
              config={config}
              vouches={vouches}
              isSignedIn={Boolean(user)}
              onDeleteVouch={handleDeleteVouch}
              onGoToSend={() => handleNavigate('send')}
            />
          ) : (
            <BotCodeView config={config} />
          )}
        </main>
      </div>

      {/* Transient Feedback Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-[#1D1B1C] text-white text-xs font-medium rounded-lg shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DashboardShell />
    </ErrorBoundary>
  );
}
