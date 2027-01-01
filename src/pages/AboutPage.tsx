import { useEffect, useRef, useState } from 'react';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import {
  BadgeCheck,
  BookOpen,
  Camera,
  Loader2,
  MessageCircle,
  PenTool,
  Stethoscope,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { AvatarWithBadge } from '../components/AvatarWithBadge.tsx';
import { useApp } from '../context/AppContext.tsx';
import { db, SUPER_ADMIN_EMAIL } from '../lib/firebase.ts';
import { prepareProfilePhotoDataUrl } from '../lib/imageUtils.ts';

interface PublicProfileMember {
  uid: string;
  displayName: string;
  photoURL: string;
  blueBadge: boolean;
  yearOfStudy?: string;
}

export function AboutPage() {
  const {
    lang,
    user,
    profile,
    economy,
    founderPhotoUrl,
    updateProfileInfo,
    navigate,
    showToast,
    pushBackOverlay,
    popBackOverlay,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [communityMembers, setCommunityMembers] = useState<PublicProfileMember[]>([]);

  const isSuperOwner = Boolean(
    user?.email && user.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase(),
  );
  const hasBlueBadge = Boolean(profile?.blueBadge || economy?.blueBadge || isSuperOwner);
  const shownName = profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Étudiant';

  // Live real-time list of community public avatars (visible to all users)
  useEffect(() => {
    const q = query(collection(db, 'publicProfiles'), limit(24));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: PublicProfileMember[] = [];
        snap.forEach((d) => {
          const data = d.data() as Partial<PublicProfileMember>;
          if (data.uid || d.id) {
            list.push({
              uid: String(data.uid || d.id),
              displayName: String(data.displayName || 'Étudiant'),
              photoURL: String(data.photoURL || ''),
              blueBadge: Boolean(data.blueBadge),
              yearOfStudy: typeof data.yearOfStudy === 'string' ? data.yearOfStudy : '',
            });
          }
        });
        setCommunityMembers(list);
      },
      (err) => console.warn('publicProfiles read warning:', err),
    );
    return () => unsub();
  }, []);

  // Register Android back overlay for photo preview modal
  useEffect(() => {
    if (!previewPhoto) return;
    const id = 'about-profile-photo-preview';
    pushBackOverlay(id, () => setPreviewPhoto(null));
    return () => popBackOverlay(id);
  }, [previewPhoto, pushBackOverlay, popBackOverlay]);

  const handleOpenPicker = () => {
    if (!user) {
      showToast('info', 'Connexion requise', 'Connectez-vous pour ajouter votre photo de profil.');
      navigate('account');
      return;
    }
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const optimized = await prepareProfilePhotoDataUrl(file);
      setPreviewPhoto(optimized);
    } catch (err) {
      showToast('error', 'Image invalide', err instanceof Error ? err.message : 'Format non pris en charge.');
    }
  };

  const handleConfirmPhoto = async () => {
    if (!previewPhoto) return;
    setPhotoBusy(true);
    try {
      await updateProfileInfo({ photoURL: previewPhoto });
      setPreviewPhoto(null);
      showToast(
        'success',
        'Photo de profil enregistrée',
        'Visible partout sur la plateforme et pour tous les utilisateurs.',
      );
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
      showToast('info', 'Photo supprimée', 'L’avatar par défaut (initiales) est rétabli.');
    } catch (err) {
      showToast('error', 'Échec de suppression', err instanceof Error ? err.message : 'Réessayez.');
    } finally {
      setPhotoBusy(false);
    }
  };

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-8">
      {/* Intro Mission */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 space-y-4">
        <div className="flex flex-wrap items-center gap-4">
          <img
            src="/assets/aistudio/IMG-20261230-WA7106_0fe32c17.jpg"
            alt="Logo officiel DR BALO MÉDECINE"
            className="h-16 w-auto object-contain"
            referrerPolicy="no-referrer"
          />
          <div>
            <h1 className="text-3xl font-extrabold text-[#0A2351]">DR BALO MÉDECINE</h1>
            <p className="text-sm font-semibold text-[#F96A1B]">« Le diagnostic avant tout. »</p>
          </div>
        </div>
        <p className="text-sm sm:text-base text-slate-700 leading-relaxed max-w-3xl">
          {lang === 'fr'
            ? 'DR BALO MÉDECINE est une plateforme universitaire dédiée aux étudiants en médecine souhaitant consolider leurs connaissances cliniques, développer leur raisonnement diagnostique à travers des réponses ouvertes sans suggestion et se préparer efficacement aux examens universitaires.'
            : 'DR BALO MÉDECINE is a university medical learning platform dedicated to helping medical students sharpen their clinical reasoning through open-ended clinical cases, detailed corrections, and exam preparation.'}
        </p>
      </section>

      {/* MON PROFIL — Ajouter / modifier / supprimer ma photo de profil */}
      <section className="bg-white border border-blue-200/80 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-center sm:items-start gap-6 shadow-xs">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />

        <AvatarWithBadge
          name={user ? shownName : 'DR BALO'}
          photoURL={user ? profile?.photoURL : ''}
          blueBadge={Boolean(user && hasBlueBadge)}
          size="xl"
        />

        <div className="flex-1 text-center sm:text-left space-y-3 min-w-0">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0A2351]">
              {user ? shownName : 'Votre photo de profil DR BALO MÉDECINE'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-xl leading-relaxed">
              {user
                ? 'Votre photo officielle s’affiche automatiquement pour tous les utilisateurs dans la communauté, les classements, les espaces d’échanges et votre profil.'
                : 'Connectez-vous pour ajouter votre photo de profil officielle visible par toute la communauté étudiante.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
            <button
              type="button"
              disabled={photoBusy}
              onClick={handleOpenPicker}
              className="min-h-[46px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A2351] hover:bg-[#1557B0] text-white text-sm font-bold cursor-pointer transition-colors shadow-xs disabled:opacity-60"
            >
              {photoBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
              <span>{user && profile?.photoURL ? 'Modifier ma photo de profil' : 'Ajouter ma photo de profil'}</span>
            </button>

            {user && profile?.photoURL && (
              <button
                type="button"
                disabled={photoBusy}
                onClick={handleRemovePhoto}
                className="min-h-[46px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-sm font-semibold cursor-pointer transition-colors disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" />
                <span>Supprimer ma photo</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Live Community Avatars Strip — visible by everyone */}
      {communityMembers.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#1557B0]" />
            <h2 className="text-sm sm:text-base font-extrabold text-[#0A2351]">
              Communauté DR BALO MÉDECINE ({communityMembers.length})
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {communityMembers.map((member) => (
              <div
                key={member.uid}
                className="flex flex-col items-center text-center gap-2 p-3 rounded-xl bg-slate-50/70 border border-slate-100"
              >
                <AvatarWithBadge
                  name={member.displayName}
                  photoURL={member.photoURL}
                  blueBadge={member.blueBadge}
                  size="lg"
                />
                <div className="min-w-0 w-full">
                  <p className="text-xs font-bold text-[#0A2351] truncate">{member.displayName}</p>
                  {member.yearOfStudy && (
                    <p className="text-[10px] text-slate-500 truncate">{member.yearOfStudy}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* LE FONDATEUR — strictly respecting user specifications */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="bg-[#0A2351] px-6 sm:px-10 py-4">
          <h2 className="text-sm font-bold tracking-wider text-white uppercase">LE FONDATEUR</h2>
        </div>

        <div className="p-6 sm:p-10 grid md:grid-cols-12 gap-8 items-start">
          {/* Left: Founder Photo Placeholder (MD monogram) or admin-uploaded real photo */}
          <div className="md:col-span-4 flex flex-col items-center">
            <div className="relative w-56 h-64 sm:w-64 sm:h-72">
              <div className="w-full h-full rounded-2xl overflow-hidden border-2 border-[#0A2351]/15 bg-gradient-to-br from-[#0A2351] via-[#1557B0] to-[#0A2351] flex flex-col items-center justify-center shadow-sm">
                {founderPhotoUrl ? (
                  <img
                    src={founderPhotoUrl}
                    alt="Mathieu DOVONOU — Fondateur de DR BALO MÉDECINE"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="text-center text-white px-4">
                    <span className="text-6xl font-extrabold tracking-tight block">MD</span>
                    <div className="w-12 h-1 bg-[#F96A1B] rounded-full mx-auto my-3" />
                    <p className="text-xs font-medium text-blue-100">Mathieu DOVONOU</p>
                  </div>
                )}
              </div>
              <span
                className="absolute -bottom-2 -right-2 w-10 h-10 rounded-full bg-white shadow-md flex items-center justify-center border-2 border-white"
                title="Fondateur & Super Admin vérifié"
                aria-label="Badge vérifié bleu"
              >
                <BadgeCheck className="w-8 h-8 text-[#1877F2] fill-[#1877F2] stroke-white" />
              </span>
            </div>
            <p className="mt-4 text-xs text-slate-500 text-center max-w-[240px]">
              {founderPhotoUrl
                ? 'Portrait officiel vérifié du fondateur'
                : 'Emplacement réservé à la photo personnelle du fondateur (modifiable exclusivement par le SUPER_ADMIN).'}
            </p>
          </div>

          {/* Right: Presentation */}
          <div className="md:col-span-8 space-y-5">
            <div>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-[#0A2351]">Mathieu DOVONOU</h3>
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Stethoscope className="w-4 h-4 text-[#1557B0]" />
                  <span>Étudiant en médecine</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <PenTool className="w-4 h-4 text-[#F96A1B]" />
                  <span>Écrivain-poète</span>
                </span>
              </div>
            </div>

            <div className="space-y-3 text-sm sm:text-base text-slate-700 leading-relaxed">
              <p>Je suis Mathieu DOVONOU, étudiant en médecine et écrivain-poète.</p>
              <p>
                DR BALO MÉDECINE est un projet né de mon intérêt pour la médecine, l’apprentissage et le
                raisonnement clinique.
              </p>
              <p>
                À travers cette plateforme, mon ambition est de proposer aux étudiants en médecine un espace
                d’entraînement, de réflexion et d’apprentissage pratique, fondé sur des cas cliniques et des
                corrections pédagogiques de qualité.
              </p>
              <p>
                Je souhaite faire de DR BALO MÉDECINE un outil qui encourage les étudiants à développer leur
                raisonnement clinique, à approfondir leurs connaissances et à mieux se préparer aux exigences de
                leur formation médicale.
              </p>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <a
                href="https://wa.me/2290159669946"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] text-white font-bold text-sm transition-colors shadow-sm"
              >
                <MessageCircle className="w-5 h-5" />
                <span>Contacter le fondateur sur WhatsApp</span>
              </a>
              <span className="text-xs font-mono text-slate-500">+229 01 59 66 99 46</span>
            </div>
          </div>
        </div>
      </section>

      {/* Pedagogical commitment note */}
      <section className="bg-[#EBF3FC] border border-blue-200 rounded-2xl p-6 flex items-start gap-4">
        <BookOpen className="w-6 h-6 text-[#1557B0] shrink-0 mt-0.5" />
        <p className="text-xs sm:text-sm text-[#0A2351] leading-relaxed">
          Les exercices proposés sur DR BALO MÉDECINE sont des scénarios pédagogiques fictifs ou anonymisés
          destinés exclusivement à la formation. Ils ne remplacent ni une évaluation médicale réelle ni les
          protocoles hospitaliers locaux.
        </p>
      </section>

      <p className="text-center text-xs text-slate-500 pt-2">
        DR BALO MÉDECINE — Une initiative de Mathieu DOVONOU.
      </p>

      {/* Preview & confirmation modal */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-[90] bg-[#061634]/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-6 space-y-5 shadow-2xl text-center">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#0A2351]">Aperçu de votre photo de profil</h3>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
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

            <p className="text-xs text-slate-600 leading-relaxed">
              Une fois confirmée, cette photo deviendra votre photo de profil officielle, visible par tous les utilisateurs sur la plateforme.
            </p>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={photoBusy}
                onClick={() => setPreviewPhoto(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={photoBusy}
                onClick={handleConfirmPhoto}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] text-white text-sm font-bold cursor-pointer disabled:opacity-60 inline-flex items-center gap-2"
              >
                {photoBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{photoBusy ? 'Enregistrement...' : 'Valider cette photo'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
