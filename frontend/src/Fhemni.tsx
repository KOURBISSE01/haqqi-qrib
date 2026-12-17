import { useEffect, useState } from 'react';
import { apiUrl } from './lib/api';
import PlanAndShare from './PlanAndShare';
import { speakText, stopSpeaking } from './speech';
import { localized } from './lib/i18n';

import type { UiLanguage as Lang } from './lib/i18n';
type Sample = { id: string; title: string; description: string; filename: string; title_ar?: string | null; description_ar?: string | null };
type DocumentInfo = { id: string; filename: string; page_count: number; created_at: string; extraction: 'text' | 'ocr' | 'mixed'; ocr_pages: number[]; ocr_engine?: 'api' | 'local' | null };
type FieldStatus = 'found' | 'ambiguous' | 'missing' | 'corrected';
type Field = {
  id: string; document_id: string; key: string; label: Record<string, string>;
  extracted_values: string[]; current_value: string | null; status: FieldStatus;
  page: number | null; excerpt: string | null; corrected_at: string | null; source: 'text' | 'ocr';
};
type CaseFile = { id: string; created_at: string; documents: DocumentInfo[]; fields: Field[] };
type PlanCaseFile = { id: string; fields: { id: string; label: Record<string, string>; current_value: string | null }[] };
type Session = { id: string; token: string };
type Reading = {
  case_id: string;
  document_type: Record<string, string>;
  summary: Record<string, string>;
  actions: { text: Record<string, string>; deadline: string | null; evidence: string | null }[];
  missing: Record<string, string>[];
  next_step: Record<string, string>;
  uncertainties: Record<string, string>[];
  provider: 'deterministic' | 'llm';
  model: string | null;
  fallback_reason: string | null;
};
type RequestState<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; value: T };

