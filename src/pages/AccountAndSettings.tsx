import { useEffect, useRef, useState } from 'react';
import {
  Award,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  Globe,
  KeyRound,
  LogIn,
  LogOut,
  MailCheck,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { AvatarWithBadge } from '../components/AvatarWithBadge.tsx';
import { useApp } from '../context/AppContext.tsx';
import { UI_TEXT } from '../lib/i18n.ts';
import { prepareProfilePhotoDataUrl } from '../lib/imageUtils.ts';

function mapFirebaseAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('auth/email-already-in-use')) return 'Cette adresse e-mail est déjà utilisée.';
  if (msg.includes('auth/invalid-email')) return 'Adresse e-mail invalide.';
  if (msg.includes('auth/weak-password')) return 'Le mot de passe doit contenir au moins 6 caractères.';
  if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password') || msg.includes('auth/user-not-found')) {
    return 'E-mail ou mot de passe incorrect.';
  }
  if (msg.includes('auth/too-many-requests')) return 'Trop de tentatives. Veuillez patienter avant de réessayer.';
  if (msg.includes('auth/popup-closed-by-user')) return 'Fenêtre Google fermée avant la fin de la connexion.';
  if (msg.includes('auth/operation-not-allowed')) {
    return 'La connexion par e-mail/mot de passe doit être activée dans Firebase Console (Authentication → Sign-in method). Utilisez « Continuer avec Google » en attendant.';
  }
  return msg || 'Une erreur est survenue.';
}

