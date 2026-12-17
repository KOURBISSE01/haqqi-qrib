import { useEffect, useState } from 'react';
import { apiUrl } from './lib/api';
import { OFFLINE_DRAFT_PREFIX, saveDraftOffline } from './offline';
import { speakText, stopSpeaking } from './speech';
import { localized } from './lib/i18n';
import type { UiLanguage as Lang } from './lib/i18n';

type Text = Record<string, string>;
type DraftState = { case_id: string; text: string | null; revision: number; updated_at: string | null; pending?: boolean };
type CasePlan = {
  case_id: string;
  explanation: { text: Text; basis: string[]; reservations: Text[] };
  checklist: { id: string; text: Text; done: boolean; field_key: string | null }[];
  draft: string;
  draft_notice: string;
  provider: 'deterministic' | 'llm';
  model: string | null;
  fallback_reason: string | null;
};
type Mediator = {
  id: string; name: string; organization: string; languages: string[];
  zone: string; availability: string; skills: string[];
};
type Share = {
  id: string; mediator_id: string; mediator_name: string; field_ids: string[];
  created_at: string; revoked_at: string | null; share_token?: string;
};
type CaseFile = { id: string; fields: { id: string; label: Record<string, string>; current_value: string | null }[] };
type RequestState<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; value: T };

