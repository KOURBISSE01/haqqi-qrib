import { useState } from 'react';
import type { Lang } from './offline';
import { apiUrl } from './lib/api';
import { useDarijaVoice } from './useVoice';
import { localized } from './lib/i18n';

type VoiceResult = {
  transcript: string;
  normalized: string;
  intent: 'find_service' | 'read_aloud' | 'greeting' | 'unknown';
  service_id: string | null;
  category: string | null;
  confidence: number;
  language_detected: 'ar' | 'darija' | 'fr' | 'mixed';
  response: Record<string, string>;
};

type Props = {
  language: Lang;
  onSelectService: (serviceId: string) => void;
  onReadAloud: (text: string, language: Lang) => void;
  onStopSpeaking: () => void;
};

const text = {
  fr: {
    title: 'Parlez, on vous oriente.',
    intro: 'Dites par exemple « bghit nsejjel f RNP » ou « chno ndir f AMO tadamon ». La voix est facultative : le catalogue reste utilisable sans micro.',
    mic: 'Parler en darija', stop: 'Arrêter', listening: 'Écoute en cours… parlez maintenant.',
    transcript: 'Ce qui a été entendu', typeLabel: 'Ou écrivez ce que vous diriez à voix haute',
    typePlaceholder: 'Ex. : bghit nsejjel f RNP',
    interpret: 'Comprendre', interpreting: 'Analyse…',
    result: 'Résultat', intent: 'Intention', confidence: 'Confiance',
    open: 'Ouvrir la fiche', readAloud: 'Lire la réponse à voix haute', stopReading: 'Arrêter la lecture',
    offline: 'La reconnaissance et la compréhension vocales nécessitent une connexion. Le catalogue en cache et le brouillon restent disponibles.',
    unsupported: 'La dictée vocale n’est pas disponible dans ce navigateur. Utilisez le champ texte ci-dessous.',
    permission: 'Micro indisponible ou refusé. Autorisez le microphone dans les réglages du navigateur (icône cadenas dans la barre d’adresse), puis réessayez — ou utilisez le champ texte.',
    noDevice: 'Aucun microphone détecté sur cet appareil. Branchez-en un ou utilisez le champ texte.',
    busy: 'Le microphone est utilisé par une autre application. Fermez-la puis réessayez.',
    noSpeech: 'Aucune parole détectée. Réessayez ou utilisez le champ texte.',
    voiceError: 'La dictée vocale a échoué. Réessayez ou utilisez le champ texte.',
    networkError: 'Le service vocal est indisponible. Vérifiez votre connexion.',
    empty: 'Dites ou écrivez une phrase d’abord.',
    engineApi: 'Transcription par API du serveur',
    engineBrowser: 'Transcription par le navigateur',
    intents: { find_service: 'Orientation vers un service', read_aloud: 'Lecture à voix haute', greeting: 'Salutation', unknown: 'Non reconnu — pas d’orientation automatique' } as Record<string, string>,
    languages: { ar: 'Arabe', darija: 'Darija', fr: 'Français', mixed: 'Mélange' } as Record<string, string>,
  },
  ar: {
    title: 'تحدث، ونحن نوجهك.',
    intro: 'قل مثلاً «بغيت نسجل في السجل الوطني للسكان» أو «شنو ندير في أمو تضامن». الصوت اختياري: يبقى الكتالوج متاحاً بدون ميكروفون.',
    mic: 'التحدث بالدارجة', stop: 'إيقاف', listening: 'جار الاستماع… تحدث الآن.',
    transcript: 'ما تم سماعه', typeLabel: 'أو اكتب ما كنت ستقوله بصوت عالٍ',
    typePlaceholder: 'مثال: بغيت نسجل في السجل الوطني',
    interpret: 'فهم', interpreting: 'جار التحليل…',
    result: 'النتيجة', intent: 'القصد', confidence: 'الثقة',
    open: 'فتح الصفحة', readAloud: 'قراءة الجواب بصوت عالٍ', stopReading: 'إيقاف القراءة',
    offline: 'التعرف الصوتي والفهم يحتاجان إلى اتصال. يبقى الكتالوج المحفوظ والمسودة متاحين.',
    unsupported: 'الإملاء الصوتي غير متاح في هذا المتصفح. استعمل حقل النص أدناه.',
    permission: 'الميكروفون غير متاح أو تم رفضه. اسمح بالميكروفون من إعدادات المتصفح (أيقونة القفل في شريط العنوان) ثم أعد المحاولة — أو استعمل حقل النص.',
    noDevice: 'لم يتم العثور على ميكروفون في هذا الجهاز. وصّل ميكروفوناً أو استعمل حقل النص.',
    busy: 'الميكروفون مستخدم من طرف تطبيق آخر. أغلقه ثم أعد المحاولة.',
    noSpeech: 'لم يتم التقاط أي كلام. أعد المحاولة أو استعمل حقل النص.',
    voiceError: 'تعذر الإملاء الصوتي. أعد المحاولة أو استعمل حقل النص.',
    networkError: 'خدمة الصوت غير متاحة. تحقق من الاتصال.',
    empty: 'قل أو اكتب جملة أولاً.',
    engineApi: 'النسخ عبر واجهة الخادم',
    engineBrowser: 'النسخ عبر المتصفح',
    intents: { find_service: 'توجيه إلى خدمة', read_aloud: 'قراءة بصوت عالٍ', greeting: 'تحية', unknown: 'غير مفهوم — بدون توجيه آلي' } as Record<string, string>,
    languages: { ar: 'العربية', darija: 'الدارجة', fr: 'الفرنسية', en: 'الإنجليزية', zgh: 'الأمازيغية', mixed: 'مختلط' } as Record<string, string>,
  },
  en: {
    title: 'Speak, we guide you.',
    intro: 'Say for example "bghit nsejjel f RNP" or "chno ndir f AMO tadamon". Voice is optional: the catalogue stays usable without a microphone.',
    mic: 'Speak in Darija', stop: 'Stop', listening: 'Listening… speak now.',
    transcript: 'What was heard', typeLabel: 'Or write what you would say aloud',
    typePlaceholder: 'E.g. bghit nsejjel f RNP',
    interpret: 'Understand', interpreting: 'Analysing…',
    result: 'Result', intent: 'Intent', confidence: 'Confidence',
    open: 'Open the page', readAloud: 'Read the answer aloud', stopReading: 'Stop reading',
    offline: 'Voice recognition and understanding need a connection. The cached catalogue and draft remain available.',
    unsupported: 'Voice dictation is not available in this browser. Use the text field below.',
    permission: 'Microphone unavailable or denied. Allow the microphone in the browser settings (padlock icon in the address bar), then try again — or use the text field.',
    noDevice: 'No microphone found on this device. Plug one in or use the text field.',
    busy: 'The microphone is in use by another application. Close it and try again.',
    noSpeech: 'No speech detected. Try again or use the text field.',
    voiceError: 'Voice dictation failed. Try again or use the text field.',
    networkError: 'The voice service is unavailable. Check your connection.',
    empty: 'Say or write a sentence first.',
    engineApi: 'Transcription by server API',
    engineBrowser: 'Transcription by the browser',
    intents: { find_service: 'Guidance to a service', read_aloud: 'Read aloud', greeting: 'Greeting', unknown: 'Not recognised — no automatic guidance' } as Record<string, string>,
    languages: { ar: 'Arabic', darija: 'Darija', fr: 'French', en: 'English', zgh: 'Tamazight', mixed: 'Mixed' } as Record<string, string>,
  },
  zgh: {
    title: 'ⵙⴰⵡⴰⵍ, ⵏⵜⵜⵓ ⵏⵙⵙⵎⵓⵜⵜⴳ ⴽ.',
    intro: 'ⵉⵏⵉ ⴰⵎⵎ: «bghit nsejjel f RNP» ⵏⵖ «chno ndir f AMO tadamon». ⵉⵎⵉ ⴰⴼⴰⵢⴷⴰⵏ: ⴰⵙⵓⴳⴳⴰⵙ ⵉⵇⵇⵉⵎ ⵉⵙⵙⵎⵔⵙ ⴱⵍⴰ ⵎⴰⵢⴽⵔⵓⴼⵓⵏ.',
    mic: 'ⵙⴰⵡⴰⵍ ⵙ ⵜⴷⴰⵔⵉⵊⵜ', stop: 'ⵙⴱⴷ', listening: 'ⴰⵔ ⵏⵙⵙⴼⵍⵉⴷ… ⵙⴰⵡⴰⵍ ⴷⵖⵉ.',
    transcript: 'ⵎⴰⵢⴷ ⵉⵜⵜⵓⵙⵍⴰⵏ', typeLabel: 'ⵏⵖ ⴰⵔⴰ ⵎⴰⵢⴷ ⵜⴰⴷ ⵜⵉⵏⵉⵜ ⵙ ⵓⵎⵉ',
    typePlaceholder: 'ⴰⵎⵎ: bghit nsejjel f RNP',
    interpret: 'ⴼⵀⵎ', interpreting: 'ⴰⵔ ⵜⵜⵓⵙⵍⴰⵍⴰⵏ…',
    result: 'ⵜⴰⵢⴰⴼⵓⵜ', intent: 'ⴰⵙⵎⵓⵜⵜⴳ', confidence: 'ⵜⴰⵎⴰⵏⵜ',
    open: 'ⵍⴽⵎ ⵜⴰⵙⵏⴰ', readAloud: 'ⵖⵔ ⵜⴰⵢⴰⴼⵓⵜ ⵙ ⵓⵎⵉ', stopReading: 'ⵙⴱⴷ ⵜⴰⵖⵔⵉⵜ',
    offline: 'ⴰⵙⵙⵏⵎⴰⵍ ⴷ ⵓⴼⵀⵎ ⵙ ⵓⵎⵉ ⵔⵉⵏ ⴰⵙⵎⵢⴰⵡⴰⵙ. ⴰⵙⵓⴳⴳⴰⵙ ⵉⵜⵜⵓⵃⴹⴰⵏ ⴷ ⵜⵓⵔⴰⵢⵜ ⵇⵇⵉⵎⵏ.',
    unsupported: 'ⴰⵙⵙⵏⵎⴰⵍ ⵙ ⵓⵎⵉ ⵓⵔ ⵉⵍⵍⴰ ⴳ ⵓⵙⵎⵔⴰⵙ ⴰⴷ. ⵙⵙⵎⵔⵙ ⵜⴰⴼⵔⴽⵜ ⵏ ⵓⴹⵔⵉⵙ ⴷⴷⴰⵡ.',
    permission: 'ⵎⴰⵢⴽⵔⵓⴼⵓⵏ ⵓⵔ ⵉⵍⵍⴰ ⵏⵖ ⵉⵜⵜⵓⵏⵏⴰⵏ. ⵙⵙⵔⴳ ⵎⴰⵢⴽⵔⵓⴼⵓⵏ ⴳ ⵜⵙⵖⵓⵏⴰⵜ ⵏ ⵓⵙⵎⵔⴰⵙ (ⵜⴰⵎⴰⵜⴰⵔⵜ ⵏ ⵓⵙⴳⴳⵍ ⴳ ⵓⴹⵔⵉⵙ ⵏ ⵜⴰⵙⵏⴰ), ⵓⵔ ⵜⴰⵔⵎⵙ ⵜⵉⵍⵉⵏ — ⵏⵖ ⵙⵙⵎⵔⵙ ⵜⴰⴼⵔⴽⵜ ⵏ ⵓⴹⵔⵉⵙ.',
    noDevice: 'ⵓⵔ ⵉⵜⵜⵓⴰⴼ ⵓⵎⴰⵢⴽⵔⵓⴼⵓⵏ ⴳ ⵓⵎⵙⵔⵉⴷ ⴰⴷ. ⵙⵙⵏⵜⵎ ⵉⵢⵢⵉⵏ ⵏⵖ ⵙⵙⵎⵔⵙ ⵜⴰⴼⵔⴽⵜ ⵏ ⵓⴹⵔⵉⵙ.',
    busy: 'ⴰⵎⴰⵢⴽⵔⵓⴼⵓⵏ ⵉⵜⵜⵓⵙⵎⵔⴰⵙ ⵙ ⵓⵙⵎⵔⴰⵙ ⵏⵉⴹⵏ. ⵔⴳⵍ ⵜ ⴷ ⵜⴰⵔⵎⵙ ⵜⵉⵍⵉⵏ.',
    noSpeech: 'ⵓⵔ ⵉⵜⵜⵓⵙⵍⴰ ⵓⵙⴰⵡⴰⵍ. ⵜⴰⵔⵎⵙ ⵜⵉⵍⵉⵏ ⵏⵖ ⵙⵙⵎⵔⵙ ⵜⴰⴼⵔⴽⵜ ⵏ ⵓⴹⵔⵉⵙ.',
    voiceError: 'ⴰⵙⵙⵏⵎⴰⵍ ⵙ ⵓⵎⵉ ⵓⵔ ⵉⵣⵎⵉⵔ. ⵜⴰⵔⵎⵙ ⵜⵉⵍⵉⵏ ⵏⵖ ⵙⵙⵎⵔⵙ ⵜⴰⴼⵔⴽⵜ ⵏ ⵓⴹⵔⵉⵙ.',
    networkError: 'ⵜⴰⵎⴰⵡⴰⵙⵜ ⵜⴰⵎⵉⵎⴰⵏⵜ ⵓⵔ ⵜⵍⵍⴰ. ⵙⵙⵏⵜⵎ ⴰⵙⵎⵢⴰⵡⴰⵙ.',
    empty: 'ⵉⵏⵉ ⵏⵖ ⴰⵔⴰ ⵜⴰⵡⴰⵍⴰ ⴷⴰⵜ.',
    engineApi: 'ⴰⵙⵙⵏⵎⴰⵍ ⵙ ⵓⵙⴳⵔ ⵏ ⵓⵙⵙⵉⵔⵎ',
    engineBrowser: 'ⴰⵙⵙⵏⵎⴰⵍ ⵙ ⵓⵙⵎⵔⴰⵙ',
    intents: { find_service: 'ⴰⵙⵎⵓⵜⵜⴳ ⵖⵔ ⵜⵎⴰⵡⴰⵙⵜ', read_aloud: 'ⵜⴰⵖⵔⵉⵜ ⵙ ⵓⵎⵉ', greeting: 'ⴰⵣⵓⵍ', unknown: 'ⵓⵔ ⵉⵜⵜⵓⵙⵙⵏ — ⵓⵔ ⵉⵍⵍⴰ ⵓⵙⵎⵓⵜⵜⴳ ⴰⵎⴰⵜⴰ' } as Record<string, string>,
    languages: { ar: 'ⵜⴰⵄⵔⴰⴱⵜ', darija: 'ⵜⴷⴰⵔⵉⵊⵜ', fr: 'ⵜⴰⴼⵔⴰⵏⵙⵉⵙⵜ', en: 'ⵜⴰⵏⴳⵍⵉⵣⵜ', zgh: 'ⵜⴰⵎⴰⵣⵉⵖⵜ', mixed: 'ⴰⵎⵙⴳⴷⴰⵢ' } as Record<string, string>,
  },
} as const;

