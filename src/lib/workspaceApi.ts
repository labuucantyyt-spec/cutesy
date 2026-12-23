import type {
  BotConfig,
  DiscordUser,
  EmbedTemplate,
  OrderQueueEntry,
  OrderQueueStatus,
  VouchLog,
  VouchStatus,
} from '../types';

export interface AuthStatusResponse {
  authenticated: boolean;
  configured: boolean;
  callbackUrl: string;
  user: DiscordUser | null;
}

export interface WorkspaceResponse {
  config: BotConfig | null;
  vouches: VouchLog[];
  templates: EmbedTemplate[];
  queueEntries: OrderQueueEntry[];
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    if (typeof data?.error === 'string' && data.error.trim()) return data.error;
  } catch {
    // Fallback below
  }
  return fallback;
}

export async function fetchAuthStatus(): Promise<AuthStatusResponse> {
  const res = await fetch('/api/auth/status', { credentials: 'include' });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Could not check Discord sign-in status.'));
  }
  return (await res.json()) as AuthStatusResponse;
}

export async function fetchDiscordAuthUrl(): Promise<string> {
  const res = await fetch('/api/auth/url', { credentials: 'include' });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Could not start Discord sign-in.'));
  }
  const data = (await res.json()) as { url?: string };
  if (!data.url) throw new Error('Missing Discord authorization URL.');
  return data.url;
}

export async function logoutDiscord(): Promise<void> {
  const res = await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Could not sign out.'));
  }
}

export async function fetchWorkspace(): Promise<WorkspaceResponse> {
  const res = await fetch('/api/workspace', { credentials: 'include' });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Could not load saved workspace data.'));
  }
  return (await res.json()) as WorkspaceResponse;
}

export async function saveWorkspaceConfigApi(config: BotConfig): Promise<BotConfig> {
  const res = await fetch('/api/workspace/config', {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Could not save config.'));
  }
  const data = (await res.json()) as { config: BotConfig };
  return data.config;
}

export async function createWorkspaceVouchApi(
  entry: Omit<VouchLog, 'id' | 'ownerId' | 'createdAtMs' | 'createdAt' | 'updatedAt'>
): Promise<VouchLog> {
  const res = await fetch('/api/workspace/vouches', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(entry),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Could not save vouch log.'));
  }
  const data = (await res.json()) as { vouch: VouchLog };
  return data.vouch;
}

export async function updateWorkspaceVouchStatusApi(
  id: string,
  updates: {
    status: VouchStatus;
    discordMessageId: string;
    channelName: string;
    channelId: string;
  }
): Promise<VouchLog> {
  const res = await fetch(`/api/workspace/vouches/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Could not update vouch status.'));
  }
  const data = (await res.json()) as { vouch: VouchLog };
  return data.vouch;
}

export async function deleteWorkspaceVouchApi(id: string): Promise<void> {
  const res = await fetch(`/api/workspace/vouches/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Could not delete vouch.'));
  }
}

export async function createWorkspaceTemplateApi(
  name: string,
  config: BotConfig
): Promise<EmbedTemplate> {
  const res = await fetch('/api/workspace/templates', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, config }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Could not save preset.'));
  }
  const data = (await res.json()) as { template: EmbedTemplate };
  return data.template;
}

export async function deleteWorkspaceTemplateApi(id: string): Promise<void> {
  const res = await fetch(`/api/workspace/templates/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Could not delete preset.'));
  }
}

export async function createWorkspaceQueueEntryApi(entry: {
  task: string;
  recipientHandle: string;
  recipientId: string;
  status: OrderQueueStatus;
  channelId: string;
  discordMessageId: string;
}): Promise<OrderQueueEntry> {
  const res = await fetch('/api/workspace/queue-entries', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(entry),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Could not save queue item.'));
  }
  const data = (await res.json()) as { entry: OrderQueueEntry };
  return data.entry;
}

export async function updateWorkspaceQueueEntryApi(
  id: string,
  updates: Partial<{
    task: string;
    recipientHandle: string;
    recipientId: string;
    status: OrderQueueStatus;
    channelId: string;
    discordMessageId: string;
  }>
): Promise<OrderQueueEntry> {
  const res = await fetch(`/api/workspace/queue-entries/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Could not update queue item.'));
  }
  const data = (await res.json()) as { entry: OrderQueueEntry };
  return data.entry;
}

export async function deleteWorkspaceQueueEntryApi(id: string): Promise<void> {
  const res = await fetch(`/api/workspace/queue-entries/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Could not delete queue item.'));
  }
}