const text = {
  fr: {
    title: 'Comprendre un courrier',
    intro: 'Photographiez un courrier fictif ou choisissez un exemple. Vous obtenez quatre réponses : ce qu’il dit, ce qu’il faut faire, ce qui manque, la prochaine étape.',
    upload: 'Photographier ou importer', uploading: 'Lecture du courrier…',
    uploadHint: 'PDF, PNG ou JPEG contenant la mention « DOCUMENT FICTIF ». Aucun document réel n’est accepté.',
    uploadError: 'Ce fichier n’a pas pu être lu. Vérifiez qu’il s’agit d’un courrier fictif lisible.',
    samples: 'Ou choisissez un exemple',
    loading: 'Chargement…', retry: 'Réessayer',
    samplesError: 'Les exemples sont indisponibles.',
    answers: ['Ce que dit le courrier', 'Ce qu’il faut faire', 'Ce qui manque ou reste à confirmer', 'La prochaine étape'],
    deadline: 'Avant le', noDeadline: 'Aucune date lisible',
    evidence: 'Preuve dans le courrier',
    noneMissing: 'Rien à confirmer : toutes les informations utiles sont lisibles.',
    fieldsToggle: 'Voir les champs extraits et corriger',
    listen: 'Écouter', stop: 'Arrêter',
    ocrApi: 'Texte reconnu par OCR API vision', ocrLocal: 'Texte reconnu par OCR local',
    textPdf: 'Texte lu directement dans le PDF',
    delete: 'Supprimer ce dossier fictif', deleted: 'Dossier supprimé.',
    error: 'Le courrier n’a pas pu être chargé.',
    fictional: 'Courrier fictif · sans valeur administrative',
    aiUsed: 'Résumé reformulé par IA', rules: 'Règles déterministes',
    fields: 'Champs extraits', correction: 'Confirmer ou corriger', save: 'Enregistrer',
    saved: 'Correction enregistrée.', saveError: 'La correction n’a pas pu être enregistrée.',
    excerpt: 'Voir le passage', page: 'Page',
    status: { found: 'Trouvé', ambiguous: 'Ambigu — à confirmer', missing: 'Non indiqué', corrected: 'Corrigé' },
    required: 'Saisissez une valeur.',
  },
  ar: {
    title: 'فهم رسالة',
    intro: 'صوّر رسالة افتراضية أو اختر مثالاً. تحصل على أربعة أجوبة: ما تقوله الرسالة، ما يجب فعله، ما ينقص، والخطوة المقبلة.',
    upload: 'تصوير أو استيراد', uploading: 'جار قراءة الرسالة…',
    uploadHint: 'ملف PDF أو PNG أو JPEG يتضمن عبارة « DOCUMENT FICTIF ». لا تُقبل أي وثيقة حقيقية.',
    uploadError: 'تعذرت قراءة هذا الملف. تأكد أنه رسالة افتراضية مقروءة.',
    samples: 'أو اختر مثالاً',
    loading: 'جار التحميل…', retry: 'إعادة المحاولة',
    samplesError: 'الأمثلة غير متاحة.',
    answers: ['ما تقوله الرسالة', 'ما يجب القيام به', 'ما ينقص أو يحتاج تأكيداً', 'الخطوة المقبلة'],
    deadline: 'قبل', noDeadline: 'لا يوجد أجل مقروء',
    evidence: 'الدليل من الرسالة',
    noneMissing: 'لا شيء للتأكيد: جميع المعلومات المفيدة مقروءة.',
    fieldsToggle: 'عرض الحقول المستخرجة وتصحيحها',
    listen: 'استمع', stop: 'إيقاف',
    ocrApi: 'نص مستخرج عبر OCR API', ocrLocal: 'نص مستخرج عبر OCR محلي',
    textPdf: 'نص مقروء مباشرة من PDF',
    delete: 'حذف هذا الملف الافتراضي', deleted: 'تم حذف الملف.',
    error: 'تعذر تحميل الرسالة.',
    fictional: 'رسالة افتراضية · بدون قيمة إدارية',
    aiUsed: 'ملخص أعيدت صياغته بالذكاء الاصطناعي', rules: 'قواعد حتمية',
    fields: 'الحقول المستخرجة', correction: 'تأكيد أو تصحيح', save: 'حفظ',
    saved: 'تم حفظ التصحيح.', saveError: 'تعذر حفظ التصحيح.',
    excerpt: 'عرض المقتطف', page: 'الصفحة',
    status: { found: 'موجود', ambiguous: 'غامض — يحتاج تأكيداً', missing: 'غير مذكور', corrected: 'مصحح' },
    required: 'أدخل قيمة.',
  },
  en: {
    title: 'Understand a letter',
    intro: 'Photograph a fictional letter or choose an example. You get four answers: what it says, what to do, what is missing, and the next step.',
    upload: 'Photograph or import', uploading: 'Reading the letter…',
    uploadHint: 'PDF, PNG or JPEG containing "DOCUMENT FICTIF". No real document is accepted.',
    uploadError: 'This file could not be read. Check that it is a readable fictional letter.',
    samples: 'Or choose an example',
    loading: 'Loading…', retry: 'Retry',
    samplesError: 'Examples are unavailable.',
    answers: ['What the letter says', 'What to do', 'What is missing or to confirm', 'The next step'],
    deadline: 'Before', noDeadline: 'No readable date',
    evidence: 'Evidence in the letter',
    noneMissing: 'Nothing to confirm: all useful information is readable.',
    fieldsToggle: 'View extracted fields and correct them',
    listen: 'Listen', stop: 'Stop',
    ocrApi: 'Text recognised by vision OCR API', ocrLocal: 'Text recognised by local OCR',
    textPdf: 'Text read directly from the PDF',
    delete: 'Delete this fictional case', deleted: 'Case deleted.',
    error: 'The letter could not be loaded.',
    fictional: 'Fictional letter · no administrative value',
    aiUsed: 'Summary reworded by AI', rules: 'Deterministic rules',
    fields: 'Extracted fields', correction: 'Confirm or correct', save: 'Save',
    saved: 'Correction saved.', saveError: 'The correction could not be saved.',
    excerpt: 'View the passage', page: 'Page',
    status: { found: 'Found', ambiguous: 'Ambiguous — to confirm', missing: 'Not stated', corrected: 'Corrected' },
    required: 'Enter a value.',
  },
  zgh: {
    title: 'ⴼⵀⵎ ⵜⴰⵓⵔⴰⵢⵜ',
    intro: 'ⵙⵙⴽⵜⵉ ⵜⴰⵓⵔⴰⵢⵜ ⵜⴰⵙⵏⵓⵍⴼⴰⵏⵜ ⵏⵖ ⵙⵜⵉ ⴰⵎⴷⵢⴰ. ⵜⴰⵖⵓⵍⵜ ⴽⴽⵓⵥ ⵜⵉⵎⵔⴰⵔⵉⵏ: ⵎⴰⵢⴷ ⵜⵉⵏⵉ, ⵎⴰⵢⴷ ⵉⵍⵍⴰⵏ ⴰⴷ ⵜⵜⵓⵙⴽⴰⵔⵏ, ⵎⴰⵢⴷ ⵉⵏⵇⵚⴰⵏ, ⴷ ⵜⴰⵔⴳⴰ ⵜⴰⴷⴷⴰⵢⵜ.',
    upload: 'ⵙⵙⴽⵜⵉ ⵏⵖ ⵙⵙⵉⵙⵍ', uploading: 'ⴰⵔ ⵜⵜⵓⵖⵔⴰ ⵜⵓⵔⴰⵢⵜ…',
    uploadHint: 'PDF, PNG ⵏⵖ JPEG ⵉⵙⵙⵏⵜⵎ « DOCUMENT FICTIF ». ⵓⵔ ⵉⵜⵜⵓⵇⴱⵍ ⵓⵙⵏⵓⵍⴼ ⴰⵣⴰⵢⵔⴰⵏ.',
    uploadError: 'ⴰⴼⴰⵢⵍ ⴰⴷ ⵓⵔ ⵉⵜⵜⵓⵖⵔⴰ. ⵙⵙⵏⵜⵎ ⵎⴰⵙ ⵜⴳⴰ ⵜⴰⵓⵔⴰⵢⵜ ⵜⴰⵙⵏⵓⵍⴼⴰⵏⵜ ⵜⴰⵖⵔⴰⵏⵜ.',
    samples: 'ⵏⵖ ⵙⵜⵉ ⴰⵎⴷⵢⴰ',
    loading: 'ⴰⵔ ⵜⵜⵓⵙⴽⴰⵔ…', retry: 'ⵔⵣⵓ',
    samplesError: 'ⵉⵎⴷⵢⴰⵜⵏ ⵓⵔ ⵍⵍⵉⵏ.',
    answers: ['ⵎⴰⵢⴷ ⵜⵉⵏⵉ ⵜⵓⵔⴰⵢⵜ', 'ⵎⴰⵢⴷ ⵉⵍⵍⴰⵏ ⴰⴷ ⵜⵜⵓⵙⴽⴰⵔⵏ', 'ⵎⴰⵢⴷ ⵉⵏⵇⵚⴰⵏ ⵏⵖ ⵉⵍⵍⴰⵏ ⴰⴷ ⵜⵜⵓⵙⵙⵏⵜⵎ', 'ⵜⴰⵔⴳⴰ ⵜⴰⴷⴷⴰⵢⵜ'],
    deadline: 'ⴷⴰⵜ', noDeadline: 'ⵓⵔ ⵉⵍⵍⴰ ⵓⵣⵣⴰⵢ ⵉⵜⵜⵓⵖⵔⴰⵏ',
    evidence: 'ⴰⵙⴰⴳⵎ ⴳ ⵜⵓⵔⴰⵢⵜ',
    noneMissing: 'ⵓⵔ ⵉⵍⵍⴰ ⵎⴰⵢⴷ ⴰⴷ ⵜⵜⵓⵙⵙⵏⵜⵎ: ⴰⴽⴽ ⵉⵏⵖⵎⵉⵙⵏ ⵉⵙⵙⵎⵔⵙⵏ ⵜⵜⵓⵖⵔⴰⵏ.',
    fieldsToggle: 'ⵙⵙⵏ ⵉⴳⵔⴰⵏ ⵉⵜⵜⵓⵙⵙⵉⴼⵖⵏ ⴷ ⵜⵜⵓⵙⵙⵏⵜⵎⵏ',
    listen: 'ⵙⵙⴼⵍⴷ', stop: 'ⵙⴱⴷ',
    ocrApi: 'ⴰⴹⵔⵉⵙ ⵉⵜⵜⵓⵙⵙⵏ ⵙ OCR API', ocrLocal: 'ⴰⴹⵔⵉⵙ ⵉⵜⵜⵓⵙⵙⵏ ⵙ OCR ⴰⴷⵍⴰⵏ',
    textPdf: 'ⴰⴹⵔⵉⵙ ⵉⵜⵜⵓⵖⵔⴰ ⵙⵔⵙ ⵙⵖⵓⵔ PDF',
    delete: 'ⴽⴽⵙ ⴰⴼⴰⵢⵍ ⴰⵙⵏⵓⵍⴼⴰⵏ ⴰⴷ', deleted: 'ⴰⴼⴰⵢⵍ ⵉⵜⵜⵓⴽⴽⵙ.',
    error: 'ⵜⵓⵔⴰⵢⵜ ⵓⵔ ⵜⴰⵖⵓⵍ.',
    fictional: 'ⵜⵓⵔⴰⵢⵜ ⵜⴰⵙⵏⵓⵍⴼⴰⵏⵜ · ⴱⵍⴰ ⴰⵜⵉⴳ ⴰⵏⵎⵙⴰⵙⴰⵏ',
    aiUsed: 'ⴰⵙⵏⵎⴰⵍ ⵉⵜⵜⵓⵙⵎⴰⵢⵏ ⵙ IA', rules: 'ⵉⵙⵔⵉⵜⵏ ⵉⵎⵙⴰⵙⴰⵏ',
    fields: 'ⵉⴳⵔⴰⵏ ⵉⵜⵜⵓⵙⵙⵉⴼⵖⵏ', correction: 'ⵙⵙⵏⵜⵎ ⵏⵖ ⵙⵙⵖⵣⵏ', save: 'ⵃⴹⵓ',
    saved: 'ⴰⵙⵙⵖⵣⵏ ⵉⵜⵜⵓⵃⴹⴰ.', saveError: 'ⴰⵙⵙⵖⵣⵏ ⵓⵔ ⵉⵜⵜⵓⵃⴹⴰ.',
    excerpt: 'ⵙⵙⵏ ⴰⴼⵔⴰⴳ', page: 'ⵜⴰⵙⵏⴰ',
    status: { found: 'ⵉⵍⵍⴰ', ambiguous: 'ⴰⵎⵢⴰⵏ — ⵉⵍⵍⴰ ⴰⴷ ⵜⵜⵓⵙⵙⵏⵜⵎ', missing: 'ⵓⵔ ⵉⵜⵜⵓⵙⵎⴰⵍ', corrected: 'ⵉⵜⵜⵓⵙⵖⵣⵏ' },
    required: 'ⴰⵔⴰ ⴰⵜⵉⴳ.',
  },
} as const;

