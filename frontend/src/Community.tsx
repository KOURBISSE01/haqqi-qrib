import { useEffect, useState } from 'react';
import { apiUrl } from './lib/api';
import type { UiLanguage as Lang } from './lib/i18n';

type Proposal = {
  id: string; title: string; body: string; zone: string;
  status: 'pending' | 'published' | 'rejected' | 'retracted';
  created_at: string; reviewed_at: string | null; review_note: string | null;
  support_count: number; supported_by_me: boolean;
};
type ActionEvent = { status: string; note: string; evidence: string; created_at: string };
type CommunityAction = {
  id: string; proposal_id: string; title: string; owner: string;
  due_date: string; status: string; created_at: string; events: ActionEvent[];
};
type Participant = { id: string; token: string };
type RequestState<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; value: T };

const text = {
  fr: {
    title: 'Proposer, discuter, suivre ce qui est fait.',
    intro: 'Les propositions publiées sont publiques et modérées. Un dossier de document reste privé : n’y copiez jamais de données personnelles.',
    loading: 'Chargement…', retry: 'Réessayer', loadError: 'Les propositions de quartier sont indisponibles.',
    titleLabel: 'Titre de la proposition', bodyLabel: 'Décrivez le besoin ou l’action utile pour le quartier',
    zoneLabel: 'Quartier ou zone (sans adresse précise)', consent: 'Je confirme que ce texte est public, sans donnée personnelle, et accepte sa modération.',
    submit: 'Proposer pour modération', submitError: 'La proposition n’a pas pu être envoyée. Vérifiez qu’elle ne contient aucune donnée personnelle.',
    sent: 'Proposition envoyée. Elle reste invisible du public jusqu’à la modération.',
    none: 'Aucune proposition publiée pour le moment.', emptyPublic: 'Aucune proposition n’est encore publiée.',
    support: 'Soutenir', supported: 'Soutenu', unsupport: 'Retirer mon soutien', supportError: 'Le soutien n’a pas pu être modifié.',
    retract: 'Retirer ma proposition', retractError: 'Seul l’auteur peut retirer cette proposition.',
    pending: 'En attente de modération', published: 'Publiée', rejected: 'Refusée', retracted: 'Retirée',
    moderation: 'Modération de démonstration', moderatorToken: 'Jeton de modération de l’équipe',
    reviewNote: 'Motif ou commentaire de modération', publish: 'Publier', reject: 'Refuser',
    actionTitle: 'Intitulé de l’action', actionOwner: 'Responsable fictif', actionDue: 'Échéance',
    createAction: 'Créer une action de démonstration', actions: 'Actions et suivi',
    noActions: 'Aucune action documentée.', addEvent: 'Ajouter une mise à jour', eventNote: 'Note publique',
    eventEvidence: 'Justificatif public (obligatoire pour « réalisée » ou « contestée »)',
    updateError: 'La mise à jour n’a pas pu être enregistrée.',
    fictional: 'Données fictives de démonstration', moderationIntro: 'Seules les synthèses soumises sont visibles ici ; aucun dossier privé n’est accessible.',
    zone: 'Zone', author: 'Proposée', reviewed: 'Modérée', note: 'Note', date: 'Date',
    statuses: { planned: 'Planifiée', in_progress: 'En cours', done: 'Réalisée selon le coordinateur', cancelled: 'Annulée', disputed: 'Contestée' } as Record<string, string>,
  },
  ar: {
    title: 'اقترح، ناقش، وتتبع ما يتم إنجازه.',
    intro: 'المقترحات المنشورة علنية وتخضع للمراجعة. ملف الوثيقة يبقى خاصاً: لا تنسخ إليه بيانات شخصية.',
    loading: 'جار التحميل…', retry: 'إعادة المحاولة', loadError: 'مقترحات الحي غير متاحة.',
    titleLabel: 'عنوان المقترح', bodyLabel: 'صف الحاجة أو العمل المفيد للحي',
    zoneLabel: 'الحي أو المنطقة (بدون عنوان دقيق)', consent: 'أؤكد أن هذا النص علني وبدون بيانات شخصية وأقبل مراجعته.',
    submit: 'اقتراح للمراجعة', submitError: 'تعذر إرسال المقترح. تحقق من عدم وجود بيانات شخصية.',
    sent: 'تم إرسال المقترح. يبقى غير ظاهر للعموم حتى المراجعة.',
    none: 'لا توجد مقترحات منشورة حالياً.', emptyPublic: 'لم يُنشر أي مقترح بعد.',
    support: 'دعم', supported: 'مدعوم', unsupport: 'سحب الدعم', supportError: 'تعذر تعديل الدعم.',
    retract: 'سحب مقترحي', retractError: 'صاحب المقترح وحده يمكنه سحبه.',
    pending: 'في انتظار المراجعة', published: 'منشور', rejected: 'مرفوض', retracted: 'مسحوب',
    moderation: 'مراجعة تجريبية', moderatorToken: 'رمز مراجعة الفريق',
    reviewNote: 'سبب أو تعليق المراجعة', publish: 'نشر', reject: 'رفض',
    actionTitle: 'عنوان العمل', actionOwner: 'مسؤول افتراضي', actionDue: 'الأجل',
    createAction: 'إنشاء عمل تجريبي', actions: 'الأعمال والتتبع',
    noActions: 'لا يوجد عمل موثق.', addEvent: 'إضافة تحديث', eventNote: 'ملاحظة علنية',
    eventEvidence: 'مستند علني (ضروري لـ«منجز» أو «مطعون فيه»)',
    updateError: 'تعذر تسجيل التحديث.',
    fictional: 'بيانات افتراضية للعرض', moderationIntro: 'تظهر هنا فقط الملخصات المقترحة؛ لا يمكن الوصول إلى أي ملف خاص.',
    zone: 'المنطقة', author: 'مقترح في', reviewed: 'روجعت في', note: 'ملاحظة', date: 'التاريخ',
    statuses: { planned: 'مبرمج', in_progress: 'قيد التنفيذ', done: 'منجز حسب المنسق', cancelled: 'ملغى', disputed: 'مطعون فيه' } as Record<string, string>,
  },
  en: {
    title: 'Propose, discuss, follow what is done.',
    intro: 'Published proposals are public and moderated. A document file stays private: never copy personal data into it.',
    loading: 'Loading…', retry: 'Retry', loadError: 'Neighbourhood proposals are unavailable.',
    titleLabel: 'Proposal title', bodyLabel: 'Describe the need or the useful action for the neighbourhood',
    zoneLabel: 'Neighbourhood or area (no exact address)', consent: 'I confirm this text is public, contains no personal data, and accept its moderation.',
    submit: 'Submit for moderation', submitError: 'The proposal could not be sent. Check that it contains no personal data.',
    sent: 'Proposal sent. It stays invisible to the public until moderation.',
    none: 'No published proposal for now.', emptyPublic: 'No proposal is published yet.',
    support: 'Support', supported: 'Supported', unsupport: 'Remove my support', supportError: 'Support could not be changed.',
    retract: 'Remove my proposal', retractError: 'Only the author can remove this proposal.',
    pending: 'Waiting for moderation', published: 'Published', rejected: 'Rejected', retracted: 'Removed',
    moderation: 'Demonstration moderation', moderatorToken: 'Team moderation token',
    reviewNote: 'Moderation reason or comment', publish: 'Publish', reject: 'Reject',
    actionTitle: 'Action title', actionOwner: 'Fictional owner', actionDue: 'Due date',
    createAction: 'Create a demonstration action', actions: 'Actions and tracking',
    noActions: 'No documented action.', addEvent: 'Add an update', eventNote: 'Public note',
    eventEvidence: 'Public evidence (required for "done" or "disputed")',
    updateError: 'The update could not be saved.',
    fictional: 'Fictional demonstration data', moderationIntro: 'Only submitted summaries are visible here; no private file is accessible.',
    zone: 'Area', author: 'Proposed', reviewed: 'Moderated', note: 'Note', date: 'Date',
    statuses: { planned: 'Planned', in_progress: 'In progress', done: 'Done according to the coordinator', cancelled: 'Cancelled', disputed: 'Disputed' } as Record<string, string>,
  },
  zgh: {
    title: 'ⵙⵓⵎⵔ, ⵎⵙⴰⵡⴰⵍ, ⵙⵙⵎⵓⵙⵙⵓ ⵎⴰⵢⴷ ⵉⵜⵜⵓⵙⴽⴰⵔⵏ.',
    intro: 'ⵉⵙⵓⵎⵔⴰⵏ ⵉⵜⵜⵓⵙⵓⴳⵔⵏ ⴳⴰⵏ ⴰⵎⴰⵜⴰⵢ ⴷ ⵜⵜⵓⵙⵙⵏⵜⵎⵏ. ⴰⴼⴰⵢⵍ ⵏ ⵜⵎⵓⵔⵜ ⵉⵇⵇⵉⵎ ⴰⴷⵍⴰⵏ: ⴰⴷ ⵜⴰⵙⵜ ⵉⵏⵖⵎⵉⵙⵏ ⵓⴷⵎⴰⵡⴰⵏⵏ.',
    loading: 'ⴰⵔ ⵜⵜⵓⵙⴽⴰⵔ…', retry: 'ⵔⵣⵓ', loadError: 'ⵉⵙⵓⵎⵔⴰⵏ ⵏ ⵜⴰⴷⴷⴰⵔⵜ ⵓⵔ ⵍⵍⵉⵏ.',
    titleLabel: 'ⴰⵣⵡⵍ ⵏ ⵓⵙⵓⵎⵔ', bodyLabel: 'ⵙⵏⵎⴰⵍ ⵜⴰⵔⵎⵜ ⵏⵖ ⵜⴰⵎⵢⴰⵡⴰⵙⵜ ⵜⴰⵏⴰⴼⴰⵢⵜ ⵉ ⵜⴰⴷⴷⴰⵔⵜ',
    zoneLabel: 'ⵜⴰⴷⴷⴰⵔⵜ ⵏⵖ ⵜⴰⵙⴳⴰ (ⴱⵍⴰ ⴰⵏⵙⴰ ⴰⵎⵙⴰⵙⴰⵏ)', consent: 'ⵙⵙⵏⵜⵎⵖ ⵎⴰⵙ ⴰⴹⵔⵉⵙ ⴰⴷ ⴰⵎⴰⵜⴰⵢ, ⴱⵍⴰ ⵉⵏⵖⵎⵉⵙⵏ ⵓⴷⵎⴰⵡⴰⵏⵏ, ⴷ ⵇⴱⵍⵖ ⴰⵙⵙⵏⵜⵎ ⵏⵙ.',
    submit: 'ⵙⵓⵎⵔ ⵉ ⵓⵙⵙⵏⵜⵎ', submitError: 'ⴰⵙⵓⵎⵔ ⵓⵔ ⵉⵜⵜⵓⵙⵉⵙⵍ. ⵙⵙⵏⵜⵎ ⵎⴰⵙ ⵓⵔ ⵉⵍⵍⴰ ⴳⵉⵙ ⵓⵏⵖⵎⵉⵙ ⵓⴷⵎⴰⵡⴰⵏ.',
    sent: 'ⴰⵙⵓⵎⵔ ⵉⵜⵜⵓⵙⵉⵙⵍ. ⵉⵇⵇⵉⵎ ⵓⵔ ⵉⵜⵜⵓⵥⵕⵕⴰ ⵖⵔ ⵓⵎⴰⵜⴰⵢ ⴰⵔ ⵓⵙⵙⵏⵜⵎ.',
    none: 'ⵓⵔ ⵉⵍⵍⴰ ⵓⵙⵓⵎⵔ ⵉⵜⵜⵓⵙⵓⴳⵔⵏ ⴷⵖⵉ.', emptyPublic: 'ⵓⵔ ⵉⵜⵜⵓⵙⵓⴳⵔ ⵓⵙⵓⵎⵔ ⴷⵖⵉ.',
    support: 'ⵙⵙⴷⴷⵉⴷ', supported: 'ⵉⵜⵜⵓⵙⵙⴷⴷⵉⴷ', unsupport: 'ⴽⴽⵙ ⴰⵙⵙⵓⴷⴷⵉⴷ ⵉⵏⵓ', supportError: 'ⴰⵙⵙⵓⴷⴷⵉⴷ ⵓⵔ ⵉⵜⵜⵓⵙⵏⴼⵍ.',
    retract: 'ⴽⴽⵙ ⴰⵙⵓⵎⵔ ⵉⵏⵓ', retractError: 'ⵖⵉⵔ ⴰⵎⵙⵓⵎⵔ ⵉⵣⵎⵔ ⴰⴷ ⵉⴽⴽⵙ ⴰⵙⵓⵎⵔ ⴰⴷ.',
    pending: 'ⴰⵔ ⵉⵔⴰⵊⴰ ⵓⵙⵙⵏⵜⵎ', published: 'ⵉⵜⵜⵓⵙⵓⴳⵔ', rejected: 'ⵉⵜⵜⵓⵏⵏⴰⵏ', retracted: 'ⵉⵜⵜⵓⴽⴽⵙ',
    moderation: 'ⴰⵙⵙⵏⵜⵎ ⴰⵙⵎⵓⵜⵜⴳ', moderatorToken: 'ⵜⴰⴽⵓⴷⵜ ⵏ ⵓⵙⵙⵏⵜⵎ ⵏ ⵜⵔⴰⴱⴱⵓⵜ',
    reviewNote: 'ⴰⵙⵙⴰⴳⵯ ⵏⵖ ⴰⵙⵎⵏⵉⴷ ⵏ ⵓⵙⵙⵏⵜⵎ', publish: 'ⵙⵓⴳⵔ', reject: 'ⴰⵏⵏ',
    actionTitle: 'ⴰⵣⵡⵍ ⵏ ⵜⵎⵢⴰⵡⴰⵙⵜ', actionOwner: 'ⴰⵎⵙⵙⵓⵔⴰⵏ ⴰⵙⵏⵓⵍⴼⴰⵏ', actionDue: 'ⴰⵣⵣⴰⵢ ⵉⵎⵙⴰⵙⴰⵏ',
    createAction: 'ⵙⵏⵓⵍⴼⵓ ⵜⴰⵎⵢⴰⵡⴰⵙⵜ ⵜⴰⵙⵎⵓⵜⵜⴳⵜ', actions: 'ⵜⵉⵎⵢⴰⵡⴰⵙⵉⵏ ⴷ ⵓⵙⵎⵓⵙⵙⵓ',
    noActions: 'ⵓⵔ ⵜⵍⵍⴰ ⵜⵎⵢⴰⵡⴰⵙⵜ ⵜⵜⵓⵙⵙⵏⵜⵎⵜ.', addEvent: 'ⵔⵏⵓ ⴰⵙⵏⴼⵍ', eventNote: 'ⵜⴰⵎⴰⵢⵜ ⵜⴰⵎⴰⵜⴰⵢⵜ',
    eventEvidence: 'ⴰⵙⴰⴳⵎ ⴰⵎⴰⵜⴰⵢ (ⵉⵍⵍⴰ ⴼⵍⵍⴰⵙ ⵉ «ⵉⵜⵜⵓⵙⴽⴰⵔ» ⵏⵖ «ⵉⵜⵜⵓⵏⵏⴰⵏ»)',
    updateError: 'ⴰⵙⵏⴼⵍ ⵓⵔ ⵉⵜⵜⵓⵃⴹⴰ.',
    fictional: 'ⵉⵏⵖⵎⵉⵙⵏ ⵉⵙⵏⵓⵍⴼⴰⵏⵏ ⵏ ⵓⵙⵎⵓⵜⵜⴳ', moderationIntro: 'ⵖⵉⵔ ⵉⴳⵣⵎⴰⵏ ⵉⵜⵜⵓⵙⵓⵎⵔⵏ ⵉⵜⵜⵓⵥⵕⵕⴰⵏ ⴳ ⵉⵏⵏ; ⵓⵔ ⵉⵍⵍⴰ ⵓⴼⴰⵢⵍ ⴰⴷⵍⴰⵏ ⵉⵣⵎⵔ ⴰⴷ ⵜⵜ ⵉⵥⵕ.',
    zone: 'ⵜⴰⵙⴳⴰ', author: 'ⵉⵜⵜⵓⵙⵓⵎⵔ', reviewed: 'ⵉⵜⵜⵓⵙⵙⵏⵜⵎ', note: 'ⵜⴰⵎⴰⵢⵜ', date: 'ⴰⵣⵣⴰⵢ',
    statuses: { planned: 'ⵉⵜⵜⵓⵙⵎⴰⵍ', in_progress: 'ⴳ ⵓⵙⵙⵎⵔⵙ', done: 'ⵉⵜⵜⵓⵙⴽⴰⵔ ⵙ ⵓⵎⵙⵓⵙⵙⵓ', cancelled: 'ⵉⵜⵜⵓⵙⵔ', disputed: 'ⵉⵜⵜⵓⵏⵏⴰⵏ' } as Record<string, string>,
  },
} as const;

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(url), init);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json() as Promise<T>;
}