const text = {
  fr: {
    title: 'Une explication claire, un partage à votre choix.',
    intro: 'Les informations affichées viennent uniquement des champs confirmés du document fictif. Aucun droit n’est décidé et rien n’est transmis à une administration.',
    loading: 'Chargement…', retry: 'Réessayer', planError: 'Le plan n’a pas pu être généré.',
    explanation: 'Ce que dit le document', basis: 'Fondé sur', reservations: 'Points à confirmer',
    aiLabel: 'Reformulé par IA', aiModel: 'Modèle', deterministicLabel: 'Règles déterministes', aiFallback: 'IA indisponible ou sortie rejetée : repli sur les règles déterministes.',
    checklist: 'Votre checklist', draft: 'Brouillon de préparation', download: 'Télécharger le brouillon',
    saveDraft: 'Enregistrer le brouillon', draftSaved: 'Brouillon enregistré sur le serveur.', draftQueued: 'Brouillon conservé sur cet appareil. Il sera synchronisé au retour de la connexion.', draftConflict: 'Une version plus récente existe sur le serveur. Rechargez-la avant d’enregistrer.', reloadDraft: 'Recharger la version serveur', draftOffline: 'Vous êtes hors connexion : le brouillon est modifiable localement, sans envoi ni partage.', listening: 'Lecture en cours…', listen: 'Écouter l’explication', stopListen: 'Arrêter la lecture',
    mediator: 'Demander l’avis d’un relais fictif', mediatorIntro: 'Choisissez les seuls champs que le relais peut voir. Aucun document complet n’est partagé.',
    chooseMediator: 'Relais fictif', fields: 'Champs partagés', createShare: 'Créer le partage',
    shareReady: 'Partage créé. Le relais ne voit que les champs cochés.', shareError: 'Le partage n’a pas pu être créé.',
    shares: 'Partages accordés', revoke: 'Révoquer', revoked: 'Révoqué', active: 'Actif',
    openRelay: 'Ouvrir la vue du relais', notePlaceholder: 'Votre remarque pour la personne…', sendNote: 'Envoyer la remarque',
    notes: 'Remarques du relais', noNotes: 'Aucune remarque pour le moment.',
    noteError: 'La remarque n’a pas pu être envoyée.', noteSent: 'Remarque enregistrée.',
    relayNote: 'Vue du relais fictif — il ne voit que les champs partagés, ne confirme aucun droit et ne dépose rien.',
    fictional: 'Relais fictif de démonstration', languages: 'Langues', zone: 'Zone', availability: 'Disponibilité déclarée', skills: 'Compétences',
    close: 'Fermer', loadingRelay: 'Chargement du partage…', relayError: 'Le partage est introuvable ou a été révoqué.',
    fieldsLabel: { reference: 'Référence du dossier', date_courrier: 'Date du courrier', date_limite: 'Date limite', piece_demandee: 'Pièce demandée' } as Record<string, string>,
  },
  ar: {
    title: 'شرح واضح، ومشاركة حسب اختيارك.',
    intro: 'المعلومات المعروضة مستخرجة فقط من الحقول المؤكدة للوثيقة الافتراضية. لا يتم تقرير أي حق ولا إرسال أي طلب إلى الإدارة.',
    loading: 'جار التحميل…', retry: 'إعادة المحاولة', planError: 'تعذر إنشاء الخطة.',
    explanation: 'ما تقوله الوثيقة', basis: 'استناداً إلى', reservations: 'نقاط يجب تأكيدها',
    aiLabel: 'إعادة صياغة بالذكاء الاصطناعي', aiModel: 'النموذج', deterministicLabel: 'قواعد حتمية', aiFallback: 'الذكاء الاصطناعي غير متاح أو مخرجاته مرفوضة: الرجوع إلى القواعد الحتمية.',
    checklist: 'قائمة التحقق', draft: 'مسودة التحضير', download: 'تحميل المسودة',
    saveDraft: 'حفظ المسودة', draftSaved: 'تم حفظ المسودة على الخادم.', draftQueued: 'تم حفظ المسودة على هذا الجهاز. ستتم مزامنتها عند عودة الاتصال.', draftConflict: 'توجد نسخة أحدث على الخادم. أعد تحميلها قبل الحفظ.', reloadDraft: 'إعادة تحميل نسخة الخادم', draftOffline: 'أنت غير متصل: يمكن تعديل المسودة محلياً دون إرسال أو مشاركة.', listening: 'جار القراءة…', listen: 'استمع إلى الشرح', stopListen: 'إيقاف القراءة',
    mediator: 'طلب رأي وسيط افتراضي', mediatorIntro: 'اختر فقط الحقول التي يمكن للوسيط رؤيتها. لا تتم مشاركة الوثيقة كاملة.',
    chooseMediator: 'الوسيط الافتراضي', fields: 'الحقول المشاركة', createShare: 'إنشاء المشاركة',
    shareReady: 'تم إنشاء المشاركة. لا يرى الوسيط إلا الحقول المحددة.', shareError: 'تعذر إنشاء المشاركة.',
    shares: 'المشاركات الممنوحة', revoke: 'سحب المشاركة', revoked: 'مسحوبة', active: 'نشطة',
    openRelay: 'فتح واجهة الوسيط', notePlaceholder: 'ملاحظتك للشخص…', sendNote: 'إرسال الملاحظة',
    notes: 'ملاحظات الوسيط', noNotes: 'لا توجد ملاحظات حالياً.',
    noteError: 'تعذر إرسال الملاحظة.', noteSent: 'تم تسجيل الملاحظة.',
    relayNote: 'واجهة الوسيط الافتراضي — لا يرى إلا الحقول المشاركة ولا يؤكد أي حق ولا يودع أي طلب.',
    fictional: 'وسيط افتراضي للعرض', languages: 'اللغات', zone: 'المنطقة', availability: 'التوفر المعلن', skills: 'الكفاءات',
    close: 'إغلاق', loadingRelay: 'جار تحميل المشاركة…', relayError: 'المشاركة غير موجودة أو تم سحبها.',
    fieldsLabel: { reference: 'مرجع الملف', date_courrier: 'تاريخ المراسلة', date_limite: 'الأجل المحدد', piece_demandee: 'الوثيقة المطلوبة' } as Record<string, string>,
  },
  en: {
    title: 'A clear explanation, sharing on your terms.',
    intro: 'The information shown comes only from the confirmed fields of the fictional document. No right is decided and nothing is sent to an administration.',
    loading: 'Loading…', retry: 'Retry', planError: 'The plan could not be generated.',
    explanation: 'What the document says', basis: 'Based on', reservations: 'Points to confirm',
    aiLabel: 'Reworded by AI', aiModel: 'Model', deterministicLabel: 'Deterministic rules', aiFallback: 'AI unavailable or output rejected: fallback to deterministic rules.',
    checklist: 'Your checklist', draft: 'Preparation draft', download: 'Download the draft',
    saveDraft: 'Save the draft', draftSaved: 'Draft saved on the server.', draftQueued: 'Draft kept on this device. It will sync when connection returns.', draftConflict: 'A newer version exists on the server. Reload it before saving.', reloadDraft: 'Reload server version', draftOffline: 'You are offline: the draft can be edited locally, without sending or sharing.', listening: 'Reading…', listen: 'Listen to the explanation', stopListen: 'Stop reading',
    mediator: 'Ask a fictional relay', mediatorIntro: 'Choose only the fields the relay may see. No full document is shared.',
    chooseMediator: 'Fictional relay', fields: 'Shared fields', createShare: 'Create the share',
    shareReady: 'Share created. The relay only sees the ticked fields.', shareError: 'The share could not be created.',
    shares: 'Granted shares', revoke: 'Revoke', revoked: 'Revoked', active: 'Active',
    openRelay: 'Open the relay view', notePlaceholder: 'Your note for the person…', sendNote: 'Send the note',
    notes: 'Relay notes', noNotes: 'No notes yet.',
    noteError: 'The note could not be sent.', noteSent: 'Note saved.',
    relayNote: 'Fictional relay view — it only sees the shared fields, confirms no right and files nothing.',
    fictional: 'Fictional demonstration relay', languages: 'Languages', zone: 'Area', availability: 'Stated availability', skills: 'Skills',
    close: 'Close', loadingRelay: 'Loading the share…', relayError: 'The share was not found or was revoked.',
    fieldsLabel: { reference: 'File reference', date_courrier: 'Letter date', date_limite: 'Deadline', piece_demandee: 'Requested document' } as Record<string, string>,
  },
  zgh: {
    title: 'ⴰⵙⵏⵎⴰⵍ ⵉⵙⵙⵍⵎⴰⵏ, ⴷ ⵓⴱⴹⵓ ⵙ ⵓⵙⵜⵉ ⵏⴽ.',
    intro: 'ⵉⵏⵖⵎⵉⵙⵏ ⵉⵜⵜⵓⵙⵎⴰⵍⵏ ⴳⴰⵏ ⵙⵖⵓⵔ ⵉⴳⵔⴰⵏ ⵉⵜⵜⵓⵙⵙⵏⵜⵎⵏ ⵏ ⵜⵓⵔⴰⵢⵜ ⵜⴰⵙⵏⵓⵍⴼⴰⵏⵜ. ⵓⵔ ⵉⵜⵜⵓⵙⵎⴳⵔⴷ ⵓⵣⵔⴼ ⴷ ⵓⵔ ⵉⵜⵜⵓⵙⵓⴳⵓⵔ ⴽⵔⴰ ⵖⵔ ⵜⵎⴰⵡⴰⵙⵜ.',
    loading: 'ⴰⵔ ⵜⵜⵓⵙⴽⴰⵔ…', retry: 'ⵔⵣⵓ', planError: 'ⵜⵙⵏⵙⴰ ⵓⵔ ⵜⴰⵖⵓⵍ.',
    explanation: 'ⵎⴰⵢⴷ ⵜⵉⵏⵉ ⵜⵓⵔⴰⵢⵜ', basis: 'ⵉⴱⵏⴰ ⵅⴼ', reservations: 'ⵉⵙⴳⵔⴰⵏ ⵉⵍⵍⴰⵏ ⴰⴷ ⵜⵜⵓⵙⵙⵏⵜⵎⵏ',
    aiLabel: 'ⵉⵜⵜⵓⵙⵎⴰⵢⵏ ⵙ IA', aiModel: 'ⴰⵎⵓⴷⵉⵍ', deterministicLabel: 'ⵉⵙⵔⵉⵜⵏ ⵉⵎⵙⴰⵙⴰⵏ', aiFallback: 'IA ⵓⵔ ⵜⵍⵍⴰ ⵏⵖ ⵜⴰⵢⴰⴼⵓⵜ ⵜⵜⵓⵏⵏⴰⵏ: ⴰⵙⵓⵍⵓⵍ ⵖⵔ ⵉⵙⵔⵉⵜⵏ ⵉⵎⵙⴰⵙⴰⵏ.',
    checklist: 'ⵜⴰⵍⴳⴰⵎⵜ ⵏⴽ', draft: 'ⵜⵓⵔⴰⵢⵜ ⵏ ⵓⵙⵙⴳⵎ', download: 'ⵙⵙⵉⵙⵍ ⵜⵓⵔⴰⵢⵜ',
    saveDraft: 'ⵃⴹⵓ ⵜⵓⵔⴰⵢⵜ', draftSaved: 'ⵜⵓⵔⴰⵢⵜ ⵜⵜⵓⵃⴹⴰ ⴳ ⵓⵙⵙⵉⵔⵎ.', draftQueued: 'ⵜⵓⵔⴰⵢⵜ ⵜⵜⵓⵃⴹⴰ ⴳ ⵓⵎⵙⵔⵉⴷ ⴰⴷ. ⵜⵜⵓⵙⵎⵢⴰⵡⴰⵙ ⵎⵉ ⵢⴰⵖⵓⵍ ⵓⵙⵎⵢⴰⵡⴰⵙ.', draftConflict: 'ⵜⵍⵍⴰ ⵜⵓⵙⵙⵏⴰ ⵜⴰⵎⴰⵢⵏⵓⵜ ⴳ ⵓⵙⵙⵉⵔⵎ. ⵙⵙⵉⵙⵍ ⵜⵜ ⴷⴰⵜ ⵏ ⵓⵃⴹⵓ.', reloadDraft: 'ⵙⵙⵉⵙⵍ ⵜⵓⵙⵙⵏⴰ ⵏ ⵓⵙⵙⵉⵔⵎ', draftOffline: 'ⵓⵔ ⵜⵍⵍⵉⵜ ⵙ ⵓⵙⵎⵢⴰⵡⴰⵙ: ⵜⵓⵔⴰⵢⵜ ⵜⵣⵎⵔ ⴰⴷ ⵜⵜⵓⵙⵖⵣⵏ ⴳ ⵓⴷⵍⴰⵏ, ⴱⵍⴰ ⴰⵙⵓⴳⵓⵔ ⵏⵖ ⴰⴱⴹⵓ.', listening: 'ⴰⵔ ⵜⵜⵓⵖⵔⴰ…', listen: 'ⵙⵙⴼⵍⴷ ⵖⵔ ⵓⵙⵏⵎⴰⵍ', stopListen: 'ⵙⴱⴷ ⵜⴰⵖⵔⵉⵜ',
    mediator: 'ⵙⵓⵜⵔ ⵜⴰⵎⴰⵢⵏⵜ ⵏ ⵓⵎⵙⵏⵓⴱⴳ ⴰⵙⵏⵓⵍⴼⴰⵏ', mediatorIntro: 'ⵙⵜⵉ ⵖⵉⵔ ⵉⴳⵔⴰⵏ ⵉⵣⵎⵔ ⵓⵎⵙⵏⵓⴱⴳ ⴰⴷ ⵜⵜ ⵉⵥⵕ. ⵓⵔ ⵉⵜⵜⵓⴱⴹⴰ ⵓⵙⵏⵓⵍⴼ ⴰⴽⴽ.',
    chooseMediator: 'ⴰⵎⵙⵏⵓⴱⴳ ⴰⵙⵏⵓⵍⴼⴰⵏ', fields: 'ⵉⴳⵔⴰⵏ ⵉⵜⵜⵓⴱⴹⴰⵏ', createShare: 'ⵙⵏⵓⵍⴼⵓ ⴰⴱⴹⵓ',
    shareReady: 'ⴰⴱⴹⵓ ⵉⵜⵜⵓⵙⴽⴰⵔ. ⴰⵎⵙⵏⵓⴱⴳ ⵉⵥⵕⵕ ⵖⵉⵔ ⵉⴳⵔⴰⵏ ⵉⵜⵜⵓⵙⵜⵉⵏ.', shareError: 'ⴰⴱⴹⵓ ⵓⵔ ⵉⵜⵜⵓⵙⴽⴰⵔ.',
    shares: 'ⵉⴱⴹⵓⵜⵏ ⵉⵜⵜⵓⴼⴽⴰⵏ', revoke: 'ⵙⵔ ⴰⴱⴹⵓ', revoked: 'ⵉⵜⵜⵓⵙⵔ', active: 'ⴰⵔⵎⵉⴷ',
    openRelay: 'ⵙⵙⵏ ⵜⴰⵙⵏⴰ ⵏ ⵓⵎⵙⵏⵓⴱⴳ', notePlaceholder: 'ⵜⴰⵎⴰⵢⵜ ⵏⴽ ⵉ ⵓⴼⴳⴰⵏ…', sendNote: 'ⵙⵙⵉⵙⵍ ⵜⴰⵎⴰⵢⵜ',
    notes: 'ⵜⵉⵎⴰⵢⵉⵏ ⵏ ⵓⵎⵙⵏⵓⴱⴳ', noNotes: 'ⵓⵔ ⵜⵍⵍⵉⵏ ⵜⵉⵎⴰⵢⵉⵏ ⴷⵖⵉ.',
    noteError: 'ⵜⴰⵎⴰⵢⵜ ⵓⵔ ⵜⵜⵓⵙⵉⵙⵍ.', noteSent: 'ⵜⴰⵎⴰⵢⵜ ⵜⵜⵓⵃⴹⴰ.',
    relayNote: 'ⵜⴰⵙⵏⴰ ⵏ ⵓⵎⵙⵏⵓⴱⴳ ⴰⵙⵏⵓⵍⴼⴰⵏ — ⵉⵥⵕⵕ ⵖⵉⵔ ⵉⴳⵔⴰⵏ ⵉⵜⵜⵓⴱⴹⴰⵏ, ⵓⵔ ⵉⵙⵙⵏⵜⵎ ⵓⵣⵔⴼ ⴷ ⵓⵔ ⵉⵙⵓⴳⵓⵔ ⴽⵔⴰ.',
    fictional: 'ⴰⵎⵙⵏⵓⴱⴳ ⴰⵙⵏⵓⵍⴼⴰⵏ ⵏ ⵓⵙⵎⵓⵜⵜⴳ', languages: 'ⵜⵓⵜⵍⴰⵢⵉⵏ', zone: 'ⵜⴰⵙⴳⴰ', availability: 'ⵜⵉⵍⵍⵓⵣⵉ ⵜⵜⵓⵙⵎⴰⵍⵏ', skills: 'ⵜⵉⵥⵥⵉⴳⵉⵏ',
    close: 'ⵔⴳⵍ', loadingRelay: 'ⴰⵔ ⵜⵜⵓⵙⴽⴰⵔ ⵓⴱⴹⵓ…', relayError: 'ⴰⴱⴹⵓ ⵓⵔ ⵉⵜⵜⵓⴰⴼ ⵏⵖ ⵉⵜⵜⵓⵙⵔ.',
    fieldsLabel: { reference: 'ⵓⵟⵟⵓⵏ ⵏ ⵓⴼⴰⵢⵍ', date_courrier: 'ⴰⵣⵣⴰⵢ ⵏ ⵜⵓⵔⴰⵢⵜ', date_limite: 'ⴰⵣⵣⴰⵢ ⵉⵎⵙⴰⵙⴰⵏ', piece_demandee: 'ⵜⴰⵎⵓⵔⵜ ⵉⵜⵜⵓⵙⵓⵜⵔⵏ' } as Record<string, string>,
  },
} as const;

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(url), init);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json() as Promise<T>;
}

