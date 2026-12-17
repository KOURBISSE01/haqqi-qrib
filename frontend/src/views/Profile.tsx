import { useState } from 'react';
import Icon from '../components/Icon';
import { LANGUAGES, type UiLanguage } from '../lib/i18n';
import { applyTextSize, getNotify, getTextSize, saveNotify, type TextSize, type Theme } from '../lib/prefs';
import { getRecent } from '../lib/recent';
import type { RecentItem } from '../lib/types';

export type ProfileUser = { uid: string; email: string | null; displayName: string | null };

type Props = {
  currentUser: ProfileUser;
  language: UiLanguage;
  theme: Theme;
  onTheme: (theme: Theme) => void;
  onLanguage: (language: UiLanguage) => void;
  onSignOut: () => void;
};

const copy = {
  fr: {
    title: 'Profil & paramètres',
    intro: 'Vos préférences restent sur cet appareil. Aucune donnée personnelle n’est partagée avec un tiers.',
    account: 'Compte',
    memberSince: 'Connecté avec Firebase',
    preferences: 'Préférences',
    language: 'Langue de l’interface',
    languageDesc: 'Arabe, français, anglais ou tamazight.',
    theme: 'Apparence',
    themeDesc: 'Clair ou sombre, selon votre confort.',
    themeLight: 'Clair',
    themeDark: 'Sombre',
    textSize: 'Taille du texte',
    textSizeDesc: 'Agrandit les textes pour une lecture plus facile.',
    textNormal: 'Normale',
    textLarge: 'Grande',
    notifications: 'Rappels locaux',
    notificationsDesc: 'Affiche un rappel dans l’application pour vos démarches en cours.',
    history: 'Historique des consultations',
    historyEmpty: 'Aucun service consulté pour le moment.',
    signOut: 'Se déconnecter',
    on: 'Activé',
    off: 'Désactivé',
  },
  ar: {
    title: 'الحساب والإعدادات',
    intro: 'تبقى تفضيلاتك على هذا الجهاز. لا تتم مشاركة أي بيانات شخصية مع طرف ثالث.',
    account: 'الحساب',
    memberSince: 'متصل عبر Firebase',
    preferences: 'التفضيلات',
    language: 'لغة الواجهة',
    languageDesc: 'العربية، الفرنسية، الإنجليزية أو الأمازيغية.',
    theme: 'المظهر',
    themeDesc: 'فاتح أو داكن حسب راحتك.',
    themeLight: 'فاتح',
    themeDark: 'داكن',
    textSize: 'حجم النص',
    textSizeDesc: 'يكبّر النصوص لقراءة أسهل.',
    textNormal: 'عادي',
    textLarge: 'كبير',
    notifications: 'تذكيرات محلية',
    notificationsDesc: 'يعرض تذكيراً داخل التطبيق لمساراتك الجارية.',
    history: 'سجل الاستشارات',
    historyEmpty: 'لم تستشر أي خدمة بعد.',
    signOut: 'تسجيل الخروج',
    on: 'مفعّل',
    off: 'معطّل',
  },
  en: {
    title: 'Profile & settings',
    intro: 'Your preferences stay on this device. No personal data is shared with third parties.',
    account: 'Account',
    memberSince: 'Signed in with Firebase',
    preferences: 'Preferences',
    language: 'Interface language',
    languageDesc: 'Arabic, French, English or Tamazight.',
    theme: 'Appearance',
    themeDesc: 'Light or dark, for your comfort.',
    themeLight: 'Light',
    themeDark: 'Dark',
    textSize: 'Text size',
    textSizeDesc: 'Enlarges text for easier reading.',
    textNormal: 'Normal',
    textLarge: 'Large',
    notifications: 'Local reminders',
    notificationsDesc: 'Shows an in-app reminder for your ongoing procedures.',
    history: 'Consultation history',
    historyEmpty: 'No service viewed yet.',
    signOut: 'Sign out',
    on: 'On',
    off: 'Off',
  },
  zgh: {
    title: 'ⴰⵎⵉⴹⴰⵏ ⴷ ⵜⵙⵖⵓⵏⵉⵏ',
    intro: 'ⵜⵉⵙⵖⵓⵏⵉⵏ ⵏⴽ ⵇⵇⵉⵎⵏⵜ ⴳ ⵓⵎⵙⵙⵓⵙⵙⵓ ⴰⴷ. ⵓⵔ ⵉⵍⵍⴰ ⵓⴱⵟⵟⵓ ⵏ ⵉⵏⵖⵎⵉⵙⵏ ⵏⴽ ⵙ ⵡⵉⵢⵢⴰⴹ.',
    account: 'ⴰⵎⵉⴹⴰⵏ',
    memberSince: 'ⵉⵣⴷⵉ ⵙ Firebase',
    preferences: 'ⵜⵉⵙⵖⵓⵏⵉⵏ',
    language: 'ⵜⵓⵜⵍⴰⵢⵜ ⵏ ⵓⵙⵙⵎⵔⵙ',
    languageDesc: 'ⵜⴰⵄⵕⴰⴱⵜ, ⵜⴰⴼⵕⴰⵏⵙⵉⵙⵜ, ⵜⴰⵏⴳⵍⵉⵣⵜ ⵏⵖ ⵜⴰⵎⴰⵣⵉⵖⵜ.',
    theme: 'ⴰⵙⴽⵉⵍ',
    themeDesc: 'ⴰⵎⵍⵍⴰⵍ ⵏⵖ ⴰⴷⴷⴰⵍ, ⵙ ⵓⵎⵏⵣⴰⵢ ⵏⴽ.',
    themeLight: 'ⴰⵎⵍⵍⴰⵍ',
    themeDark: 'ⴰⴷⴷⴰⵍ',
    textSize: 'ⵜⵉⵖⵣⵉ ⵏ ⵓⴹⵔⵉⵙ',
    textSizeDesc: 'ⵜⵙⵎⵖⵓⵔ ⵉⴹⵔⵉⵙⵏ ⵉ ⵜⵖⵔⵉ ⵜⴰⵙⵓⵍⵜ.',
    textNormal: 'ⵜⴰⵎⵉⴷⵜ',
    textLarge: 'ⵜⴰⵎⵇⵇⵔⴰⵏⵜ',
    notifications: 'ⵜⵉⵙⴽⵜⵉⵡⵉⵏ ⵜⵉⴷⵍⴰⵏⵉⵏ',
    notificationsDesc: 'ⵜⵙⵎⴰⵍ ⵜⴰⵙⴽⵜⵉⵜ ⴳ ⵓⵙⵙⵎⵔⵙ ⵉ ⵉⵎⵙⴰⵙⴰⵜⵏ ⵏⴽ.',
    history: 'ⴰⵙⵎⵓⵜⵜⴳ ⵏ ⵉⵎⵔⵣⴰ',
    historyEmpty: 'ⵓⵔ ⵜⵔⵣⵓⵜ ⵜⴰⵎⴰⵡⴰⵙⵜ ⵢⴰⴷ.',
    signOut: 'ⴼⴼⵖ',
    on: 'ⵉⵔⵎⵉⴷ',
    off: 'ⵉⵙⵔⵉⵎ',
  },
} as const;