export function AccountPage() {
  const {
    lang,
    user,
    profile,
    userRole,
    hasBlueBadge,
    economy,
    signInWithGoogle,
    registerWithEmail,
    signInWithEmail,
    sendPasswordReset,
    resendVerificationEmail,
    logout,
    updateProfileInfo,
    showToast,
    navigate,
    pushBackOverlay,
    popBackOverlay,
  } = useApp();

  // Auth mode state (when signed out)
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'reset'>('login');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Profile editor state
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [university, setUniversity] = useState(profile?.university || '');
  const [yearOfStudy, setYearOfStudy] = useState(profile?.yearOfStudy || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Profile photo picker & preview modal
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setUniversity(profile.university || '');
      setYearOfStudy(profile.yearOfStudy || '');
    }
  }, [profile]);

  useEffect(() => {
    if (previewPhoto) {
      pushBackOverlay('photo-preview', () => setPreviewPhoto(null));
    } else {
      popBackOverlay('photo-preview');
    }
    return () => popBackOverlay('photo-preview');
  }, [previewPhoto, pushBackOverlay, popBackOverlay]);

  const handleGoogleSignIn = async () => {
    setError(null);
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!emailInput.trim()) {
      setError('Veuillez saisir votre adresse e-mail.');
      return;
    }

    setAuthBusy(true);
    try {
      if (authMode === 'reset') {
        await sendPasswordReset(emailInput);
        setNotice('Si un compte correspond à cette adresse, un e-mail de réinitialisation vient d’être envoyé.');
        showToast('success', 'E-mail de récupération envoyé');
        return;
      }

      if (authMode === 'register') {
        if (!firstName.trim() || !lastName.trim()) {
          setError('Veuillez renseigner votre prénom et votre nom.');
          return;
        }
        if (passwordInput.length < 6) {
          setError('Le mot de passe doit contenir au moins 6 caractères.');
          return;
        }
        if (passwordInput !== confirmPassword) {
          setError('Les deux mots de passe ne correspondent pas.');
          return;
        }
        await registerWithEmail({
          firstName,
          lastName,
          email: emailInput,
          password: passwordInput,
        });
        return;
      }

      await signInWithEmail(emailInput, passwordInput);
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setAuthBusy(false);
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
      showToast('success', 'Profil enregistré');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('error', 'Fichier invalide', 'Veuillez sélectionner une image (JPEG, PNG ou WebP).');
      return;
    }
    try {
      const optimized = await prepareProfilePhotoDataUrl(file);
      setPreviewPhoto(optimized);
    } catch (err) {
      showToast('error', 'Erreur photo', err instanceof Error ? err.message : 'Image invalide.');
    }
  };

  const handleConfirmPhoto = async () => {
    if (!previewPhoto) return;
    setPhotoBusy(true);
    try {
      await updateProfileInfo({ photoURL: previewPhoto });
      setPreviewPhoto(null);
      showToast('success', 'Photo de profil mise à jour', 'Synchronisée sur tous vos appareils.');
    } catch (err) {
      showToast('error', 'Échec d’enregistrement', err instanceof Error ? err.message : 'Réessayez.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleRemovePhoto = async () => {
    setPhotoBusy(true);
    try {
      await updateProfileInfo({ photoURL: '' });
      showToast('info', 'Photo supprimée', 'Vos initiales sont de nouveau affichées.');
    } catch (err) {
      showToast('error', 'Échec', err instanceof Error ? err.message : 'Réessayez.');
    } finally {
      setPhotoBusy(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-[540px] mx-auto surface-glass rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-2">
          <img
            src="/assets/aistudio/IMG-20261230-WA7106_0fe32c17.jpg"
            alt="DR BALO MÉDECINE"
            className="h-14 w-auto mx-auto mix-blend-multiply"
          />
          <h1 className="text-2xl font-extrabold text-[#0A2351]">
            {authMode === 'register'
              ? 'Créer un compte étudiant'
              : authMode === 'reset'
                ? 'Récupérer mon compte'
                : 'Connexion à DR BALO MÉDECINE'}
          </h1>
          <p className="text-xs text-slate-600">
            Synchronisez votre progression, vos pièces, vos badges d’honneur et vos certificats.
          </p>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-1.5 bg-[#DCEAF9] p-1 rounded-xl text-sm font-bold">
          <button
            type="button"
            onClick={() => {
              setAuthMode('login');
              setError(null);
              setNotice(null);
            }}
            className={`py-2 rounded-lg transition-colors cursor-pointer ${
              authMode === 'login' ? 'bg-[#0A2351] text-white' : 'text-[#0A2351] hover:bg-white/60'
            }`}
          >
            Connexion
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode('register');
              setError(null);
              setNotice(null);
            }}
            className={`py-2 rounded-lg transition-colors cursor-pointer ${
              authMode === 'register' ? 'bg-[#0A2351] text-white' : 'text-[#0A2351] hover:bg-white/60'
            }`}
          >
            Inscription
          </button>
        </div>

        <form onSubmit={handleAuthSubmit} className="space-y-3.5">
          {authMode === 'register' && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Prénom</label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Ex : Jean"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:border-[#1557B0]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nom</label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Ex : Kossi"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:border-[#1557B0]"
                  required
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Adresse e-mail</label>
            <input
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="etudiant@universite.org"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:border-[#1557B0]"
              required
            />
          </div>

          {authMode !== 'reset' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mot de passe</label>
              <input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Minimum 6 caractères"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:border-[#1557B0]"
                required
              />
            </div>
          )}

          {authMode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Confirmer le mot de passe</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Répétez votre mot de passe"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:border-[#1557B0]"
                required
              />
            </div>
          )}

          {error && <p className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{error}</p>}
          {notice && <p className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{notice}</p>}

          <button
            type="submit"
            disabled={authBusy}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0A2351] hover:bg-[#1557B0] text-white font-bold text-sm cursor-pointer disabled:opacity-60"
          >
            {authMode === 'register' ? (
              <>
                <UserPlus className="w-4 h-4" />
                <span>Créer mon compte étudiant</span>
              </>
            ) : authMode === 'reset' ? (
              <>
                <KeyRound className="w-4 h-4" />
                <span>Envoyer le lien de récupération</span>
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                <span>Se connecter</span>
              </>
            )}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs text-[#1557B0] font-semibold">
          {authMode !== 'reset' ? (
            <button
              type="button"
              onClick={() => {
                setAuthMode('reset');
                setError(null);
                setNotice(null);
              }}
              className="hover:underline cursor-pointer"
            >
              Mot de passe oublié ?
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setError(null);
                setNotice(null);
              }}
              className="hover:underline cursor-pointer"
            >
              Retour à la connexion
            </button>
          )}
          <span className="text-slate-500 font-normal">Compte étudiant automatique</span>
        </div>

        <div className="relative py-1">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-300/70" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="px-3 bg-[#EBF3FC] text-slate-500 rounded-full">ou</span>
          </div>
        </div>

        <button
          type="button"
          disabled={authBusy}
          onClick={handleGoogleSignIn}
          className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] text-white font-bold text-sm cursor-pointer disabled:opacity-60"
        >
          <LogIn className="w-4 h-4" />
          <span>Continuer avec Google</span>
        </button>

        <p className="text-xs text-slate-500 text-center leading-relaxed">
          {UI_TEXT[lang].guestNotice}
        </p>
      </div>
    );
  }

  const shownName = profile?.displayName || user.displayName || user.email?.split('@')[0] || 'DR';

  return (
    <div className="space-y-6">
      {/* Hidden Gallery Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePhotoFileChange}
      />

      {/* Profile Header Card */}
      <div className="surface-glass rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <AvatarWithBadge
            name={shownName}
            photoURL={profile?.photoURL}
            blueBadge={hasBlueBadge}
            size="xl"
          />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#0A2351]">{shownName}</h1>
              {hasBlueBadge && (
                <span className="text-xs font-bold text-[#1D9BF0]">· Vérifié</span>
              )}
            </div>
            <p className="text-xs text-slate-600">
              {user.email} · {userRole === 'SUPER_ADMIN' ? 'SUPER_ADMIN (Fondateur)' : userRole === 'admin' ? 'Administrateur' : userRole === 'editor' ? 'Éditeur pédagogique' : 'Étudiant'}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                disabled={photoBusy}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1557B0] hover:bg-[#0A2351] text-white text-xs font-semibold cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Modifier ma photo</span>
              </button>
              {profile?.photoURL && (
                <button
                  type="button"
                  disabled={photoBusy}
                  onClick={handleRemovePhoto}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Supprimer</span>
                </button>
              )}
            </div>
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
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-white text-xs font-semibold cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{lang === 'fr' ? 'Déconnexion' : 'Sign out'}</span>
          </button>
        </div>
      </div>

      {/* Email verification reminder if unverified */}
      {!user.emailVerified && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-amber-900">
            <MailCheck className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
            <div className="text-xs">
              <p className="font-bold">Adresse e-mail en attente de vérification</p>
              <p className="mt-0.5">Vérifiez votre boîte de réception pour sécuriser pleinement votre compte.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              resendVerificationEmail()
                .then(() => showToast('success', 'Lien de vérification renvoyé'))
                .catch((e) => showToast('error', 'Erreur', mapFirebaseAuthError(e)))
            }
            className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            Renvoyer le lien
          </button>
        </div>
      )}

      {/* Economy Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
        <div className="surface-glass rounded-xl p-4">
          <p className="text-xs text-slate-600 flex items-center gap-1.5">
            <Coins className="w-4 h-4 text-amber-600" />
            <span>Solde actuel</span>
          </p>
          <p className="text-xl sm:text-2xl font-extrabold text-[#0A2351] mt-1">
            {economy ? economy.coins.toLocaleString('fr-FR') : '—'}
          </p>
        </div>
        <div className="surface-glass rounded-xl p-4">
          <p className="text-xs text-slate-600">Leçons validées</p>
          <p className="text-xl sm:text-2xl font-extrabold text-[#1557B0] mt-1">
            {economy ? economy.completedLessons.length : 0}
          </p>
        </div>
        <div className="surface-glass rounded-xl p-4">
          <p className="text-xs text-slate-600 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-[#F96A1B]" />
            <span>Badges d’honneur</span>
          </p>
          <p className="text-xl sm:text-2xl font-extrabold text-[#F96A1B] mt-1">
            {economy ? economy.badges.length : 0}
          </p>
        </div>
        <div className="surface-glass rounded-xl p-4">
          <p className="text-xs text-slate-600">Certificats</p>
          <p className="text-xl sm:text-2xl font-extrabold text-emerald-700 mt-1">
            {economy ? economy.certificates.length : 0}
          </p>
        </div>
      </div>

      {/* Academic Info Form */}
      <form onSubmit={handleSave} className="surface-glass rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-[#0A2351]">
          {lang === 'fr' ? 'Informations académiques' : 'Academic profile'}
        </h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {lang === 'fr' ? 'Nom complet affiché (utilisé sur les certificats)' : 'Display name'}
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#1557B0]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {lang === 'fr' ? 'Faculté / Université' : 'University / Medical school'}
            </label>
            <input
              type="text"
              value={university}
              onChange={(e) => setUniversity(e.target.value)}
              placeholder="Ex : FSS Cotonou"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#1557B0]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {lang === 'fr' ? 'Année d’étude' : 'Year of study'}
            </label>
            <input
              type="text"
              value={yearOfStudy}
              onChange={(e) => setYearOfStudy(e.target.value)}
              placeholder="Ex : 4e année / Externe / Interne"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#1557B0]"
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

      {/* Photo Preview Modal */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-[85] bg-[#061634]/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="surface-glass rounded-2xl max-w-sm w-full p-6 space-y-5 shadow-2xl text-center">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#0A2351]">Aperçu de votre photo</h3>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="p-1.5 rounded-lg hover:bg-white/60 cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex justify-center">
              <AvatarWithBadge
                name={shownName}
                photoURL={previewPhoto}
                blueBadge={hasBlueBadge}
                size="xl"
              />
            </div>
            <p className="text-xs text-slate-600">
              Image automatiquement redimensionnée et optimisée pour un affichage rapide sur smartphone, tablette et ordinateur.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={photoBusy}
                onClick={handleConfirmPhoto}
                className="px-5 py-2 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                {photoBusy ? 'Enregistrement...' : 'Valider cette photo'}
              </button>
            </div>
          </div>
        </div>
      )}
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

      <div className="surface-glass rounded-2xl p-6 space-y-4">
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
        <div className="surface-glass rounded-2xl p-6 space-y-3">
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
    qFr: 'Comment fonctionnent les pièces, les récompenses et les badges d’honneur ?',
    aFr: 'Chaque leçon validée vous rapporte entre 60 et 100 pièces (une seule fois par leçon). Terminer toutes les leçons d’une spécialité débloque un badge d’honneur et 1 000 pièces bonus. Réussir un examen blanc semestriel (4 épreuves indépendantes) avec >= 15/20 rapporte un certificat PDF officiel, un badge d’excellence et 20 000 pièces.',
  },
  {
    qFr: 'Comment acheter une vidéo avec mes pièces ?',
    aFr: 'Certaines vidéos spécialisées coûtent des pièces. Vous devez d’abord valider les leçons préalables obligatoires, puis confirmer l’achat. Une fois achetée, la vidéo reste débloquée de façon permanente et vous pouvez la revoir autant de fois que souhaité.',
  },
  {
    qFr: 'Comment mes réponses ouvertes sont-elles notées sur 20 ?',
    aFr: 'Chaque cas dispose d’un barème médical prédéfini sur 20 côté serveur. Un moteur d’évaluation assisté par IA analyse vos réponses en acceptant les formulations médicalement équivalentes et explique ses décisions.',
  },
  {
    qFr: 'Quand puis-je télécharger le PDF de correction complète ?',
    aFr: 'Le PDF 1 (Énoncé) est téléchargeable à tout moment sans réponse. Le PDF 2 (Correction complète) et la vidéo explicative sont strictement verrouillés jusqu’à la soumission définitive de votre copie.',
  },
  {
    qFr: 'Dans quelle langue sont générés les PDF et certificats ?',
    aFr: 'Conformément à la charte pédagogique de DR BALO MÉDECINE, tous les documents PDF et certificats de mérite sont exclusivement rédigés en français.',
  },
  {
    qFr: 'Les cas cliniques remplacent-ils un avis médical réel ?',
    aFr: 'Non. Tous les cas présentés sont des scénarios pédagogiques fictifs ou anonymisés destinés uniquement à la formation des étudiants en médecine.',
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

      <div className="surface-glass rounded-2xl divide-y divide-slate-200/70">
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

      <div className="surface-glass-strong rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
