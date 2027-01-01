import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  AlertTriangle,
  Award,
  BadgeCheck,
  BookOpen,
  CheckCircle2,
  Cloud,
  Coins,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  HardDrive,
  Image,
  Link2,
  Loader2,
  Lock,
  PlaySquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { AdminCaseEditor } from '../components/AdminCaseEditor.tsx';
import { AvatarWithBadge } from '../components/AvatarWithBadge.tsx';
import { useApp } from '../context/AppContext.tsx';
import {
  apiAdminGrantCoins,
  apiAdminSetBlueBadge,
  deleteAdminCase,
  deleteAdminVideo,
  fetchAdminCases,
  fetchAdminEconomyUsers,
  fetchAdminVideos,
  fetchVideoStorageStatus,
  patchAdminCaseStatus,
  saveAdminCase,
  saveAdminVideoMeta,
  uploadAdminVideoCover,
  uploadAdminVideoFile,
  uploadCoverToFirebaseStorage,
  uploadFounderPhotoWithFallback,
  uploadVideoToFirebaseStorage,
  validateVideoFileClient,
  VideoStorageStatus,
} from '../lib/api.ts';
import { db, handleFirestoreError, OperationType, SUPER_ADMIN_EMAIL } from '../lib/firebase.ts';
import { DIFFICULTY_LABELS } from '../lib/i18n.ts';
import { parseVideoUrl, validateSafeImageUrl } from '../lib/videoUrl.ts';
import {
  AdminCasePayload,
  AdminUserSummary,
  CoinTransaction,
  CourseStatus,
  StudentUserProfile,
  UserRole,
  VideoResource,
} from '../types.ts';

type AdminTab = 'cases' | 'specialties' | 'videos' | 'rewards' | 'founder' | 'users';

