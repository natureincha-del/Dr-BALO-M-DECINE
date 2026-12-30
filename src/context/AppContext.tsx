import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AppRoute,
  DownloadRecord,
  FavoriteRecord,
  Language,
  MockExamRecord,
  PublicCaseSummary,
  Specialty,
  StoredSubmission,
  StudentUserProfile,
  SubmissionReceipt,
  UserRole,
  VideoResource,
  ViewedCaseRecord,
} from '../types.ts';
import { fetchCatalog, fetchPublicVideos } from '../lib/api.ts';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  SECONDARY_ADMIN_EMAILS,
  SUPER_ADMIN_EMAIL,
  testFirestoreConnection,
} from '../lib/firebase.ts';
import { localStore } from '../lib/storage.ts';

interface AppContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  route: AppRoute;
  activeSpecialtyId: string | null;
  activeCaseId: string | null;
  activeChapterId: string | null;
  navigate: (route: AppRoute, params?: { specialtyId?: string; caseId?: string; chapterId?: string }) => void;

  // Catalog
  specialties: Specialty[];
  cases: PublicCaseSummary[];
  videos: VideoResource[];
  founderPhotoUrl: string;
  loadingCatalog: boolean;
  catalogError: string | null;
  refreshCatalog: () => Promise<void>;
  setFounderPhotoUrlLocal: (url: string) => void;

  // Auth
  authReady: boolean;
  user: User | null;
  profile: StudentUserProfile | null;
  userRole: UserRole | 'guest';
  signInWithGoogle: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  logout: () => Promise<void>;
  updateProfileInfo: (patch: { displayName?: string; university?: string; yearOfStudy?: string }) => Promise<void>;

  // Student progress (Firestore if signed in, localStorage if guest)
  submissions: StoredSubmission[];
  favorites: FavoriteRecord[];
  downloads: DownloadRecord[];
  viewedCases: ViewedCaseRecord[];
  mockExams: MockExamRecord[];
  recordViewedCase: (c: PublicCaseSummary) => Promise<void>;
  recordSubmission: (receipt: SubmissionReceipt, answers: Record<string, string>) => Promise<void>;
  toggleFavorite: (c: PublicCaseSummary) => Promise<void>;
  recordDownload: (caseId: string, caseTitle: string, docType: 'enonce' | 'correction') => Promise<void>;
  recordMockExam: (title: string, durationMinutes: number, scoreTotal: number, maxScore: number, caseCount: number) => Promise<void>;
  clearLocalGuestData: () => void;

  // Computed real metrics
  stats: {
    casesSolved: number;
    casesViewed: number;
    averageScore: number | null;
    bestScore: number | null;
    overallPercent: number | null;
  };
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => localStore.getLang());
  const [route, setRoute] = useState<AppRoute>('home');
  const [activeSpecialtyId, setActiveSpecialtyId] = useState<string | null>(null);
  const [activeCaseId, setActiveCaseId] = useState<string | null>(null);
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);

  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [cases, setCases] = useState<PublicCaseSummary[]>([]);
  const [videos, setVideos] = useState<VideoResource[]>([]);
  const [founderPhotoUrl, setFounderPhotoUrl] = useState<string>('');
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<StudentUserProfile | null>(null);
  const [isFirestoreSuperAdmin, setIsFirestoreSuperAdmin] = useState(false);
  const [isFirestoreAdmin, setIsFirestoreAdmin] = useState(false);
  const [isFirestoreEditor, setIsFirestoreEditor] = useState(false);

  const [submissions, setSubmissions] = useState<StoredSubmission[]>(() => localStore.getSubmissions());
  const [favorites, setFavorites] = useState<FavoriteRecord[]>(() => localStore.getFavorites());
  const [downloads, setDownloads] = useState<DownloadRecord[]>(() => localStore.getDownloads());
  const [viewedCases, setViewedCases] = useState<ViewedCaseRecord[]>(() => localStore.getViewed());
  const [mockExams, setMockExams] = useState<MockExamRecord[]>(() => localStore.getMockExams());

  const setLang = useCallback(
    (next: Language) => {
      setLangState(next);
      localStore.setLang(next);
      if (user) {
        updateDoc(doc(db, 'users', user.uid), {
          preferredLanguage: next,
          updatedAt: new Date().toISOString(),
        }).catch(() => {
          // Non-fatal preference sync error
        });
      }
    },
    [user],
  );

  const navigate = useCallback(
    (nextRoute: AppRoute, params?: { specialtyId?: string; caseId?: string; chapterId?: string }) => {
      setRoute(nextRoute);
      if (params?.specialtyId !== undefined) setActiveSpecialtyId(params.specialtyId);
      else if (nextRoute !== 'specialty-detail' && nextRoute !== 'cases') setActiveSpecialtyId(null);

      if (params?.caseId !== undefined) setActiveCaseId(params.caseId);
      else if (nextRoute !== 'case-solve') setActiveCaseId(null);

      if (params?.chapterId !== undefined) setActiveChapterId(params.chapterId);
      else if (nextRoute !== 'cases') setActiveChapterId(null);

      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [],
  );

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    setCatalogError(null);
    try {
      const [cat, publicVids] = await Promise.all([fetchCatalog(), fetchPublicVideos()]);
      let mergedSpecialties = [...cat.specialties];
      let mergedVideos = [...publicVids];

      // Merge dynamic admin overrides from Firestore if available
      try {
        const spSnap = await getDocs(query(collection(db, 'specialties'), limit(50)));
        if (!spSnap.empty) {
          const overrideMap = new Map<string, Partial<Specialty>>();
          spSnap.forEach((d) => overrideMap.set(d.id, d.data() as Partial<Specialty>));
          // Apply overrides to existing specialties
          mergedSpecialties = mergedSpecialties.map((sp) => {
            const ov = overrideMap.get(sp.id);
            if (!ov) return sp;
            overrideMap.delete(sp.id);
            return {
              ...sp,
              nameFr: ov.nameFr || sp.nameFr,
              nameEn: ov.nameEn || sp.nameEn,
              status: ov.status || sp.status,
              enabled: ov.enabled !== undefined ? ov.enabled : sp.enabled,
              order: ov.order !== undefined ? ov.order : sp.order,
              parts: Array.isArray(ov.parts) && ov.parts.length > 0 ? ov.parts : sp.parts,
            };
          });
          // Add newly created admin specialties
          overrideMap.forEach((ov, id) => {
            mergedSpecialties.push({
              id,
              nameFr: ov.nameFr || id,
              nameEn: ov.nameEn || ov.nameFr || id,
              shortNameFr: ov.nameFr || id,
              shortNameEn: ov.nameEn || ov.nameFr || id,
              status: ov.status || 'non_commencee',
              descriptionFr: 'Spécialité ajoutée depuis l’espace administrateur.',
              descriptionEn: 'Specialty added from the admin dashboard.',
              order: ov.order ?? 99,
              enabled: ov.enabled !== undefined ? ov.enabled : true,
              parts: Array.isArray(ov.parts) ? ov.parts : [],
            });
          });
          mergedSpecialties.sort((a, b) => a.order - b.order);
        }
      } catch {
        // Keep base server catalog if Firestore overrides are unreachable
      }

      try {
        const vidSnap = await getDocs(
          query(collection(db, 'videos'), where('isCorrectionOnly', '==', false), limit(50)),
        );
        if (!vidSnap.empty) {
          const existingIds = new Set(mergedVideos.map((v) => v.id));
          vidSnap.forEach((d) => {
            const v = d.data() as VideoResource;
            if (!existingIds.has(d.id)) {
              mergedVideos.push({ ...v, id: d.id, watchUrl: v.embedUrl });
            }
          });
        }
      } catch {
        // Non-fatal
      }

      try {
        const founderSnap = await getDoc(doc(db, 'siteSettings', 'founder'));
        if (founderSnap.exists()) {
          const url = founderSnap.data()?.founderPhotoUrl;
          if (typeof url === 'string') setFounderPhotoUrl(url);
        }
      } catch {
        // Non-fatal
      }

      setSpecialties(mergedSpecialties);
      setCases(cat.cases);
      setVideos(mergedVideos);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Erreur de chargement du catalogue.');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    testFirestoreConnection();
    loadCatalog();
  }, [loadCatalog]);

  // Load user-specific records from Firestore once authenticated
  const loadUserRecords = useCallback(async (uid: string) => {
    try {
      const [subSnap, favSnap, dlSnap, viewSnap, examSnap] = await Promise.all([
        getDocs(query(collection(db, 'submissions'), where('userId', '==', uid), limit(100))),
        getDocs(query(collection(db, 'favorites'), where('userId', '==', uid), limit(100))),
        getDocs(query(collection(db, 'downloads'), where('userId', '==', uid), limit(100))),
        getDocs(query(collection(db, 'viewedCases'), where('userId', '==', uid), limit(100))),
        getDocs(query(collection(db, 'mockExams'), where('userId', '==', uid), limit(50))),
      ]);

      setSubmissions(
        subSnap.docs
          .map((d) => d.data() as StoredSubmission)
          .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
      );
      setFavorites(
        favSnap.docs
          .map((d) => d.data() as FavoriteRecord)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      );
      setDownloads(
        dlSnap.docs
          .map((d) => d.data() as DownloadRecord)
          .sort((a, b) => b.downloadedAt.localeCompare(a.downloadedAt)),
      );
      setViewedCases(
        viewSnap.docs
          .map((d) => d.data() as ViewedCaseRecord)
          .sort((a, b) => b.viewedAt.localeCompare(a.viewedAt)),
      );
      setMockExams(
        examSnap.docs
          .map((d) => d.data() as MockExamRecord)
          .sort((a, b) => b.completedAt.localeCompare(a.completedAt)),
      );
    } catch (error) {
      console.error('Error loading user records:', error);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setProfile(null);
        setIsFirestoreSuperAdmin(false);
        setIsFirestoreAdmin(false);
        setIsFirestoreEditor(false);
        setSubmissions(localStore.getSubmissions());
        setFavorites(localStore.getFavorites());
        setDownloads(localStore.getDownloads());
        setViewedCases(localStore.getViewed());
        setMockExams(localStore.getMockExams());
        setAuthReady(true);
        return;
      }

      try {
        const userRef = doc(db, 'users', firebaseUser.uid);
        const snap = await getDoc(userRef);
        const now = new Date().toISOString();
        if (!snap.exists()) {
          const newProfile: StudentUserProfile = {
            uid: firebaseUser.uid,
            displayName: (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Étudiant').slice(0, 120),
            email: (firebaseUser.email || '').slice(0, 200),
            preferredLanguage: lang,
            role: 'student',
            disabled: false,
            createdAt: now,
            updatedAt: now,
          };
          await setDoc(userRef, newProfile);
          setProfile(newProfile);
        } else {
          const p = snap.data() as StudentUserProfile;
          setProfile(p);
          if (p.preferredLanguage === 'en' || p.preferredLanguage === 'fr') {
            setLangState(p.preferredLanguage);
          }
        }

        // Resolve role from signed Firebase ID token (email_verified + custom claims) and /admins/{uid}
        let claimRole: string | undefined;
        try {
          const tokenResult = await firebaseUser.getIdTokenResult();
          if (typeof tokenResult.claims?.role === 'string') {
            claimRole = tokenResult.claims.role;
          }
        } catch {
          claimRole = undefined;
        }

        const isSuper =
          firebaseUser.emailVerified &&
          (firebaseUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase() ||
            claimRole === 'SUPER_ADMIN');

        if (isSuper) {
          setIsFirestoreSuperAdmin(true);
          setIsFirestoreAdmin(true);
          setIsFirestoreEditor(true);
        } else {
          setIsFirestoreSuperAdmin(false);
          const isSecondary =
            firebaseUser.emailVerified &&
            SECONDARY_ADMIN_EMAILS.includes((firebaseUser.email || '').toLowerCase());
          let hasAdmin = isSecondary || claimRole === 'admin';
          let hasEditor = hasAdmin || claimRole === 'editor';
          try {
            const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
            if (adminSnap.exists()) {
              const roleVal = adminSnap.data()?.role;
              if (roleVal === 'SUPER_ADMIN') {
                setIsFirestoreSuperAdmin(true);
                hasAdmin = true;
                hasEditor = true;
              } else if (roleVal === 'admin') {
                hasAdmin = true;
                hasEditor = true;
              } else if (roleVal === 'editor') {
                hasEditor = true;
              }
            }
          } catch {
            // Keep claim-derived state only
          }
          setIsFirestoreAdmin(hasAdmin);
          setIsFirestoreEditor(hasEditor);
        }

        await loadUserRecords(firebaseUser.uid);
      } catch (error) {
        console.error('Auth profile load error:', error);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [lang, loadUserRecords]);

  const userRole: UserRole | 'guest' = useMemo(() => {
    if (!user) return 'guest';
    if (isFirestoreSuperAdmin) return 'SUPER_ADMIN';
    if (isFirestoreAdmin) return 'admin';
    if (isFirestoreEditor) return 'editor';
    return 'student';
  }, [user, isFirestoreSuperAdmin, isFirestoreAdmin, isFirestoreEditor]);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const getIdToken = useCallback(async () => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const updateProfileInfo = useCallback(
    async (patch: { displayName?: string; university?: string; yearOfStudy?: string }) => {
      if (!user || !profile) return;
      const updated = {
        displayName: (patch.displayName ?? profile.displayName).slice(0, 120),
        university: (patch.university ?? profile.university ?? '').slice(0, 160),
        yearOfStudy: (patch.yearOfStudy ?? profile.yearOfStudy ?? '').slice(0, 80),
        updatedAt: new Date().toISOString(),
      };
      try {
        await updateDoc(doc(db, 'users', user.uid), updated);
        setProfile({ ...profile, ...updated });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [user, profile],
  );

  const recordViewedCase = useCallback(
    async (c: PublicCaseSummary) => {
      const now = new Date().toISOString();
      const id = user ? `${user.uid}_${c.id}`.replace(/[^a-zA-Z0-9_-]/g, '_') : `guest_${c.id}`;
      const record: ViewedCaseRecord = {
        id,
        userId: user?.uid,
        caseId: c.id,
        caseTitle: c.titleFr,
        specialtyId: c.specialtyId,
        viewedAt: now,
      };
      setViewedCases((prev) => {
        const next = [record, ...prev.filter((x) => x.caseId !== c.id)];
        if (!user) localStore.setViewed(next);
        return next;
      });
      if (user) {
        try {
          const ref = doc(db, 'viewedCases', id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, { viewedAt: now });
          } else {
            await setDoc(ref, record);
          }
        } catch {
          // Non-fatal view telemetry
        }
      }
    },
    [user],
  );

  const recordSubmission = useCallback(
    async (receipt: SubmissionReceipt, answers: Record<string, string>) => {
      const id = receipt.submissionId.replace(/[^a-zA-Z0-9_-]/g, '_');
      const stored: StoredSubmission = {
        id,
        userId: user?.uid,
        caseId: receipt.caseId,
        caseTitle: receipt.caseTitleFr,
        specialtyId: receipt.specialtyId,
        specialtyName: receipt.specialtyNameFr,
        chapterName: receipt.chapterNameFr,
        difficulty: receipt.difficulty,
        scoreTotal: receipt.scoreTotal,
        maxScore: receipt.maxScore,
        needsHumanReview: receipt.needsHumanReview,
        studentAnswers: answers,
        receiptSummary: {
          globalFeedbackFr: receipt.globalFeedbackFr,
          receiptToken: receipt.receiptToken,
          gradingSource: receipt.gradingSource,
          questionResults: receipt.questionResults,
          correction: receipt.correction,
          explanatoryVideo: receipt.explanatoryVideo,
          rubricVersion: receipt.rubricVersion ?? 1,
        },
        submittedAt: receipt.submittedAt,
      };

      setSubmissions((prev) => {
        const next = [stored, ...prev];
        if (!user) localStore.setSubmissions(next);
        return next;
      });

      if (user) {
        try {
          await setDoc(doc(db, 'submissions', id), stored);
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `submissions/${id}`);
        }
      }
    },
    [user],
  );

  const toggleFavorite = useCallback(
    async (c: PublicCaseSummary) => {
      const existing = favorites.find((f) => f.caseId === c.id);
      if (existing) {
        setFavorites((prev) => {
          const next = prev.filter((f) => f.caseId !== c.id);
          if (!user) localStore.setFavorites(next);
          return next;
        });
        if (user) {
          try {
            await deleteDoc(doc(db, 'favorites', existing.id));
          } catch (error) {
            handleFirestoreError(error, OperationType.DELETE, `favorites/${existing.id}`);
          }
        }
      } else {
        const id = user ? `${user.uid}_fav_${c.id}`.replace(/[^a-zA-Z0-9_-]/g, '_') : `fav_${c.id}`;
        const fav: FavoriteRecord = {
          id,
          userId: user?.uid,
          caseId: c.id,
          caseTitle: c.titleFr,
          specialtyId: c.specialtyId,
          specialtyName: c.specialtyNameFr,
          difficulty: c.difficulty,
          createdAt: new Date().toISOString(),
        };
        setFavorites((prev) => {
          const next = [fav, ...prev];
          if (!user) localStore.setFavorites(next);
          return next;
        });
        if (user) {
          try {
            await setDoc(doc(db, 'favorites', id), fav);
          } catch (error) {
            handleFirestoreError(error, OperationType.CREATE, `favorites/${id}`);
          }
        }
      }
    },
    [favorites, user],
  );

  const recordDownload = useCallback(
    async (caseId: string, caseTitle: string, docType: 'enonce' | 'correction') => {
      const id = `dl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const entry: DownloadRecord = {
        id,
        userId: user?.uid,
        caseId,
        caseTitle,
        docType,
        downloadedAt: new Date().toISOString(),
      };
      setDownloads((prev) => {
        const next = [entry, ...prev];
        if (!user) localStore.setDownloads(next);
        return next;
      });
      if (user) {
        try {
          await setDoc(doc(db, 'downloads', id), entry);
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `downloads/${id}`);
        }
      }
    },
    [user],
  );

  const recordMockExam = useCallback(
    async (title: string, durationMinutes: number, scoreTotal: number, maxScore: number, caseCount: number) => {
      const id = `exam_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const entry: MockExamRecord = {
        id,
        userId: user?.uid,
        title: title.slice(0, 200),
        durationMinutes,
        scoreTotal,
        maxScore,
        caseCount,
        completedAt: new Date().toISOString(),
      };
      setMockExams((prev) => {
        const next = [entry, ...prev];
        if (!user) localStore.setMockExams(next);
        return next;
      });
      if (user) {
        try {
          await setDoc(doc(db, 'mockExams', id), entry);
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `mockExams/${id}`);
        }
      }
    },
    [user],
  );

  const clearLocalGuestData = useCallback(() => {
    localStore.clearGuestData();
    if (!user) {
      setSubmissions([]);
      setFavorites([]);
      setDownloads([]);
      setViewedCases([]);
      setMockExams([]);
    }
  }, [user]);

  const stats = useMemo(() => {
    const casesSolved = new Set(submissions.map((s) => s.caseId)).size;
    const casesViewed = viewedCases.length;
    if (submissions.length === 0) {
      return { casesSolved: 0, casesViewed, averageScore: null, bestScore: null, overallPercent: null };
    }
    const normalized = submissions.map((s) => (s.scoreTotal / s.maxScore) * 20);
    const avg = normalized.reduce((a, b) => a + b, 0) / normalized.length;
    const best = Math.max(...normalized);
    return {
      casesSolved,
      casesViewed: Math.max(casesViewed, casesSolved),
      averageScore: Math.round(avg * 10) / 10,
      bestScore: Math.round(best * 10) / 10,
      overallPercent: Math.round((avg / 20) * 100),
    };
  }, [submissions, viewedCases]);

  const value: AppContextValue = {
    lang,
    setLang,
    route,
    activeSpecialtyId,
    activeCaseId,
    activeChapterId,
    navigate,
    specialties,
    cases,
    videos,
    founderPhotoUrl,
    loadingCatalog,
    catalogError,
    refreshCatalog: loadCatalog,
    setFounderPhotoUrlLocal: setFounderPhotoUrl,
    authReady,
    user,
    profile,
    userRole,
    signInWithGoogle,
    getIdToken,
    logout,
    updateProfileInfo,
    submissions,
    favorites,
    downloads,
    viewedCases,
    mockExams,
    recordViewedCase,
    recordSubmission,
    toggleFavorite,
    recordDownload,
    recordMockExam,
    clearLocalGuestData,
    stats,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
