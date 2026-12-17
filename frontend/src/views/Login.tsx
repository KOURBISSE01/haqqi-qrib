import { useEffect, useState } from 'react';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { applyTheme, getLanguage, getTheme, saveLanguage, type Theme, type UiLanguage } from '../lib/prefs';
import { LANGUAGES } from '../lib/i18n';
import HaqqiLogo from '../components/HaqqiLogo';
import Icon from '../components/Icon';
import { MedinaSkyline, ZelligeCorner } from '../components/MoroccanArt';

type Mode = 'login' | 'register';

type FirebaseError = {
  code?: string;
  message?: string;
};

function isFirebaseError(value: unknown): value is FirebaseError {
  return (
    typeof value === 'object' &&
    value !== null &&
    ('code' in value || 'message' in value)
  );
}

function errorMessage(error: unknown): string {
  if (isFirebaseError(error)) {
    return error.message || error.code || 'Erreur d\'authentification';
  }
  return 'Erreur d\'authentification';
}

export default function Login() {
  const [mode, setMode] = useState<Mode>('login');
  const [language, setLanguage] = useState<UiLanguage>(() => getLanguage());
  const [theme, setTheme] = useState<Theme>(() => getTheme());
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    saveLanguage(language);
  }, [language]);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        const userRef = doc(db, 'users', cred.user.uid);
        await setDoc(userRef, {
          email: cred.user.email,
          displayName: name !== '' ? name : cred.user.email ?? null,
          createdAt: new Date().toISOString(),
        });
      }
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const copy = {
    fr: {
      title: mode === 'login' ? 'Connexion' : 'Créer un compte',
      welcome: 'Bienvenue sur Haqqi Qrib',
      subtitle: mode === 'login'
        ? 'Accédez à vos services publics, courriers décodés et suivi de quartier.'
        : 'Rejoignez la plateforme citoyenne Haqqi Qrib.',
      artTitle: 'Une plateforme citoyenne qui rapproche les services publics.',
      artSub: 'Comprendre vos démarches, décoder vos courriers administratifs et agir pour votre quartier.',
      points: [
        'Assistance intelligente en darija, arabe et français',
        'Compréhension des documents administratifs',
        'Services publics et proximité expliqués simplement',
        'Voix du quartier et initiatives locales',
      ],
      emailLabel: 'E-mail',
      passwordLabel: 'Mot de passe',
      nameLabel: 'Nom complet',
      btn: mode === 'login' ? 'Se connecter' : 'Créer mon compte',
      toggle: mode === 'login' ? 'Pas encore de compte ? S\'inscrire' : 'Déjà un compte ? Se connecter',
      themeToggle: theme === 'dark' ? 'Clair' : 'Sombre',
    },
    ar: {
      title: mode === 'login' ? 'تسجيل الدخول' : 'إنشاء حساب',
      welcome: 'مرحباً بكم في حقّي قريب',
      subtitle: mode === 'login'
        ? 'استفد من الخدمات العمومية وفهم الوثائق ومتابعة الحي.'
        : 'انضم إلى المنصة المواطنة حقّي قريب.',
      artTitle: 'منصة ذكية تقرب الخدمات من المواطن.',
      artSub: 'فهم المساطر والوثائق الإدارية، والبحث عن الخدمات القريبة، والمشاركة في تحسين الحي.',
      points: [
        'مساعدة ذكية بالدارجة والعربية والفرنسية',
        'فهم الوثائق والإجراءات الإدارية',
        'خدمات القرب مشروحة بوضوح وبمصادر رسمية',
        'صوت الحي والمشاركة في المبادرات المحلية',
      ],
      emailLabel: 'البريد الإلكتروني',
      passwordLabel: 'كلمة المرور',
      nameLabel: 'الاسم الكامل',
      btn: mode === 'login' ? 'تسجيل الدخول' : 'إنشاء حسابي',
      toggle: mode === 'login' ? 'ليس لديك حساب؟ إنشاء حساب' : 'لديك حساب؟ تسجيل الدخول',
      themeToggle: theme === 'dark' ? 'فاتح' : 'داكن',
    },
    en: {
      title: mode === 'login' ? 'Sign in' : 'Create an account',
      welcome: 'Welcome to Haqqi Qrib',
      subtitle: mode === 'login'
        ? 'Access your public services, decoded letters and neighbourhood tracking.'
        : 'Join the Haqqi Qrib civic platform.',
      artTitle: 'A civic platform bringing public services closer to citizens.',
      artSub: 'Understand procedures, decode administrative letters and take part in your neighbourhood.',
      points: [
        'Smart guidance in Darija, Arabic and French',
        'Clear understanding of administrative documents',
        'Nearby public services with dated official sources',
        'Neighbourhood voice and local initiatives',
      ],
      emailLabel: 'E-mail',
      passwordLabel: 'Password',
      nameLabel: 'Full name',
      btn: mode === 'login' ? 'Sign in' : 'Create my account',
      toggle: mode === 'login' ? 'No account yet? Sign up' : 'Already have an account? Sign in',
      themeToggle: theme === 'dark' ? 'Light' : 'Dark',
    },
    zgh: {
      title: mode === 'login' ? 'ⴽⵛⵎ' : 'ⵙⵏⵓⵍⴼⵓ ⴰⵎⵉⴹⴰⵏ',
      welcome: 'ⴰⵏⵙⵓⴼ ⵖⵔ ⵃⴰⵇⵇⵉ ⵇⵔⵉⴱ',
      subtitle: mode === 'login'
        ? 'ⴰⵖ ⵜⵉⵎⴰⵡⴰⵙⵉⵏ ⵜⵉⵎⴰⵙⵙⴰⵏⵉⵏ, ⵜⵉⵏⵙⵉⵜⵉⵏ ⴷ ⵓⵙⵎⵓⵙⵙⵓ ⵏ ⵜⴰⴷⴷⴰⵔⵜ.'
        : 'ⴷⵉⵍ ⵖⵔ ⵜⵙⵏⵎⴰⵍⵜ ⵏ ⵃⴰⵇⵇⵉ ⵇⵔⵉⴱ.',
      artTitle: 'ⵜⴰⵙⵏⵎⴰⵍⵜ ⵜⴰⵎⵖⵔⵉⴱⵉⵜ ⵉⵙⵇⵔⴰⴱⵏ ⵜⵉⵎⴰⵡⴰⵙⵉⵏ ⵖⵔ ⵓⵎⴰⵣⵉⵖ.',
      artSub: 'ⴼⵀⵎ ⵜⵉⵔⴳⵉⵏ ⴷ ⵜⵙⵏⵉⵡⵉⵏ, ⵔⵣⵓ ⵜⵉⵎⴰⵡⴰⵙⵉⵏ ⵉⵇⵔⴱⵏ, ⴷⵔⵓ ⴳ ⵜⴰⴷⴷⴰⵔⵜ.',
      points: [
        'ⵜⴰⵡⵉⵙⵉ ⵙ ⵜⴷⴰⵔⵉⵊⵜ, ⵜⴰⵄⵕⴰⴱⵜ ⴷ ⵜⴼⵕⴰⵏⵙⵉⵙⵜ',
        'ⴰⴼⵀⴰⵎ ⵏ ⵜⵙⵏⵉⵡⵉⵏ ⵜⵉⵏⵎⵙⴰⵙⴰⵏⵉⵏ',
        'ⵜⵉⵎⴰⵡⴰⵙⵉⵏ ⵉⵇⵔⴱⵏ ⵙ ⵉⵙⴰⴳⵎⵏ ⵉⵎⴰⵙⵙⴰⵏⵏ',
        'ⵉⵎⵉ ⵏ ⵜⴰⴷⴷⴰⵔⵜ ⴷ ⵜⵉⵡⵉⵙⵉ ⵜⴰⴷⵍⴰⵏⵜ',
      ],
      emailLabel: 'ⴰⵎⵉⵍ',
      passwordLabel: 'ⵜⴰⴳⵓⵔⵉ ⵜⴰⵣⵣⵓⵔⴰⵏⵜ',
      nameLabel: 'ⵉⵙⵎ ⴰⴽⴽⴰⵏ',
      btn: mode === 'login' ? 'ⴽⵛⵎ' : 'ⵙⵏⵓⵍⴼⵓ ⴰⵎⵉⴹⴰⵏ ⵉⵏⵓ',
      toggle: mode === 'login' ? 'ⵓⵔ ⵜⵍⵍⵉⵜ ⵜⵎⵉⴹⴰⵏⵜ? ⵙⵙⵏⵜⵎ' : 'ⵜⵍⵍⴰ ⵜⵎⵉⴹⴰⵏⵜ? ⴽⵛⵎ',
      themeToggle: theme === 'dark' ? 'ⴰⵎⵍⵍⴰⵍ' : 'ⴰⴷⴷⴰⵍ',
    },
  };

  const t = copy[language];

  return (
    <div className="login-screen">
      <aside className="login-art">
        <img src="/assets/minaret-lanternes.webp" alt="" className="login-bg" aria-hidden="true" />
        <ZelligeCorner className="art-zellige-top" />
        <div className="art-top">
          <HaqqiLogo variant="compact" inverted />
          <h2>{t.artTitle}</h2>
          <p>{t.artSub}</p>
          <ul className="art-points">
            {t.points.map(point => (
              <li key={point}>
                <span className="check-dot" aria-hidden="true"><Icon name="check" size={14} /></span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
        <MedinaSkyline className="login-medina" />
      </aside>

      <div className="login-main">
        <ZelligeCorner className="login-zellige-corner" />
        <div className="login-card">
          <div className="login-top-actions">
            <button
              type="button"
              className="theme-button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={language === 'fr' ? 'Changer le thème' : 'تغيير المظهر'}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={15} /> {t.themeToggle}
            </button>
            <button
              type="button"
              className="language-button"
              onClick={() => {
                const index = LANGUAGES.findIndex(item => item.code === language);
                setLanguage(LANGUAGES[(index + 1) % LANGUAGES.length].code);
              }}
            >
              <Icon name="globe" size={15} /> {LANGUAGES.find(item => item.code === language)?.native}
            </button>
          </div>
          <div className="login-logo-wrap">
            <HaqqiLogo variant="full" />
          </div>
          <h1>{t.title}</h1>
          <p className="welcome">{t.welcome}</p>
          <p className="subtitle">{t.subtitle}</p>
          {error && <div className="login-error" role="alert">{error}</div>}
          <form onSubmit={handleSubmit} className="login-form">
            <label>
              {t.emailLabel}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </label>
            {mode === 'register' && (
              <label>
                {t.nameLabel}
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                />
              </label>
            )}
            <label>
              {t.passwordLabel}
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </label>
            <button type="submit" className="login-btn">
              {t.btn}
            </button>
          </form>
          <button
            type="button"
            className="toggle-link"
            onClick={() => { setError(''); setMode(mode === 'login' ? 'register' : 'login'); }}
          >
            {t.toggle}
          </button>
        </div>
      </div>
    </div>
  );
}
