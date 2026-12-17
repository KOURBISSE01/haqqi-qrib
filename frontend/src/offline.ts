import { apiUrl } from './lib/api';

import type { UiLanguage } from './lib/i18n';
export type Lang = UiLanguage;
export type Text = Record<Lang, string>;
export type RequestState<T> =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; value: T };

export const API_ROUTES = ['/services', '/cases', '/mediators', '/shares', '/participants', '/proposals', '/actions', '/voice'];
export const OFFLINE_DRAFT_PREFIX = 'haqqi.draft.';
export const OFFLINE_QUEUE_KEY = 'haqqi.syncQueue';
export const OFFLINE_SNAPSHOT_KEY = 'haqqi.caseSnapshot';

const API_CACHE = 'haqqi-qrib-v1-api';

export function isNetworkError(error: unknown): boolean {
  return error instanceof TypeError || (error instanceof Error && /offline|Failed to fetch|NetworkError/i.test(error.message));
}

export async function fetchCatalog<T>(url: string, signal?: AbortSignal): Promise<{ services: T; fromCache: boolean }> {
  try {
    const response = await fetch(apiUrl(url), { signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return { services: await response.json() as T, fromCache: false };
  } catch (error) {
    if (signal?.aborted) throw error;
    if (!('caches' in window)) throw error;
    const cache = await caches.open(API_CACHE);
    const cached = await cache.match(url);
    if (!cached) throw error;
    return { services: await cached.json() as T, fromCache: true };
  }
}

export type QueueItem = {
  id: string;
  kind: 'draft' | 'support' | 'proposal';
  method: string;
  url: string;
  headers: Record<string, string>;
  body?: string;
  createdAt: string;
  label: string;
};

export function readQueue(): QueueItem[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    return raw ? JSON.parse(raw) as QueueItem[] : [];
  } catch {
    return [];
  }
}

export function writeQueue(items: QueueItem[]) {
  localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event('haqqi-queue-changed'));
}

export function enqueue(item: Omit<QueueItem, 'id' | 'createdAt'>): QueueItem {
  const entry: QueueItem = {
    ...item,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    createdAt: new Date().toISOString(),
  };
  writeQueue([...readQueue(), entry]);
  return entry;
}

export function removeQueueItem(id: string) {
  writeQueue(readQueue().filter(item => item.id !== id));
}

export async function flushQueue(): Promise<{ sent: number; failed: number }> {
  const items = readQueue();
  if (items.length === 0) return { sent: 0, failed: 0 };
  const remaining: QueueItem[] = [];
  let sent = 0;
  for (const item of items) {
    try {
      const response = await fetch(apiUrl(item.url), {
        method: item.method,
        headers: item.headers,
        body: item.body,
      });
      if (response.ok) {
        sent += 1;
        if (item.kind === 'draft') {
          const data = await response.json() as { revision: number; text: string; updated_at: string | null };
          localStorage.setItem(`${OFFLINE_DRAFT_PREFIX}${item.url.split('/')[2]}`, JSON.stringify(data));
        }
      } else if (response.status === 409) {
        sent += 0;
        // Le serveur a une révision plus récente : on garde l'élément en conflit pour décision locale.
        remaining.push(item);
      } else {
        remaining.push(item);
      }
    } catch {
      remaining.push(item);
    }
  }
  writeQueue(remaining);
  return { sent, failed: remaining.length };
}

export async function saveDraftOffline(
  caseId: string,
  token: string,
  text: string,
  baseRevision: number,
  idempotencyKey: string,
  signal?: AbortSignal,
): Promise<{ status: 'saved' | 'conflict' | 'offline'; revision?: number; updated_at?: string | null }> {
  try {
    const response = await fetch(apiUrl(`/cases/${caseId}/draft`), {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Case-Token': token,
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({ text, base_revision: baseRevision }),
      signal,
    });
    if (response.status === 409) return { status: 'conflict' };
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const saved = await response.json() as { revision: number; updated_at: string | null; text: string };
    localStorage.setItem(`${OFFLINE_DRAFT_PREFIX}${caseId}`, JSON.stringify(saved));
    return { status: 'saved', revision: saved.revision, updated_at: saved.updated_at };
  } catch (error) {
    if (signal?.aborted) throw error;
    if (!isNetworkError(error)) throw error;
    const localDraft = {
      case_id: caseId,
      text,
      revision: baseRevision,
      updated_at: new Date().toISOString(),
      pending: true,
    };
    localStorage.setItem(`${OFFLINE_DRAFT_PREFIX}${caseId}`, JSON.stringify(localDraft));
    enqueue({
      kind: 'draft',
      method: 'PUT',
      url: apiUrl(`/cases/${caseId}/draft`),
      headers: {
        'Content-Type': 'application/json',
        'X-Case-Token': token,
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({ text, base_revision: baseRevision }),
      label: 'Brouillon à synchroniser',
    });
    return { status: 'offline', revision: baseRevision };
  }
}