async function jsonRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(url), init);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json() as Promise<T>;
}

export default function Fhemni({ language }: { language: Lang }) {
  const t = text[language];
  const [samples, setSamples] = useState<RequestState<Sample[]>>({ status: 'loading' });
  const [session, setSession] = useState<Session | null>(null);
  const [caseFile, setCaseFile] = useState<RequestState<CaseFile | null>>({ status: 'ready', value: null });
  const [reading, setReading] = useState<Reading | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<Record<string, string>>({});
  const [samplesRetry, setSamplesRetry] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [showFields, setShowFields] = useState(false);
  const [showPlan, setShowPlan] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setSamples({ status: 'loading' });
    jsonRequest<Sample[]>('/cases/samples', { signal: controller.signal })
      .then(value => { if (!controller.signal.aborted) setSamples({ status: 'ready', value }); })
      .catch(() => { if (!controller.signal.aborted) setSamples({ status: 'error' }); });
    return () => controller.abort();
  }, [samplesRetry]);

  async function loadCase(active: Session) {
    setCaseFile({ status: 'loading' });
    try {
      const [caseValue, readingValue] = await Promise.all([
        jsonRequest<CaseFile>(`/cases/${active.id}`, { headers: { 'X-Case-Token': active.token } }),
        jsonRequest<Reading>(`/cases/${active.id}/reading`, { headers: { 'X-Case-Token': active.token } }),
      ]);
      setCaseFile({ status: 'ready', value: caseValue });
      setReading(readingValue);
    } catch {
      setCaseFile({ status: 'error' });
      setError(t.error);
    }
  }

  async function openSample(sampleId: string) {
    setBusy(true); setError(''); setNotice(''); setEditing({}); setReading(null); setShowFields(false); setShowPlan(false);
    try {
      const created = await jsonRequest<{ id: string; access_token: string }>('/cases/samples', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sample_id: sampleId }),
      });
      const active = { id: created.id, token: created.access_token };
      setSession(active);
      await loadCase(active);
    } catch { setError(t.uploadError); } finally { setBusy(false); }
  }

  async function upload(file: File) {
    setBusy(true); setError(''); setNotice(''); setEditing({}); setReading(null); setShowFields(false); setShowPlan(false);
    try {
      const form = new FormData();
      form.append('file', file);
      const result = await jsonRequest<{ case_id: string; access_token: string; reading: Reading }>('/fhemni/analyse', { method: 'POST', body: form });
      const active = { id: result.case_id, token: result.access_token };
      setSession(active);
      setReading(result.reading);
      await loadCase(active);
    } catch { setError(t.uploadError); } finally { setBusy(false); }
  }

  async function saveField(fieldId: string) {
    if (!session) return;
    const field = caseFile.status === 'ready' ? caseFile.value?.fields.find(item => item.id === fieldId) : undefined;
    const value = (editing[fieldId] ?? field?.current_value ?? '').trim();
    if (!value) { setError(t.required); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      const updated = await jsonRequest<CaseFile>(`/cases/${session.id}/fields/${fieldId}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Case-Token': session.token }, body: JSON.stringify({ value }),
      });
      setCaseFile({ status: 'ready', value: updated });
      const refreshed = await jsonRequest<Reading>(`/cases/${session.id}/reading`, { headers: { 'X-Case-Token': session.token } });
      setReading(refreshed);
      setEditing(previous => { const next = { ...previous }; delete next[fieldId]; return next; });
      setNotice(t.saved);
    } catch { setError(t.saveError); } finally { setBusy(false); }
  }

  async function removeCase() {
    if (!session) return;
    setBusy(true); setError('');
    try {
      const response = await fetch(apiUrl(`/cases/${session.id}`), { method: 'DELETE', headers: { 'X-Case-Token': session.token } });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      localStorage.removeItem('haqqi.session');
      setSession(null); setCaseFile({ status: 'ready', value: null }); setReading(null);
      setEditing({}); setNotice(t.deleted); setShowFields(false); setShowPlan(false);
    } catch { setError(t.error); } finally { setBusy(false); }
  }

  async function toggleListen() {
    if (speaking) { stopSpeaking(); setSpeaking(false); return; }
    if (!reading) return;
    const parts = [
      localized(reading.document_type, language),
      localized(reading.summary, language),
      ...reading.actions.map(action => localized(action.text, language)),
      localized(reading.next_step, language),
    ];
    setSpeaking(true);
    const ok = await speakText(parts.join(' '), language, () => setSpeaking(false));
    if (!ok) setSpeaking(false);
  }

  const activeCase = caseFile.status === 'ready' ? caseFile.value : null;
  const activeCaseLoading = session !== null && caseFile.status === 'loading';

  return <section id="fhemni" className="fhemni" aria-labelledby="fhemni-title">
    <div className="section-head">
      <h2 id="fhemni-title">{t.title}</h2>
      <p>{t.intro}</p>
    </div>

    <div className="import-panel">
      <label className="upload-button">
        <input type="file" accept="application/pdf,image/png,image/jpeg" disabled={busy}
          onChange={event => { const file = event.target.files?.[0]; if (file) void upload(file); event.target.value = ''; }} />
        {busy ? t.uploading : t.upload}
      </label>
      <p className="import-hint">{t.uploadHint}</p>
      <p className="samples-label">{t.samples}</p>
      {samples.status === 'loading' && <p role="status">{t.loading}</p>}
      {samples.status === 'error' && <div className="message error" role="alert"><p>{t.samplesError}</p><button onClick={() => setSamplesRetry(v => v + 1)}>{t.retry}</button></div>}
      {samples.status === 'ready' && <div className="sample-grid">{samples.value.map(sample => <button className="sample-card" key={sample.id} disabled={busy} onClick={() => void openSample(sample.id)}>
        <span className="sample-file">{sample.filename}</span>
        <strong>{sample.title}</strong>
        <span className="sample-action">{sample.description}</span>
      </button>)}</div>}
    </div>

    {activeCaseLoading && <p role="status">{t.loading}</p>}
    {error && <p className="message error" role="alert">{error}</p>}
    {notice && <p className="message" role="status">{notice}</p>}

    {activeCase && reading && <>
      <div className="case-head">
        <div>
          <span className="badge">{t.fictional}</span>
          <h3>{activeCase.documents.map(doc => doc.filename).join(' · ')}</h3>
          <p className="case-meta">
            {activeCase.documents[0]?.extraction === 'text' ? t.textPdf : activeCase.documents[0]?.ocr_engine === 'api' ? t.ocrApi : t.ocrLocal}
            {' · '}{reading.provider === 'llm' ? `${t.aiUsed}${reading.model ? ` (${reading.model})` : ''}` : t.rules}
          </p>
        </div>
        <div className="case-actions">
          <button onClick={() => void toggleListen()}>{speaking ? t.stop : t.listen}</button>
          <button className="danger-button" disabled={busy} onClick={() => void removeCase()}>{t.delete}</button>
        </div>
      </div>

      <div className="answers">
        <article className="answer">
          <h3>{t.answers[0]}</h3>
          <p className="answer-type">{localized(reading.document_type, language)}</p>
          <p>{localized(reading.summary, language)}</p>
        </article>

        <article className="answer">
          <h3>{t.answers[1]}</h3>
          {reading.actions.length === 0 && <p>—</p>}
          <ol className="answer-actions">{reading.actions.map((action, index) => <li key={index}>
            <p>{localized(action.text, language)}</p>
            {action.deadline && <p className="answer-deadline">{t.deadline} {action.deadline}</p>}
            {action.evidence && <details><summary>{t.evidence}</summary><blockquote lang="fr" dir="ltr">{action.evidence}</blockquote></details>}
          </li>)}</ol>
        </article>

        <article className="answer">
          <h3>{t.answers[2]}</h3>
          {reading.missing.length === 0 && reading.uncertainties.length === 0 && <p>{t.noneMissing}</p>}
          {(reading.missing.length > 0 || reading.uncertainties.length > 0) && <ul className="answer-list">
            {reading.missing.map((item, index) => <li key={`m-${index}`}>{localized(item, language)}</li>)}
            {reading.uncertainties.map((item, index) => <li key={`u-${index}`}>{localized(item, language)}</li>)}
          </ul>}
        </article>

        <article className="answer answer-next">
          <h3>{t.answers[3]}</h3>
          <p>{localized(reading.next_step, language)}</p>
        </article>
      </div>

      <div className="disclosure">
        <button className="disclosure-toggle" aria-expanded={showFields} onClick={() => setShowFields(v => !v)}>
          {t.fieldsToggle} <span aria-hidden="true">{showFields ? '−' : '+'}</span>
        </button>
        {showFields && <div className="field-list">
          {activeCase.fields.map(field => {
            const inputValue = editing[field.id] ?? field.current_value ?? '';
            return <article className={`field-card status-${field.status}`} key={field.id}>
              <div className="field-head"><strong>{localized(field.label, language)}</strong><span className="status-label">{t.status[field.status]}</span></div>
              {field.extracted_values.length > 0
                ? <p className="extracted">{field.extracted_values.map((value, index) => <bdi key={index}>{value}{index < field.extracted_values.length - 1 ? ' · ' : ''}</bdi>)}</p>
                : <p className="extracted">{t.status.missing}</p>}
              {field.excerpt && <details className="excerpt"><summary>{t.excerpt}</summary><blockquote lang="fr" dir="ltr">{field.excerpt}</blockquote></details>}
              <div className="correction-row">
                <label htmlFor={`field-${field.id}`}>{t.correction}</label>
                <div className="correction-controls">
                  <input id={`field-${field.id}`} value={inputValue} maxLength={300} onChange={event => setEditing(previous => ({ ...previous, [field.id]: event.target.value }))} />
                  <button className="primary" disabled={busy || !inputValue.trim()} onClick={() => void saveField(field.id)}>{t.save}</button>
                </div>
              </div>
            </article>;
          })}
        </div>}
      </div>

      <div className="disclosure">
        <button className="disclosure-toggle" aria-expanded={showPlan} onClick={() => setShowPlan(v => !v)}>
          {language === 'fr' ? 'Préparer ma démarche (plan, brouillon, relais)' : language === 'en' ? 'Prepare my steps (plan, draft, relay)' : language === 'zgh' ? 'ⵙⵙⴳⵎ ⵜⴰⵔⴳⴰ ⵉⵏⵓ (ⵜⵙⵏⵙⴰ, ⵜⵓⵔⴰⵢⵜ, ⴰⵎⵙⵏⵓⴱⴳ)' : 'تحضير الخطوة (خطة، مسودة، وسيط)'} <span aria-hidden="true">{showPlan ? '−' : '+'}</span>
        </button>
        {showPlan && session && <PlanAndShare embedded language={language} caseId={activeCase.id} caseToken={session.token} caseFile={activeCase as unknown as PlanCaseFile} />}
      </div>
    </>}
  </section>;
}
