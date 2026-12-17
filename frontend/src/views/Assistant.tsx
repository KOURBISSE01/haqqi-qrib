import { useEffect, useRef, useState } from 'react';
import HaqqiLogo from '../components/HaqqiLogo';
import Icon from '../components/Icon';
import { ZelligeCorner } from '../components/MoroccanArt';
import VoicePanel from '../VoicePanel';
import { fetchCatalog } from '../offline';
import { speakText, stopSpeaking } from '../speech';
import { localized } from '../lib/i18n';
import type { UiLanguage } from '../lib/i18n';
import type { Service } from '../lib/types';

type Props = {
  language: UiLanguage;
  onOpenService: (id: string) => void;
};

type Message = { id: number; role: 'assistant' | 'user'; text: string; results?: Service[] };

const copy = {
  fr: {
    title: 'Assistant Haqqi',
    subtitle: 'Une question, une orientation claire.',
    online: 'Catalogue officiel · réponse immédiate',
    greeting: 'Bonjour, je suis Haqqi. Posez votre question sur une démarche administrative : je cherche dans le catalogue vérifié et je vous montre les services utiles.',
    placeholder: 'Écrivez votre question…',
    send: 'Envoyer',
    mic: 'Parler',
    micClose: 'Masquer le mode vocal',
    found: (n: number) => `J’ai trouvé ${n} service${n > 1 ? 's' : ''} qui correspond${n > 1 ? 'ent' : ''}. Ouvrez une fiche pour voir les étapes, les limites et les sources.`,
    notFound: 'Je n’ai pas trouvé de service correspondant. Reformulez avec un mot simple (RNP, AMO, aide sociale, logement…) ou choisissez une suggestion.',
    error: 'La recherche est indisponible pour le moment. Vérifiez votre connexion et réessayez.',
    thinking: 'Recherche dans le catalogue…',
    suggestionsLabel: 'Questions fréquentes',
    suggestions: [
      'Comment m’inscrire au RNP ?',
      'Quels documents pour l’AMO TAR ?',
      'Comment demander une aide sociale ?',
      'Que faire pour un logement social ?',
    ],
    results: 'Services recommandés',
  },
  ar: {
    title: 'مساعد حقّي',
    subtitle: 'سؤال واحد، توجيه واضح.',
    online: 'كتالوج رسمي · إجابة فورية',
    greeting: 'مرحباً، أنا حقّي. اطرح سؤالك حول مسطرة إدارية: أبحث في الكتالوج المتحقق منه وأعرض لك الخدمات المفيدة.',
    placeholder: 'اكتب سؤالك…',
    send: 'إرسال',
    mic: 'تحدث',
    micClose: 'إخفاء الوضع الصوتي',
    found: (n: number) => `وجدت ${n} خدمة مطابقة. افتح بطاقة لرؤية المراحل والحدود والمصادر.`,
    notFound: 'لم أجد خدمة مطابقة. أعد الصياغة بكلمة بسيطة (السجل الوطني، التغطية الصحية، المساعدة الاجتماعية، السكن…) أو اختر اقتراحاً.',
    error: 'البحث غير متاح حالياً. تحقق من اتصالك وأعد المحاولة.',
    thinking: 'جار البحث في الكتالوج…',
    suggestionsLabel: 'أسئلة متكررة',
    suggestions: [
      'كيف أسجل في السجل الوطني؟',
      'ما الوثائق المطلوبة للتغطية الصحية؟',
      'كيف أطلب مساعدة اجتماعية؟',
      'ماذا أفعل بخصوص السكن الاجتماعي؟',
    ],
    results: 'خدمات موصى بها',
  },
  en: {
    title: 'Haqqi Assistant',
    subtitle: 'One question, clear guidance.',
    online: 'Official catalogue · instant answer',
    greeting: 'Hello, I am Haqqi. Ask about an administrative procedure: I search the verified catalogue and show you the useful services.',
    placeholder: 'Write your question…',
    send: 'Send',
    mic: 'Speak',
    micClose: 'Hide voice mode',
    found: (n: number) => `I found ${n} matching service${n > 1 ? 's' : ''}. Open a card to see the steps, limits and sources.`,
    notFound: 'No matching service. Try a simple word (RNP, AMO, social assistance, housing…) or pick a suggestion.',
    error: 'Search is unavailable right now. Check your connection and try again.',
    thinking: 'Searching the catalogue…',
    suggestionsLabel: 'Frequent questions',
    suggestions: [
      'How do I register for the RNP?',
      'Which documents for AMO TAR?',
      'How to apply for social assistance?',
      'What about social housing?',
    ],
    results: 'Recommended services',
  },
  zgh: {
    title: 'ⴰⵎⴰⵡⴰⵙ ⵏ ⵃⴰⵇⵇⵉ',
    subtitle: 'ⵢⴰⵏ ⵓⵙⵇⵙⵉ, ⵜⴰⵏⵎⴰⵍⵜ ⵜⵓⵙⵙⵏⴰⵏⵜ.',
    online: 'ⴰⵙⵓⴳⴳⴰⵙ ⴰⵎⴰⵙⵙⴰⵏ · ⵜⵉⵔⴰⵔⵜ ⵜⵉⵣⵔⵉⴼⵜ',
    greeting: 'ⴰⵏⵙⵓⴼ, ⵏⴽⴽ ⵃⴰⵇⵇⵉ. ⵙⵙⵏⵜⵎ ⵅⴼ ⵢⴰⵏ ⵓⵎⵙⴰⵙⴰ ⴰⵏⵎⵙⴰⵙⴰⵏ: ⴰⵔ ⵔⵣⵓⵖ ⴳ ⵓⵙⵓⴳⴳⴰⵙ ⵉⵜⵜⵓⵙⵙⵏⵜⵎⵏ ⴷ ⵙⵙⵎⴰⵍⵖ ⴽ ⵜⵉⵎⴰⵡⴰⵙⵉⵏ ⵉⵎⵙⴰⵙⴰⵏ.',
    placeholder: 'ⴰⵔⴰ ⵓⵙⵇⵙⵉ ⵏⴽ…',
    send: 'ⴰⵣⵏ',
    mic: 'ⵙⵙⵏⵜⵎ',
    micClose: 'ⴼⴼⵔ ⴰⴷⴷⴰⴷ ⴰⵎⵉⵎⵉ',
    found: (n: number) => `ⵓⴼⵉⵖ ${n} ⵜⵉⵎⴰⵡⴰⵙⵉⵏ ⵉⵎⵙⴰⵙⴰⵏ. ⵔⵣⵓ ⵜⴰⵎⴰⵡⴰⵙⵜ ⴰⴷ ⵜⵥⵕⵜ ⵜⵉⵔⴳⵉⵏ, ⵜⵉⵡⵜⵜⵉⵍⴰⵜⵉⵏ ⴷ ⵉⵙⴰⴳⵎⵏ.`,
    notFound: 'ⵓⵔ ⵓⴼⵉⵖ ⵜⴰⵎⴰⵡⴰⵙⵜ ⵜⴰⵎⵙⴰⵙⴰⵜ. ⵙⵙⵎⵔⵙ ⵜⴰⴳⵓⵔⵉ ⵜⴰⵙⵓⵍⵜ (RNP, AMO, ⵜⴰⵡⵉⵙⵉ ⵜⴰⵏⴰⵎⵓⵏⵜ, ⵜⴰⴷⴷⴰⵔⵜ…) ⵏⵖ ⵙⵜⵉ ⴰⵙⵓⵎⵔ.',
    error: 'ⴰⵔⵣⵓ ⵓⵔ ⵉⵍⵍⴰ ⴷⵖⵉ. ⵙⵙⵏⵜⵎ ⴰⵙⵎⵢⴰⵡⴰⵙ ⵏⴽ ⴷ ⵄⴰⵡⴷ.',
    thinking: 'ⴰⵔ ⵜⵜⵓⵔⵣⵓ ⴳ ⵓⵙⵓⴳⴳⴰⵙ…',
    suggestionsLabel: 'ⵉⵙⵇⵙⵉⵜⵏ ⵉⵜⵜⵓⵙⵎⵔⴰⵙⵏ',
    suggestions: [
      'ⵎⴰⵎⴽ ⴰⴷ ⴽⵛⵎⵖ ⵖⵔ RNP?',
      'ⵎⴰⵏⵜ ⵜⵉⵙⵏⵉⵡⵉⵏ ⵉ AMO TAR?',
      'ⵎⴰⵎⴽ ⴰⴷ ⵙⵙⵓⵜⵔⵖ ⵜⴰⵡⵉⵙⵉ ⵜⴰⵏⴰⵎⵓⵏⵜ?',
      'ⵎⴰ ⴰⴷ ⵙⴽⵔⵖ ⵅⴼ ⵜⴰⴷⴷⴰⵔⵜ ⵜⴰⵏⴰⵎⵓⵏⵜ?',
    ],
    results: 'ⵜⵉⵎⴰⵡⴰⵙⵉⵏ ⵉⵜⵜⵓⵙⵓⵎⵔⵏ',
  },
} as const;

