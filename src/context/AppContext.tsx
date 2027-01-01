import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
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
  EconomySnapshot,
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
import {
  apiPurchaseVideo,
  apiValidateLesson,
  fetchCatalog,
  fetchEconomyMe,
  fetchPublicVideos,
} from '../lib/api.ts';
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
import { ToastContainer, ToastItem, ToastKind } from '../components/ToastContainer.tsx';
import { ExitConfirmModal } from '../components/ExitConfirmModal.tsx';

interface RouteHistoryEntry {
  route: AppRoute;
  specialtyId: string | null;
  caseId: string | null;
  chapterId: string | null;
}

interface AppContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  route: AppRoute;
  activeSpecialtyId: string | null;
  activeCaseId: string | null;
  activeChapterId: string | null;
  navigate: (route: AppRoute, params?: { specialtyId?: string; caseId?: string; chapterId?: string }) => void;
  goBack: () => void;
  pushBackOverlay: (id: string, closeFn: () => void) => void;
  popBackOverlay: (id: string) => void;

  // Toasts
  showToast: (kind: ToastKind, title: string, message?: string) => void;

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
  hasBlueBadge: boolean;
  signInWithGoogle: () => Promise<void>;
  registerWithEmail: (params: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
  }) => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  logout: () => Promise<void>;
  updateProfileInfo: (patch: {
    displayName?: string;
    firstName?: string;
    lastName?: string;
    university?: string;
    yearOfStudy?: string;
    photoURL?: string;
  }) => Promise<void>;

  // Economy & Rewards
  economy: EconomySnapshot | null;
  economyLoading: boolean;
  refreshEconomy: () => Promise<void>;
  applyEconomySnapshot: (snap: EconomySnapshot) => void;
  validateLesson: (specialtyId: string, lessonId: string, lessonTitleFr: string) => Promise<boolean>;
  purchaseVideo: (videoId: string) => Promise<boolean>;

  // Student progress (Firestore if signed in, localStorage if guest)
  submissions: StoredSubmission[];
  favorites: FavoriteRecord[];
  downloads: DownloadRecord[];
  viewedCases: ViewedCaseRecord[];
  mockExams: MockExamRecord[];
  recordViewedCase: (c: PublicCaseSummary) => Promise<void>;
  recordSubmission: (receipt: SubmissionReceipt, answers: Record<string, string>) => Promise<void>;
  toggleFavorite: (c: PublicCaseSummary) => Promise<void>;
  recordDownload: (caseId: string, caseTitle: string, docType: 'enonce' | 'correction' | 'certificate') => Promise<void>;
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

  // Android back button stack & exit confirmation
  const overlayStackRef = useRef<{ id: string; closeFn: () => void }[]>([]);
  const routeRef = useRef<RouteHistoryEntry>({
    route: 'home',
    specialtyId: null,
    caseId: null,
    chapterId: null,
  });
  const [showExitModal, setShowExitModal] = useState(false);

  // Toast notifications
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const showToast = useCallback((kind: ToastKind, title: string, message?: string) => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, kind, title, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 5000);
  }, []);
  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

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

  const [economy, setEconomy] = useState<EconomySnapshot | null>(null);
  const [economyLoading, setEconomyLoading] = useState(false);

  const [submissions, setSubmissions] = useState<StoredSubmission[]>(() => localStore.getSubmissions());
  const [favorites, setFavorites] = useState<FavoriteRecord[]>(() => localStore.getFavorites());
  const [downloads, setDownloads] = useState<DownloadRecord[]>(() => localStore.getDownloads());
  const [viewedCases, setViewedCases] = useState<ViewedCaseRecord[]>(() => localStore.getViewed());
  const [mockExams, setMockExams] = useState<MockExamRecord[]>(() => localStore.getMockExams());

  const applyRouteEntry = useCallback((entry: RouteHistoryEntry) => {
    routeRef.current = entry;
    setRoute(entry.route);
    setActiveSpecialtyId(entry.specialtyId);
    setActiveCaseId(entry.caseId);
    setActiveChapterId(entry.chapterId);
  }, []);

  // Initialize History API sentinel so Android physical back never immediately exits app
  useEffect(() => {
    const initial: RouteHistoryEntry = {
      route: 'home',
      specialtyId: null,
      caseId: null,
      chapterId: null,
    };
    window.history.replaceState({ drBalo: 'sentinel', entry: initial }, '');
    window.history.pushState({ drBalo: 'route', entry: initial }, '');

    const onPopState = (ev: PopStateEvent) => {
      // 1. Always close the topmost open modal / drawer / video player first
      if (overlayStackRef.current.length > 0) {
        const top = overlayStackRef.current.pop();
        if (top) {
          top.closeFn();
        }
        window.history.pushState({ drBalo: 'route', entry: routeRef.current }, '');
        return;
      }

      // 2. If exiting past sentinel on home, show exit confirmation dialog instead of leaving
      const state = ev.state as { drBalo?: string; entry?: RouteHistoryEntry } | null;
      if (state?.drBalo === 'route' && state.entry) {
        applyRouteEntry(state.entry);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (routeRef.current.route !== 'home') {
        const homeEntry: RouteHistoryEntry = {
          route: 'home',
          specialtyId: null,
          caseId: null,
          chapterId: null,
        };
        applyRouteEntry(homeEntry);
        window.history.pushState({ drBalo: 'route', entry: homeEntry }, '');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      setShowExitModal(true);
      window.history.pushState({ drBalo: 'route', entry: routeRef.current }, '');
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [applyRouteEntry]);

  const pushBackOverlay = useCallback((id: string, closeFn: () => void) => {
    overlayStackRef.current = overlayStackRef.current.filter((item) => item.id !== id);
    overlayStackRef.current.push({ id, closeFn });
  }, []);

  const popBackOverlay = useCallback((id: string) => {
    overlayStackRef.current = overlayStackRef.current.filter((item) => item.id !== id);
  }, []);

  const navigate = useCallback(
    (nextRoute: AppRoute, params?: { specialtyId?: string; caseId?: string; chapterId?: string }) => {
      const nextSp =
        params?.specialtyId !== undefined
          ? params.specialtyId
          : nextRoute === 'specialty-detail' || nextRoute === 'cases'
            ? routeRef.current.specialtyId
            : null;
      const nextCase =
        params?.caseId !== undefined
          ? params.caseId
          : nextRoute === 'case-solve'
            ? routeRef.current.caseId
            : null;
      const nextChapter =
        params?.chapterId !== undefined
          ? params.chapterId
          : nextRoute === 'cases'
            ? routeRef.current.chapterId
            : null;

      const entry: RouteHistoryEntry = {
        route: nextRoute,
        specialtyId: nextSp,
        caseId: nextCase,
        chapterId: nextChapter,
      };
      const cur = routeRef.current;
      const changed =
        cur.route !== entry.route ||
        cur.specialtyId !== entry.specialtyId ||
        cur.caseId !== entry.caseId ||
        cur.chapterId !== entry.chapterId;

      applyRouteEntry(entry);
      if (changed) {
        window.history.pushState({ drBalo: 'route', entry }, '');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [applyRouteEntry],
  );

  const goBack = useCallback(() => {
    window.history.back();
  }, []);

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
              const hidePaidUrl = Boolean(v.isPaid && v.storageProvider === 'firebase_storage');
              mergedVideos.push({
                ...v,
                id: d.id,
                embedUrl: hidePaidUrl ? '' : v.embedUrl || '',
                watchUrl: hidePaidUrl ? '' : v.watchUrl || v.embedUrl || '',
                isUploaded: Boolean(v.isUploaded || v.storageProvider === 'firebase_storage' || v.storageProvider === 'server_disk'),
              });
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

  const loadEconomyForUser = useCallback(async (firebaseUser: User, displayName?: string) => {
    setEconomyLoading(true);
    try {
      const token = await firebaseUser.getIdToken();
      const snap = await fetchEconomyMe(token, displayName || firebaseUser.displayName || undefined);
      setEconomy(snap);
    } catch (err) {
      console.warn('Economy sync warning:', err);
    } finally {
      setEconomyLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setProfile(null);
        setEconomy(null);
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
        let activeDisplayName = firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Étudiant';

        if (!snap.exists()) {
          const parts = activeDisplayName.trim().split(/\s+/);
          const newProfile: StudentUserProfile = {
            uid: firebaseUser.uid,
            displayName: activeDisplayName.slice(0, 120),
            firstName: (parts[0] || '').slice(0, 80),
            lastName: (parts.slice(1).join(' ') || '').slice(0, 80),
            email: (firebaseUser.email || '').slice(0, 200),
            preferredLanguage: lang,
            photoURL: firebaseUser.photoURL && firebaseUser.photoURL.startsWith('https://') ? firebaseUser.photoURL.slice(0, 500) : '',
            role: 'student',
            disabled: false,
            createdAt: now,
            updatedAt: now,
          };
          await setDoc(userRef, newProfile);
          setProfile(newProfile);
          setDoc(doc(db, 'publicProfiles', firebaseUser.uid), {
            uid: firebaseUser.uid,
            displayName: newProfile.displayName,
            photoURL: newProfile.photoURL || '',
            blueBadge:
              firebaseUser.emailVerified &&
              firebaseUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase(),
            yearOfStudy: '',
            updatedAt: now,
          }).catch(() => {});
        } else {
          const p = snap.data() as StudentUserProfile;
          activeDisplayName = p.displayName || activeDisplayName;
          setProfile(p);
          if (p.preferredLanguage === 'en' || p.preferredLanguage === 'fr') {
            setLangState(p.preferredLanguage);
          }
          const isSuperEmail =
            firebaseUser.emailVerified &&
            firebaseUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
          setDoc(
            doc(db, 'publicProfiles', firebaseUser.uid),
            {
              uid: firebaseUser.uid,
              displayName: (p.displayName || activeDisplayName).slice(0, 120),
              photoURL: (p.photoURL || '').slice(0, 220000),
              blueBadge: Boolean(p.blueBadge || isSuperEmail),
              yearOfStudy: (p.yearOfStudy || '').slice(0, 80),
              updatedAt: now,
            },
            { merge: true },
          ).catch(() => {});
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

        await Promise.all([
          loadUserRecords(firebaseUser.uid),
          loadEconomyForUser(firebaseUser, activeDisplayName),
        ]);
      } catch (error) {
        console.error('Auth profile load error:', error);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [lang, loadUserRecords, loadEconomyForUser]);

  const userRole: UserRole | 'guest' = useMemo(() => {
    if (!user) return 'guest';
    if (isFirestoreSuperAdmin) return 'SUPER_ADMIN';
    if (isFirestoreAdmin) return 'admin';
    if (isFirestoreEditor) return 'editor';
    return 'student';
  }, [user, isFirestoreSuperAdmin, isFirestoreAdmin, isFirestoreEditor]);

  const hasBlueBadge = useMemo(() => {
    if (!user) return false;
    if (userRole === 'SUPER_ADMIN') return true;
    if (user.emailVerified && user.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()) return true;
    if (economy?.blueBadge) return true;
    if (profile?.blueBadge) return true;
    return false;
  }, [user, userRole, economy?.blueBadge, profile?.blueBadge]);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const registerWithEmail = useCallback(
    async ({
      firstName,
      lastName,
      email,
      password,
    }: {
      firstName: string;
      lastName: string;
      email: string;
      password: string;
    }) => {
      const cleanFirst = firstName.trim().slice(0, 80);
      const cleanLast = lastName.trim().slice(0, 80);
      const fullName = `${cleanFirst} ${cleanLast}`.trim().slice(0, 120);
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (fullName) {
        await updateProfile(cred.user, { displayName: fullName }).catch(() => {});
      }
      const now = new Date().toISOString();
      const newProfile: StudentUserProfile = {
        uid: cred.user.uid,
        displayName: fullName || email.split('@')[0],
        firstName: cleanFirst,
        lastName: cleanLast,
        email: cred.user.email || email.trim(),
        preferredLanguage: lang,
        role: 'student',
        disabled: false,
        createdAt: now,
        updatedAt: now,
      };
      await setDoc(doc(db, 'users', cred.user.uid), newProfile);
      setProfile(newProfile);
      await sendEmailVerification(cred.user).catch(() => {});
      showToast('success', 'Compte créé avec succès', 'Un e-mail de vérification vous a été envoyé.');
    },
    [lang, showToast],
  );

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const getIdToken = useCallback(async () => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    showToast('info', 'Déconnexion effectuée');
  }, [showToast]);

  const updateProfileInfo = useCallback(
    async (patch: {
      displayName?: string;
      firstName?: string;
      lastName?: string;
      university?: string;
      yearOfStudy?: string;
      photoURL?: string;
    }) => {
      if (!user || !profile) return;
      const updated: Record<string, string> = {
        displayName: (patch.displayName ?? profile.displayName).slice(0, 120),
        firstName: (patch.firstName ?? profile.firstName ?? '').slice(0, 80),
        lastName: (patch.lastName ?? profile.lastName ?? '').slice(0, 80),
        university: (patch.university ?? profile.university ?? '').slice(0, 160),
        yearOfStudy: (patch.yearOfStudy ?? profile.yearOfStudy ?? '').slice(0, 80),
        updatedAt: new Date().toISOString(),
      };
      if (patch.photoURL !== undefined) {
        updated.photoURL = patch.photoURL.slice(0, 220000);
      }
      try {
        await updateDoc(doc(db, 'users', user.uid), updated);
        const mergedProfile = { ...profile, ...updated };
        setProfile(mergedProfile);
        const isSuperEmail =
          user.emailVerified && user.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
        await setDoc(
          doc(db, 'publicProfiles', user.uid),
          {
            uid: user.uid,
            displayName: mergedProfile.displayName.slice(0, 120),
            photoURL: (mergedProfile.photoURL || '').slice(0, 220000),
            blueBadge: Boolean(mergedProfile.blueBadge || isSuperEmail),
            yearOfStudy: (mergedProfile.yearOfStudy || '').slice(0, 80),
            updatedAt: updated.updatedAt,
          },
          { merge: true },
        ).catch(() => {});
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [user, profile],
  );

  const refreshEconomy = useCallback(async () => {
    if (!auth.currentUser) return;
    await loadEconomyForUser(auth.currentUser, profile?.displayName);
  }, [loadEconomyForUser, profile?.displayName]);

  const applyEconomySnapshot = useCallback((snap: EconomySnapshot) => {
    setEconomy(snap);
  }, []);

  const validateLesson = useCallback(
    async (specialtyId: string, lessonId: string, lessonTitleFr: string): Promise<boolean> => {
      if (!auth.currentUser) {
        showToast('info', 'Connexion requise', 'Connectez-vous pour valider une leçon et gagner des pièces.');
        return false;
      }
      try {
        const token = await auth.currentUser.getIdToken();
        const res = await apiValidateLesson(token, specialtyId, lessonId, lessonTitleFr);
        setEconomy(res.snapshot);
        if (res.alreadyValidated) {
          showToast('info', 'Leçon déjà validée', 'Les pièces ont déjà été créditées une seule fois.');
          return true;
        }
        showToast(
          'coins',
          `+${res.coinsAwarded} pièces gagnées !`,
          `Leçon validée : ${lessonTitleFr}`,
        );
        if (res.courseBadgeAwarded) {
          showToast(
            'badge',
            `Badge d’honneur débloqué (+${res.courseBonusAwarded} pièces) !`,
            res.courseBadgeAwarded.titleFr,
          );
        }
        return true;
      } catch (err) {
        showToast('error', 'Erreur de validation', err instanceof Error ? err.message : 'Réessayez.');
        return false;
      }
    },
    [showToast],
  );

  const purchaseVideo = useCallback(
    async (videoId: string): Promise<boolean> => {
      if (!auth.currentUser) {
        showToast('info', 'Connexion requise', 'Connectez-vous pour acheter une vidéo.');
        return false;
      }
      try {
        const token = await auth.currentUser.getIdToken();
        const res = await apiPurchaseVideo(token, videoId);
        setEconomy(res.snapshot);
        if (res.alreadyOwned) {
          showToast('info', 'Vidéo déjà débloquée', 'Accès permanent déjà actif, aucun second débit.');
        } else {
          showToast(
            'success',
            'Vidéo débloquée de façon permanente',
            res.charged > 0 ? `${res.charged} pièces débitées.` : 'Accès activé gratuitement.',
          );
        }
        return true;
      } catch (err) {
        showToast('error', 'Achat impossible', err instanceof Error ? err.message : 'Erreur inconnue.');
        return false;
      }
    },
    [showToast],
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
          // Non-fatal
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
    async (caseId: string, caseTitle: string, docType: 'enonce' | 'correction' | 'certificate') => {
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
    goBack,
    pushBackOverlay,
    popBackOverlay,
    showToast,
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
    hasBlueBadge,
    signInWithGoogle,
    registerWithEmail,
    signInWithEmail,
    sendPasswordReset,
    resendVerificationEmail,
    getIdToken,
    logout,
    updateProfileInfo,
    economy,
    economyLoading,
    refreshEconomy,
    applyEconomySnapshot,
    validateLesson,
    purchaseVideo,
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

  return (
    <AppContext.Provider value={value}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <ExitConfirmModal
        open={showExitModal}
        onStay={() => setShowExitModal(false)}
        onExit={() => {
          setShowExitModal(false);
          window.history.go(-2);
        }}
      />
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
