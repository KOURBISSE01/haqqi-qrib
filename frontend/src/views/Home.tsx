import { useEffect, useState } from 'react';
import HaqqiLogo from '../components/HaqqiLogo';
import Icon, { type IconName } from '../components/Icon';
import { ZelligeCorner } from '../components/MoroccanArt';
import { fetchCatalog } from '../offline';
import { getRecent } from '../lib/recent';
import type { RecentItem, Service, Tab } from '../lib/types';
import type { UiLanguage } from '../lib/i18n';

type Props = {
  language: UiLanguage;
  onNavigate: (tab: Tab) => void;
  onSearch: (query: string) => void;
  onOpenService: (id: string) => void;
  onVoice: () => void;
};

const copy = {
  fr: {
    greeting: 'Salam, bienvenue',
    heroText: 'Comment pouvons-nous vous aider aujourd’hui ?',
    searchPh: 'Posez votre question ou cherchez un service : RNP, AMO…',
    searchLabel: 'Rechercher un service',
    searchBtn: 'Rechercher',
    mic: 'Poser une question à voix haute',
    statServices: 'services expliqués',
    statCategories: 'domaines',
    statLangs: 'langues',
    statLangsValue: '4',
    quickTitle: 'Accès rapide',
    quickSub: 'L’essentiel de Haqqi Qrib en un geste.',
    recentTitle: 'Dernières consultations',
    recentEmpty: 'Aucun service consulté pour le moment. Lancez une recherche pour commencer.',
    recentSub: 'Reprenez là où vous en étiez.',
    reperesTitle: 'Votre espace',
    reperesSub: 'Tout reste sur votre appareil.',
    open: 'Ouvrir',
    quick: [
      { id: 'fhemni', icon: 'fileText', title: 'Documents & courriers', desc: 'Déposez un courrier fictif, obtenez 4 réponses claires.' },
      { id: 'assistant', icon: 'sparkles', title: 'Assistance intelligente', desc: 'Posez votre question en darija, arabe ou français.' },
      { id: 'community', icon: 'megaphone', title: 'Voix du quartier', desc: 'Signalez, proposez et votez pour votre quartier.' },
      { id: 'services', icon: 'mapPin', title: 'Services de proximité', desc: 'Démarches, étapes, limites et sources officielles.' },
    ] as { id: Tab; icon: IconName; title: string; desc: string }[],
    profileLink: 'Profil & accessibilité',
    voiceLink: 'Mode vocal Darija',
  },
  ar: {
    greeting: 'سلام، مرحبا بك',
    heroText: 'كيفاش نقدروا نعاونوك اليوم؟',
    searchPh: 'اكتب سؤالك بالدارجة أو العربية : السجل، أمو…',
    searchLabel: 'ابحث عن خدمة',
    searchBtn: 'ابحث',
    mic: 'اطرح سؤالاً صوتياً',
    statServices: 'خدمة مشروحة',
    statCategories: 'مجالات',
    statLangs: 'لغات',
    statLangsValue: '4',
    quickTitle: 'وصول سريع',
    quickSub: 'أهم مسارات حقي قريب في متناولك.',
    recentTitle: 'آخر الاستشارات',
    recentEmpty: 'لم تستشر أي خدمة بعد. ابدأ بالبحث للانطلاق.',
    recentSub: 'تابع من حيث توقفت.',
    reperesTitle: 'مساحتك',
    reperesSub: 'كل شيء يبقى على جهازك.',
    open: 'فتح',
    quick: [
      { id: 'fhemni', icon: 'fileText', title: 'الوثائق الإدارية وفهمها', desc: 'أودع وثيقة افتراضية واحصل على 4 أجوبة واضحة.' },
      { id: 'assistant', icon: 'sparkles', title: 'مساعدة قريبة منك', desc: 'اطرح سؤالك بالدارجة أو العربية أو الفرنسية.' },
      { id: 'community', icon: 'megaphone', title: 'صوت حيّك ومبادرات الحي', desc: 'بلّغ واقترح وصوّت لمبادرات حيّك.' },
      { id: 'services', icon: 'mapPin', title: 'خدمات القرب', desc: 'المراحل والحدود والمصادر الرسمية المؤرخة.' },
    ] as { id: Tab; icon: IconName; title: string; desc: string }[],
    profileLink: 'الحساب والإعدادات',
    voiceLink: 'الوضع الصوتي بالدارجة',
  },
  en: {
    greeting: 'Salam, welcome',
    heroText: 'How can we help you today?',
    searchPh: 'Ask a question or search a service: RNP, AMO…',
    searchLabel: 'Search a service',
    searchBtn: 'Search',
    mic: 'Ask a question by voice',
    statServices: 'services explained',
    statCategories: 'areas',
    statLangs: 'languages',
    statLangsValue: '4',
    quickTitle: 'Quick access',
    quickSub: 'Essential Haqqi Qrib journeys in one tap.',
    recentTitle: 'Recent views',
    recentEmpty: 'No service viewed yet. Start with a search.',
    recentSub: 'Pick up where you left off.',
    reperesTitle: 'Your space',
    reperesSub: 'Everything stays on your device.',
    open: 'Open',
    quick: [
      { id: 'fhemni', icon: 'fileText', title: 'Understand a letter', desc: 'Drop a fictional document, get 4 clear answers.' },
      { id: 'assistant', icon: 'sparkles', title: 'Smart guidance', desc: 'Ask your question in Darija, Arabic or French.' },
      { id: 'community', icon: 'megaphone', title: 'Neighbourhood voice', desc: 'Report, propose and vote for your neighbourhood.' },
      { id: 'services', icon: 'mapPin', title: 'Nearby services', desc: 'Steps, limits and dated official sources.' },
    ] as { id: Tab; icon: IconName; title: string; desc: string }[],
    profileLink: 'Profile & settings',
    voiceLink: 'Darija voice mode',
  },
  zgh: {
    greeting: 'ⴰⵣⵓⵍ, ⴰⵏⵙⵓⴼ ⵉⵙⴽ',
    heroText: 'ⵎⴰⵎⴽ ⵏⵣⵎⵔ ⴰⴷ ⴽ ⵏⴰⵡⵙ ⴰⵙⵙⴰ?',
    searchPh: 'ⵔⵣⵓ ⵜⴰⵎⴰⵡⴰⵙⵜ: RNP, AMO, ⵜⴰⵡⵉⵙⵉ ⵜⴰⵏⴰⵎⵓⵏⵜ…',
    searchLabel: 'ⵔⵣⵓ ⵜⴰⵎⴰⵡⴰⵙⵜ',
    searchBtn: 'ⵔⵣⵓ',
    mic: 'ⵙⵙⵏⵜⵎ ⵙ ⵉⵎⵉ',
    statServices: 'ⵜⵉⵎⴰⵡⴰⵙⵉⵏ ⵜⵜⵓⵙⵏⵎⴰⵍⵏ',
    statCategories: 'ⵜⵉⵙⴳⵓⵔⵉⵏ',
    statLangs: 'ⵜⵓⵜⵍⴰⵢⵉⵏ',
    statLangsValue: '4',
    quickTitle: 'ⴰⴷⴷⴰⵢ ⵉⵣⵔⵉⴼ',
    quickSub: 'ⵉⵎⵙⴰⵙⴰⵏ ⵏ ⵃⴰⵇⵇⵉ ⵇⵔⵉⴱ.',
    recentTitle: 'ⵉⵎⵔⵣⴰ ⵉⵏⴳⴳⴰⵔⵏ',
    recentEmpty: 'ⵓⵔ ⵜⵔⵣⵓⵜ ⵜⴰⵎⴰⵡⴰⵙⵜ ⵢⴻⵜ. ⴱⴷⵓ ⵙ ⵓⵔⵣⵓ.',
    recentSub: 'ⴽⵎⵎⵍ ⵖⵔ ⵎⴰⵢⴷ ⵜⴱⴷⴰⵜ.',
    reperesTitle: 'ⵜⴰⵎⵓⵔⵜ ⵏⴽ',
    reperesSub: 'ⴽⵓⵍⵍⵓ ⵉⵇⵇⵉⵎ ⴳ ⵓⵎⵙⵙⵓⵙⵙⵓ ⵏⴽ.',
    open: 'ⵔⵣⵓ',
    quick: [
      { id: 'fhemni', icon: 'fileText', title: 'ⴼⵀⵎ ⵜⴰⵓⵔⴰⵢⵜ', desc: 'ⵙⵙⵉⵙⵍ ⵜⴰⵙⵏⵓⵍⴼⴰⵏⵜ ⴷ ⵜⴰⵖⵓⵍⵜ ⴽⴽⵓⵥ ⵜⵉⵎⵔⴰⵔⵉⵏ.' },
      { id: 'assistant', icon: 'sparkles', title: 'ⴰⵎⴰⵡⴰⵙ ⵏ ⵃⴰⵇⵇⵉ', desc: 'ⵙⵙⵏⵜⵎ ⵙ ⵜⴷⴰⵔⵉⵊⵜ, ⵜⴰⵄⵕⴰⴱⵜ ⵏⵖ ⵜⴰⴼⵕⴰⵏⵙⵉⵙⵜ.' },
      { id: 'community', icon: 'megaphone', title: 'ⵉⵎⵉ ⵏ ⵜⴰⴷⴷⴰⵔⵜ', desc: 'ⵙⵙⵏⵜⵎ, ⵙⵙⵓⵎⵔ ⴷ ⵜⵜⵓⵙⵙⵏⵜⵎ ⵟⴰⴼ ⵜⴰⴷⴷⴰⵔⵜ ⵏⴽ.' },
      { id: 'services', icon: 'mapPin', title: 'ⵜⵉⵎⴰⵡⴰⵙⵉⵏ ⵉⵇⵔⴱⵏ', desc: 'ⵜⵉⵔⴳⵉⵏ, ⵜⵉⵡⵜⵜⵉⵍⴰⵜⵉⵏ ⴷ ⵉⵙⴰⴳⵎⵏ ⵉⵎⴰⵙⵙⴰⵏⵏ.' },
    ] as { id: Tab; icon: IconName; title: string; desc: string }[],
    profileLink: 'ⴰⵎⵉⴹⴰⵏ ⴷ ⵜⵙⵖⵓⵏⵉⵏ',
    voiceLink: 'ⴰⴷⴷⴰⴷ ⴰⵎⵉⵎⵉ',
  },
} as const;

