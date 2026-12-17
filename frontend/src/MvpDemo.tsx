import { useEffect, useState } from 'react';
import { apiUrl } from './lib/api';
import { applyTheme, getLanguage, getTheme, saveLanguage, type Theme } from './lib/prefs';
import { LANGUAGES, localized, type UiLanguage } from './lib/i18n';
import HaqqiLogo from './components/HaqqiLogo';
import { speakText, stopSpeaking } from './speech';

type Language = UiLanguage;
type LetterLine = { key: 'a' | 'b' | 'c' | 'd'; text: string; blurred: boolean };
type Action = { id: string; fr: string; ar: string; en?: string | null; zgh?: string | null; ai_generated: boolean };
type MvpLetter = {
  id: string; version: 'clean' | 'blurred'; fictional: boolean;
  title: Record<string, string>; header: string[];
  lines: LetterLine[]; explanations: Record<string, Record<string, string>>;
  actions: Action[];
  deadline: { status: 'readable' | 'unreadable'; date: string | null; fr: string | null; ar: string | null };
  notice: Record<string, string>;
};
type AiExplanation = { key: string; text_fr: string; text_ar: string; quote: string };

const STORAGE_KEY = 'haqqi.mvp.done';

const copy = {
  fr: {
    brand: 'Haqqi Qrib', brandAr: 'حقي قريب',
    mockNotice: 'Démonstration : courrier fictif et réponses préparées. Aucune IA n’est branchée.',
    mockNoticeAi: 'Démonstration : courrier fictif, réponses préparées. IA réelle disponible pour « Lire un autre courrier avec l’IA ».',
    steps: ['Importer', 'Comprendre', 'Agir'], stepTitle: ['Choisissez le courrier', 'La lettre', 'Ce que vous devez faire'],
    clean: 'Lettre nette', blurred: 'Lettre avec date floue', language: 'العربية',
    hint: 'Touchez une explication pour voir la preuve dans la lettre.',
    next: 'Voir quoi faire', back: 'Revoir la preuve', restart: 'Recommencer',
    done: (n: number) => `${n} / 3 actions cochées`,
    progress: (n: number) => `${n} / 3 · `,
    unreadable: 'Date illisible. Je ne la devine pas : demandez-la au guichet.',
    unreadableShort: 'Date illisible. À demander au guichet.',
    readable: 'Vous avez jusqu’au 30 décembre 2026.',
    loading: 'Chargement du courrier…', error: 'Le courrier n’a pas pu être chargé. Vérifiez votre connexion puis réessayez.', retry: 'Réessayer',
    offline: 'Courrier affiché depuis le cache hors ligne.',
    listen: 'Écouter l’explication', stop: 'Arrêter',
    aiTitle: 'Lire un autre courrier avec l’IA', aiHint: 'Collez le texte d’une lettre fictive. L’IA propose des explications et cite ses preuves ; une réponse sans citation exacte est refusée.',
    aiPlaceholder: 'Texte de la lettre fictive…', aiButton: 'Analyser avec l’IA', aiLoading: 'Analyse en cours…',
    aiUnavailable: 'IA non configurée sur le serveur (variables HAQQI_AI_API_KEY, HAQQI_AI_BASE_URL, HAQQI_AI_MODEL).',
    aiRejected: 'Réponse IA refusée : elle ne respecte pas le format ou cite une phrase absente du courrier.',
    aiError: 'Le fournisseur IA est indisponible. Réessayez plus tard.',
    aiAiActions: 'Actions proposées par l’IA',
    stepDone: 'Étape terminée', skip: 'Aller au contenu', fictional: 'Spécimen fictif',
  },
  ar: {
    brand: 'حقي قريب', brandAr: 'حقي قريب',
    mockNotice: 'عرض تجريبي: رسالة وهمية وأجوبة معدّة مسبقاً. لا يوجد ذكاء اصطناعي متصل.',
    mockNoticeAi: 'عرض تجريبي: رسالة وهمية وأجوبة معدّة مسبقاً. الذكاء الاصطناعي الحقيقي متاح في «قراءة رسالة أخرى بالذكاء الاصطناعي».',
    steps: ['استيراد', 'الفهم', 'التصرف'], stepTitle: ['اختر الرسالة', 'الرسالة', 'ما يجب القيام به'],
    clean: 'رسالة واضحة', blurred: 'رسالة بتاريخ غير واضح', language: 'Français',
    hint: 'المسوا أي شرح لرؤية الدليل في الرسالة.',
    next: 'ماذا أفعل؟', back: 'العودة إلى الدليل', restart: 'البدء من جديد',
    done: (n: number) => `${n} / 3 إجراءات محددة`,
    progress: (n: number) => `${n} / 3 · `,
    unreadable: 'التاريخ غير مقروء. لن أخمّنه: اسألوا عنه في الشباك.',
    unreadableShort: 'التاريخ غير مقروء. اسألوا عنه في الشباك.',
    readable: 'لديكم مهلة حتى 30 دجنبر 2026.',
    loading: 'جار تحميل الرسالة…', error: 'تعذر تحميل الرسالة. تحقق من الاتصال ثم أعد المحاولة.', retry: 'إعادة المحاولة',
    offline: 'الرسالة معروضة من الذاكرة المحلية دون اتصال.',
    listen: 'استمع إلى الشرح', stop: 'إيقاف',
    aiTitle: 'قراءة رسالة أخرى بالذكاء الاصطناعي', aiHint: 'الصق نص رسالة وهمية. يقترح الذكاء الاصطناعي شروحات ويستشهد بأدلتها، وتُرفض أي إجابة دون اقتباس حرفي.',
    aiPlaceholder: 'نص الرسالة الوهمية…', aiButton: 'تحليل بالذكاء الاصطناعي', aiLoading: 'جار التحليل…',
    aiUnavailable: 'الذكاء الاصطناعي غير مهيأ على الخادم (HAQQI_AI_API_KEY و HAQQI_AI_BASE_URL و HAQQI_AI_MODEL).',
    aiRejected: 'رُفضت إجابة الذكاء الاصطناعي: التنسيق غير صحيح أو الاقتباس غير موجود في الرسالة.',
    aiError: 'مزود الذكاء الاصطناعي غير متاح. أعد المحاولة لاحقاً.',
    aiAiActions: 'إجراءات مقترحة من الذكاء الاصطناعي',
    stepDone: 'اكتملت الخطوة', skip: 'الانتقال إلى المحتوى', fictional: 'نموذج وهمي',
  },
  en: {
    brand: 'Haqqi Qrib', brandAr: 'حقي قريب',
    mockNotice: 'Demonstration: fictional letter and prepared answers. No AI is connected.',
    mockNoticeAi: 'Demonstration: fictional letter, prepared answers. Real AI available for "Read another letter with AI".',
    steps: ['Import', 'Understand', 'Act'], stepTitle: ['Choose the letter', 'The letter', 'What you must do'],
    clean: 'Clean letter', blurred: 'Letter with blurred date', language: 'English',
    hint: 'Tap an explanation to see the evidence in the letter.',
    next: 'See what to do', back: 'Review the evidence', restart: 'Restart',
    done: (n: number) => `${n} / 3 actions ticked`,
    progress: (n: number) => `${n} / 3 · `,
    unreadable: 'Date unreadable. I do not guess it: ask at the counter.',
    unreadableShort: 'Date unreadable. Ask at the counter.',
    readable: 'You have until 30 December 2026.',
    loading: 'Loading the letter…', error: 'The letter could not be loaded. Check your connection and try again.', retry: 'Retry',
    offline: 'Letter shown from the offline cache.',
    listen: 'Listen to the explanation', stop: 'Stop',
    aiTitle: 'Read another letter with AI', aiHint: 'Paste the text of a fictional letter. The AI proposes explanations and quotes its evidence; an answer without an exact quote is rejected.',
    aiPlaceholder: 'Text of the fictional letter…', aiButton: 'Analyse with AI', aiLoading: 'Analysing…',
    aiUnavailable: 'AI not configured on the server (HAQQI_AI_API_KEY, HAQQI_AI_BASE_URL, HAQQI_AI_MODEL).',
    aiRejected: 'AI answer rejected: it does not match the format or quotes a sentence absent from the letter.',
    aiError: 'The AI provider is unavailable. Try again later.',
    aiAiActions: 'Actions proposed by AI',
    stepDone: 'Step completed', skip: 'Skip to content', fictional: 'Fictional specimen',
  },
  zgh: {
    brand: 'ⵃⴰⵇⵇⵉ ⵇⵔⵉⴱ', brandAr: 'حقي قريب',
    mockNotice: 'ⴰⵙⵎⵓⵜⵜⴳ: ⵜⵓⵔⴰⵢⵜ ⵜⴰⵙⵏⵓⵍⴼⴰⵏⵜ ⴷ ⵜⵉⵎⵔⴰⵔⵉⵏ ⵉⵜⵜⵓⵙⴳⵎⵏ. ⵓⵔ ⵉⵍⵍⴰ IA ⵉⵜⵜⵓⵙⵎⵢⴰⵡⴰⵙⵏ.',
    mockNoticeAi: 'ⴰⵙⵎⵓⵜⵜⴳ: ⵜⵓⵔⴰⵢⵜ ⵜⴰⵙⵏⵓⵍⴼⴰⵏⵜ, ⵜⵉⵎⵔⴰⵔⵉⵏ ⵉⵜⵜⵓⵙⴳⵎⵏ. IA ⵜⴰⵣⴰⵢⵔⴰⵏⵜ ⵜⵍⵍⴰ ⵉ «ⵖⵔ ⵜⴰⵓⵔⴰⵢⵜ ⵜⴰⵢⴹ ⵙ IA».',
    steps: ['ⵙⵙⵉⵙⵍ', 'ⴼⵀⵎ', 'ⵙⴽⵔ'], stepTitle: ['ⵙⵜⵉ ⵜⵓⵔⴰⵢⵜ', 'ⵜⵓⵔⴰⵢⵜ', 'ⵎⴰⵢⴷ ⵉⵍⵍⴰⵏ ⴰⴷ ⵜⵜⵓⵙⴽⴰⵔⵏ'],
    clean: 'ⵜⵓⵔⴰⵢⵜ ⵜⴰⵙⵙⵍⵎⴰⵏⵜ', blurred: 'ⵜⵓⵔⴰⵢⵜ ⵙ ⵓⵣⵣⴰⵢ ⴰⵎⵢⴰⵏ', language: 'ⵜⴰⵎⴰⵣⵉⵖⵜ',
    hint: 'ⵜⵜⵓⵙ ⵅⴼ ⵓⵙⵏⵎⴰⵍ ⴰⴷ ⵜⵥⵕⵜ ⴰⵙⴰⴳⵎ ⴳ ⵜⵓⵔⴰⵢⵜ.',
    next: 'ⵙⵙⵏ ⵎⴰⵢⴷ ⴰⴷ ⵜⵜⵓⵙⴽⴰⵔⵏ', back: 'ⵙⵙⵏ ⴰⵙⴰⴳⵎ', restart: 'ⵙⵙⵏⵜⵎ ⵙⵖⵓⵔ ⵓⴱⴷⴰ',
    done: (n: number) => `${n} / 3 ⵜⵉⵎⵢⴰⵡⴰⵙⵉⵏ ⵜⵜⵓⵙⵜⵉⵏ`,
    progress: (n: number) => `${n} / 3 · `,
    unreadable: 'ⴰⵣⵣⴰⵢ ⵓⵔ ⵉⵜⵜⵓⵖⵔⴰ. ⵓⵔ ⵜⵜ ⵙⵉⵙⵏⵖ: ⵙⵙⵏ ⵜⵜ ⴳ ⵓⵙⴳⵔ.',
    unreadableShort: 'ⴰⵣⵣⴰⵢ ⵓⵔ ⵉⵜⵜⵓⵖⵔⴰ. ⵙⵙⵏ ⵜⵜ ⴳ ⵓⵙⴳⵔ.',
    readable: 'ⵜⵍⵍⴰⵜ ⴰⵔ 30 ⴷⵓⵊⴰⵎⴱⵉⵔ 2026.',
    loading: 'ⴰⵔ ⵜⵜⵓⵙⴽⴰⵔ ⵜⵓⵔⴰⵢⵜ…', error: 'ⵜⵓⵔⴰⵢⵜ ⵓⵔ ⵜⴰⵖⵓⵍ. ⵙⵙⵏⵜⵎ ⴰⵙⵎⵢⴰⵡⴰⵙ ⴷ ⵜⴰⵔⵎⵙ ⵜⵉⵍⵉⵏ.', retry: 'ⵔⵣⵓ',
    offline: 'ⵜⵓⵔⴰⵢⵜ ⵜⵜⵓⵙⵎⴰⵍ ⵙⵖⵓⵔ ⵜⵓⴷⵔⵜ ⵜⴰⴷⵍⴰⵏⵜ.',
    listen: 'ⵙⵙⴼⵍⴷ ⵖⵔ ⵓⵙⵏⵎⴰⵍ', stop: 'ⵙⴱⴷ',
    aiTitle: 'ⵖⵔ ⵜⴰⵓⵔⴰⵢⵜ ⵜⴰⵢⴹ ⵙ IA', aiHint: 'ⵙⵙⵏⵜⵎ ⴰⴹⵔⵉⵙ ⵏ ⵜⵓⵔⴰⵢⵜ ⵜⴰⵙⵏⵓⵍⴼⴰⵏⵜ. IA ⵜⵙⵓⵎⵔ ⵉⵙⵏⵎⴰⵍⵏ ⴷ ⵜⵙⵎⴰⵍ ⵉⵙⴰⴳⵎⵏ ⵏⵙ; ⵜⴰⵢⴰⴼⵓⵜ ⴱⵍⴰ ⴰⴼⵔⴰⴳ ⴰⵎⵙⴰⵙⴰⵏ ⵜⵜⵓⵏⵏⴰⵏ.',
    aiPlaceholder: 'ⴰⴹⵔⵉⵙ ⵏ ⵜⵓⵔⴰⵢⵜ ⵜⴰⵙⵏⵓⵍⴼⴰⵏⵜ…', aiButton: 'ⵙⵍⴰⵍ ⵙ IA', aiLoading: 'ⴰⵔ ⵜⵜⵓⵙⵍⴰⵍⴰⵏ…',
    aiUnavailable: 'IA ⵓⵔ ⵜⵜⵓⵙⵎⵢⴰⵡⴰⵙ ⴳ ⵓⵙⵙⵉⵔⵎ (HAQQI_AI_API_KEY, HAQQI_AI_BASE_URL, HAQQI_AI_MODEL).',
    aiRejected: 'ⵜⴰⵢⴰⴼⵓⵜ ⵏ IA ⵜⵜⵓⵏⵏⴰⵏ: ⵜⴰⵙⴽⵉⵍⵜ ⵓⵔ ⵜⵎⵙⴰⵙⴰ ⵏⵖ ⴰⴼⵔⴰⴳ ⵓⵔ ⵉⵍⵍⵉ ⴳ ⵜⵓⵔⴰⵢⵜ.',
    aiError: 'ⴰⵎⵙⵙⵓⴼⵓ ⵏ IA ⵓⵔ ⵉⵍⵍⴰ. ⵜⴰⵔⵎⵙ ⵜⵉⵍⵉⵏ.',
    aiAiActions: 'ⵜⵉⵎⵢⴰⵡⴰⵙⵉⵏ ⵉⵜⵜⵓⵙⵓⵎⵔⵏ ⵙ IA',
    stepDone: 'ⵜⴰⵔⴳⴰ ⵜⵜⵓⴳⵎⴰⴹ', skip: 'ⵣⵔⵉ ⵖⵔ ⵓⵎⵙⴰⵢⴷ', fictional: 'ⴰⵙⵏⵓⵍⴼ ⴰⵙⵏⵓⵍⴼⴰⵏ',
  },
};

