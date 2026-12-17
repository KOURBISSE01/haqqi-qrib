import type { RecentItem } from './types';

const KEY = 'haqqi.recent';
const MAX = 6;

export function getRecent(): RecentItem[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is RecentItem =>
      typeof item === 'object' && item !== null &&
      typeof (item as RecentItem).id === 'string' &&
      typeof (item as RecentItem).title === 'string' &&
      typeof (item as RecentItem).at === 'string',
    ).slice(0, MAX);
  } catch {
    return [];
  }
}

export function pushRecent(item: Omit<RecentItem, 'at'>) {
  try {
    const next = [{ ...item, at: new Date().toISOString() }, ...getRecent().filter(entry => entry.id !== item.id)].slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Stockage indisponible : l'historique reste local à la session.
  }
}
