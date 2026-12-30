import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Globe,
  LogIn,
  LogOut,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { UI_TEXT } from '../lib/i18n.ts';

export function AccountPage() {
  const { lang, user, profile, userRole, signInWithGoogle, logout, updateProfileInfo, navigate } = useApp();
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [university, setUniversity] = useState(profile?.university || '');
  const [yearOfStudy, setYearOfStudy] = useState(profile?.yearOfStudy || '');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion annulée ou impossible.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      await updateProfileInfo({
        displayName: displayName || profile?.displayName,
        university,
        yearOfStudy,
      });
      setNotice(lang === 'fr' ? 'Profil mis à jour et synchronisé.' : 'Profile updated and synced.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-[680px] mx-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-[#EBF3FC] flex items-center justify-center">
            <User className="w-6 h-6 text-[#1557B0]" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#0A2351]">
              {lang === 'fr' ? 'Connexion / Inscription facultative' : 'Optional Sign In / Registration'}
            </h1>
            <p className="text-xs text-slate-500">
              {lang === 'fr' ? 'Synchronisation gratuite et sécurisée via Google' : 'Free and secure cloud sync with Google'}
            </p>
          </div>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          {UI_TEXT[lang].guestNotice}
        </p>

        <ul className="space-y-2 text-sm text-slate-700">
          {(lang === 'fr'
            ? [
                'Historique complet des cas résolus et consultés',
                'Conservation de vos notes, copies et corrections PDF',
                'Progression détaillée par spécialité synchronisée multi-appareils',
                'Favoris et historique des examens blancs',
              ]
            : [
                'Full history of solved and consulted clinical cases',
                'Saved scores, written answers, and PDF corrections',
                'Cross-device progress synced by specialty',
                'Bookmarks and mock exam history',
              ]
          ).map((item) => (
            <li key={item} className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        {error && <p className="text-sm text-red-700">{error}</p>}

        <button
          type="button"
          onClick={handleSignIn}
          className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] text-white font-bold text-sm cursor-pointer"
        >
          <LogIn className="w-4 h-4" />
          <span>{lang === 'fr' ? 'Continuer avec Google' : 'Continue with Google'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#0A2351] text-white flex items-center justify-center font-extrabold text-xl">
            {(profile?.displayName || user.email || 'DR').slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-[#0A2351]">{profile?.displayName || user.displayName}</h1>
            <p className="text-xs text-slate-500">
              {user.email} · {userRole === 'SUPER_ADMIN' ? 'SUPER_ADMIN (Fondateur)' : userRole === 'admin' ? 'Administrateur' : userRole === 'editor' ? 'Éditeur pédagogique' : 'Étudiant'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(userRole === 'SUPER_ADMIN' || userRole === 'admin' || userRole === 'editor') && (
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A2351] text-white text-xs font-semibold cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[#F96A1B]" />
              <span>Administration</span>
            </button>
          )}
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{lang === 'fr' ? 'Déconnexion' : 'Sign out'}</span>
          </button>
        </div>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-[#0A2351]">
          {lang === 'fr' ? 'Informations académiques' : 'Academic profile'}
        </h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {lang === 'fr' ? 'Nom affiché' : 'Display name'}
            </label>
            <input
              type="text"
              value={displayName || profile?.displayName || ''}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1557B0]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {lang === 'fr' ? 'Faculté / Université' : 'University / Medical school'}
            </label>
            <input
              type="text"
              value={university}
              onChange={(e) => setUniversity(e.target.value)}
              placeholder={profile?.university || 'Ex : FSS Cotonou'}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1557B0]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {lang === 'fr' ? 'Année d’étude' : 'Year of study'}
            </label>
            <input
              type="text"
              value={yearOfStudy}
              onChange={(e) => setYearOfStudy(e.target.value)}
              placeholder={profile?.yearOfStudy || 'Ex : 4e année / Externe / Interne'}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1557B0]"
            />
          </div>
        </div>
        {notice && <p className="text-sm text-emerald-700 font-medium">{notice}</p>}
        {error && <p className="text-sm text-red-700">{error}</p>}
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-lg bg-[#1557B0] hover:bg-[#0A2351] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
        >
          {saving ? '...' : lang === 'fr' ? 'Enregistrer' : 'Save changes'}
        </button>
      </form>
    </div>
  );
}

export function SettingsPage() {
  const { lang, setLang, user, clearLocalGuestData } = useApp();
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A2351]">
        {lang === 'fr' ? 'Paramètres' : 'Settings'}
      </h1>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-[#0A2351] font-bold">
          <Globe className="w-5 h-5 text-[#1557B0]" />
          <span>{lang === 'fr' ? 'Langue de l’interface' : 'Interface language'}</span>
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setLang('fr')}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold border cursor-pointer ${
              lang === 'fr'
                ? 'bg-[#0A2351] text-white border-[#0A2351]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Français (principal)
          </button>
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold border cursor-pointer ${
              lang === 'en'
                ? 'bg-[#0A2351] text-white border-[#0A2351]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            English
          </button>
        </div>
        <p className="text-xs text-slate-500">{UI_TEXT[lang].pdfFrenchOnlyNotice}</p>
      </div>

      {!user && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-bold text-[#0A2351]">
            {lang === 'fr' ? 'Données de session locale (mode visiteur)' : 'Local guest session data'}
          </h2>
          <p className="text-xs text-slate-600">{UI_TEXT[lang].guestNotice}</p>
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>{lang === 'fr' ? 'Effacer ma session locale' : 'Clear local guest data'}</span>
            </button>
          ) : (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  clearLocalGuestData();
                  setConfirmClear(false);
                }}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer"
              >
                {lang === 'fr' ? 'Confirmer la suppression' : 'Confirm deletion'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold cursor-pointer"
              >
                {lang === 'fr' ? 'Annuler' : 'Cancel'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const FAQ_ITEMS = [
  {
    qFr: 'Pourquoi n’y a-t-il pas de QCM dans le parcours clinique principal ?',
    aFr: 'DR BALO MÉDECINE privilégie le raisonnement médical réel : les réponses ouvertes évitent de deviner au hasard et vous préparent aux examens universitaires et à la pratique clinique.',
  },
  {
    qFr: 'Dois-je obligatoirement créer un compte pour commencer ?',
    aFr: 'Non. La plateforme est accessible publiquement sans inscription. L’inscription (facultative) permet simplement de synchroniser votre historique, vos notes, vos favoris et vos téléchargements sur plusieurs appareils.',
  },
  {
    qFr: 'Comment mes réponses ouvertes sont-elles notées sur 20 ?',
    aFr: 'Chaque cas dispose d’un barème médical prédéfini sur 20 côté serveur. Un moteur d’évaluation assisté par IA analyse vos réponses en acceptant les formulations médicalement équivalentes et explique ses décisions. Un indicateur de relecture humaine apparaît en cas d’ambiguïté.',
  },
  {
    qFr: 'Quand puis-je télécharger le PDF de correction complète ?',
    aFr: 'Le PDF 1 (Énoncé) est téléchargeable à tout moment sans réponse. Le PDF 2 (Correction complète) et la vidéo explicative sont strictement verrouillés jusqu’à la soumission définitive de votre copie.',
  },
  {
    qFr: 'Dans quelle langue sont générés les PDF si j’utilise le site en anglais ?',
    aFr: 'Conformément à la charte pédagogique de DR BALO MÉDECINE, tous les documents PDF générés sont exclusivement rédigés en français.',
  },
  {
    qFr: 'Les cas cliniques remplacent-ils un avis médical réel ?',
    aFr: 'Non. Tous les cas présentés sont des scénarios pédagogiques fictifs ou anonymisés destinés uniquement à la formation des étudiants en médecine. Ils ne remplacent jamais une évaluation médicale réelle ni les protocoles hospitaliers locaux.',
  },
];

export function FaqPage() {
  const { lang, navigate } = useApp();
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-[#0A2351]">
          {lang === 'fr' ? 'Aide & Questions fréquentes' : 'Help & FAQ'}
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          {lang === 'fr'
            ? 'Tout savoir sur le fonctionnement pédagogique de DR BALO MÉDECINE.'
            : 'Everything you need to know about DR BALO MÉDECINE.'}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
        {FAQ_ITEMS.map((item, idx) => {
          const open = openIdx === idx;
          return (
            <div key={item.qFr} className="p-5">
              <button
                type="button"
                onClick={() => setOpenIdx(open ? null : idx)}
                className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
              >
                <span className="text-sm sm:text-base font-bold text-[#0A2351]">{item.qFr}</span>
                {open ? <ChevronUp className="w-5 h-5 text-[#F96A1B] shrink-0" /> : <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />}
              </button>
              {open && <p className="mt-3 text-sm text-slate-600 leading-relaxed">{item.aFr}</p>}
            </div>
          );
        })}
      </div>

      <div className="bg-[#EBF3FC] border border-blue-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-sm text-[#0A2351] font-medium">
          {lang === 'fr'
            ? 'Vous souhaitez contacter directement le fondateur du projet ?'
            : 'Want to reach the founder directly?'}
        </p>
        <button
          type="button"
          onClick={() => navigate('about')}
          className="px-4 py-2.5 rounded-lg bg-[#0A2351] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
        >
          {lang === 'fr' ? 'Voir la page À propos' : 'Visit About page'}
        </button>
      </div>
    </div>
  );
}
