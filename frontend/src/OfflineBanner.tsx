import { useEffect, useState } from 'react';
import type { Lang } from './offline';
import { flushQueue, readQueue } from './offline';

type Props = { language: Lang };

const text = {
  fr: {
    online: 'En ligne', offline: 'Hors connexion', cached: 'Catalogue en cache', pending: 'élément(s) à synchroniser',
    sync: 'Synchroniser', syncing: 'Synchronisation…', synced: 'Synchronisé', syncError: 'Synchronisation impossible pour le moment.',
    offlineHelp: 'Les fiches déjà consultées et le brouillon local restent disponibles. La voix, l’OCR et les partages nécessitent une connexion.',
  },
  ar: {
    online: 'متصل', offline: 'غير متصل', cached: 'الكتالوج المحفوظ', pending: 'عنصر(عناصر) في انتظار المزامنة',
    sync: 'مزامنة', syncing: 'جار المزامنة…', synced: 'تمت المزامنة', syncError: 'تعذرت المزامنة حالياً.',
    offlineHelp: 'تبقى الصفحات التي تمت زيارتها والمسودة المحلية متاحة. الصوت وOCR والمشاركة تحتاج إلى اتصال.',
  },
  en: {
    online: 'Online', offline: 'Offline', cached: 'Cached catalogue', pending: 'item(s) to sync',
    sync: 'Sync', syncing: 'Syncing…', synced: 'Synced', syncError: 'Sync unavailable for now.',
    offlineHelp: 'Pages already visited and the local draft stay available. Voice, OCR and sharing need a connection.',
  },
  zgh: {
    online: 'ⵉⵍⵍⴰ ⵓⵙⵎⵢⴰⵡⴰⵙ', offline: 'ⵓⵔ ⵉⵍⵍⵉ ⵓⵙⵎⵢⴰⵡⴰⵙ', cached: 'ⴰⵙⵓⴳⴳⴰⵙ ⵉⵜⵜⵓⵃⴹⴰⵏ', pending: 'ⵓⵙⵎⵢⴰⵡⴰⵙ(ⵉⵏ) ⴰⴷ ⵜⵜⵓⵙⵎⵢⴰⵡⴰⵙⵏ',
    sync: 'ⵙⵎⵢⴰⵡⴰⵙ', syncing: 'ⴰⵔ ⵜⵜⵓⵙⵎⵢⴰⵡⴰⵙ…', synced: 'ⵜⵜⵓⵙⵎⵢⴰⵡⴰⵙ', syncError: 'ⵓⵔ ⵉⵣⵎⵉⵔ ⵓⵙⵎⵢⴰⵡⴰⵙ ⴷⵖⵉ.',
    offlineHelp: 'ⵜⵉⵙⵏⵉⵡⵉⵏ ⵉⵜⵜⵓⵔⵣⵉⵏ ⴷ ⵜⵓⵔⴰⵢⵜ ⵜⴰⴷⵍⴰⵏⵜ ⵇⵇⵉⵎⵏ. ⵉⵎⵉ, OCR ⴷ ⵓⴱⴹⵓ ⵔⵉⵏ ⴰⵙⵎⵢⴰⵡⴰⵙ.',
  },
} as const;

export default function OfflineBanner({ language }: Props) {
  const t = text[language];
  const [online, setOnline] = useState(navigator.onLine);
  const [pending, setPending] = useState(readQueue().length);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    const onQueue = () => setPending(readQueue().length);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('haqqi-queue-changed', onQueue);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('haqqi-queue-changed', onQueue);
    };
  }, []);

  async function sync() {
    setBusy(true); setMessage('');
    try {
      const result = await flushQueue();
      setPending(readQueue().length);
      setMessage(result.failed === 0 ? t.synced : t.syncError);
    } catch {
      setMessage(t.syncError);
    } finally { setBusy(false); }
  }

  return <div className={`offline-banner ${online ? 'online' : 'offline'}`} role="status">
    <div><strong>{online ? t.online : t.offline}</strong>{!online && <span> · {t.offlineHelp}</span>}</div>
    <div className="offline-actions">
      {pending > 0 && <span>{pending} {t.pending}</span>}
      {pending > 0 && <button className="text-button" disabled={busy || !online} onClick={sync}>{busy ? t.syncing : t.sync}</button>}
      {message && <span>{message}</span>}
    </div>
  </div>;
}