function formatDate(value: string, language: UiLanguage): string {
  const locale = language === 'ar' ? 'ar-MA' : language === 'en' ? 'en-GB' : 'fr-MA';
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(value));
  } catch {
    return '';
  }
}

export default function Home({ language, onNavigate, onSearch, onOpenService, onVoice }: Props) {
  const t = copy[language];
  const [query, setQuery] = useState('');
  const [recent] = useState<RecentItem[]>(() => getRecent());
  const [counts, setCounts] = useState<{ services: number; categories: number } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchCatalog<Service[]>('/services', controller.signal)
      .then(result => {
        if (controller.signal.aborted) return;
        setCounts({
          services: result.services.length,
          categories: new Set(result.services.map(service => service.category)).size,
        });
      })
      .catch(() => { /* compteurs absents hors ligne */ });
    return () => controller.abort();
  }, []);

  return (
    <section className="home" aria-labelledby="home-title">
      <div className="home-hero-maquette">
        <img src="/assets/minaret-lanternes.webp" alt="" className="home-bg" aria-hidden="true" />
        <ZelligeCorner className="corner-start" />
        <ZelligeCorner className="corner-end" />

        <div className="home-hero-top">
          <HaqqiLogo variant="full" size={76} />
          <h1 id="home-title" className="home-greeting">{t.greeting}</h1>
          <p className="home-subtitle">{t.heroText}</p>
          <form
            className="hero-search"
            onSubmit={event => {
              event.preventDefault();
              onSearch(query.trim());
            }}
          >
            <span className="search-icon"><Icon name="search" size={18} /></span>
            <input
              type="search"
              value={query}
              maxLength={120}
              placeholder={t.searchPh}
              aria-label={t.searchLabel}
              onChange={event => setQuery(event.target.value)}
            />
            <button type="button" className="mic-btn" aria-label={t.mic} onClick={onVoice}>
              <Icon name="mic" size={19} />
            </button>
            <button className="primary" type="submit">{t.searchBtn}</button>
          </form>
        </div>

        <div className="home-arch-showcase">
          <img src="/assets/arche-doree.webp" alt="" className="arch-showcase-img" aria-hidden="true" />
        </div>
      </div>

      <div className="section-bar">
        <div>
          <h2>{t.quickTitle}</h2>
          <p>{t.quickSub}</p>
        </div>
        <div className="quick-secondary-actions">
          <button type="button" className="btn-ghost btn-sm" onClick={onVoice}>
            <Icon name="mic" size={15} />{t.voiceLink}
          </button>
          <button type="button" className="btn-ghost btn-sm" onClick={() => onNavigate('profile')}>
            <Icon name="settings" size={15} />{t.profileLink}
          </button>
        </div>
      </div>

      <div className="quick-grid quick-grid-4">
        {t.quick.map(item => (
          <button
            key={item.id}
            type="button"
            className="quick-card"
            onClick={() => onNavigate(item.id)}
          >
            <span className="tile"><Icon name={item.icon} size={22} /></span>
            <strong>{item.title}</strong>
            <p>{item.desc}</p>
            <span className="go">{t.open} <Icon name={language === 'ar' ? 'arrowLeft' : 'arrowRight'} size={14} /></span>
          </button>
        ))}
      </div>

      <div className="dash-grid">
        <section className="panel-card" aria-label={t.recentTitle}>
          <h3><Icon name="clock" size={18} />{t.recentTitle}</h3>
          <p className="empty-note">{t.recentSub}</p>
          {recent.length === 0
            ? <p className="empty-note">{t.recentEmpty}</p>
            : <ul className="activity-list">
                {recent.map(item => (
                  <li key={item.id}>
                    <button type="button" className="activity-item" onClick={() => onOpenService(item.id)}>
                      <span className="dot"><Icon name="fileText" size={17} /></span>
                      <span className="txt">
                        <strong>{item.title}</strong>
                        <small>{formatDate(item.at, language)}</small>
                      </span>
                      <Icon name={language === 'ar' ? 'arrowLeft' : 'arrowRight'} size={15} />
                    </button>
                  </li>
                ))}
              </ul>}
        </section>
        <section className="panel-card" aria-label={t.reperesTitle}>
          <h3><Icon name="activity" size={18} />{t.reperesTitle}</h3>
          <p className="empty-note">{t.reperesSub}</p>
          <div className="stat-grid">
            <div className="stat-card"><strong>{counts ? counts.services : '—'}</strong><span>{t.statServices}</span></div>
            <div className="stat-card"><strong>{counts ? counts.categories : '—'}</strong><span>{t.statCategories}</span></div>
          </div>
        </section>
      </div>
    </section>
  );
}
