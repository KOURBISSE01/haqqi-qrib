import { useEffect, useRef, useState } from 'react';
import Fhemni from './Fhemni';
import Community from './Community';
import OfflineBanner from './OfflineBanner';
import HaqqiLogo from './components/HaqqiLogo';
import Icon, { type IconName } from './components/Icon';
import { MedinaSkyline, ZelligeCorner } from './components/MoroccanArt';
import Home from './views/Home';
import Assistant from './views/Assistant';
import Profile from './views/Profile';
import { fetchCatalog } from './offline';
import { speakText, stopSpeaking } from './speech';
import { pushRecent } from './lib/recent';
import { applyTheme, getLanguage, getTheme, saveLanguage, type Theme } from './lib/prefs';
import { dirOf, LANGUAGES, localized, type UiLanguage } from './lib/i18n';
import type { Category, Service, Tab } from './lib/types';

type Language = UiLanguage;
type RequestState<T> =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; value: T };

const labels = {
  fr: {
    brand: 'Haqqi Qrib', tagline: 'الحق ديالك قريب',
    tabs: { home: 'Accueil', assistant: 'Assistant', fhemni: 'Courriers', services: 'Services', community: 'Quartier', profile: 'Profil' },
    search: 'Quel service cherchez-vous ?', placeholder: 'RNP, AMO, aide sociale, permis…',
    category: 'Catégorie', all: 'Tous les services',
    identite: 'Identité', sante: 'Santé', social: 'Aide sociale',
    reclamation: 'Réclamation', transport: 'Transport', travail: 'Travail',
    results: 'services trouvés', loading: 'Chargement des services…',
    error: 'Le catalogue est indisponible. Vérifiez votre connexion puis réessayez.',
    detailError: 'Cette fiche n’a pas pu être chargée.', retry: 'Réessayer',
    empty: 'Aucun service ne correspond. Essayez un autre mot ou une autre catégorie.',
    open: 'Consulter les étapes', choose: 'Choisissez un service',
    chooseText: 'Ses étapes, ses limites et ses sources apparaîtront ici.',
    steps: 'Les étapes à connaître', limits: 'Ce que cette fiche ne fait pas',
    sources: 'Vérifier à la source', checked: 'Vérifié le', version: 'Version',
    official: 'Ouvrir le site officiel', source: 'Source',
    notice: 'Outil indépendant d’orientation. Aucun accès à vos dossiers, aucune décision sur vos droits, aucun dépôt administratif.',
    translation: 'Les traductions sont des reformulations du projet. Les extraits officiels restent dans leur langue d’origine.',
    detailLoading: 'Chargement de la fiche…', skip: 'Aller au contenu', footer: 'Prototype SparkX · données fictives',
    cached: 'Catalogue affiché depuis le cache hors ligne.', listen: 'Écouter cette fiche', stopListen: 'Arrêter la lecture',
    themeLabel: 'Changer le thème', signOut: 'Déconnexion',
    sections: 'Sections de l’application', publicServices: 'Services publics & proximité',
    publicServicesIntro: 'Des démarches expliquées avec leurs étapes, leurs limites et leurs sources officielles datées.',
    profileLabel: 'Ouvrir le profil', langLabel: 'Changer de langue',
    menuOpen: 'Ouvrir le menu', menuClose: 'Fermer le menu',
    mapLegend: 'Repères de proximité · Centres & guichets officiels',
  },
  ar: {
    brand: 'حقي قريب', tagline: 'الحق ديالك قريب',
    tabs: { home: 'الرئيسية', assistant: 'المساعد', fhemni: 'الرسائل', services: 'الخدمات', community: 'الحي', profile: 'الحساب' },
    search: 'ما الخدمة التي تبحث عنها؟', placeholder: 'السجل، أمو، الدعم الاجتماعي، رخصة السياقة…',
    category: 'الفئة', all: 'جميع الخدمات',
    identite: 'الهوية', sante: 'الصحة', social: 'الدعم الاجتماعي',
    reclamation: 'الشكايات', transport: 'النقل', travail: 'الشغل',
    results: 'خدمات متاحة', loading: 'جار تحميل الخدمات…',
    error: 'الكتالوج غير متاح. تحقق من الاتصال ثم حاول من جديد.',
    detailError: 'تعذر تحميل هذه الصفحة.', retry: 'إعادة المحاولة',
    empty: 'لا توجد خدمة مطابقة. جرب كلمة أو فئة أخرى.',
    open: 'عرض المراحل', choose: 'اختر خدمة',
    chooseText: 'ستظهر هنا المراحل والحدود والمصادر.',
    steps: 'المراحل التي تحتاج معرفتها', limits: 'ما لا تقوم به هذه الصفحة',
    sources: 'التحقق من المصدر', checked: 'تم التحقق في', version: 'النسخة',
    official: 'فتح الموقع الرسمي', source: 'المصدر',
    notice: 'أداة مستقلة للتوجيه. لا نلج إلى ملفاتك ولا نقرر حقوقك ولا نودع طلبات إدارية.',
    translation: 'الترجمات صياغات من المشروع. المقتطفات الرسمية محفوظة بلغتها الأصلية.',
    detailLoading: 'جار تحميل تفاصيل الخدمة…', skip: 'الانتقال إلى المحتوى', footer: 'نموذج SparkX · بيانات افتراضية',
    cached: 'يُعرض الكتالوج من الذاكرة المحلية دون اتصال.', listen: 'استمع إلى هذه الصفحة', stopListen: 'إيقاف القراءة',
    themeLabel: 'تغيير المظهر', signOut: 'تسجيل الخروج',
    sections: 'أقسام التطبيق', publicServices: 'الخدمات العمومية والقرب',
    publicServicesIntro: 'خدمات مشروحة بمراحلها وحدودها ومصادرها الرسمية المؤرخة.',
    profileLabel: 'فتح الحساب', langLabel: 'تغيير اللغة',
    menuOpen: 'فتح القائمة', menuClose: 'إغلاق القائمة',
    mapLegend: 'معالم القرب · مراكز الخدمات والشبابيك الرسمية',
  },
  en: {
    brand: 'Haqqi Qrib', tagline: 'الحق ديالك قريب',
    tabs: { home: 'Home', assistant: 'Assistant', fhemni: 'Letters', services: 'Services', community: 'Neighbourhood', profile: 'Profile' },
    search: 'Which service are you looking for?', placeholder: 'RNP, AMO, social assistance, licence…',
    category: 'Category', all: 'All services',
    identite: 'Identity', sante: 'Health', social: 'Social assistance',
    reclamation: 'Complaint', transport: 'Transport', travail: 'Work',
    results: 'services found', loading: 'Loading services…',
    error: 'The catalogue is unavailable. Check your connection and try again.',
    detailError: 'This page could not be loaded.', retry: 'Retry',
    empty: 'No service matches. Try another word or category.',
    open: 'View the steps', choose: 'Choose a service',
    chooseText: 'Its steps, limits and sources will appear here.',
    steps: 'Steps to know', limits: 'What this page does not do',
    sources: 'Check the source', checked: 'Checked on', version: 'Version',
    official: 'Open the official site', source: 'Source',
    notice: 'Independent guidance tool. No access to your files, no decision on your rights, no administrative filing.',
    translation: 'Translations are project reformulations. Official excerpts stay in their original language.',
    detailLoading: 'Loading the page…', skip: 'Skip to content', footer: 'SparkX prototype · fictional data',
    cached: 'Catalogue shown from the offline cache.', listen: 'Listen to this page', stopListen: 'Stop reading',
    themeLabel: 'Change theme', signOut: 'Sign out',
    sections: 'Application sections', publicServices: 'Public & nearby services',
    publicServicesIntro: 'Procedures explained with their steps, limits and dated official sources.',
    profileLabel: 'Open profile', langLabel: 'Change language',
    menuOpen: 'Open menu', menuClose: 'Close menu',
    mapLegend: 'Nearby landmarks · Official service centres',
  },
  zgh: {
    brand: 'ⵃⴰⵇⵇⵉ ⵇⵔⵉⴱ', tagline: 'الحق ديالك قريب',
    tabs: { home: 'ⴰⵙⵏⵓⴱⴳ', assistant: 'ⴰⵎⴰⵡⴰⵙ', fhemni: 'ⵜⵉⵏⵙⵉⵜⵉⵏ', services: 'ⵜⵉⵎⴰⵡⴰⵙⵉⵏ', community: 'ⵜⴰⴷⴷⴰⵔⵜ', profile: 'ⴰⵎⵉⴹⴰⵏ' },
    search: 'ⵎⴰⵏⵜ ⵜⴰⵎⴰⵡⴰⵙⵜ ⵜⵔⵉⵜ?', placeholder: 'RNP, AMO, ⵜⵉⵔⵎⵉⵜ ⵜⴰⵏⴰⵎⵓⵏⵜ, ⵜⴰⵙⵔⴳⵉⵜ…',
    category: 'ⵜⴰⵙⴳⴰ', all: 'ⴰⴽⴽ ⵜⵉⵎⴰⵡⴰⵙⵉⵏ',
    identite: 'ⵜⵓⵙⵙⵏⴰ', sante: 'ⵜⴰⴷⵓⵙⵉ', social: 'ⵜⵉⵔⵎⵉⵜ ⵜⴰⵏⴰⵎⵓⵏⵜ',
    reclamation: 'ⴰⵛⵛⴽⴰⵢ', transport: 'ⴰⵙⵓⴷⴰⵔ', travail: 'ⵜⴰⵡⵓⵔⵉ',
    results: 'ⵜⵉⵎⴰⵡⴰⵙⵉⵏ ⵉⵜⵜⵓⴰⴼⵏ', loading: 'ⴰⵔ ⵜⵜⵓⵙⴽⴰⵔ ⵜⵉⵎⴰⵡⴰⵙⵉⵏ…',
    error: 'ⴰⵙⵓⴳⴳⴰⵙ ⵓⵔ ⵉⵍⵍⴰ. ⵙⵙⵏⵜⵎ ⴰⵙⵎⵢⴰⵡⴰⵙ ⵓⵔ ⵙⵙⵎⵔⵙ ⵜⵉⵍⵉⵏ.',
    detailError: 'ⵜⴰⵙⵏⴰ ⴰⴷ ⵓⵔ ⵜⴰⵖⵓⵍ. ⵔⵣⵓ.', retry: 'ⵔⵣⵓ',
    empty: 'ⵓⵔ ⵜⵍⵍⴰ ⵜⴰⵎⴰⵡⴰⵙⵜ ⵉⵎⵙⴰⵙⴰⵏ. ⵔⵣⵓ ⵙ ⵜⴳⵓⵔⵉ ⵏⵖ ⵜⴰⵙⴳⴰ ⵜⴰⵢⴹ.',
    open: 'ⵙⵙⵏ ⵜⵉⵔⴳⵉⵏ', choose: 'ⵙⵜⵉ ⵜⴰⵎⴰⵡⴰⵙⵜ',
    chooseText: 'ⵜⵉⵔⴳⵉⵏ, ⵜⵉⵡⵜⵜⵉⵍⴰⵜⵉⵏ ⴷ ⵉⵙⴰⴳⵎⵏ ⴰⴷ ⴷ ⵙⵏⵓⵍⴼⵓⵏ ⴳ ⵉⵏⵏ.',
    steps: 'ⵜⵉⵔⴳⵉⵏ ⵉⵍⵍⴰⵏ ⴰⴷ ⵜⵜⵓⵙⵙⵏⵏ', limits: 'ⵎⴰⵢⴷ ⵓⵔ ⵜⵙⴽⴰⵔ ⵜⴰⵙⵏⴰ ⴰⴷ',
    sources: 'ⵙⵙⵏⵜⵎ ⴰⵙⴰⴳⵎ', checked: 'ⵜⵜⵓⵙⵙⵏⵜⵎ ⴳ', version: 'ⵜⵓⵙⵙⵏⴰ',
    official: 'ⵔⵣⵓ ⴰⵙⴳⵔ ⴰⵎⴰⵙⵙⴰⵏ', source: 'ⴰⵙⴰⴳⵎ',
    notice: 'ⴰⵎⵙⵎⵓⵙⵙⵓ ⴰⵣⵣⵓⵔⴰⵏ ⵏ ⵓⵙⵎⵓⵜⵜⴳ. ⵓⵔ ⵉⵍⵍⴰ ⵓⵏⴽⵛⵎ ⵖⵔ ⵉⴼⴰⵢⵍⵏ ⵏⴽ, ⵓⵔ ⵉⵍⵍⴰ ⵓⵙⵎⴳⵔⴷ ⵅⴼ ⵉⵣⵔⴼⴰⵏ ⵏⴽ, ⵓⵔ ⵉⵍⵍⴰ ⵓⵙⵓⴳⵓⵔ ⴰⵏⵎⵙⴰⵙⴰⵏ.',
    translation: 'ⵜⵉⵙⵓⵖⴰⵍ ⴳⴰⵏⵜ ⵜⵉⵙⵎⴰⵢⵉⵏ ⵏ ⵓⵙⵏⴼⵍ. ⵉⴼⵔⴰⴳⵏ ⵉⵎⴰⵙⵙⴰⵏⵏ ⵇⵇⵉⵎⵏ ⵙ ⵜⵓⵜⵍⴰⵢⵜ ⵜⴰⵣⴰⵢⵔⴰⵏⵜ.',
    detailLoading: 'ⴰⵔ ⵜⵜⵓⵙⴽⴰⵔ ⵜⵙⵏⴰ…', skip: 'ⵣⵔⵉ ⵖⵔ ⵓⵎⵙⴰⵢⴷ', footer: 'ⴰⵙⵎⵓⵜⵜⴳ SparkX · ⵉⵏⵖⵎⵉⵙⵏ ⵉⵙⵏⵓⵍⴼⴰⵏⵏ',
    cached: 'ⴰⵙⵓⴳⴳⴰⵙ ⵉⵜⵜⵓⵙⵎⴰⵍ ⵙⵖⵓⵔ ⵜⵓⴷⵔⵜ ⵜⴰⴷⵍⴰⵏⵜ.', listen: 'ⵙⵙⴼⵍⴷ ⵜⴰⵙⵏⴰ ⴰⴷ', stopListen: 'ⵙⴱⴷ ⵜⴰⵖⵔⵉⵜ',
    themeLabel: 'ⵙⵏⴼⵍ ⴰⵙⴽⵉⵍ', signOut: 'ⴼⴼⵖ',
    sections: 'ⵜⵉⵙⴳⵓⵔⵉⵏ ⵏ ⵓⵙⵙⵎⵔⵙ', publicServices: 'ⵜⵉⵎⴰⵡⴰⵙⵉⵏ ⵜⵉⵎⴰⵙⵙⴰⵏⵉⵏ',
    publicServicesIntro: 'ⵜⵉⵎⴰⵡⴰⵙⵉⵏ ⵉⵜⵜⵓⵙⵏⵎⴰⵍⵏ ⵙ ⵜⵉⵔⴳⵉⵏ, ⵜⵉⵡⵜⵜⵉⵍⴰⵜⵉⵏ ⴷ ⵉⵙⴰⴳⵎⵏ ⵉⵎⴰⵙⵙⴰⵏⵏ ⵉⵙⵙⵏⵜⵎⵏ.',
    profileLabel: 'ⵔⵣⵓ ⴰⵎⵉⴹⴰⵏ', langLabel: 'ⵙⵏⴼⵍ ⵜⵓⵜⵍⴰⵢⵜ',
    menuOpen: 'ⵔⵣⵓ ⵓⵎⵓⵖ', menuClose: 'ⵇⵇⵏ ⵓⵎⵓⵖ',
    mapLegend: 'ⵉⵙⴰⴳⵎⵏ ⵉⵇⵔⴱⵏ · ⵉⵙⴳⵔⵏ ⵉⵎⴰⵙⵙⴰⵏⵏ',
  },
} as const;