export default function Assistant({ language, onOpenService }: Props) {
  const t = copy[language];
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const nextId = useRef(1);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);

  async function ask(raw: string) {
    const question = raw.trim();
    if (!question || busy) return;
    setMessages(previous => [...previous, { id: nextId.current++, role: 'user', text: question }]);
    setInput('');
    setBusy(true);
    try {
      const parameters = new URLSearchParams({ q: question });
      const result = await fetchCatalog<Service[]>(`/services?${parameters}`);
      const services = result.services.slice(0, 3);
      setMessages(previous => [...previous, {
        id: nextId.current++,
        role: 'assistant',
        text: services.length > 0 ? t.found(services.length) : t.notFound,
        results: services,
      }]);
    } catch {
      setMessages(previous => [...previous, { id: nextId.current++, role: 'assistant', text: t.error }]);
    } finally {
      setBusy(false);
    }
  }

  const shown: Message[] = messages.length === 0
    ? [{ id: 0, role: 'assistant', text: t.greeting }]
    : messages;

  return (
    <section className="assistant" aria-labelledby="assistant-title">
      <div className="section-head">
        <h2 id="assistant-title">{t.title}</h2>
        <p>{t.subtitle}</p>
      </div>
      <div className="chat-panel">
        <div className="chat-head">
          <span className="bot-avatar"><HaqqiLogo variant="emblem" size={30} /></span>
          <div>
            <strong>{t.title}</strong>
            <small>{t.online}</small>
          </div>
          <button
            type="button"
            className="btn-ghost btn-sm chat-voice-btn"
            style={{ marginInlineStart: 'auto' }}
            aria-pressed={voiceOpen}
            onClick={() => setVoiceOpen(open => !open)}
          >
            <Icon name="mic" size={16} />{voiceOpen ? t.micClose : t.mic}
          </button>
        </div>
        <div className="chat-log" ref={logRef} aria-live="polite">
          <ZelligeCorner className="chat-zellige" />
          {shown.map(message => (
            <div key={message.id} className={`chat-row ${message.role}`}>
              <span className="chat-avatar">
                <Icon name={message.role === 'assistant' ? 'bot' : 'user'} size={16} />
              </span>
              <div className="bubble">
                <p>{message.text}</p>
                {message.results && message.results.length > 0 && (
                  <div className="result-links">
                    {message.results.map(service => (
                      <button
                        key={service.id}
                        type="button"
                        className="result-link"
                        onClick={() => onOpenService(service.id)}
                      >
                        <span>
                          <strong>{localized(service.title, language)}</strong>
                          <small>{service.institution}</small>
                        </span>
                        <Icon name={language === 'ar' ? 'arrowLeft' : 'arrowRight'} size={15} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          {busy && (
            <div className="chat-row assistant">
              <span className="chat-avatar"><Icon name="bot" size={16} /></span>
              <div className="bubble"><p>{t.thinking}</p></div>
            </div>
          )}
        </div>
        {messages.length === 0 && (
          <div className="suggestions" aria-label={t.suggestionsLabel}>
            {t.suggestions.map(suggestion => (
              <button key={suggestion} type="button" className="chip" onClick={() => void ask(suggestion)}>
                {suggestion}
              </button>
            ))}
          </div>
        )}
        <form
          className="composer"
          onSubmit={event => {
            event.preventDefault();
            void ask(input);
          }}
        >
          <button
            type="button"
            className={voiceOpen ? 'mic-btn active' : 'mic-btn'}
            aria-label={t.mic}
            aria-pressed={voiceOpen}
            onClick={() => setVoiceOpen(open => !open)}
          >
            <Icon name="mic" size={19} />
          </button>
          <input
            type="text"
            value={input}
            maxLength={200}
            placeholder={t.placeholder}
            aria-label={t.placeholder}
            onChange={event => setInput(event.target.value)}
          />
          <button type="submit" className="primary send-btn" aria-label={t.send} disabled={busy || input.trim() === ''}>
            <Icon name={language === 'ar' ? 'arrowLeft' : 'send'} size={18} />
          </button>
        </form>
      </div>
      {voiceOpen && (
        <VoicePanel
          language={language}
          onSelectService={onOpenService}
          onReadAloud={(value, lang) => { void speakText(value, lang, () => undefined); }}
          onStopSpeaking={() => stopSpeaking()}
        />
      )}
    </section>
  );
}
