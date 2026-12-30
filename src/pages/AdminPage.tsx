import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  BookOpen,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Image,
  Loader2,
  Lock,
  PlaySquare,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { AdminCaseEditor } from '../components/AdminCaseEditor.tsx';
import { useApp } from '../context/AppContext.tsx';
import {
  deleteAdminCase,
  fetchAdminCases,
  patchAdminCaseStatus,
  saveAdminCase,
} from '../lib/api.ts';
import { db, handleFirestoreError, OperationType, SUPER_ADMIN_EMAIL } from '../lib/firebase.ts';
import { DIFFICULTY_LABELS } from '../lib/i18n.ts';
import { AdminCasePayload, CourseStatus, StudentUserProfile, UserRole } from '../types.ts';

type AdminTab = 'cases' | 'specialties' | 'videos' | 'founder' | 'users';

export function AdminPage() {
  const {
    user,
    userRole,
    specialties,
    videos,
    founderPhotoUrl,
    refreshCatalog,
    setFounderPhotoUrlLocal,
    signInWithGoogle,
    getIdToken,
  } = useApp();

  const [tab, setTab] = useState<AdminTab>('cases');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Clinical cases management state
  const [adminCases, setAdminCases] = useState<AdminCasePayload[]>([]);
  const [loadingCases, setLoadingCases] = useState(false);
  const [caseSearch, setCaseSearch] = useState('');
  const [caseSpFilter, setCaseSpFilter] = useState('all');
  const [caseStatusFilter, setCaseStatusFilter] = useState<'all' | 'published' | 'draft' | 'ai_draft'>('all');
  const [editingCase, setEditingCase] = useState<AdminCasePayload | null | 'new'>(null);

  // New specialty form
  const [newSpName, setNewSpName] = useState('');
  const [newSpStatus, setNewSpStatus] = useState<CourseStatus>('non_commencee');
  const [newChSpId, setNewChSpId] = useState(specialties[0]?.id || 'anesthesie-reanimation');
  const [newChName, setNewChName] = useState('');

  // New video form
  const [vidTitle, setVidTitle] = useState('');
  const [vidSp, setVidSp] = useState(specialties[0]?.id || 'anesthesie-reanimation');
  const [vidUrl, setVidUrl] = useState('');
  const [vidDuration, setVidDuration] = useState('10:00');
  const [vidCorrectionOnly, setVidCorrectionOnly] = useState(false);

  // Founder photo form
  const [photoInput, setPhotoInput] = useState(founderPhotoUrl);

  // Users list (admin only)
  const [usersList, setUsersList] = useState<StudentUserProfile[]>([]);

  useEffect(() => {
    setPhotoInput(founderPhotoUrl);
  }, [founderPhotoUrl]);

  const isFullAdmin = userRole === 'SUPER_ADMIN' || userRole === 'admin';
  const isSuperAdmin = userRole === 'SUPER_ADMIN';
  const canAccessAdmin = isFullAdmin || userRole === 'editor';

  const loadAdminCases = useCallback(async () => {
    if (!user || !canAccessAdmin) return;
    setLoadingCases(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const list = await fetchAdminCases(token);
      setAdminCases(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur de chargement des cas.');
    } finally {
      setLoadingCases(false);
    }
  }, [user, canAccessAdmin, getIdToken]);

  useEffect(() => {
    if (tab === 'cases') {
      loadAdminCases();
    }
  }, [tab, loadAdminCases]);

  useEffect(() => {
    if (tab !== 'users' || !isFullAdmin) return;
    getDocs(query(collection(db, 'users'), limit(100)))
      .then((snap) => setUsersList(snap.docs.map((d) => d.data() as StudentUserProfile)))
      .catch((err) => console.error('Load users failed:', err));
  }, [tab, isFullAdmin]);

  const filteredCases = useMemo(() => {
    const q = caseSearch.trim().toLowerCase();
    return adminCases.filter((c) => {
      if (caseSpFilter !== 'all' && c.specialtyId !== caseSpFilter) return false;
      if (caseStatusFilter === 'published' && !c.published) return false;
      if (caseStatusFilter === 'draft' && (c.published || c.correctionStatus === 'ai_draft')) return false;
      if (caseStatusFilter === 'ai_draft' && c.correctionStatus !== 'ai_draft') return false;
      if (!q) return true;
      return (
        c.code.toLowerCase().includes(q) ||
        c.titleFr.toLowerCase().includes(q) ||
        c.chapterNameFr.toLowerCase().includes(q)
      );
    });
  }, [adminCases, caseSearch, caseSpFilter, caseStatusFilter]);

  const counts = useMemo(() => {
    const published = adminCases.filter((c) => c.published).length;
    const aiDrafts = adminCases.filter((c) => c.correctionStatus === 'ai_draft').length;
    const drafts = adminCases.filter((c) => !c.published).length;
    return { total: adminCases.length, published, aiDrafts, drafts };
  }, [adminCases]);

  if (!user || !canAccessAdmin) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
        <Lock className="w-10 h-10 text-slate-400 mx-auto" />
        <h1 className="text-xl font-bold text-[#0A2351]">Accès réservé à l’administration</h1>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Cet espace est protégé par les règles de sécurité Firestore et réservé aux administrateurs et éditeurs pédagogiques autorisés.
        </p>
        {!user && (
          <button
            type="button"
            onClick={() => signInWithGoogle()}
            className="px-5 py-2.5 rounded-lg bg-[#F96A1B] text-white text-sm font-bold cursor-pointer"
          >
            Se connecter avec Google
          </button>
        )}
      </div>
    );
  }

  const syncCaseToFirestore = async (saved: AdminCasePayload) => {
    const now = new Date().toISOString();
    try {
      // Non-spoiler statement document
      await setDoc(doc(db, 'clinicalCases', saved.id), {
        id: saved.id,
        code: saved.code,
        specialtyId: saved.specialtyId,
        specialtyNameFr: saved.specialtyNameFr,
        chapterId: saved.chapterId,
        chapterNameFr: saved.chapterNameFr,
        difficulty: saved.difficulty,
        isMultidisciplinary: saved.isMultidisciplinary,
        titleFr: saved.titleFr,
        estimatedMinutes: saved.estimatedMinutes,
        published: saved.published,
        correctionStatus: saved.correctionStatus,
        rubricVersion: saved.rubricVersion,
        patientProfileFr: saved.patientProfileFr,
        observationFr: saved.observationFr,
        antecedentsFr: saved.antecedentsFr,
        functionalSignsFr: saved.functionalSignsFr,
        clinicalExamFr: saved.clinicalExamFr,
        vitals: saved.vitals,
        labsAvailable: saved.labsAvailable || [],
        imagingSummaryFr: saved.imagingSummaryFr || [],
        questions: saved.questions.map((q) => ({
          id: q.id,
          order: q.order,
          promptFr: q.promptFr,
          required: q.required,
        })),
        mediaUrl: saved.mediaUrl || '',
        updatedAt: now,
        updatedBy: user.uid,
      });

      // Strictly protected correction & rubric document (isEditor only!)
      await setDoc(doc(db, 'caseCorrections', saved.id), {
        caseId: saved.id,
        correctionStatus: saved.correctionStatus,
        rubricVersion: saved.rubricVersion,
        questionsRubric: saved.questions.map((q) => ({
          id: q.id,
          order: q.order,
          maxPoints: q.maxPoints,
          expectedAnswerFr: q.expectedAnswerFr,
          rubricKeywordsFr: q.rubricKeywordsFr,
          rubricCriteriaFr: q.rubricCriteriaFr,
        })),
        correction: saved.correction,
        correctionVideoId: saved.correctionVideoId || '',
        updatedAt: now,
        updatedBy: user.uid,
      });
    } catch (err) {
      console.warn('Firestore case sync warning:', err);
    }
  };

  const handleSaveCase = async (payload: AdminCasePayload) => {
    setStatusMsg(null);
    setErrorMsg(null);
    const token = await getIdToken();
    if (!token) throw new Error('Session expirée. Veuillez vous reconnecter.');

    const saved = await saveAdminCase(token, payload);
    await syncCaseToFirestore(saved);
    await loadAdminCases();
    await refreshCatalog();
    setEditingCase(null);
    setStatusMsg(
      saved.published
        ? `Cas clinique « ${saved.code} » validé et publié (barème v${saved.rubricVersion}).`
        : saved.correctionStatus === 'validated'
          ? `Cas clinique « ${saved.code} » validé et enregistré en hors-ligne.`
          : `Brouillon « ${saved.code} » enregistré (invisible pour les étudiants tant qu’il n’est pas validé et publié).`,
    );
  };

  const handleTogglePublish = async (c: AdminCasePayload) => {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expirée.');
      const updated = await patchAdminCaseStatus(token, c.id, {
        published: !c.published,
        correctionStatus: c.correctionStatus,
      });
      await syncCaseToFirestore(updated);
      await loadAdminCases();
      await refreshCatalog();
      setStatusMsg(updated.published ? `Cas ${c.code} publié.` : `Cas ${c.code} dépublié (masqué aux étudiants).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur de publication.');
    }
  };

  const handleValidateAiDraft = async (c: AdminCasePayload) => {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expirée.');
      const updated = await patchAdminCaseStatus(token, c.id, {
        correctionStatus: 'validated',
        published: false,
      });
      await syncCaseToFirestore(updated);
      await loadAdminCases();
      setStatusMsg(`Correction de ${c.code} validée. Vous pouvez maintenant le publier.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur de validation.');
    }
  };

  const handleDeleteCase = async (c: AdminCasePayload) => {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expirée.');
      await deleteAdminCase(token, c.id);
      if (isFullAdmin) {
        await deleteDoc(doc(db, 'clinicalCases', c.id)).catch(() => {});
        await deleteDoc(doc(db, 'caseCorrections', c.id)).catch(() => {});
      }
      await loadAdminCases();
      await refreshCatalog();
      setStatusMsg(`Cas clinique ${c.code} supprimé/masqué du catalogue.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Suppression impossible.');
    }
  };

  const updateSpecialtyStatus = async (spId: string, nameFr: string, status: CourseStatus, enabled: boolean) => {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      await setDoc(
        doc(db, 'specialties', spId),
        {
          id: spId,
          nameFr,
          status,
          enabled,
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      );
      await refreshCatalog();
      setStatusMsg(`Spécialité « ${nameFr} » mise à jour.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur de mise à jour.');
    }
  };

  const addSpecialty = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newSpName.trim();
    if (!cleaned) return;
    const id = cleaned
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60);
    if (!id) return;

    setStatusMsg(null);
    setErrorMsg(null);
    try {
      await setDoc(doc(db, 'specialties', id), {
        id,
        nameFr: cleaned,
        nameEn: cleaned,
        status: newSpStatus,
        order: specialties.length + 1,
        enabled: true,
        parts: [],
        updatedAt: new Date().toISOString(),
      });
      setNewSpName('');
      await refreshCatalog();
      setStatusMsg(`Nouvelle spécialité « ${cleaned} » ajoutée sans modifier le code.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `specialties/${id}`);
    }
  };

  const addChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newChName.trim();
    const sp = specialties.find((s) => s.id === newChSpId);
    if (!cleaned || !sp) return;
    const chId = `${sp.id.slice(0, 4)}-${cleaned
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40)}`;

    const nextParts = sp.parts.length > 0 ? [...sp.parts] : [
      { id: `${sp.id}-p1`, titleFr: 'Chapitres disponibles', titleEn: 'Available chapters', status: 'en_cours' as CourseStatus, chapters: [] },
    ];
    nextParts[0] = {
      ...nextParts[0],
      chapters: [...nextParts[0].chapters, { id: chId, nameFr: cleaned, nameEn: cleaned, available: true }],
    };

    try {
      await setDoc(
        doc(db, 'specialties', sp.id),
        {
          id: sp.id,
          nameFr: sp.nameFr,
          status: sp.status === 'non_commencee' ? 'en_cours' : sp.status,
          enabled: sp.enabled,
          parts: nextParts,
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      );
      setNewChName('');
      await refreshCatalog();
      setStatusMsg(`Chapitre « ${cleaned} » ajouté dans ${sp.nameFr}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur d’ajout de chapitre.');
    }
  };

  const addVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vidTitle.trim() || !vidUrl.trim()) return;
    if (!vidUrl.startsWith('https://')) {
      setErrorMsg('L’URL intégrée doit commencer par https://');
      return;
    }
    const id = `vid_${Date.now()}`;
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      await setDoc(doc(db, 'videos', id), {
        id,
        titleFr: vidTitle.trim(),
        titleEn: vidTitle.trim(),
        descriptionFr: 'Ressource vidéo ajoutée depuis l’espace administrateur DR BALO MÉDECINE.',
        specialtyId: vidSp,
        duration: vidDuration.trim() || '10:00',
        source: 'Administration DR BALO',
        embedUrl: vidUrl.trim(),
        isCorrectionOnly: vidCorrectionOnly,
        updatedAt: new Date().toISOString(),
      });
      setVidTitle('');
      setVidUrl('');
      await refreshCatalog();
      setStatusMsg('Vidéo pédagogique ajoutée avec succès.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur d’ajout vidéo.');
    }
  };

  const deleteCustomVideo = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'videos', id));
      await refreshCatalog();
      setStatusMsg('Vidéo supprimée.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Suppression impossible.');
    }
  };

  const saveFounderPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = photoInput.trim();
    if (trimmed && !trimmed.startsWith('https://')) {
      setErrorMsg('L’URL de la photo du fondateur doit commencer par https://');
      return;
    }
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      await setDoc(doc(db, 'siteSettings', 'founder'), {
        founderPhotoUrl: trimmed,
        updatedAt: new Date().toISOString(),
      });
      setFounderPhotoUrlLocal(trimmed);
      setStatusMsg(
        trimmed
          ? 'Photo du fondateur mise à jour sur la page À propos.'
          : 'Emplacement réinitialisé sur le monogramme MD.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    }
  };

  const isProtectedOwner = (u: StudentUserProfile) =>
    u.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase() || u.role === 'SUPER_ADMIN';

  const toggleUserDisabled = async (u: StudentUserProfile) => {
    if (isProtectedOwner(u)) return;
    try {
      await updateDoc(doc(db, 'users', u.uid), {
        disabled: !u.disabled,
        updatedAt: new Date().toISOString(),
      });
      const snap = await getDocs(query(collection(db, 'users'), limit(100)));
      setUsersList(snap.docs.map((d) => d.data() as StudentUserProfile));
      setStatusMsg(`Statut de ${u.displayName} mis à jour.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur de mise à jour.');
    }
  };

  const changeUserRole = async (u: StudentUserProfile, nextRole: 'student' | 'editor' | 'admin') => {
    if (!isSuperAdmin || isProtectedOwner(u)) return;
    setStatusMsg(null);
    setErrorMsg(null);
    const now = new Date().toISOString();
    try {
      if (nextRole === 'student') {
        await deleteDoc(doc(db, 'admins', u.uid)).catch(() => {});
      } else {
        await setDoc(doc(db, 'admins', u.uid), {
          uid: u.uid,
          email: u.email.toLowerCase(),
          displayName: u.displayName.slice(0, 120),
          role: nextRole,
          grantedBy: user.uid,
          updatedAt: now,
        });
      }
      await updateDoc(doc(db, 'users', u.uid), {
        role: nextRole,
        updatedAt: now,
      });
      const snap = await getDocs(query(collection(db, 'users'), limit(100)));
      setUsersList(snap.docs.map((d) => d.data() as StudentUserProfile));
      setStatusMsg(`Rôle de ${u.displayName} mis à jour : ${nextRole}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Impossible de modifier le rôle.');
    }
  };

  if (tab === 'cases' && editingCase !== null) {
    return (
      <AdminCaseEditor
        initialCase={editingCase === 'new' ? null : editingCase}
        specialties={specialties}
        getIdToken={getIdToken}
        onSave={handleSaveCase}
        onCancel={() => setEditingCase(null)}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold text-[#F96A1B]">
            <ShieldCheck className="w-4 h-4" />
            <span>Espace administrateur sécurisé ({userRole})</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A2351] mt-1">
            Gestion de DR BALO MÉDECINE
          </h1>
        </div>
        {tab === 'cases' && (
          <button
            type="button"
            onClick={() => setEditingCase('new')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#F96A1B] hover:bg-[#E0580E] text-white text-sm font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Créer un cas clinique</span>
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 bg-white border border-slate-200 rounded-xl p-1.5">
        {[
          { id: 'cases' as AdminTab, label: 'Cas cliniques', icon: <FileText className="w-4 h-4" /> },
          { id: 'specialties' as AdminTab, label: 'Spécialités & Chapitres', icon: <BookOpen className="w-4 h-4" /> },
          { id: 'videos' as AdminTab, label: 'Vidéos', icon: <PlaySquare className="w-4 h-4" /> },
          { id: 'founder' as AdminTab, label: 'Photo fondateur', icon: <Image className="w-4 h-4" /> },
          ...(isFullAdmin
            ? [{ id: 'users' as AdminTab, label: 'Utilisateurs', icon: <Users className="w-4 h-4" /> }]
            : []),
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setTab(item.id);
              setStatusMsg(null);
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer ${
              tab === item.id ? 'bg-[#0A2351] text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">{statusMsg}</div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">{errorMsg}</div>
      )}

      {tab === 'cases' && (
        <div className="space-y-5">
          {/* KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Total cas</p>
              <p className="text-2xl font-extrabold text-[#0A2351] mt-1 tabular-nums">{counts.total}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Publiés</p>
              <p className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">{counts.published}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Brouillons / Hors-ligne</p>
              <p className="text-2xl font-extrabold text-slate-600 mt-1 tabular-nums">{counts.drafts}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Brouillons IA à valider</p>
              <p className="text-2xl font-extrabold text-amber-600 mt-1 tabular-nums">{counts.aiDrafts}</p>
            </div>
          </div>

          {/* Filters */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 grid sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={caseSearch}
                onChange={(e) => setCaseSearch(e.target.value)}
                placeholder="Rechercher code, titre, chapitre..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <select
              value={caseSpFilter}
              onChange={(e) => setCaseSpFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="all">Toutes les spécialités</option>
              {specialties.map((s) => (
                <option key={s.id} value={s.id}>{s.nameFr}</option>
              ))}
            </select>
            <select
              value={caseStatusFilter}
              onChange={(e) => setCaseStatusFilter(e.target.value as typeof caseStatusFilter)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="all">Tous les statuts</option>
              <option value="published">Publiés</option>
              <option value="draft">Brouillons / non publiés</option>
              <option value="ai_draft">Brouillons IA (à valider)</option>
            </select>
          </div>

          {/* List */}
          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            {loadingCases ? (
              <div className="p-8 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Chargement de la banque clinique...</span>
              </div>
            ) : filteredCases.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Aucun cas clinique ne correspond à vos filtres.
              </div>
            ) : (
              filteredCases.map((c) => (
                <div key={c.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-[#1557B0]">{c.code}</span>
                      <span className="text-slate-500">{c.specialtyNameFr} · {c.chapterNameFr}</span>
                      <span className="text-slate-400">· {DIFFICULTY_LABELS.fr[c.difficulty]}</span>
                      <span className="text-slate-400">· Barème v{c.rubricVersion}</span>
                      <span
                        className={`font-semibold ${
                          c.published
                            ? 'text-emerald-700'
                            : c.correctionStatus === 'ai_draft'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                        }`}
                      >
                        · {c.published ? 'Publié' : c.correctionStatus === 'ai_draft' ? 'Brouillon IA' : 'Brouillon'}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#0A2351] mt-1 truncate">{c.titleFr}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditingCase(c)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#0A2351] hover:bg-slate-50 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Modifier</span>
                    </button>
                    {c.correctionStatus === 'ai_draft' && (
                      <button
                        type="button"
                        onClick={() => handleValidateAiDraft(c)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-100 text-amber-800 text-xs font-bold hover:bg-amber-200 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Valider</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!c.published && c.correctionStatus !== 'validated'}
                      onClick={() => handleTogglePublish(c)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                    >
                      {c.published ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{c.published ? 'Dépublier' : 'Publier'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCase(c)}
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                      aria-label="Supprimer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'specialties' && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            <form onSubmit={addSpecialty} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-bold text-[#0A2351] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#F96A1B]" />
                <span>Ajouter une nouvelle spécialité</span>
              </h2>
              <div className="grid sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={newSpName}
                  onChange={(e) => setNewSpName(e.target.value)}
                  placeholder="Ex : Endocrinologie"
                  className="px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg sm:col-span-2"
                />
                <select
                  value={newSpStatus}
                  onChange={(e) => setNewSpStatus(e.target.value as CourseStatus)}
                  className="px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="non_commencee">Non commencée</option>
                  <option value="en_cours">Cours en cours</option>
                  <option value="terminee">Cours terminé</option>
                </select>
              </div>
              <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#F96A1B] text-white text-sm font-bold cursor-pointer">
                Ajouter la spécialité
              </button>
            </form>

            <form onSubmit={addChapter} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-bold text-[#0A2351] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#1557B0]" />
                <span>Ajouter un chapitre à une spécialité</span>
              </h2>
              <div className="grid sm:grid-cols-3 gap-3">
                <select
                  value={newChSpId}
                  onChange={(e) => setNewChSpId(e.target.value)}
                  className="px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {specialties.map((s) => (
                    <option key={s.id} value={s.id}>{s.nameFr}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newChName}
                  onChange={(e) => setNewChName(e.target.value)}
                  placeholder="Intitulé du nouveau chapitre"
                  className="px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg sm:col-span-2"
                />
              </div>
              <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#0A2351] text-white text-sm font-bold cursor-pointer">
                Ajouter le chapitre
              </button>
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 divide-y divide-slate-100">
            {specialties.map((sp) => (
              <div key={sp.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#0A2351]">{sp.nameFr}</p>
                  <p className="text-xs text-slate-500 font-mono">
                    {sp.id} · {sp.parts.reduce((acc, p) => acc + p.chapters.length, 0)} chapitres
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={sp.status}
                    onChange={(e) =>
                      updateSpecialtyStatus(sp.id, sp.nameFr, e.target.value as CourseStatus, sp.enabled)
                    }
                    className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="terminee">Cours terminé</option>
                    <option value="en_cours">Cours en cours</option>
                    <option value="non_commencee">Non commencée</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => updateSpecialtyStatus(sp.id, sp.nameFr, sp.status, !sp.enabled)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                      sp.enabled ? 'border-emerald-200 text-emerald-700 bg-emerald-50' : 'border-slate-200 text-slate-500'
                    }`}
                  >
                    {sp.enabled ? 'Active' : 'Désactivée'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'videos' && (
        <div className="space-y-6">
          <form onSubmit={addVideo} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-[#0A2351]">Ajouter une ressource vidéo pédagogique</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={vidTitle}
                onChange={(e) => setVidTitle(e.target.value)}
                placeholder="Titre de la vidéo"
                className="px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg"
                required
              />
              <select
                value={vidSp}
                onChange={(e) => setVidSp(e.target.value)}
                className="px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {specialties.map((s) => (
                  <option key={s.id} value={s.id}>{s.nameFr}</option>
                ))}
              </select>
              <input
                type="url"
                value={vidUrl}
                onChange={(e) => setVidUrl(e.target.value)}
                placeholder="URL d’intégration https://www.youtube-nocookie.com/embed/..."
                className="px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg sm:col-span-2"
                required
              />
              <input
                type="text"
                value={vidDuration}
                onChange={(e) => setVidDuration(e.target.value)}
                placeholder="Durée (ex : 12:30)"
                className="px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg"
              />
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={vidCorrectionOnly}
                  onChange={(e) => setVidCorrectionOnly(e.target.checked)}
                  className="accent-[#0A2351]"
                />
                <span>Vidéo réservée à la correction (verrouillée avant soumission)</span>
              </label>
            </div>
            <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#F96A1B] text-white text-sm font-bold cursor-pointer">
              Publier la vidéo
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 divide-y divide-slate-100">
            {videos.map((v) => (
              <div key={v.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-[#0A2351]">{v.titleFr}</p>
                  <p className="text-xs text-slate-500">{v.duration} · {v.source}</p>
                </div>
                {v.id.startsWith('vid_') && isFullAdmin && (
                  <button
                    type="button"
                    onClick={() => deleteCustomVideo(v.id)}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                    aria-label="Supprimer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'founder' && (
        <form onSubmit={saveFounderPhoto} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#0A2351]">Photo officielle du fondateur (Mathieu DOVONOU)</h2>
          <p className="text-sm text-slate-600">
            Collez ici l’URL HTTPS de votre véritable photo personnelle. Laissez vide pour conserver le monogramme élégant <strong>MD</strong>.
          </p>
          <input
            type="url"
            value={photoInput}
            onChange={(e) => setPhotoInput(e.target.value)}
            placeholder="https://..."
            className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg"
          />
          <div className="flex flex-wrap gap-3">
            <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#0A2351] text-white text-sm font-bold cursor-pointer">
              Enregistrer la photo
            </button>
            {photoInput && (
              <button
                type="button"
                onClick={() => setPhotoInput('')}
                className="px-4 py-2.5 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 cursor-pointer"
              >
                Revenir au monogramme MD
              </button>
            )}
          </div>
        </form>
      )}

      {tab === 'users' && isFullAdmin && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-[#0A2351]">Comptes enregistrés ({usersList.length})</h2>
            <p className="text-xs text-slate-500 mt-1">
              Compte administrateur principal protégé : <span className="font-semibold text-[#0A2351]">{SUPER_ADMIN_EMAIL}</span> (SUPER_ADMIN).
              {isSuperAdmin
                ? ' Seul le compte SUPER_ADMIN peut nommer ou révoquer d’autres administrateurs ou éditeurs.'
                : ' La gestion des rôles administrateur est réservée au compte SUPER_ADMIN.'}
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {usersList.map((u) => {
              const protectedOwner = isProtectedOwner(u);
              return (
                <div key={u.uid} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="font-bold text-[#0A2351]">{u.displayName}</p>
                    <p className="text-xs text-slate-500">
                      {u.email} · Rôle : {protectedOwner ? 'SUPER_ADMIN (Fondateur protégé)' : u.role} {u.disabled ? '· Désactivé' : ''}
                    </p>
                  </div>
                  {!protectedOwner && (
                    <div className="flex flex-wrap items-center gap-2">
                      {isSuperAdmin && (
                        <select
                          aria-label={`Rôle de ${u.displayName}`}
                          value={(u.role === 'SUPER_ADMIN' ? 'admin' : u.role) as Exclude<UserRole, 'SUPER_ADMIN'>}
                          onChange={(e) =>
                            changeUserRole(u, e.target.value as 'student' | 'editor' | 'admin')
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                        >
                          <option value="student">Étudiant</option>
                          <option value="editor">Éditeur</option>
                          <option value="admin">Admin</option>
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleUserDisabled(u)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        {u.disabled ? 'Réactiver' : 'Désactiver'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