export default function PlanAndShare({ language, caseId, caseToken, caseFile, embedded = false }: {
  language: Lang; caseId: string; caseToken: string; caseFile: CaseFile; embedded?: boolean;
}) {
  const t = text[language];
  const [plan, setPlan] = useState<RequestState<CasePlan>>({ status: 'loading' });
  const [mediators, setMediators] = useState<Mediator[]>([]);
  const [shares, setShares] = useState<Share[]>([]);
  const [mediatorId, setMediatorId] = useState('relais-bms');
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [relay, setRelay] = useState<{ share: Share; token: string } | null>(null);
  const [relayData, setRelayData] = useState<RequestState<{ mediator: Mediator; fields: { id: string; key: string; label: Record<string, string>; current_value: string | null; extracted_values: string[] }[]; notes: { id: string; body: string; author: string; created_at: string }[] }> | null>(null);
  const [note, setNote] = useState('');
  const [retry, setRetry] = useState(0);
  const [draftText, setDraftText] = useState('');
  const [draftRevision, setDraftRevision] = useState(0);
  const [draftNotice, setDraftNotice] = useState('');
  const [draftError, setDraftError] = useState('');
  const [savingDraft, setSavingDraft] = useState(false);
  const [reading, setReading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setPlan({ status: 'loading' });
    const planCacheKey = `haqqi.plan.${caseId}`;
    const hasPendingLocalDraft = () => {
      try {
        const raw = localStorage.getItem(`${OFFLINE_DRAFT_PREFIX}${caseId}`);
        return raw ? Boolean((JSON.parse(raw) as DraftState).pending) : false;
      } catch { return false; }
    };
    const applyPlan = (value: CasePlan) => {
      setPlan({ status: 'ready', value });
      if (!hasPendingLocalDraft()) setDraftText(value.draft);
    };
    request<CasePlan>(`/cases/${caseId}/plan`, { headers: { 'X-Case-Token': caseToken }, signal: controller.signal })
      .then(value => {
        if (controller.signal.aborted) return;
        try { sessionStorage.setItem(planCacheKey, JSON.stringify(value)); } catch { /* stockage local indisponible */ }
        applyPlan(value);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        try {
          const cached = sessionStorage.getItem(planCacheKey);
          if (cached) {
            applyPlan(JSON.parse(cached) as CasePlan);
            return;
          }
        } catch { /* cache illisible */ }
        setPlan({ status: 'error' });
      });
    request<Mediator[]>('/mediators', { signal: controller.signal })
      .then(value => { if (!controller.signal.aborted) setMediators(value); })
      .catch(() => {});
    request<Share[]>(`/cases/${caseId}/shares`, { headers: { 'X-Case-Token': caseToken }, signal: controller.signal })
      .then(value => { if (!controller.signal.aborted) setShares(value); })
      .catch(() => {});
    return () => controller.abort();
  }, [caseId, caseToken, retry]);

  useEffect(() => {
    const controller = new AbortController();
    const localRaw = localStorage.getItem(`${OFFLINE_DRAFT_PREFIX}${caseId}`);
    let local: DraftState | null = null;
    try { local = localRaw ? JSON.parse(localRaw) as DraftState : null; } catch { local = null; }
    if (local?.pending) {
      setDraftText(local.text ?? '');
      setDraftRevision(local.revision);
    }
    request<DraftState>(`/cases/${caseId}/draft`, { headers: { 'X-Case-Token': caseToken }, signal: controller.signal })
      .then(value => {
        if (controller.signal.aborted) return;
        if (value.text !== null) {
          setDraftText(value.text);
          setDraftRevision(value.revision);
        }
      })
      .catch(() => { /* hors connexion : le brouillon local reste affiché */ });
    return () => controller.abort();
  }, [caseId, caseToken, retry]);

  useEffect(() => {
    if (!relay) return;
    const controller = new AbortController();
    setRelayData({ status: 'loading' });
    request<{ mediator: Mediator; fields: { id: string; key: string; label: Record<string, string>; current_value: string | null; extracted_values: string[] }[]; notes: { id: string; body: string; author: string; created_at: string }[] }>(
      `/shares/${relay.share.id}`,
      { headers: { 'X-Share-Token': relay.token }, signal: controller.signal },
    )
      .then(value => { if (!controller.signal.aborted) setRelayData({ status: 'ready', value }); })
      .catch(() => { if (!controller.signal.aborted) setRelayData({ status: 'error' }); });
    return () => controller.abort();
  }, [relay, note]);

  function downloadDraft() {
    if (plan.status !== 'ready') return;
    const blob = new Blob([draftText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `brouillon-fictif-${caseId}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function saveDraft() {
    setSavingDraft(true); setDraftError(''); setDraftNotice('');
    const key = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    try {
      const result = await saveDraftOffline(caseId, caseToken, draftText, draftRevision, key);
      if (result.status === 'saved') {
        setDraftRevision(result.revision ?? draftRevision + 1);
        setDraftNotice(t.draftSaved);
      } else if (result.status === 'offline') {
        setDraftNotice(t.draftQueued);
      } else {
        setDraftError(t.draftConflict);
      }
    } catch { setDraftError(t.draftConflict); } finally { setSavingDraft(false); }
  }

  async function reloadServerDraft() {
    setSavingDraft(true); setDraftError('');
    try {
      const value = await request<DraftState>(`/cases/${caseId}/draft`, { headers: { 'X-Case-Token': caseToken } });
      if (value.text !== null) { setDraftText(value.text); setDraftRevision(value.revision); setDraftNotice(t.draftSaved); }
    } catch { setDraftError(t.draftConflict); } finally { setSavingDraft(false); }
  }

  async function toggleReading() {
    if (reading) { stopSpeaking(); setReading(false); return; }
    if (plan.status !== 'ready') return;
    setReading(true);
    const ok = await speakText(localized(plan.value.explanation.text, language), language, () => setReading(false));
    if (!ok) setReading(false);
  }

  async function createShare() {
    if (selectedFields.length === 0) { setError(t.shareError); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      const created = await request<Share>(`/cases/${caseId}/shares`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Case-Token': caseToken },
        body: JSON.stringify({ mediator_id: mediatorId, field_ids: selectedFields }),
      });
      setShares(previous => [...previous, created]);
      setSelectedFields([]);
      setNotice(t.shareReady);
    } catch { setError(t.shareError); } finally { setBusy(false); }
  }

  async function revokeShare(shareId: string) {
    setBusy(true); setError('');
    try {
      const response = await fetch(apiUrl(`/cases/${caseId}/shares/${shareId}`), {
        method: 'DELETE', headers: { 'X-Case-Token': caseToken },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setShares(previous => previous.map(share => share.id === shareId ? { ...share, revoked_at: new Date().toISOString() } : share));
      if (relay?.share.id === shareId) setRelay(null);
    } catch { setError(t.shareError); } finally { setBusy(false); }
  }

  async function sendNote() {
    if (!relay || !note.trim()) return;
    setBusy(true); setError('');
    try {
      const response = await fetch(apiUrl(`/shares/${relay.share.id}/notes`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Share-Token': relay.token },
        body: JSON.stringify({ body: note.trim() }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setNote(''); setNotice(t.noteSent);
      setRelayData(null);
    } catch { setError(t.noteError); } finally { setBusy(false); }
  }

  return <section id="plan" className={embedded ? 'plan-section embedded' : 'plan-section'} aria-labelledby={embedded ? undefined : 'plan-title'}>
    {!embedded && <><h2 id="plan-title">{t.title}</h2>
    <p className="section-intro">{t.intro}</p></>}
    {plan.status === 'loading' && <p role="status">{t.loading}</p>}
    {plan.status === 'error' && <div className="message error" role="alert"><p>{t.planError}</p><button onClick={() => setRetry(v => v + 1)}>{t.retry}</button></div>}
    {plan.status === 'ready' && <div className="plan-grid">
      <article className="plan-card">
        <h3>{t.explanation}</h3>
        <div className="voice-actions"><button onClick={() => { void toggleReading(); }}>{reading ? t.stopListen : t.listen}</button></div>
        <p>{localized(plan.value.explanation.text, language)}</p>
        <p className="basis">{plan.value.provider === 'llm' ? `${t.aiLabel} · ${t.aiModel} : ${plan.value.model}` : t.deterministicLabel}{plan.value.fallback_reason ? ` · ${t.aiFallback}` : ''}</p>
        {plan.value.explanation.reservations.length > 0 && <aside className="reservations"><h4>{t.reservations}</h4>{plan.value.explanation.reservations.map((item, index) => <p key={index}>{localized(item, language)}</p>)}</aside>}
        <p className="basis">{t.basis} : {plan.value.explanation.basis.length > 0 ? plan.value.explanation.basis.join(', ') : '—'}</p>
        <h3>{t.checklist}</h3>
        <ul className="checklist">{plan.value.checklist.map(item => <li key={item.id}>{localized(item.text, language)}</li>)}</ul>
        <h3>{t.draft}</h3>
        {!navigator.onLine && <p className="case-warning" role="status">{t.draftOffline}</p>}
        <label htmlFor={`draft-${caseId}`}>{t.draft}</label>
        <textarea id={`draft-${caseId}`} className="draft-editor" value={draftText} maxLength={20000} onChange={event => setDraftText(event.target.value)} />
        <div className="draft-actions">
          <button className="primary" disabled={savingDraft} onClick={saveDraft}>{savingDraft ? t.loading : t.saveDraft}</button>
          <button onClick={downloadDraft}>{t.download}</button>
          {draftError && <button onClick={reloadServerDraft}>{t.reloadDraft}</button>}
        </div>
        {draftNotice && <p className="message" role="status">{draftNotice}</p>}
        {draftError && <p className="message error" role="alert">{draftError}</p>}
      </article>
      <article className="plan-card share-card">
        <h3>{t.mediator}</h3>
        <p>{t.mediatorIntro}</p>
        <label htmlFor="mediator">{t.chooseMediator}</label>
        <select id="mediator" value={mediatorId} onChange={event => setMediatorId(event.target.value)}>
          {mediators.map(mediator => <option key={mediator.id} value={mediator.id}>{mediator.name} — {mediator.zone}</option>)}
        </select>
        <fieldset className="field-choice"><legend>{t.fields}</legend>
          {caseFile.fields.map(field => <label key={field.id} className="check-row"><input type="checkbox" checked={selectedFields.includes(field.id)} onChange={() => setSelectedFields(previous => previous.includes(field.id) ? previous.filter(item => item !== field.id) : [...previous, field.id])} />{localized(field.label, language)} — <bdi>{field.current_value ?? '—'}</bdi></label>)}
        </fieldset>
        <button className="primary" disabled={busy || selectedFields.length === 0} onClick={createShare}>{t.createShare}</button>
        {shares.length > 0 && <><h3>{t.shares}</h3><ul className="share-list">{shares.map(share => <li key={share.id}>
          <span>{share.mediator_name} · {share.field_ids.length} {t.fields.toLowerCase()} · <em>{share.revoked_at ? t.revoked : t.active}</em></span>
          {!share.revoked_at && share.share_token && <button className="text-button" onClick={() => { setRelay({ share, token: share.share_token! }); setRelayData({ status: 'loading' }); }}>{t.openRelay}</button>}
          {!share.revoked_at && <button className="danger-button" disabled={busy} onClick={() => revokeShare(share.id)}>{t.revoke}</button>}
        </li>)}</ul></>}
      </article>
    </div>}
    {relay && <div className="relay-panel" role="region" aria-label={t.relayNote}>
      <div className="relay-head"><p className="relay-label">{t.fictional}</p><button onClick={() => setRelay(null)}>{t.close}</button></div>
      <p className="relay-warning">{t.relayNote}</p>
      {relayData?.status === 'loading' && <p role="status">{t.loadingRelay}</p>}
      {relayData?.status === 'error' && <p className="message error">{t.relayError}</p>}
      {relayData?.status === 'ready' && <>
        <p><strong>{relayData.value.mediator.name}</strong> — {relayData.value.mediator.organization}</p>
        <dl className="relay-dl"><dt>{t.languages}</dt><dd>{relayData.value.mediator.languages.join(', ')}</dd><dt>{t.zone}</dt><dd>{relayData.value.mediator.zone}</dd><dt>{t.availability}</dt><dd>{relayData.value.mediator.availability}</dd><dt>{t.skills}</dt><dd>{relayData.value.mediator.skills.join(', ')}</dd></dl>
        <h4>{t.fields}</h4>
        <ul>{relayData.value.fields.map(field => <li key={field.id}>{localized(field.label, language)} : <bdi>{field.current_value ?? '—'}</bdi></li>)}</ul>
        <h4>{t.notes}</h4>
        {relayData.value.notes.length === 0 ? <p>{t.noNotes}</p> : <ul>{relayData.value.notes.map(item => <li key={item.id}><strong>{item.author}</strong> — {item.body}</li>)}</ul>}
        <label htmlFor="relay-note">{t.notes}</label>
        <textarea id="relay-note" value={note} maxLength={1000} placeholder={t.notePlaceholder} onChange={event => setNote(event.target.value)} />
        <button className="primary" disabled={busy || !note.trim()} onClick={sendNote}>{t.sendNote}</button>
      </>}
    </div>}
    {error && <p className="message error" role="alert">{error}</p>}
    {notice && <p className="message" role="status">{notice}</p>}
  </section>;
}