export function AdminPage() {
  const {
    user,
    userRole,
    specialties,
    founderPhotoUrl,
    refreshCatalog,
    refreshEconomy,
    setFounderPhotoUrlLocal,
    signInWithGoogle,
    getIdToken,
    showToast,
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

  // Videos management state (upload from gallery + URL + shop settings)
  const [adminVideos, setAdminVideos] = useState<VideoResource[]>([]);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [vidMode, setVidMode] = useState<'upload' | 'url'>('upload');
  const [vidFile, setVidFile] = useState<File | null>(null);
  const [vidCoverFile, setVidCoverFile] = useState<File | null>(null);
  const [vidTitle, setVidTitle] = useState('');
  const [vidDesc, setVidDesc] = useState('');
  const [vidSp, setVidSp] = useState(specialties[0]?.id || 'anesthesie-reanimation');
  const [vidChapterId, setVidChapterId] = useState('');
  const [vidUrl, setVidUrl] = useState('');
  const [vidDuration, setVidDuration] = useState('10:00');
  const [vidIsPaid, setVidIsPaid] = useState(false);
  const [vidPrice, setVidPrice] = useState(100);
  const [vidDownloadable, setVidDownloadable] = useState(true);
  const [vidCorrectionOnly, setVidCorrectionOnly] = useState(false);
  const [vidPrereqs, setVidPrereqs] = useState<string[]>([]);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStageLabel, setUploadStageLabel] = useState('');
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [storageStatus, setStorageStatus] = useState<VideoStorageStatus | null>(null);
  const [loadingStorageStatus, setLoadingStorageStatus] = useState(false);
  const [videoNoticeMsg, setVideoNoticeMsg] = useState<string | null>(null);
  const [lastUploadFailed, setLastUploadFailed] = useState(false);
  const uploadingRef = useRef(false);
  const cancelUploadRef = useRef<(() => void) | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  // Founder photo form (SUPER_ADMIN ONLY)
  const [founderMode, setFounderMode] = useState<'upload' | 'url'>('upload');
  const [photoInput, setPhotoInput] = useState(founderPhotoUrl);
  const [founderPreviewErr, setFounderPreviewErr] = useState(false);
  const [uploadingFounderPhoto, setUploadingFounderPhoto] = useState(false);
  const [founderStorageNotice, setFounderStorageNotice] = useState<string | null>(null);
  const founderFileInputRef = useRef<HTMLInputElement | null>(null);

  // Users & Rewards state
  const [usersList, setUsersList] = useState<StudentUserProfile[]>([]);
  const [economyUsers, setEconomyUsers] = useState<AdminUserSummary[]>([]);
  const [auditLog, setAuditLog] = useState<CoinTransaction[]>([]);
  const [loadingRewards, setLoadingRewards] = useState(false);
  const [rewardSearch, setRewardSearch] = useState('');
  const [grantTarget, setGrantTarget] = useState<{ uid: string; email: string; displayName: string } | null>(null);
  const [grantAmount, setGrantAmount] = useState(100);
  const [grantReason, setGrantReason] = useState('Assiduité et participation active');
  const [busyRewardUid, setBusyRewardUid] = useState<string | null>(null);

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

  const loadAdminVideosList = useCallback(async () => {
    if (!user || !canAccessAdmin) return;
    setLoadingVideos(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const list = await fetchAdminVideos(token);
      setAdminVideos(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur de chargement des vidéos.');
    } finally {
      setLoadingVideos(false);
    }
  }, [user, canAccessAdmin, getIdToken]);

  const loadRewardsData = useCallback(async () => {
    if (!user || !isFullAdmin) return;
    setLoadingRewards(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const [fsSnap, econRes] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(100))),
        fetchAdminEconomyUsers(token),
      ]);
      setUsersList(fsSnap.docs.map((d) => d.data() as StudentUserProfile));
      setEconomyUsers(econRes.users);
      setAuditLog(econRes.auditLog);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur de chargement des récompenses.');
    } finally {
      setLoadingRewards(false);
    }
  }, [user, isFullAdmin, getIdToken]);

  const loadStorageStatus = useCallback(async () => {
    if (!user || !canAccessAdmin) return;
    setLoadingStorageStatus(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const st = await fetchVideoStorageStatus(token);
      setStorageStatus(st);
    } catch {
      setStorageStatus(null);
    } finally {
      setLoadingStorageStatus(false);
    }
  }, [user, canAccessAdmin, getIdToken]);

  useEffect(() => {
    if (tab === 'cases') loadAdminCases();
    if (tab === 'videos') {
      loadAdminVideosList();
      loadStorageStatus();
    }
    if (tab === 'rewards') loadRewardsData();
    if (tab === 'users' && isFullAdmin) {
      getDocs(query(collection(db, 'users'), limit(100)))
        .then((snap) => setUsersList(snap.docs.map((d) => d.data() as StudentUserProfile)))
        .catch((err) => console.error('Load users failed:', err));
    }
  }, [tab, isFullAdmin, loadAdminCases, loadAdminVideosList, loadStorageStatus, loadRewardsData]);

  const selectedSpChapters = useMemo(() => {
    const sp = specialties.find((s) => s.id === vidSp);
    if (!sp) return [];
    return sp.parts.flatMap((p) => p.chapters);
  }, [specialties, vidSp]);

  // Merge Firestore users with server economy summaries for the Rewards tab
  const mergedRewardUsers = useMemo(() => {
    const map = new Map<
      string,
      {
        uid: string;
        email: string;
        displayName: string;
        photoURL?: string;
        role: UserRole;
        coins: number;
        totalCoinsEarned: number;
        blueBadge: boolean;
        blueBadgeSource?: 'auto' | 'manual';
        lessonsCompletedCount: number;
        badgesCount: number;
        purchasesCount: number;
        certificatesCount: number;
      }
    >();

    for (const u of usersList) {
      map.set(u.uid, {
        uid: u.uid,
        email: u.email,
        displayName: u.displayName || u.email,
        photoURL: u.photoURL,
        role: u.role,
        coins: 0,
        totalCoinsEarned: 0,
        blueBadge: Boolean(u.blueBadge || u.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()),
        blueBadgeSource: u.blueBadgeSource,
        lessonsCompletedCount: 0,
        badgesCount: 0,
        purchasesCount: 0,
        certificatesCount: 0,
      });
    }

    for (const eu of economyUsers) {
      const existing = map.get(eu.uid);
      if (existing) {
        existing.coins = eu.coins;
        existing.totalCoinsEarned = eu.totalCoinsEarned;
        existing.blueBadge = eu.blueBadge;
        existing.blueBadgeSource = eu.blueBadgeSource;
        existing.lessonsCompletedCount = eu.lessonsCompletedCount;
        existing.badgesCount = eu.badgesCount;
        existing.purchasesCount = eu.purchasesCount;
        existing.certificatesCount = eu.certificatesCount;
      } else {
        map.set(eu.uid, {
          uid: eu.uid,
          email: eu.email,
          displayName: eu.displayName || eu.email,
          role: eu.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase() ? 'SUPER_ADMIN' : 'student',
          coins: eu.coins,
          totalCoinsEarned: eu.totalCoinsEarned,
          blueBadge: eu.blueBadge,
          blueBadgeSource: eu.blueBadgeSource,
          lessonsCompletedCount: eu.lessonsCompletedCount,
          badgesCount: eu.badgesCount,
          purchasesCount: eu.purchasesCount,
          certificatesCount: eu.certificatesCount,
        });
      }
    }

    const q = rewardSearch.trim().toLowerCase();
    return Array.from(map.values())
      .filter((u) => {
        if (!q) return true;
        return u.displayName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
      })
      .sort((a, b) => b.coins - a.coins);
  }, [usersList, economyUsers, rewardSearch]);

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
      <div className="surface-glass border border-slate-200 rounded-2xl p-8 text-center space-y-4">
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
          : `Brouillon « ${saved.code} » enregistré.`,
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
      setStatusMsg(updated.published ? `Cas ${c.code} publié.` : `Cas ${c.code} dépublié.`);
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
      setStatusMsg(`Correction de ${c.code} validée.`);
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
      setStatusMsg(`Cas clinique ${c.code} supprimé/masqué.`);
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
        { id: spId, nameFr, status, enabled, updatedAt: new Date().toISOString() },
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
      setStatusMsg(`Nouvelle spécialité « ${cleaned} » ajoutée.`);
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

    const nextParts =
      sp.parts.length > 0
        ? [...sp.parts]
        : [
            {
              id: `${sp.id}-p1`,
              titleFr: 'Chapitres disponibles',
              titleEn: 'Available chapters',
              status: 'en_cours' as CourseStatus,
              chapters: [],
            },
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

  const resetVideoForm = () => {
    setEditingVideoId(null);
    setVidFile(null);
    setVidCoverFile(null);
    setVidTitle('');
    setVidDesc('');
    setVidChapterId('');
    setVidUrl('');
    setVidDuration('10:00');
    setVidIsPaid(false);
    setVidPrice(100);
    setVidDownloadable(true);
    setVidCorrectionOnly(false);
    setVidPrereqs([]);
    setUploadProgress(0);
    setUploadStageLabel('');
    setLastUploadFailed(false);
    if (videoInputRef.current) videoInputRef.current.value = '';
    if (coverInputRef.current) coverInputRef.current.value = '';
  };

  const handleCancelUpload = () => {
    if (cancelUploadRef.current) {
      cancelUploadRef.current();
      cancelUploadRef.current = null;
    }
  };

  const parsedVideoUrl = useMemo(() => {
    if (vidMode !== 'url' || !vidUrl.trim()) return null;
    return parseVideoUrl(vidUrl);
  }, [vidMode, vidUrl]);

  const syncVideoMetadataToFirestore = async (saved: VideoResource) => {
    try {
      const isPaidVideo = Boolean(saved.isPaid && (saved.priceCoins || 0) > 0);
      // Security: never expose direct Firebase Storage tokenized URLs for paid videos in public Firestore docs
      const safePublicEmbed =
        isPaidVideo && saved.storageProvider === 'firebase_storage'
          ? ''
          : (saved.embedUrl || '').slice(0, 1500);
      const safePublicWatch =
        isPaidVideo && saved.storageProvider === 'firebase_storage'
          ? ''
          : (saved.watchUrl || saved.embedUrl || '').slice(0, 1500);
      await setDoc(doc(db, 'videos', saved.id), {
        id: saved.id,
        titleFr: saved.titleFr.slice(0, 200),
        titleEn: (saved.titleEn || saved.titleFr).slice(0, 200),
        descriptionFr: (saved.descriptionFr || '').slice(0, 1500),
        descriptionEn: (saved.descriptionEn || saved.descriptionFr || '').slice(0, 1500),
        specialtyId: saved.specialtyId.slice(0, 80),
        chapterId: (saved.chapterId || '').slice(0, 80),
        duration: (saved.duration || '—').slice(0, 40),
        source: (saved.source || 'DR BALO MÉDECINE').slice(0, 120),
        embedUrl: safePublicEmbed,
        watchUrl: safePublicWatch,
        isCorrectionOnly: Boolean(saved.isCorrectionOnly),
        isPaid: isPaidVideo,
        priceCoins: isPaidVideo ? Math.max(0, Number(saved.priceCoins) || 0) : 0,
        prerequisiteLessonIds: (saved.prerequisiteLessonIds || []).slice(0, 30),
        thumbnailUrl: (saved.thumbnailUrl || '').startsWith('https://')
          ? (saved.thumbnailUrl || '').slice(0, 1500)
          : '',
        downloadable: Boolean(saved.downloadable),
        isUploaded: Boolean(saved.isUploaded),
        storageProvider: saved.storageProvider || (saved.isUploaded ? 'server_disk' : 'external'),
        storagePath: (saved.storagePath || '').slice(0, 400),
        mimeType: (saved.mimeType || '').slice(0, 120),
        fileSize: typeof saved.fileSize === 'number' ? saved.fileSize : 0,
        updatedAt: new Date().toISOString(),
      });
    } catch (fsErr) {
      console.warn('Firestore video metadata sync warning:', fsErr);
    }
  };

  const handleEditVideo = (v: VideoResource) => {
    const isManagedFile = Boolean(
      v.storageProvider === 'firebase_storage' ||
        v.storageProvider === 'server_disk' ||
        (v.isUploaded && v.storageProvider !== 'external'),
    );
    setEditingVideoId(v.id);
    setVidTitle(v.titleFr);
    setVidDesc(v.descriptionFr || '');
    setVidSp(v.specialtyId);
    setVidChapterId(v.chapterId || '');
    setVidDuration(v.duration || '10:00');
    setVidUrl(isManagedFile ? '' : v.watchUrl || v.embedUrl || '');
    setVidMode(isManagedFile ? 'upload' : 'url');
    setVidIsPaid(Boolean(v.isPaid));
    setVidPrice(v.priceCoins || 100);
    setVidDownloadable(v.downloadable !== false);
    setVidCorrectionOnly(Boolean(v.isCorrectionOnly));
    setVidPrereqs(v.prerequisiteLessonIds || []);
    setVidFile(null);
    setVidCoverFile(null);
    setLastUploadFailed(false);
    setVideoNoticeMsg(null);
  };

  const runVideoUpload = async () => {
    // Prevent accidental double submissions
    if (uploadingRef.current) return;
    setStatusMsg(null);
    setErrorMsg(null);
    setVideoNoticeMsg(null);
    setLastUploadFailed(false);

    if (!vidTitle.trim()) {
      setErrorMsg('Veuillez renseigner le titre de la vidéo.');
      return;
    }

    if (vidMode === 'upload' && !editingVideoId && !vidFile) {
      setErrorMsg('Veuillez sélectionner une vidéo depuis votre galerie ou vos fichiers.');
      return;
    }

    if (vidCoverFile) {
      if (vidCoverFile.size > 5 * 1024 * 1024) {
        setErrorMsg('L’image de couverture est trop volumineuse (limite 5 Mo).');
        return;
      }
      const coverMime = String(vidCoverFile.type || '').toLowerCase();
      if (coverMime && !['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(coverMime)) {
        setErrorMsg('Image de couverture non acceptée. Utilisez JPG, PNG ou WebP.');
        return;
      }
    }

    let validatedMime = 'video/mp4';
    if (vidMode === 'upload' && vidFile) {
      const firebaseMax = (storageStatus?.firebaseMaxMb || 500) * 1024 * 1024;
      const serverMax = (storageStatus?.serverFallbackMaxMb || 200) * 1024 * 1024;
      const maxAllowed = storageStatus?.firebaseStorageReady ? firebaseMax : serverMax;
      const check = validateVideoFileClient(vidFile, maxAllowed);
      if (!check.ok) {
        setErrorMsg(check.error);
        return;
      }
      validatedMime = check.resolvedMime;
    }

    const token = await getIdToken();
    if (!token) {
      setErrorMsg('Session administrateur expirée. Veuillez vous reconnecter.');
      return;
    }

    uploadingRef.current = true;
    setUploadingVideo(true);
    setUploadProgress(0);
    setUploadStageLabel('Préparation de l’importation...');

    try {
      let saved: VideoResource;
      let warningText: string | undefined;
      let usedProvider: 'firebase_storage' | 'server_disk' | 'external' = 'external';
      const targetVideoId = editingVideoId || `vid_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      if (vidMode === 'upload' && vidFile) {
        let uploadedViaFirebase = false;

        if (storageStatus?.firebaseStorageReady) {
          try {
            setUploadStageLabel('Envoi sécurisé vers Firebase Storage...');
            const fbRes = await uploadVideoToFirebaseStorage(
              vidFile,
              targetVideoId,
              validatedMime,
              (pct) => setUploadProgress(pct),
              (fn) => {
                cancelUploadRef.current = fn;
              },
            );
            let coverUrl: string | undefined;
            if (vidCoverFile) {
              setUploadStageLabel('Envoi de l’image de couverture...');
              const fbCover = await uploadCoverToFirebaseStorage(vidCoverFile, targetVideoId);
              coverUrl = fbCover.downloadUrl;
            }
            setUploadStageLabel('Confirmation des métadonnées...');
            saved = await saveAdminVideoMeta(token, {
              id: targetVideoId,
              titleFr: vidTitle.trim(),
              descriptionFr: vidDesc.trim() || 'Ressource vidéo pédagogique DR BALO MÉDECINE.',
              specialtyId: vidSp,
              chapterId: vidChapterId || undefined,
              duration: vidDuration.trim() || '—',
              embedUrl: fbRes.downloadUrl,
              isCorrectionOnly: vidCorrectionOnly,
              isPaid: vidIsPaid,
              priceCoins: vidIsPaid ? Math.max(1, Number(vidPrice) || 100) : 0,
              prerequisiteLessonIds: vidPrereqs,
              downloadable: vidDownloadable,
              thumbnailUrl: coverUrl,
              storageProvider: 'firebase_storage',
              storagePath: fbRes.storagePath,
              isUploaded: true,
              mimeType: validatedMime,
              fileSize: vidFile.size,
            });
            usedProvider = 'firebase_storage';
            uploadedViaFirebase = true;
          } catch (fbErr) {
            const errObj = fbErr as Error & { canFallbackToServer?: boolean; canceled?: boolean };
            if (errObj.canceled) {
              throw fbErr;
            }
            if (!errObj.canFallbackToServer) {
              throw fbErr;
            }
            const serverMaxBytes = (storageStatus?.serverFallbackMaxMb || 200) * 1024 * 1024;
            if (vidFile.size > serverMaxBytes) {
              throw new Error(
                `${errObj.message} La vidéo (${(vidFile.size / (1024 * 1024)).toFixed(1)} Mo) dépasse aussi la limite du serveur de secours (${storageStatus?.serverFallbackMaxMb || 200} Mo).`,
              );
            }
            setVideoNoticeMsg(
              `${errObj.message} Bascule automatique vers l’envoi serveur multipart/form-data.`,
            );
            setUploadProgress(0);
          }
        }

        if (!uploadedViaFirebase) {
          setUploadStageLabel('Envoi sécurisé vers le serveur (multipart/form-data)...');
          const res = await uploadAdminVideoFile(
            token,
            vidFile,
            {
              videoId: targetVideoId,
              titleFr: vidTitle.trim(),
              descriptionFr: vidDesc.trim() || 'Ressource vidéo pédagogique DR BALO MÉDECINE.',
              specialtyId: vidSp,
              chapterId: vidChapterId || undefined,
              duration: vidDuration.trim() || '—',
              isPaid: vidIsPaid,
              priceCoins: vidIsPaid ? Math.max(1, Number(vidPrice) || 100) : 0,
              prerequisiteLessonIds: vidPrereqs,
              downloadable: vidDownloadable,
              isCorrectionOnly: vidCorrectionOnly,
            },
            (pct) => setUploadProgress(pct),
            (fn) => {
              cancelUploadRef.current = fn;
            },
          );
          saved = res.video;
          usedProvider = res.storageProvider;
          warningText = res.warning;
          if (vidCoverFile) {
            setUploadStageLabel('Import de l’image de couverture...');
            saved = await uploadAdminVideoCover(token, saved.id, vidCoverFile);
          }
        }
      } else {
        if (vidMode === 'url') {
          const parsedUrl = parseVideoUrl(vidUrl);
          if (!parsedUrl.ok) {
            throw new Error(parsedUrl.error);
          }
          setUploadStageLabel('Enregistrement du lien vidéo...');
          saved = await saveAdminVideoMeta(token, {
            id: editingVideoId || undefined,
            titleFr: vidTitle.trim(),
            descriptionFr: vidDesc.trim() || 'Ressource vidéo pédagogique DR BALO MÉDECINE.',
            specialtyId: vidSp,
            chapterId: vidChapterId || undefined,
            duration: vidDuration.trim() || '10:00',
            embedUrl: parsedUrl.embedUrl,
            watchUrl: parsedUrl.watchUrl,
            source: parsedUrl.sourceLabel,
            storageProvider: 'external',
            isUploaded: false,
            isCorrectionOnly: vidCorrectionOnly,
            isPaid: vidIsPaid,
            priceCoins: vidIsPaid ? Math.max(1, Number(vidPrice) || 100) : 0,
            prerequisiteLessonIds: vidPrereqs,
            downloadable: vidDownloadable,
          });
          usedProvider = 'external';
        } else {
          // Editing metadata only of an existing uploaded video without replacing the file
          setUploadStageLabel('Enregistrement des métadonnées...');
          saved = await saveAdminVideoMeta(token, {
            id: editingVideoId || undefined,
            titleFr: vidTitle.trim(),
            descriptionFr: vidDesc.trim() || 'Ressource vidéo pédagogique DR BALO MÉDECINE.',
            specialtyId: vidSp,
            chapterId: vidChapterId || undefined,
            duration: vidDuration.trim() || '10:00',
            isCorrectionOnly: vidCorrectionOnly,
            isPaid: vidIsPaid,
            priceCoins: vidIsPaid ? Math.max(1, Number(vidPrice) || 100) : 0,
            prerequisiteLessonIds: vidPrereqs,
            downloadable: vidDownloadable,
          });
          usedProvider = saved.storageProvider || 'server_disk';
        }
        if (vidCoverFile) {
          saved = await uploadAdminVideoCover(token, saved.id, vidCoverFile);
        }
      }

      // Sync non-sensitive metadata to Firestore
      await syncVideoMetadataToFirestore(saved!);

      resetVideoForm();
      await Promise.all([loadAdminVideosList(), refreshCatalog()]);
      if (warningText) setVideoNoticeMsg(warningText);
      const storageLabel =
        usedProvider === 'firebase_storage'
          ? 'Firebase Storage (permanent)'
          : usedProvider === 'server_disk'
            ? 'serveur local (temporaire tant que Firebase Storage n’est pas activé)'
            : 'lien externe HTTPS';
      setStatusMsg(
        editingVideoId
          ? `Vidéo mise à jour avec succès (${storageLabel}).`
          : `Vidéo importée avec succès (${storageLabel}).`,
      );
      showToast('success', 'Vidéo importée avec succès', saved!.titleFr);
    } catch (err) {
      const e = err as Error & { canceled?: boolean };
      if (e.canceled) {
        setVideoNoticeMsg('Importation annulée. Vous pouvez relancer l’envoi quand vous êtes prêt.');
      } else {
        setLastUploadFailed(true);
        setErrorMsg(e.message || 'Erreur lors de l’import vidéo.');
      }
    } finally {
      cancelUploadRef.current = null;
      uploadingRef.current = false;
      setUploadingVideo(false);
      setUploadStageLabel('');
    }
  };

  const handleSaveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    await runVideoUpload();
  };

  const handleDeleteVideo = async (v: VideoResource) => {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expirée.');
      await deleteAdminVideo(token, v.id);
      if (v.id.startsWith('vid_')) {
        await deleteDoc(doc(db, 'videos', v.id)).catch(() => {});
      }
      await Promise.all([loadAdminVideosList(), refreshCatalog()]);
      setStatusMsg(`Vidéo « ${v.titleFr} » supprimée.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Suppression impossible.');
    }
  };

  const handleToggleBlueBadge = async (u: (typeof mergedRewardUsers)[number]) => {
    if (u.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()) return;
    const nextGranted = !u.blueBadge;
    setBusyRewardUid(u.uid);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expirée.');
      await apiAdminSetBlueBadge(token, {
        targetUid: u.uid,
        targetEmail: u.email,
        targetDisplayName: u.displayName,
        granted: nextGranted,
      });
      await updateDoc(doc(db, 'users', u.uid), {
        blueBadge: nextGranted,
        blueBadgeSource: 'manual',
        blueBadgeGrantedBy: user.uid,
        blueBadgeUpdatedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }).catch(() => {});
      await loadRewardsData();
      if (u.uid === user.uid) await refreshEconomy();
      setStatusMsg(
        nextGranted
          ? `Badge bleu attribué à ${u.displayName}.`
          : `Badge bleu retiré pour ${u.displayName}.`,
      );
      showToast('success', nextGranted ? 'Badge bleu attribué' : 'Badge bleu retiré', u.displayName);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur badge bleu.');
    } finally {
      setBusyRewardUid(null);
    }
  };

  const handleGrantCoinsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantTarget) return;
    const amount = Number(grantAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setErrorMsg('Montant de pièces invalide.');
      return;
    }
    if (!grantReason.trim() || grantReason.trim().length < 4) {
      setErrorMsg('Un motif explicite (au moins 4 caractères) est obligatoire.');
      return;
    }
    setBusyRewardUid(grantTarget.uid);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expirée.');
      await apiAdminGrantCoins(token, {
        targetUid: grantTarget.uid,
        targetEmail: grantTarget.email,
        targetDisplayName: grantTarget.displayName,
        amount: Math.round(amount),
        reason: grantReason.trim(),
      });
      await loadRewardsData();
      if (grantTarget.uid === user.uid) await refreshEconomy();
      showToast('coins', `+${Math.round(amount).toLocaleString('fr-FR')} pièces créditées`, grantTarget.displayName);
      setStatusMsg(`+${Math.round(amount).toLocaleString('fr-FR')} pièces créditées à ${grantTarget.displayName}.`);
      setGrantTarget(null);
      setGrantAmount(100);
      setGrantReason('Assiduité et participation active');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors du crédit de pièces.');
    } finally {
      setBusyRewardUid(null);
    }
  };

  const handleFounderFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isSuperAdmin) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMsg('Format non supporté. Utilisez une image JPEG, PNG ou WebP.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Image trop volumineuse (maximum 5 Mo).');
      return;
    }
    setUploadingFounderPhoto(true);
    setStatusMsg(null);
    setErrorMsg(null);
    setFounderStorageNotice(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session SUPER_ADMIN expirée.');
      const res = await uploadFounderPhotoWithFallback(token, file);
      await setDoc(doc(db, 'siteSettings', 'founder'), {
        founderPhotoUrl: res.url,
        updatedAt: new Date().toISOString(),
        updatedBy: user?.email || SUPER_ADMIN_EMAIL,
      });
      setPhotoInput(res.url);
      setFounderPreviewErr(false);
      setFounderPhotoUrlLocal(res.url);
      if (res.storageProvider === 'server_disk' && res.warning) {
        setFounderStorageNotice(res.warning);
      }
      setStatusMsg('Portrait officiel du fondateur importé et mis à jour sur la page À propos.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de l’import de la photo.');
    } finally {
      setUploadingFounderPhoto(false);
    }
  };

  const saveFounderPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) {
      setErrorMsg('Action réservée exclusivement au SUPER_ADMIN.');
      return;
    }
    const check = validateSafeImageUrl(photoInput);
    if (!check.ok) {
      setErrorMsg(check.error);
      return;
    }
    const trimmed = check.url;
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      await setDoc(doc(db, 'siteSettings', 'founder'), {
        founderPhotoUrl: trimmed,
        updatedAt: new Date().toISOString(),
        updatedBy: user?.email || SUPER_ADMIN_EMAIL,
      });
      setPhotoInput(trimmed);
      setFounderPreviewErr(false);
      setFounderPhotoUrlLocal(trimmed);
      setStatusMsg(
        trimmed
          ? 'Photo du fondateur mise à jour sur la page À propos.'
          : 'Emplacement réinitialisé sur le monogramme MD.',
      );
      showToast('success', 'Photo du fondateur enregistrée', trimmed ? 'Visible sur la page À propos.' : 'Monogramme MD rétabli.');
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
      await updateDoc(doc(db, 'users', u.uid), { role: nextRole, updatedAt: now });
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
      <div className="flex flex-wrap gap-2 surface-glass border border-slate-200/80 rounded-xl p-1.5">
        {[
          { id: 'cases' as AdminTab, label: 'Cas cliniques', icon: <FileText className="w-4 h-4" /> },
          { id: 'specialties' as AdminTab, label: 'Spécialités', icon: <BookOpen className="w-4 h-4" /> },
          { id: 'videos' as AdminTab, label: 'Vidéos & Import', icon: <PlaySquare className="w-4 h-4" /> },
          ...(isFullAdmin
            ? [
                { id: 'rewards' as AdminTab, label: 'Récompenses & Badges', icon: <Award className="w-4 h-4" /> },
                { id: 'users' as AdminTab, label: 'Utilisateurs', icon: <Users className="w-4 h-4" /> },
              ]
            : []),
          ...(isSuperAdmin
            ? [{ id: 'founder' as AdminTab, label: 'Photo fondateur', icon: <Image className="w-4 h-4" /> }]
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
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer ${
              tab === item.id ? 'bg-[#0A2351] text-white' : 'text-slate-600 hover:bg-white/70'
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

      {/* ── CASES TAB ── */}
      {tab === 'cases' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="surface-glass border border-slate-200/80 rounded-xl p-4">
              <p className="text-xs text-slate-500">Total cas</p>
              <p className="text-2xl font-extrabold text-[#0A2351] mt-1 tabular-nums">{counts.total}</p>
            </div>
            <div className="surface-glass border border-slate-200/80 rounded-xl p-4">
              <p className="text-xs text-slate-500">Publiés</p>
              <p className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">{counts.published}</p>
            </div>
            <div className="surface-glass border border-slate-200/80 rounded-xl p-4">
              <p className="text-xs text-slate-500">Brouillons / Hors-ligne</p>
              <p className="text-2xl font-extrabold text-slate-600 mt-1 tabular-nums">{counts.drafts}</p>
            </div>
            <div className="surface-glass border border-slate-200/80 rounded-xl p-4">
              <p className="text-xs text-slate-500">Brouillons IA</p>
              <p className="text-2xl font-extrabold text-amber-600 mt-1 tabular-nums">{counts.aiDrafts}</p>
            </div>
          </div>

          <div className="surface-glass border border-slate-200/80 rounded-xl p-4 grid sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={caseSearch}
                onChange={(e) => setCaseSearch(e.target.value)}
                placeholder="Rechercher code, titre, chapitre..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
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
              <option value="draft">Brouillons</option>
              <option value="ai_draft">Brouillons IA</option>
            </select>
          </div>

          <div className="surface-glass border border-slate-200/80 rounded-2xl divide-y divide-slate-100">
            {loadingCases ? (
              <div className="p-8 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Chargement de la banque clinique...</span>
              </div>
            ) : filteredCases.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">Aucun cas clinique trouvé.</div>
            ) : (
              filteredCases.map((c) => (
                <div key={c.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-[#1557B0]">{c.code}</span>
                      <span className="text-slate-500">{c.specialtyNameFr} · {c.chapterNameFr}</span>
                      <span className="text-slate-400">· {DIFFICULTY_LABELS.fr[c.difficulty]}</span>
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
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#0A2351] hover:bg-slate-50 cursor-pointer"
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
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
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

      {/* ── SPECIALTIES TAB ── */}
      {tab === 'specialties' && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            <form onSubmit={addSpecialty} className="surface-glass border border-slate-200/80 rounded-2xl p-6 space-y-4">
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
                  className="px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg bg-white sm:col-span-2"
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

            <form onSubmit={addChapter} className="surface-glass border border-slate-200/80 rounded-2xl p-6 space-y-4">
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
                  className="px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg bg-white sm:col-span-2"
                />
              </div>
              <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#0A2351] text-white text-sm font-bold cursor-pointer">
                Ajouter le chapitre
              </button>
            </form>
          </div>

          <div className="surface-glass border border-slate-200/80 rounded-2xl p-6 divide-y divide-slate-100">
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
                      sp.enabled ? 'border-emerald-200 text-emerald-700 bg-emerald-50' : 'border-slate-200 text-slate-500 bg-white'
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

      {/* ── VIDEOS & UPLOAD TAB ── */}
      {tab === 'videos' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveVideo} className="surface-glass-strong border border-slate-200/80 rounded-2xl p-6 space-y-5">
            <div className="flex flex-col gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-[#0A2351]">
                  {editingVideoId ? 'Modifier la vidéo' : 'Ajouter une vidéo pédagogique'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Choisissez entre l’import d’un fichier vidéo ou l’utilisation directe d’un lien (YouTube, Vimeo, Google Drive ou .mp4).
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-2 bg-slate-100 rounded-xl p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setVidMode('upload');
                    setErrorMsg(null);
                  }}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                    vidMode === 'upload'
                      ? 'bg-[#0A2351] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-white/70'
                  }`}
                >
                  <Upload className="w-4 h-4 shrink-0" />
                  <span>Importer un fichier vidéo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVidMode('url');
                    setErrorMsg(null);
                  }}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                    vidMode === 'url'
                      ? 'bg-[#0A2351] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-white/70'
                  }`}
                >
                  <Link2 className="w-4 h-4 shrink-0" />
                  <span>Utiliser un lien vidéo (URL)</span>
                </button>
              </div>
            </div>

            {/* Honest Storage Status Banner */}
            <div
              className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                storageStatus?.firebaseStorageReady
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {storageStatus?.firebaseStorageReady ? (
                  <Cloud className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div className="space-y-0.5">
                  <p className="font-bold">
                    {loadingStorageStatus
                      ? 'Vérification du stockage vidéo...'
                      : storageStatus?.firebaseStorageReady
                        ? `Stockage permanent actif : Firebase Storage (jusqu’à ${storageStatus.firebaseMaxMb} Mo)`
                        : 'Stockage de secours actif : serveur local multipart/form-data (jusqu’à 200 Mo)'}
                  </p>
                  {storageStatus && (
                    <p className="opacity-90">
                      {storageStatus.firebaseStorageReady
                        ? storageStatus.detail
                        : `${storageStatus.detail} Les vidéos importées maintenant fonctionnent immédiatement, mais pour une conservation garantie après redéploiement Render, activez Storage dans Firebase Console puis publiez storage.rules.`}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={loadingStorageStatus}
                onClick={loadStorageStatus}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-[#0A2351] font-semibold hover:bg-slate-50 cursor-pointer shrink-0 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingStorageStatus ? 'animate-spin' : ''}`} />
                <span>Revérifier</span>
              </button>
            </div>

            {videoNoticeMsg && (
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-start justify-between gap-2">
                <span>{videoNoticeMsg}</span>
                <button
                  type="button"
                  onClick={() => setVideoNoticeMsg(null)}
                  className="text-blue-600 hover:text-blue-900 cursor-pointer shrink-0"
                  aria-label="Fermer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#0A2351]">Titre de la vidéo *</label>
                <input
                  type="text"
                  value={vidTitle}
                  onChange={(e) => setVidTitle(e.target.value)}
                  placeholder="Ex : Conduite à tenir devant un choc septique"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg bg-white"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#0A2351]">Durée</label>
                <input
                  type="text"
                  value={vidDuration}
                  onChange={(e) => setVidDuration(e.target.value)}
                  placeholder="12:30"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg bg-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#0A2351]">Spécialité</label>
                <select
                  value={vidSp}
                  onChange={(e) => {
                    setVidSp(e.target.value);
                    setVidChapterId('');
                    setVidPrereqs([]);
                  }}
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {specialties.map((s) => (
                    <option key={s.id} value={s.id}>{s.nameFr}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#0A2351]">Chapitre / leçon associée</label>
                <select
                  value={vidChapterId}
                  onChange={(e) => setVidChapterId(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="">Toute la spécialité</option>
                  {selectedSpChapters.map((ch) => (
                    <option key={ch.id} value={ch.id}>{ch.nameFr}</option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-bold text-[#0A2351]">Description</label>
                <textarea
                  rows={2}
                  value={vidDesc}
                  onChange={(e) => setVidDesc(e.target.value)}
                  placeholder="Résumé pédagogique des objectifs de la vidéo..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg bg-white"
                />
              </div>

              {vidMode === 'upload' ? (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#0A2351]">
                    Fichier vidéo (Galerie / Fichiers) {editingVideoId ? '(optionnel si inchangé)' : '*'}
                  </label>
                  <input
                    ref={videoInputRef}
                    type="file"
                    accept=".mp4,.m4v,.webm,.mov,.ogv,.ogg,.3gp,.mkv,.mpg,.mpeg,video/*"
                    disabled={uploadingVideo}
                    onChange={(e) => {
                      setLastUploadFailed(false);
                      setErrorMsg(null);
                      const picked = e.target.files?.[0] || null;
                      setVidFile(picked);
                    }}
                    className="w-full text-xs file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:bg-[#0A2351] file:text-white file:font-semibold file:cursor-pointer bg-white border border-slate-200 rounded-lg p-1.5 disabled:opacity-60"
                  />
                  {vidFile && (
                    <p className="text-[11px] text-emerald-700 font-medium">
                      Sélectionnée : {vidFile.name} ({(vidFile.size / (1024 * 1024)).toFixed(1)} Mo · {vidFile.type || 'format détecté par extension'})
                    </p>
                  )}
                </div>
              ) : (
                <div className="sm:col-span-2 space-y-2">
                  <label className="text-xs font-bold text-[#0A2351]">
                    Lien vidéo (YouTube, Vimeo, Google Drive ou fichier direct .mp4) *
                  </label>
                  <input
                    type="url"
                    value={vidUrl}
                    onChange={(e) => {
                      setVidUrl(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="https://www.youtube.com/watch?v=... ou https://vimeo.com/... ou https://.../video.mp4"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg bg-white"
                    required
                  />
                  {parsedVideoUrl && parsedVideoUrl.ok && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-2">
                      <p className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>Source détectée : {parsedVideoUrl.badgeFr}</span>
                      </p>
                      <div className="aspect-video max-w-md rounded-lg overflow-hidden bg-slate-900 border border-slate-200">
                        {parsedVideoUrl.kind === 'direct' ? (
                          <video
                            key={parsedVideoUrl.embedUrl}
                            src={parsedVideoUrl.embedUrl}
                            controls
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-contain bg-black"
                          />
                        ) : (
                          <iframe
                            key={parsedVideoUrl.embedUrl}
                            src={parsedVideoUrl.embedUrl}
                            title="Aperçu vidéo"
                            className="w-full h-full border-0"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                            allowFullScreen
                          />
                        )}
                      </div>
                    </div>
                  )}
                  {parsedVideoUrl && !parsedVideoUrl.ok && (
                    <p className="text-xs font-semibold text-rose-700 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{parsedVideoUrl.error}</span>
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#0A2351]">Image de couverture (optionnelle)</label>
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setVidCoverFile(e.target.files?.[0] || null)}
                  className="w-full text-xs file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:bg-slate-700 file:text-white file:font-semibold file:cursor-pointer bg-white border border-slate-200 rounded-lg p-1.5"
                />
              </div>
            </div>

            {/* Monetization & prerequisites */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-6">
                <label className="flex items-center gap-2 text-xs font-semibold text-[#0A2351] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vidIsPaid}
                    onChange={(e) => setVidIsPaid(e.target.checked)}
                    className="accent-[#F96A1B] w-4 h-4"
                  />
                  <span>Vidéo payante en boutique (pièces)</span>
                </label>

                {vidIsPaid && (
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#0A2351]">
                    <span>Prix :</span>
                    <input
                      type="number"
                      min={1}
                      max={100000}
                      value={vidPrice}
                      onChange={(e) => setVidPrice(Number(e.target.value))}
                      className="w-24 px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg bg-white tabular-nums"
                    />
                    <span className="text-amber-700">pièces</span>
                  </label>
                )}

                <label className="flex items-center gap-2 text-xs font-semibold text-[#0A2351] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vidDownloadable}
                    onChange={(e) => setVidDownloadable(e.target.checked)}
                    className="accent-[#0A2351] w-4 h-4"
                  />
                  <span>Autoriser le téléchargement galerie après achat</span>
                </label>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vidCorrectionOnly}
                    onChange={(e) => setVidCorrectionOnly(e.target.checked)}
                    className="accent-[#0A2351]"
                  />
                  <span>Correction cas uniquement</span>
                </label>
              </div>

              {selectedSpChapters.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-slate-200">
                  <p className="text-xs font-bold text-[#0A2351]">
                    Leçons préalables obligatoires avant achat ({vidPrereqs.length} sélectionnée{vidPrereqs.length > 1 ? 's' : ''}) :
                  </p>
                  <div className="max-h-36 overflow-y-auto grid sm:grid-cols-2 gap-1.5">
                    {selectedSpChapters.map((ch) => {
                      const checked = vidPrereqs.includes(ch.id);
                      return (
                        <label
                          key={ch.id}
                          className={`flex items-center gap-2 text-xs p-2 rounded-lg border cursor-pointer ${
                            checked ? 'bg-blue-50 border-[#1557B0] text-[#0A2351]' : 'bg-white border-slate-200 text-slate-600'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setVidPrereqs((prev) =>
                                prev.includes(ch.id) ? prev.filter((id) => id !== ch.id) : [...prev, ch.id],
                              )
                            }
                            className="accent-[#1557B0]"
                          />
                          <span className="truncate">{ch.nameFr}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {uploadingVideo && (
              <div className="space-y-2 rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#0A2351] tabular-nums">
                  <span>{uploadStageLabel || 'Importation en cours...'}</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-[#F96A1B] transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Ne fermez pas cette page pendant le transfert.</span>
                  <button
                    type="button"
                    onClick={handleCancelUpload}
                    className="text-rose-600 hover:underline font-semibold cursor-pointer"
                  >
                    Annuler l’envoi
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={uploadingVideo}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] text-white text-sm font-bold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {uploadingVideo ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                <span>
                  {uploadingVideo
                    ? `Importation en cours (${uploadProgress}%)`
                    : editingVideoId
                      ? 'Enregistrer les modifications'
                      : 'Importer et publier la vidéo'}
                </span>
              </button>
              {lastUploadFailed && !uploadingVideo && (
                <button
                  type="button"
                  onClick={runVideoUpload}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0A2351] hover:bg-[#1557B0] text-white text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Réessayer l’importation</span>
                </button>
              )}
              {editingVideoId && !uploadingVideo && (
                <button
                  type="button"
                  onClick={resetVideoForm}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Annuler la modification
                </button>
              )}
            </div>
          </form>

          {/* Existing Videos List */}
          <div className="surface-glass border border-slate-200/80 rounded-2xl p-6 space-y-3">
            <h3 className="text-base font-bold text-[#0A2351]">
              Vidéothèque actuelle ({adminVideos.length})
            </h3>
            {loadingVideos ? (
              <div className="py-6 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Chargement...</span>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {adminVideos.map((v) => (
                  <div key={v.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {v.thumbnailUrl ? (
                        <img src={v.thumbnailUrl} alt="" className="w-16 h-11 rounded-lg object-cover shrink-0 bg-slate-200" />
                      ) : (
                        <div className="w-12 h-11 rounded-lg bg-[#EBF3FC] flex items-center justify-center shrink-0">
                          <PlaySquare className="w-5 h-5 text-[#1557B0]" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0A2351] truncate">{v.titleFr}</p>
                        <p className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span>{v.duration}</span>
                          <span>·</span>
                          {v.storageProvider === 'firebase_storage' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                              <Cloud className="w-3 h-3" />
                              <span>Firebase Storage</span>
                            </span>
                          ) : v.isUploaded || v.storageProvider === 'server_disk' ? (
                            <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                              <HardDrive className="w-3 h-3" />
                              <span>Serveur local</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                              <Link2 className="w-3 h-3" />
                              <span>Lien externe</span>
                            </span>
                          )}
                          <span>·</span>
                          <span className={v.isPaid ? 'text-amber-700 font-bold' : 'text-emerald-700 font-semibold'}>
                            {v.isPaid ? `${v.priceCoins || 0} pièces` : 'Gratuite'}
                          </span>
                          {(v.prerequisiteLessonIds?.length || 0) > 0 && (
                            <span>· {v.prerequisiteLessonIds!.length} prérequis</span>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditVideo(v)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#0A2351] hover:bg-slate-50 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Modifier</span>
                      </button>
                      {isFullAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteVideo(v)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                          aria-label="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── REWARDS & BADGES TAB ── */}
      {tab === 'rewards' && isFullAdmin && (
        <div className="space-y-6">
          <div className="surface-glass-strong border border-slate-200/80 rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-[#0A2351]">
                  Gestion des pièces et badges bleus ({mergedRewardUsers.length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Le badge bleu du propriétaire principal (<span className="font-semibold text-[#0A2351]">{SUPER_ADMIN_EMAIL}</span>) est permanent et protégé.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={rewardSearch}
                  onChange={(e) => setRewardSearch(e.target.value)}
                  placeholder="Rechercher nom ou e-mail..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                />
              </div>
            </div>

            {loadingRewards ? (
              <div className="py-8 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Chargement des soldes et badges...</span>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {mergedRewardUsers.map((u) => {
                  const isOwner = u.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
                  const busy = busyRewardUid === u.uid;
                  return (
                    <div key={u.uid} className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <AvatarWithBadge
                          photoURL={u.photoURL}
                          name={u.displayName}
                          blueBadge={u.blueBadge}
                          size="md"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#0A2351] truncate">{u.displayName}</p>
                          <p className="text-xs text-slate-500 truncate">{u.email}</p>
                          <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] tabular-nums">
                            <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                              <Coins className="w-3 h-3" />
                              <span>{u.coins.toLocaleString('fr-FR')} pièces</span>
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-600">{u.lessonsCompletedCount} leçons</span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-600">{u.badgesCount} badges</span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-600">{u.certificatesCount} cert.</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setGrantTarget({ uid: u.uid, email: u.email, displayName: u.displayName })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-bold cursor-pointer"
                        >
                          <Coins className="w-3.5 h-3.5" />
                          <span>Créditer des pièces</span>
                        </button>

                        {isOwner ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-[#0A84FF] text-xs font-bold">
                            <BadgeCheck className="w-3.5 h-3.5" />
                            <span>Badge principal protégé</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleToggleBlueBadge(u)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer disabled:opacity-60 ${
                              u.blueBadge
                                ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                                : 'bg-sky-50 border-sky-200 text-[#0A84FF] hover:bg-sky-100'
                            }`}
                          >
                            {busy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <BadgeCheck className="w-3.5 h-3.5" />
                            )}
                            <span>{u.blueBadge ? 'Retirer le badge bleu' : 'Attribuer le badge bleu'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Audit log */}
          <div className="surface-glass border border-slate-200/80 rounded-2xl p-6 space-y-3">
            <h3 className="text-base font-bold text-[#0A2351]">
              Historique d’audit des crédits & récompenses ({auditLog.length})
            </h3>
            {auditLog.length === 0 ? (
              <p className="text-sm text-slate-500">Aucune opération enregistrée.</p>
            ) : (
              <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                {auditLog.slice(0, 60).map((tx) => (
                  <div key={tx.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-semibold text-[#0A2351]">{tx.reason}</p>
                      <p className="text-slate-500">
                        {new Date(tx.createdAt).toLocaleString('fr-FR')}
                        {tx.grantedByEmail ? ` · Par : ${tx.grantedByEmail}` : ''}
                      </p>
                    </div>
                    <span
                      className={`font-extrabold tabular-nums shrink-0 ${
                        tx.amount >= 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {tx.amount >= 0 ? '+' : ''}
                      {tx.amount.toLocaleString('fr-FR')} pièces
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── FOUNDER PHOTO TAB (SUPER_ADMIN EXCLUSIVELY) ── */}
      {tab === 'founder' && isSuperAdmin && (
        <div className="surface-glass border border-slate-200/80 rounded-2xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row gap-6 items-start">
            {/* Live preview with verified blue badge anchored at bottom-right */}
            <div className="relative w-36 h-44 shrink-0">
              <div className="w-full h-full rounded-2xl overflow-hidden border-2 border-[#0A2351]/15 bg-gradient-to-br from-[#0A2351] via-[#1557B0] to-[#0A2351] flex items-center justify-center shadow-sm">
                {photoInput.trim() && !founderPreviewErr ? (
                  <img
                    src={photoInput.trim()}
                    alt="Aperçu portrait du fondateur"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={() => setFounderPreviewErr(true)}
                  />
                ) : (
                  <span className="text-4xl font-extrabold text-white">MD</span>
                )}
              </div>
              <span
                className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-white shadow-md flex items-center justify-center border-2 border-white"
                aria-label="Badge vérifié bleu"
              >
                <BadgeCheck className="w-6 h-6 text-[#1877F2] fill-[#1877F2] stroke-white" />
              </span>
            </div>

            <div className="flex-1 w-full space-y-4">
              <div>
                <h2 className="text-lg font-bold text-[#0A2351]">Photo officielle du fondateur (Mathieu DOVONOU)</h2>
                <p className="text-xs text-slate-600 mt-1">
                  Accès réservé exclusivement au <strong>SUPER_ADMIN</strong> ({SUPER_ADMIN_EMAIL}).
                  Choisissez d’importer un fichier image ou de coller directement l’URL HTTPS de la photo.
                </p>
              </div>

              {/* Dual choice selector */}
              <div className="grid sm:grid-cols-2 gap-2 bg-slate-100 rounded-xl p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setFounderMode('upload');
                    setErrorMsg(null);
                  }}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                    founderMode === 'upload'
                      ? 'bg-[#0A2351] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-white/70'
                  }`}
                >
                  <Upload className="w-4 h-4 shrink-0" />
                  <span>Importer un fichier image</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFounderMode('url');
                    setErrorMsg(null);
                  }}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                    founderMode === 'url'
                      ? 'bg-[#0A2351] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-white/70'
                  }`}
                >
                  <Link2 className="w-4 h-4 shrink-0" />
                  <span>Utiliser un lien image (URL)</span>
                </button>
              </div>

              {founderMode === 'upload' ? (
                <div className="space-y-3">
                  <input
                    ref={founderFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFounderFileSelect}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingFounderPhoto}
                    onClick={() => founderFileInputRef.current?.click()}
                    className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1557B0] hover:bg-[#0A2351] text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60"
                  >
                    {uploadingFounderPhoto ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    <span>{uploadingFounderPhoto ? 'Importation...' : 'Choisir depuis la galerie / fichiers (max 5 Mo)'}</span>
                  </button>
                  {founderStorageNotice && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                      <span>{founderStorageNotice}</span>
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={saveFounderPhoto} className="space-y-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#0A2351]">
                      URL de la photo du fondateur (HTTPS)
                    </label>
                    <input
                      type="url"
                      value={photoInput}
                      onChange={(e) => {
                        setPhotoInput(e.target.value);
                        setFounderPreviewErr(false);
                        setErrorMsg(null);
                      }}
                      placeholder="https://exemple.com/photo-fondateur.jpg"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  {photoInput.trim() && founderPreviewErr && (
                    <p className="text-xs font-semibold text-amber-800 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Impossible de charger l’aperçu depuis cette URL. Vérifiez que le lien pointe directement vers une image publique.</span>
                    </p>
                  )}
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="submit"
                      className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A2351] hover:bg-[#15346E] text-white text-sm font-bold cursor-pointer"
                    >
                      <Image className="w-4 h-4" />
                      <span>Enregistrer la photo</span>
                    </button>
                    {photoInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoInput('');
                          setFounderPreviewErr(false);
                          setFounderStorageNotice(null);
                        }}
                        className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 cursor-pointer"
                      >
                        Revenir au monogramme MD
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── USERS TAB ── */}
      {tab === 'users' && isFullAdmin && (
        <div className="surface-glass border border-slate-200/80 rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-[#0A2351]">Comptes enregistrés ({usersList.length})</h2>
            <p className="text-xs text-slate-500 mt-1">
              Compte administrateur principal protégé : <span className="font-semibold text-[#0A2351]">{SUPER_ADMIN_EMAIL}</span> (SUPER_ADMIN).
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {usersList.map((u) => {
              const protectedOwner = isProtectedOwner(u);
              return (
                <div key={u.uid} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-3">
                    <AvatarWithBadge
                      photoURL={u.photoURL}
                      name={u.displayName}
                      blueBadge={Boolean(u.blueBadge || protectedOwner)}
                      size="sm"
                    />
                    <div>
                      <p className="font-bold text-[#0A2351]">{u.displayName}</p>
                      <p className="text-xs text-slate-500">
                        {u.email} · {protectedOwner ? 'SUPER_ADMIN (Protégé)' : u.role} {u.disabled ? '· Désactivé' : ''}
                      </p>
                    </div>
                  </div>
                  {!protectedOwner && (
                    <div className="flex flex-wrap items-center gap-2">
                      {isSuperAdmin && (
                        <select
                          aria-label={`Rôle de ${u.displayName}`}
                          value={(u.role === 'SUPER_ADMIN' ? 'admin' : u.role) as Exclude<UserRole, 'SUPER_ADMIN'>}
                          onChange={(e) => changeUserRole(u, e.target.value as 'student' | 'editor' | 'admin')}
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
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold hover:bg-slate-50 cursor-pointer"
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

      {/* Grant coins modal */}
      {grantTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleGrantCoinsSubmit}
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <div>
              <h3 className="text-lg font-extrabold text-[#0A2351]">Créditer des pièces</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Bénéficiaire : <strong className="text-[#0A2351]">{grantTarget.displayName}</strong> ({grantTarget.email})
              </p>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#0A2351]">Nombre de pièces *</label>
              <input
                type="number"
                min={1}
                max={10000000}
                value={grantAmount}
                onChange={(e) => setGrantAmount(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg tabular-nums"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#0A2351]">Motif obligatoire (journal d’audit) *</label>
              <input
                type="text"
                value={grantReason}
                onChange={(e) => setGrantReason(e.target.value)}
                placeholder="Assiduité, participation, contribution, mérite..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setGrantTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={busyRewardUid === grantTarget.uid}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {busyRewardUid === grantTarget.uid && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirmer le crédit</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