function readDone(): Record<string, boolean> {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, unknown>;
    const result: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(parsed)) if (typeof value === 'boolean') result[key] = value;
    return result;
  } catch {
    return {};
  }
}

async function fetchLetter(version: 'clean' | 'blurred'): Promise<{ letter: MvpLetter; cached: boolean }> {
  const url = `/mvp/letters/${version}`;
  try {
    const response = await fetch(apiUrl(url));
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const letter = await response.json() as MvpLetter;
    try { localStorage.setItem(`haqqi.mvp.letter.${version}`, JSON.stringify(letter)); } catch { /* stockage indisponible */ }
    // Le service worker peut répondre depuis son cache : hors ligne, la fiche vient du cache local.
    return { letter, cached: !navigator.onLine };
  } catch (error) {
    try {
      const raw = localStorage.getItem(`haqqi.mvp.letter.${version}`);
      if (raw) return { letter: JSON.parse(raw) as MvpLetter, cached: true };
    } catch { /* ignoré */ }
    throw error;
  }
}

export default function MvpDemo() {
  const [language, setLanguage] = useState<Language>(() => getLanguage());
  const [theme, setTheme] = useState<Theme>(() => getTheme());
  const [step, setStep] = useState(0);
  const [version, setVersion] = useState<'clean' | 'blurred'>('clean');
  const [letter, setLetter] = useState<MvpLetter | null>(null);
  const [cached, setCached] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [done, setDone] = useState<Record<string, boolean>>(readDone);
  const [speaking, setSpeaking] = useState(false);
  const [retry, setRetry] = useState(0);
  const [aiText, setAiText] = useState('');
  const [aiState, setAiState] = useState<{ status: 'idle' | 'loading' | 'error' | 'ready'; message?: string; explanations?: AiExplanation[]; actions?: { fr: string; ar: string }[] }>({ status: 'idle' });
  const [aiConfigured, setAiConfigured] = useState(false);
  const t = copy[language];
  const dir = language === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
    document.title = `${t.brand} — ${language === 'fr' ? 'Éclairage public' : 'الإنارة العمومية'}`;
    saveLanguage(language);
  }, [language, dir, t.brand]);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(apiUrl('/models/status'), { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then((status: { chat?: { configured?: boolean } } | null) => {
        if (!controller.signal.aborted) setAiConfigured(Boolean(status?.chat?.configured));
      })
      .catch(() => { /* statut indisponible : mention sans IA */ });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    let active = true;
    setLetter(null);
    setLoadError(false);
    fetchLetter(version)
      .then(result => { if (active) { setLetter(result.letter); setCached(result.cached); } })
      .catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, [version, retry]);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(done)); } catch { /* stockage indisponible */ }
  }, [done]);

  function chooseVersion(next: 'clean' | 'blurred') {
    setVersion(next);
    setStep(1);
    setSelected(null);
    setDone({});
  }

  function changeLanguage() {
    setLanguage(language === 'fr' ? 'ar' : 'fr');
  }

  function toggleAction(id: string, checked: boolean) {
    setDone(previous => ({ ...previous, [id]: checked }));
  }

  async function speakExplanation() {
    if (!letter) return;
    if (speaking) { stopSpeaking(); setSpeaking(false); return; }
    const text = letter.lines.map(line => line.blurred ? t.unreadable : (letter.explanations[language]?.[line.key] ?? letter.explanations.fr?.[line.key] ?? '')).join(' ');
    setSpeaking(true);
    const ok = await speakText(text, language, () => setSpeaking(false));
    if (!ok) setSpeaking(false);
  }

  async function analyzeWithAi() {
    setAiState({ status: 'loading' });
    try {
      const response = await fetch(apiUrl('/mvp/analyze'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: aiText }),
      });
      const payload = await response.json() as { detail?: string; explanations?: AiExplanation[]; actions?: { fr: string; ar: string }[] };
      if (response.status === 503) { setAiState({ status: 'error', message: t.aiUnavailable }); return; }
      if (response.status === 422) { setAiState({ status: 'error', message: t.aiRejected }); return; }
      if (!response.ok) { setAiState({ status: 'error', message: t.aiError }); return; }
      setAiState({ status: 'ready', explanations: payload.explanations ?? [], actions: payload.actions ?? [] });
    } catch {
      setAiState({ status: 'error', message: t.aiError });
    }
  }

  const doneCount = letter ? letter.actions.filter(action => done[action.id]).length : 0;
  const stepLabels = t.steps;

  return <section className="mvp-demo" id="demo" aria-label="Démonstration Haqqi Qrib">
    <div className="mvp-shell" dir={dir} lang={language}>
      <header className="mvp-header">
        <div>
          <HaqqiLogo variant="compact" />
          <p className="mvp-sim" role="note">{aiConfigured ? t.mockNoticeAi : t.mockNotice}</p>
        </div>
        <div className="mvp-header-actions">
          <button className="mvp-lang" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={language === 'fr' ? 'Changer le thème' : 'تغيير المظهر'}>
            {theme === 'dark' ? (language === 'fr' ? '☀ Clair' : '☀ فاتح') : (language === 'fr' ? '☾ Sombre' : '☾ داكن')}
          </button>
          <button className="mvp-lang" onClick={changeLanguage} lang={language === 'fr' ? 'ar' : 'fr'}>{t.language}</button>
        </div>
      </header>
      <nav className="mvp-nav" aria-label={language === 'fr' ? 'Étapes de la démonstration' : 'خطوات العرض'}>
        {stepLabels.map((label, index) => <button key={label} type="button" className={index === step ? 'on' : ''} aria-current={index === step ? 'step' : undefined} onClick={() => { setStep(index); if (index === 0) setSelected(null); }}>{label}</button>)}
      </nav>
      {cached && <p className="mvp-cache" role="status">{t.offline}</p>}
      {loadError && <div className="mvp-error" role="alert"><p>{t.error}</p><button onClick={() => setRetry(value => value + 1)}>{t.retry}</button></div>}

      {step === 0 && <div className="mvp-stage">
        <h2>{t.stepTitle[0]}</h2>
        <div className="mvp-row">
          <button className="mvp-primary" onClick={() => chooseVersion('clean')}>{t.clean}</button>
          <button onClick={() => chooseVersion('blurred')}>{t.blurred}</button>
        </div>
      </div>}

      {step === 1 && letter && <div className="mvp-stage">
        <div className="mvp-row mvp-between">
          <h2>{t.stepTitle[1]}</h2>
          <span className="mvp-chip">{version === 'clean' ? t.clean : t.blurred}</span>
        </div>
        <article className="mvp-letter" lang="fr" dir="ltr" aria-label={localized(letter.title, language)}>
          <p className="mvp-letter-head"><strong>{letter.header[0]}</strong><br />{letter.header[1]}</p>
          {letter.lines.map(line => <p key={line.key} className={line.blurred ? 'mvp-blurred' : ''}>
            <mark className={selected === line.key ? 'on' : ''} data-line={line.key}>{line.text}</mark>
          </p>)}
        </article>
        <p className="mvp-hint" dir={dir}>{t.hint}</p>
        <div className="mvp-explanations">
          {letter.lines.map(line => <button key={line.key} type="button" className={`mvp-expl ${selected === line.key ? 'on' : ''}`} aria-pressed={selected === line.key} onClick={() => setSelected(line.key)}>
            {line.blurred ? t.unreadable : (letter.explanations[language]?.[line.key] ?? letter.explanations.fr?.[line.key] ?? '')}
          </button>)}
        </div>
        <div className="mvp-row">
          <button className="mvp-primary" onClick={() => setStep(2)}>{t.next}</button>
          <button onClick={() => { setStep(0); setSelected(null); setDone({}); }}>{t.restart}</button>
          <button onClick={() => void speakExplanation()}>{speaking ? t.stop : t.listen}</button>
        </div>
      </div>}

      {step === 2 && letter && <div className="mvp-stage">
        <h2>{t.stepTitle[2]}</h2>
        {letter.actions.map(action => <div className="mvp-action" key={action.id}>
          <label><input type="checkbox" checked={Boolean(done[action.id])} onChange={event => toggleAction(action.id, event.target.checked)} /><span>{localized({ fr: action.fr, ar: action.ar, en: action.en ?? undefined, zgh: action.zgh ?? undefined }, language)}</span></label>
        </div>)}
        <p className="mvp-deadline" role="status"><strong>{doneCount} / {letter.actions.length}</strong> · {letter.deadline.status === 'readable' ? (localized(letter.deadline as Record<string, string>, language) || (language === 'ar' ? letter.deadline.ar : letter.deadline.fr)) : t.unreadable}</p>
        <div className="mvp-row">
          <button onClick={() => setStep(1)}>{t.back}</button>
          <button onClick={() => { setStep(0); setSelected(null); setDone({}); }}>{t.restart}</button>
        </div>
      </div>}

      {step === 0 && <div className="mvp-ai">
        <h2>{t.aiTitle}</h2>
        <p>{t.aiHint}</p>
        <textarea aria-label={t.aiPlaceholder} placeholder={t.aiPlaceholder} value={aiText} onChange={event => setAiText(event.target.value)} rows={4} />
        <div className="mvp-row">
          <button className="mvp-primary" disabled={aiText.trim().length < 20 || aiState.status === 'loading'} onClick={() => void analyzeWithAi()}>{aiState.status === 'loading' ? t.aiLoading : t.aiButton}</button>
        </div>
        {aiState.status === 'error' && <p className="mvp-error" role="alert">{aiState.message}</p>}
        {aiState.status === 'ready' && <div className="mvp-ai-result" dir={dir}>
          {aiState.explanations?.map(item => <div key={item.key} className="mvp-ai-item">
            <p>{localized({ fr: item.text_fr, ar: item.text_ar } as Record<string, string>, language)}</p>
            <blockquote lang="fr" dir="ltr">« {item.quote} »</blockquote>
          </div>)}
          {aiState.actions && aiState.actions.length > 0 && <><h3>{t.aiAiActions}</h3><ul>{aiState.actions.map((action, index) => <li key={index}>{localized({ fr: action.fr, ar: action.ar }, language)}</li>)}</ul></>}
        </div>}
      </div>}
    </div>
  </section>;
}