export default function VoicePanel({ language, onSelectService, onReadAloud, onStopSpeaking }: Props) {
  const t = text[language];
  const [typed, setTyped] = useState('');
  const [result, setResult] = useState<VoiceResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const voice = useDarijaVoice(language, heard => { void interpret(heard); });

  async function interpret(textValue: string) {
    const transcript = textValue.trim();
    if (!transcript) { setError(t.empty); return; }
    setBusy(true); setError(''); setResult(null);
    try {
      const response = await fetch(apiUrl('/voice/interpret'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const value = await response.json() as VoiceResult;
      setResult(value);
      if (value.intent === 'find_service' && value.service_id) onSelectService(value.service_id);
      if (value.intent === 'read_aloud') onReadAloud(localized(value.response, language), language);
    } catch {
      setError(t.networkError);
    } finally { setBusy(false); }
  }

  const voiceError = voice.error
    ? voice.error === 'voicePermission' ? t.permission
      : voice.error === 'voiceNoDevice' ? t.noDevice
        : voice.error === 'voiceBusy' ? t.busy
          : voice.error === 'voiceNoSpeech' ? t.noSpeech
            : voice.error === 'voiceUnsupported' || voice.error === 'ttsUnsupported' ? t.unsupported
              : t.voiceError
    : '';

  return <section id="voice" className="voice-panel" aria-labelledby="voice-title">
    <h2 id="voice-title">{t.title}</h2>
    <p className="section-intro">{t.intro}</p>
    <p className="basis">{voice.engine === 'api' ? t.engineApi : t.engineBrowser}</p>
    {!navigator.onLine && <p className="case-warning" role="status">{t.offline}</p>}
    <div className="voice-controls">
      <button className="primary" disabled={voice.listening || busy || !navigator.onLine} onClick={() => { voice.clearError(); voice.startListening(); }}>
        {voice.listening ? t.listening : t.mic}
      </button>
      {voice.listening && <button onClick={voice.stopListening}>{t.stop}</button>}
      {voice.speaking && <button onClick={onStopSpeaking}>{t.stopReading}</button>}
    </div>
    {!voice.supported && <p className="message">{t.unsupported}</p>}
    {voiceError && <p className="message error" role="alert">{voiceError}</p>}
    {voice.transcript && <p className="voice-transcript"><strong>{t.transcript} :</strong> {voice.transcript}</p>}
    <div className="voice-fallback">
      <label htmlFor="voice-text">{t.typeLabel}</label>
      <div className="correction-controls">
        <input id="voice-text" value={typed} maxLength={500} placeholder={t.typePlaceholder} onChange={event => setTyped(event.target.value)} />
        <button className="primary" disabled={busy || !typed.trim()} onClick={() => interpret(typed)}>{busy ? t.interpreting : t.interpret}</button>
      </div>
      {voice.transcript && <button className="text-button" disabled={busy} onClick={() => interpret(voice.transcript)}>{t.interpret} <span aria-hidden="true">{language === 'ar' ? '←' : '→'}</span></button>}
    </div>
    {error && <p className="message error" role="alert">{error}</p>}
    {result && <div className="voice-result" role="status">
      <h3>{t.result}</h3>
      <p><strong>{t.intent} :</strong> {t.intents[result.intent]} · <strong>{t.confidence} :</strong> {Math.round(result.confidence * 100)} % · <strong>{t.languages[result.language_detected]}</strong></p>
      <p>{localized(result.response, language)}</p>
      <div className="voice-actions">
        {result.intent === 'find_service' && result.service_id && <button onClick={() => onSelectService(result.service_id!)}>{t.open}</button>}
        <button onClick={() => onReadAloud(localized(result.response, language), language)}>{t.readAloud}</button>
      </div>
    </div>}
  </section>;
}