export default function Community({ language }: { language: Lang }) {
  const t = text[language];
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [proposals, setProposals] = useState<RequestState<Proposal[]>>({ status: 'loading' });
  const [moderation, setModeration] = useState(false);
  const [moderatorToken, setModeratorToken] = useState('');
  const [pending, setPending] = useState<RequestState<Proposal[]>>({ status: 'ready', value: [] });
  const [actions, setActions] = useState<Record<string, CommunityAction[]>>({});
  const [form, setForm] = useState({ title: '', body: '', zone: '', consent: false });
  const [reviewNote, setReviewNote] = useState('');
  const [actionForm, setActionForm] = useState({ title: '', owner: '', due: '' });
  const [eventForm, setEventForm] = useState<Record<string, { status: string; note: string; evidence: string }>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setProposals({ status: 'loading' });
    request<Proposal[]>('/proposals', { headers: participant ? { 'X-Participant-Id': participant.id } : {}, signal: controller.signal })
      .then(value => { if (!controller.signal.aborted) setProposals({ status: 'ready', value }); })
      .catch(() => { if (!controller.signal.aborted) setProposals({ status: 'error' }); });
    return () => controller.abort();
  }, [participant, retry]);

  useEffect(() => {
    if (!moderation || !moderatorToken) return;
    const controller = new AbortController();
    request<Proposal[]>('/proposals?include_pending=true', { signal: controller.signal })
      .then(value => { if (!controller.signal.aborted) setPending({ status: 'ready', value: value.filter(item => item.status === 'pending' || item.status === 'published') }); })
      .catch(() => { if (!controller.signal.aborted) setPending({ status: 'error' }); });
    return () => controller.abort();
  }, [moderation, moderatorToken, retry]);

  useEffect(() => {
    if (proposals.status !== 'ready') return;
    const published = proposals.value.filter(item => item.status === 'published');
    Promise.all(published.map(item => request<CommunityAction[]>(`/proposals/${item.id}/actions`).catch(() => [])))
      .then(values => setActions(Object.fromEntries(published.map((item, index) => [item.id, values[index]]))));
  }, [proposals]);

  async function ensureParticipant(): Promise<Participant> {
    if (participant) return participant;
    const created = await request<Participant>('/participants', { method: 'POST' });
    setParticipant(created);
    return created;
  }

  async function submitProposal() {
    setBusy(true); setError(''); setNotice('');
    try {
      const active = await ensureParticipant();
      const response = await fetch(apiUrl('/proposals'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Participant-Id': active.id, 'X-Participant-Token': active.token },
        body: JSON.stringify(form),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setForm({ title: '', body: '', zone: '', consent: false });
      setNotice(t.sent);
    } catch { setError(t.submitError); } finally { setBusy(false); }
  }

  async function toggleSupport(proposal: Proposal) {
    setBusy(true); setError('');
    try {
      const active = await ensureParticipant();
      const response = await fetch(apiUrl(`/proposals/${proposal.id}/support`), {
        method: proposal.supported_by_me ? 'DELETE' : 'PUT',
        headers: { 'X-Participant-Id': active.id, 'X-Participant-Token': active.token },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const result = await response.json() as { support_count: number; supported_by_me: boolean };
      setProposals(previous => previous.status === 'ready' ? {
        status: 'ready',
        value: previous.value.map(item => item.id === proposal.id ? { ...item, ...result } : item),
      } : previous);
    } catch { setError(t.supportError); } finally { setBusy(false); }
  }

  async function retractProposal(proposalId: string) {
    setBusy(true); setError('');
    try {
      const active = await ensureParticipant();
      const response = await fetch(apiUrl(`/proposals/${proposalId}`), {
        method: 'DELETE',
        headers: { 'X-Participant-Id': active.id, 'X-Participant-Token': active.token },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setProposals(previous => previous.status === 'ready' ? {
        status: 'ready',
        value: previous.value.filter(item => item.id !== proposalId),
      } : previous);
    } catch { setError(t.retractError); } finally { setBusy(false); }
  }

  async function review(proposalId: string, decision: 'published' | 'rejected') {
    setBusy(true); setError('');
    try {
      const response = await fetch(apiUrl(`/proposals/${proposalId}/review`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Moderator-Token': moderatorToken },
        body: JSON.stringify({ decision, note: reviewNote }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setReviewNote('');
      setRetry(value => value + 1);
    } catch { setError(t.submitError); } finally { setBusy(false); }
  }

  async function createAction(proposalId: string) {
    setBusy(true); setError('');
    try {
      const response = await fetch(apiUrl(`/proposals/${proposalId}/actions`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Moderator-Token': moderatorToken },
        body: JSON.stringify({ proposal_id: proposalId, title: actionForm.title, owner: actionForm.owner, due_date: actionForm.due }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setActionForm({ title: '', owner: '', due: '' });
      setRetry(value => value + 1);
    } catch { setError(t.updateError); } finally { setBusy(false); }
  }

  async function addEvent(actionId: string) {
    const form = eventForm[actionId] ?? { status: 'in_progress', note: '', evidence: '' };
    setBusy(true); setError('');
    try {
      const response = await fetch(apiUrl(`/actions/${actionId}/events`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Moderator-Token': moderatorToken },
        body: JSON.stringify(form),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setEventForm(previous => ({ ...previous, [actionId]: { status: 'in_progress', note: '', evidence: '' } }));
      setRetry(value => value + 1);
    } catch { setError(t.updateError); } finally { setBusy(false); }
  }

  return <section id="community" className="community-section" aria-labelledby="community-title">
    <h2 id="community-title">{t.title}</h2>
    <p className="section-intro">{t.intro}</p>
    <div className="community-layout">
      <article className="plan-card">
        <h3>{t.submit}</h3>
        <label htmlFor="proposal-title">{t.titleLabel}</label>
        <input id="proposal-title" value={form.title} maxLength={120} onChange={event => setForm({ ...form, title: event.target.value })} />
        <label htmlFor="proposal-body">{t.bodyLabel}</label>
        <textarea id="proposal-body" value={form.body} maxLength={1500} onChange={event => setForm({ ...form, body: event.target.value })} />
        <label htmlFor="proposal-zone">{t.zoneLabel}</label>
        <input id="proposal-zone" value={form.zone} maxLength={80} onChange={event => setForm({ ...form, zone: event.target.value })} />
        <label className="check-row consent-row"><input type="checkbox" checked={form.consent} onChange={event => setForm({ ...form, consent: event.target.checked })} />{t.consent}</label>
        <button className="primary" disabled={busy || !form.consent || form.title.trim().length < 5 || form.body.trim().length < 10 || form.zone.trim().length < 2} onClick={submitProposal}>{t.submit}</button>
      </article>
      <article className="plan-card">
        <div className="community-head"><h3>{t.published}</h3><label className="check-row"><input type="checkbox" checked={moderation} onChange={event => setModeration(event.target.checked)} />{t.moderation}</label></div>
        {moderation && <div className="moderator-box">
          <p>{t.moderationIntro}</p>
          <label htmlFor="moderator-token">{t.moderatorToken}</label>
          <input id="moderator-token" type="password" value={moderatorToken} onChange={event => setModeratorToken(event.target.value)} />
          {pending.status === 'ready' && pending.value.filter(item => item.status === 'pending').length > 0 && <div className="pending-list">
            {pending.value.filter(item => item.status === 'pending').map(item => <div className="pending-item" key={item.id}>
              <strong>{item.title}</strong><p>{item.body}</p><small>{t.zone} : {item.zone}</small>
              <label htmlFor={`review-note-${item.id}`}>{t.reviewNote}</label>
              <input id={`review-note-${item.id}`} value={reviewNote} maxLength={500} onChange={event => setReviewNote(event.target.value)} />
              <div className="moderator-actions"><button className="primary" disabled={busy || !moderatorToken} onClick={() => review(item.id, 'published')}>{t.publish}</button><button className="danger-button" disabled={busy || !moderatorToken} onClick={() => review(item.id, 'rejected')}>{t.reject}</button></div>
            </div>)}
          </div>}
        </div>}
        {proposals.status === 'loading' && <p role="status">{t.loading}</p>}
        {proposals.status === 'error' && <div className="message error" role="alert"><p>{t.loadError}</p><button onClick={() => setRetry(value => value + 1)}>{t.retry}</button></div>}
        {proposals.status === 'ready' && proposals.value.length === 0 && <p>{t.emptyPublic}</p>}
        {proposals.status === 'ready' && proposals.value.map(proposal => <article className="proposal" key={proposal.id}>
          <div className="proposal-head"><span className="badge">{t.published}</span><small>{t.zone} : {proposal.zone}</small></div>
          <h4>{proposal.title}</h4><p>{proposal.body}</p>
          <div className="proposal-actions">
            <button disabled={busy} onClick={() => toggleSupport(proposal)}>{proposal.supported_by_me ? t.unsupport : `${t.support} · ${proposal.support_count}`}</button>
            {participant && <button className="text-button" disabled={busy} onClick={() => retractProposal(proposal.id)}>{t.retract}</button>}
          </div>
          <h5>{t.actions}</h5>
          {(!actions[proposal.id] || actions[proposal.id].length === 0) && <p>{t.noActions}</p>}
          {actions[proposal.id]?.map(action => <div className="community-action" key={action.id}>
            <strong>{action.title}</strong><p>{t.statuses[action.status] ?? action.status} · {action.owner} · {t.date} {action.due_date}</p>
            <ol className="action-events">{action.events.map((event, index) => <li key={index}>{t.statuses[event.status] ?? event.status} — {event.note}{event.evidence ? ` · ${event.evidence}` : ''}</li>)}</ol>
            {moderation && moderatorToken && <div className="event-form">
              <label htmlFor={`event-note-${action.id}`}>{t.eventNote}</label>
              <input id={`event-note-${action.id}`} value={(eventForm[action.id] ?? { note: '' }).note} onChange={event => setEventForm({ ...eventForm, [action.id]: { ...(eventForm[action.id] ?? { status: 'in_progress', note: '', evidence: '' }), note: event.target.value } })} />
              <label htmlFor={`event-evidence-${action.id}`}>{t.eventEvidence}</label>
              <input id={`event-evidence-${action.id}`} value={(eventForm[action.id] ?? { evidence: '' }).evidence} onChange={event => setEventForm({ ...eventForm, [action.id]: { ...(eventForm[action.id] ?? { status: 'in_progress', note: '', evidence: '' }), evidence: event.target.value } })} />
              <select aria-label={t.addEvent} value={(eventForm[action.id] ?? { status: 'in_progress' }).status} onChange={event => setEventForm({ ...eventForm, [action.id]: { ...(eventForm[action.id] ?? { status: 'in_progress', note: '', evidence: '' }), status: event.target.value } })}>
                <option value="in_progress">{t.statuses.in_progress}</option><option value="done">{t.statuses.done}</option><option value="disputed">{t.statuses.disputed}</option><option value="cancelled">{t.statuses.cancelled}</option>
              </select>
              <button className="primary" disabled={busy || !(eventForm[action.id]?.note ?? '').trim()} onClick={() => addEvent(action.id)}>{t.addEvent}</button>
            </div>}
          </div>)}
          {moderation && moderatorToken && <div className="action-create">
            <label htmlFor={`action-title-${proposal.id}`}>{t.actionTitle}</label>
            <input id={`action-title-${proposal.id}`} value={actionForm.title} maxLength={120} onChange={event => setActionForm({ ...actionForm, title: event.target.value })} />
            <label htmlFor={`action-owner-${proposal.id}`}>{t.actionOwner}</label>
            <input id={`action-owner-${proposal.id}`} value={actionForm.owner} maxLength={100} onChange={event => setActionForm({ ...actionForm, owner: event.target.value })} />
            <label htmlFor={`action-due-${proposal.id}`}>{t.actionDue}</label>
            <input id={`action-due-${proposal.id}`} value={actionForm.due} maxLength={30} onChange={event => setActionForm({ ...actionForm, due: event.target.value })} />
            <button className="primary" disabled={busy || actionForm.title.trim().length < 3 || actionForm.owner.trim().length < 2 || actionForm.due.trim().length < 4} onClick={() => createAction(proposal.id)}>{t.createAction}</button>
          </div>}
        </article>)}
      </article>
    </div>
    {error && <p className="message error" role="alert">{error}</p>}
    {notice && <p className="message" role="status">{notice}</p>}
  </section>;
}