export default function Profile({ currentUser, language, theme, onTheme, onLanguage, onSignOut }: Props) {
  const t = copy[language];
  const [textSize, setTextSize] = useState<TextSize>(() => getTextSize());
  const [notify, setNotify] = useState<boolean>(() => getNotify());
  const [recent] = useState<RecentItem[]>(() => getRecent());
  const name = currentUser.displayName || currentUser.email || '—';
  const initial = name.trim().charAt(0).toUpperCase() || 'H';

  function toggleTextSize() {
    const next: TextSize = textSize === 'large' ? 'normal' : 'large';
    setTextSize(next);
    applyTextSize(next);
  }

  function toggleNotify() {
    const next = !notify;
    setNotify(next);
    saveNotify(next);
  }

  return (
    <section className="profile" aria-labelledby="profile-title">
      <div className="section-head">
        <h2 id="profile-title">{t.title}</h2>
        <p>{t.intro}</p>
      </div>
      <div className="profile-layout">
        <div>
          <div className="profile-card">
            <h3><Icon name="user" size={18} />{t.account}</h3>
            <div className="profile-identity">
              <span className="profile-avatar" aria-hidden="true">{initial}</span>
              <div>
                <strong>{name}</strong>
                <span>{currentUser.email ?? '—'}</span>
                <span style={{ display: 'block' }}>{t.memberSince}</span>
              </div>
            </div>
          </div>
          <div className="profile-card">
            <h3><Icon name="clock" size={18} />{t.history}</h3>
            {recent.length === 0
              ? <p className="empty-note">{t.historyEmpty}</p>
              : <ul className="activity-list">
                  {recent.map(item => (
                    <li key={item.id} className="activity-item">
                      <span className="dot"><Icon name="fileText" size={16} /></span>
                      <span className="txt"><strong>{item.title}</strong></span>
                    </li>
                  ))}
                </ul>}
          </div>
        </div>
        <div>
          <div className="profile-card">
            <h3><Icon name="settings" size={18} />{t.preferences}</h3>
            <div className="pref-row">
              <div>
                <div className="pref-label">{t.language}</div>
                <div className="pref-desc">{t.languageDesc}</div>
              </div>
              <div className="lang-pills">
                {LANGUAGES.map(item => (
                  <button
                    key={item.code}
                    type="button"
                    className={item.code === language ? 'lang-pill on' : 'lang-pill'}
                    aria-pressed={item.code === language}
                    onClick={() => onLanguage(item.code)}
                  >
                    {item.native}
                  </button>
                ))}
              </div>
            </div>
            <div className="pref-row">
              <div>
                <div className="pref-label">{t.theme}</div>
                <div className="pref-desc">{t.themeDesc}</div>
              </div>
              <div className="lang-pills">
                <button
                  type="button"
                  className={theme === 'light' ? 'lang-pill on' : 'lang-pill'}
                  aria-pressed={theme === 'light'}
                  onClick={() => onTheme('light')}
                >
                  <Icon name="sun" size={14} />{t.themeLight}
                </button>
                <button
                  type="button"
                  className={theme === 'dark' ? 'lang-pill on' : 'lang-pill'}
                  aria-pressed={theme === 'dark'}
                  onClick={() => onTheme('dark')}
                >
                  <Icon name="moon" size={14} />{t.themeDark}
                </button>
              </div>
            </div>
            <div className="pref-row">
              <div>
                <div className="pref-label">{t.textSize}</div>
                <div className="pref-desc">{t.textSizeDesc}</div>
              </div>
              <button type="button" className="lang-pill" aria-pressed={textSize === 'large'} onClick={toggleTextSize}>
                {textSize === 'large' ? t.textLarge : t.textNormal}
              </button>
            </div>
            <div className="pref-row">
              <div>
                <div className="pref-label">{t.notifications}</div>
                <div className="pref-desc">{t.notificationsDesc}</div>
              </div>
              <button
                type="button"
                className="switch"
                aria-pressed={notify}
                aria-label={t.notifications}
                onClick={toggleNotify}
              />
            </div>
          </div>
          <div className="profile-card">
            <button type="button" className="danger-button" onClick={onSignOut}>
              <Icon name="logout" size={16} />{t.signOut}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