type CurrentUser = {
  uid: string;
  email: string | null;
  displayName: string | null;
};

export default function ExtendedApp({ currentUser, onSignOut }: { currentUser: CurrentUser; onSignOut: () => void }) {
  const [language, setLanguage] = useState<Language>(() => getLanguage());
  const [theme, setTheme] = useState<Theme>(() => getTheme());
  const [tab, setTab] = useState<Tab>('home');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [services, setServices] = useState<Service[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [fromCache, setFromCache] = useState(false);
  const [serviceError, setServiceError] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<RequestState<Service> | null>(null);
  const [speaking, setSpeaking] = useState(false);

  const detailControllerRef = useRef<AbortController | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const t = labels[language];
  const categoryLabels: Record<Category, string> = {
    identite: t.identite,
    sante: t.sante,
    social: t.social,
    reclamation: t.reclamation,
    transport: t.transport,
    travail: t.travail,
  };
  const tabs: { id: Tab; label: string; icon: IconName }[] = [
    { id: 'home', label: t.tabs.home, icon: 'home' },
    { id: 'assistant', label: t.tabs.assistant, icon: 'sparkles' },
    { id: 'fhemni', label: t.tabs.fhemni, icon: 'fileText' },
    { id: 'services', label: t.tabs.services, icon: 'mapPin' },
    { id: 'community', label: t.tabs.community, icon: 'megaphone' },
    { id: 'profile', label: t.tabs.profile, icon: 'user' },
  ];
  const titleOf: Record<Tab, string> = {
    home: t.brand,
    assistant: t.tabs.assistant,
    fhemni: t.tabs.fhemni,
    services: t.tabs.services,
    community: t.tabs.community,
    profile: t.tabs.profile,
  };

  const trimmedQuery = query.trim().toLowerCase();
  const visibleServices = services.filter(service => {
    if (category !== 'all' && service.category !== category) return false;
    if (trimmedQuery === '') return true;
    return (
      localized(service.title, language).toLowerCase().includes(trimmedQuery) ||
      localized(service.summary, language).toLowerCase().includes(trimmedQuery) ||
      service.title.fr.toLowerCase().includes(trimmedQuery) ||
      service.title.ar.toLowerCase().includes(trimmedQuery) ||
      service.institution.toLowerCase().includes(trimmedQuery)
    );
  });

  useEffect(() => {
    document.title = `${t.brand} — ${titleOf[tab]}`;
    document.documentElement.lang = language;
    document.documentElement.dir = dirOf(language);
  }, [language, t.brand, tab]);

  function changeLanguage(code: Language) {
    setLanguage(code);
    saveLanguage(code);
  }

  function nextLanguage() {
    const current = LANGUAGES.findIndex(item => item.code === language);
    const next = (current + 1) % LANGUAGES.length;
    changeLanguage(LANGUAGES[next].code);
  }

  function changeTheme(next: Theme) {
    setTheme(next);
    applyTheme(next);
  }

  function toggleTheme() {
    changeTheme(theme === 'light' ? 'dark' : 'light');
  }

  function loadServices(signal?: AbortSignal) {
    setLoadingList(true);
    setServiceError(null);
    fetchCatalog<Service[]>('/services', signal)
      .then(result => {
        if (signal?.aborted) return;
        const cats = Array.from(new Set(result.services.map(service => service.category))).sort() as Category[];
        setCategories(cats);
        setServices(result.services);
        setFromCache(result.fromCache);
        setServiceError(null);
      })
      .catch(error => {
        if (signal?.aborted) return;
        setServiceError(error instanceof Error ? error.message : t.error);
      })
      .finally(() => {
        if (!signal?.aborted) setLoadingList(false);
      });
  }

  useEffect(() => {
    const controller = new AbortController();
    loadServices(controller.signal);
    return () => {
      controller.abort();
      detailControllerRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  function selectServiceById(serviceId: string) {
    detailControllerRef.current?.abort();
    const controller = new AbortController();
    detailControllerRef.current = controller;
    stopSpeaking();
    setSpeaking(false);
    setSelectedId(serviceId);
    setDetail({ status: 'loading' });
    fetchCatalog<Service>(`/services/${serviceId}`, controller.signal)
      .then(result => {
        if (controller.signal.aborted) return;
        setDetail({ status: 'ready', value: result.services });
        pushRecent({ id: result.services.id, title: localized(result.services.title, language) });
        requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setDetail({ status: 'error' });
      });
  }

  function openService(serviceId: string) {
    setTab('services');
    setDrawerOpen(false);
    setCategory('all');
    setQuery('');
    selectServiceById(serviceId);
  }

  function handleSearch(q: string) {
    setQuery(q.trim());
    setTab('services');
    setDrawerOpen(false);
  }

  function switchTab(next: Tab) {
    stopSpeaking();
    setSpeaking(false);
    setDrawerOpen(false);
    setTab(next);
  }

  function toggleListen(service: Service) {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const spoken = [
      localized(service.title, language),
      localized(service.summary, language),
      ...service.steps.map(step => localized(step.text, language)),
    ].filter(Boolean).join('. ');
    setSpeaking(true);
    void speakText(spoken, language, () => setSpeaking(false)).then(started => {
      if (!started) setSpeaking(false);
    });
  }

  const displayName = currentUser.displayName || currentUser.email || '—';
  const initial = displayName.trim().charAt(0).toUpperCase() || 'H';

  return (
    <div className="app-shell">
      <img src="/assets/minaret-lanternes.webp" alt="" className="body-bg" aria-hidden="true" />
      <a className="skip-link" href="#main">{t.skip}</a>

      <header className="app-header">
        <div className="topbar">
          <div className="topbar-start">
            <button
              type="button"
              className="menu-toggle"
              aria-label={drawerOpen ? t.menuClose : t.menuOpen}
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(open => !open)}
            >
              <Icon name={drawerOpen ? 'x' : 'menu'} size={20} />
            </button>
            <button type="button" className="brand-link" onClick={() => switchTab('home')} aria-label={t.brand}>
              <HaqqiLogo variant="compact" size={44} />
            </button>
          </div>
          <div className="topbar-actions">
            <button type="button" className="theme-button" aria-label={t.themeLabel} onClick={toggleTheme}>
              {theme === 'dark' ? <Icon name="sun" size={16} /> : <Icon name="moon" size={16} />}
            </button>
            <button type="button" className="language-button" aria-label={t.langLabel} onClick={nextLanguage}>
              <Icon name="globe" size={15} className={language === 'ar' ? 'icon-flip' : undefined} /> {LANGUAGES.find(item => item.code === language)?.native}
            </button>
            <button type="button" className="user-chip" aria-label={t.profileLabel} onClick={() => switchTab('profile')}>
              <span className="avatar" aria-hidden="true">{initial}</span>
              <span>{displayName}</span>
            </button>
            <button type="button" className="signout-button" aria-label={t.signOut} title={t.signOut} onClick={onSignOut}>
              <Icon name="logout" size={16} />
            </button>
          </div>
        </div>
        <nav className="tabs" aria-label={t.sections}>
          {tabs.map(item => (
            <button
              key={item.id}
              type="button"
              className={`tab ${tab === item.id ? 'on' : ''}`}
              onClick={() => switchTab(item.id)}
            >
              <Icon name={item.icon} size={16} />{item.label}
            </button>
          ))}
        </nav>
      </header>

      <div className="app-body">
        {drawerOpen && <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)} aria-hidden="true" />}
        <aside className={`side-nav ${drawerOpen ? 'open' : ''}`} aria-label={t.sections}>
          <div className="side-nav-head">
            <HaqqiLogo variant="compact" size={40} />
            <button type="button" className="icon-btn side-close" aria-label={t.menuClose} onClick={() => setDrawerOpen(false)}>
              <Icon name="x" size={18} />
            </button>
          </div>
          <nav className="side-nav-list">
            {tabs.map(item => (
              <button
                key={item.id}
                type="button"
                className={`side-nav-item ${tab === item.id ? 'on' : ''}`}
                onClick={() => switchTab(item.id)}
              >
                <Icon name={item.icon} size={18} />
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
          <div className="side-nav-foot">
            <ZelligeCorner className="side-zellige" />
            <p>{t.notice}</p>
          </div>
        </aside>

        <main id="main">
          <OfflineBanner language={language} />

          {tab === 'home' && (
            <Home language={language} onNavigate={switchTab} onSearch={handleSearch} onOpenService={openService} onVoice={() => switchTab('assistant')} />
          )}
          {tab === 'assistant' && <Assistant language={language} onOpenService={openService} />}
          {tab === 'fhemni' && <Fhemni language={language} />}
          {tab === 'services' && (
            <section id="services" aria-labelledby="services-heading">
              <div className="services-hero">
                <ZelligeCorner className="services-zellige" />
                <div>
                  <h2 id="services-heading">{t.publicServices}</h2>
                  <p>{t.publicServicesIntro}</p>
                </div>
                <div className="services-map-preview" aria-hidden="true">
                  <svg viewBox="0 0 280 120" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <rect width="280" height="120" rx="14" fill="#EFE7D6" />
                    <path d="M0 32h280M0 78h280M68 0v120M162 0v120M224 0v120" stroke="#D8C9AE" strokeWidth="6" />
                    <path d="M22 108L142 18l118 76" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" />
                    <path d="M96 42l8 16h12" stroke="#FFFFFF" strokeWidth="4" />
                    {/* Pins verts et rouges comme la maquette */}
                    <path d="M74 28c0-7 5.5-12 12-12s12 5 12 12c0 9-12 20-12 20S74 37 74 28Z" fill="#087A52" />
                    <circle cx="86" cy="28" r="4" fill="#FFFFFF" />
                    <path d="M150 58c0-7 5.5-12 12-12s12 5 12 12c0 9-12 20-12 20s-12-11-12-20Z" fill="#C0392B" />
                    <circle cx="162" cy="58" r="4" fill="#FFFFFF" />
                    <path d="M210 36c0-7 5.5-12 12-12s12 5 12 12c0 9-12 20-12 20s-12-11-12-20Z" fill="#087A52" />
                    <circle cx="222" cy="36" r="4" fill="#FFFFFF" />
                    <path d="M104 82c0-6 5-11 11-11s11 5 11 11c0 8-11 18-11 18s-11-10-11-18Z" fill="#C0392B" />
                    <circle cx="115" cy="82" r="3.5" fill="#FFFFFF" />
                  </svg>
                  <span className="map-legend">{t.mapLegend}</span>
                </div>
              </div>

              <div className="search-panel">
                <div className="search-field">
                  <label htmlFor="service-search">{t.search}</label>
                  <input
                    id="service-search"
                    type="search"
                    value={query}
                    placeholder={t.placeholder}
                    onChange={event => setQuery(event.target.value)}
                  />
                </div>
                <div className="category-field">
                  <label htmlFor="service-category">{t.category}</label>
                  <select
                    id="service-category"
                    value={category}
                    onChange={event => setCategory(event.target.value as Category | 'all')}
                  >
                    <option value="all">{t.all}</option>
                    {categories.map(item => (
                      <option key={item} value={item}>
                        {categoryLabels[item] ?? item}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {fromCache && <div className="message">{t.cached}</div>}
              {serviceError && (
                <div className="message error">
                  {serviceError}{' '}
                  <button type="button" className="text-button" onClick={() => loadServices()}>{t.retry}</button>
                </div>
              )}

              <div className="workspace">
                <div>
                  <div className="result-count">
                    {loadingList ? t.loading : `${visibleServices.length} ${t.results}`}
                  </div>
                  {!loadingList && visibleServices.length === 0 && !serviceError && (
                    <div className="message">{t.empty}</div>
                  )}
                  {visibleServices.map(service => (
                    <article key={service.id} className={`service-card ${selectedId === service.id ? 'selected' : ''}`}>
                      <div className="card-meta">
                        <span className="service-pin-badge">
                          <Icon name="mapPin" size={13} />
                          {categoryLabels[service.category] ?? service.category}
                        </span>
                        <span>{service.institution}</span>
                      </div>
                      <h3>{localized(service.title, language)}</h3>
                      <p>{localized(service.summary, language)}</p>
                      <button
                        type="button"
                        className="text-button"
                        aria-expanded={selectedId === service.id}
                        onClick={() => selectServiceById(service.id)}
                      >
                        <span>{t.open}</span>
                        <Icon name="arrowRight" size={15} className={language === 'ar' ? 'icon-flip' : undefined} />
                      </button>
                    </article>
                  ))}
                </div>

                <div className="detail-panel">
                  {selectedId === null && (
                    <div className="empty-detail">
                      <div className="empty-symbol"><Icon name="compass" size={26} /></div>
                      <h3>{t.choose}</h3>
                      <p>{t.chooseText}</p>
                    </div>
                  )}
                  {selectedId !== null && detail?.status === 'loading' && (
                    <p className="empty-note">{t.detailLoading}</p>
                  )}
                  {selectedId !== null && detail?.status === 'error' && (
                    <div className="message error">
                      {t.detailError}{' '}
                      <button type="button" className="text-button" onClick={() => selectServiceById(selectedId)}>{t.retry}</button>
                    </div>
                  )}
                  {selectedId !== null && detail?.status === 'ready' && (
                    <>
                      <div className="card-meta">
                        <span>{categoryLabels[detail.value.category] ?? detail.value.category} · {detail.value.institution}</span>
                        <span>{t.version} {detail.value.version}</span>
                      </div>
                      <h2 id="detail-title" className="detail-title" ref={headingRef} tabIndex={-1}>
                        {localized(detail.value.title, language)}
                      </h2>
                      <p>{localized(detail.value.summary, language)}</p>
                      <div style={{ marginTop: 'var(--space-3)' }}>
                        <button type="button" className="btn-ghost" onClick={() => toggleListen(detail.value)}>
                          <Icon name="volume" size={16} />
                          {speaking ? t.stopListen : t.listen}
                        </button>
                      </div>
                      <h4>{t.steps}</h4>
                      <ol className="steps">
                        {detail.value.steps.map((step, index) => (
                          <li key={index}>
                            <p>{localized(step.text, language)}</p>
                            <a href={`#source-${step.source_id}`}>{t.source}</a>
                          </li>
                        ))}
                      </ol>
                      <div className="limits">
                        <h4>{t.limits}</h4>
                        <p>{localized(detail.value.limits, language)}</p>
                      </div>
                      <h4>{t.sources}</h4>
                      <p className="fine-print">{t.translation}</p>
                      <ul>
                        {detail.value.sources.map(source => (
                          <li key={source.id} id={`source-${source.id}`} className="source">
                            <h5>{source.title}</h5>
                            <div className="source-date">{t.checked} {source.checked_on}</div>
                            <p>{source.excerpt}</p>
                            <a className="official-link" href={source.url} target="_blank" rel="noopener noreferrer">
                              {t.official} <Icon name="arrowRight" size={14} className={language === 'ar' ? 'icon-flip' : undefined} />
                            </a>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              </div>
            </section>
          )}
          {tab === 'community' && <Community language={language} />}
          {tab === 'profile' && (
            <Profile
              currentUser={currentUser}
              language={language}
              theme={theme}
              onTheme={changeTheme}
              onLanguage={changeLanguage}
              onSignOut={onSignOut}
            />
          )}
          <aside className="independence">{t.notice}</aside>
        </main>
      </div>

      {/* Barre inférieure mobile inspirée de la maquette avec étoile rouge centrale */}
      <nav className="bottom-nav" aria-label={t.sections}>
        <button type="button" className={tab === 'home' ? 'on' : ''} onClick={() => switchTab('home')}>
          <Icon name="home" size={19} />
          <span>{t.tabs.home}</span>
        </button>
        <button type="button" className={tab === 'services' ? 'on' : ''} onClick={() => switchTab('services')}>
          <Icon name="mapPin" size={19} />
          <span>{t.tabs.services}</span>
        </button>
        <button
          type="button"
          className={`bottom-star-btn ${tab === 'assistant' ? 'on' : ''}`}
          onClick={() => switchTab('assistant')}
          aria-label={t.tabs.assistant}
        >
          <span className="star-disc">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 2.5l2.7 7.4h7.8l-6.3 4.6 2.4 7.5L12 17.4 5.4 22l2.4-7.5L1.5 9.9h7.8L12 2.5Z" />
            </svg>
          </span>
          <span>{t.tabs.assistant}</span>
        </button>
        <button type="button" className={tab === 'community' ? 'on' : ''} onClick={() => switchTab('community')}>
          <Icon name="megaphone" size={19} />
          <span>{t.tabs.community}</span>
        </button>
        <button type="button" className={tab === 'profile' ? 'on' : ''} onClick={() => switchTab('profile')}>
          <Icon name="user" size={19} />
          <span>{t.tabs.profile}</span>
        </button>
      </nav>

      <footer className="app-footer">
        <MedinaSkyline className="footer-medina" />
        <div className="app-footer-inner">
          <HaqqiLogo variant="inline" size={32} />
          <span>{t.footer}</span>
        </div>
      </footer>
    </div>
  );
}
