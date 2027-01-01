import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Coins,
  Download,
  ExternalLink,
  Heart,
  Loader2,
  Lock,
  PlaySquare,
  ShoppingBag,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext.tsx';
import {
  apiGetVideoAccessToken,
  downloadCertificatePdf,
  downloadCorrectionPdf,
  downloadEnoncePdf,
} from '../lib/api.ts';
import { DIFFICULTY_LABELS, UI_TEXT } from '../lib/i18n.ts';
import { isDirectVideoFileUrl, parseVideoUrl } from '../lib/videoUrl.ts';
import { VideoResource } from '../types.ts';

export function DashboardPage() {
  const { lang, stats, submissions, specialties, cases, economy, user, profile, navigate } = useApp();

  const scoreEvolution = useMemo(
    () =>
      [...submissions]
        .reverse()
        .map((s, idx) => ({
          label: `#${idx + 1} ${s.caseId}`,
          note: Math.round((s.scoreTotal / s.maxScore) * 20 * 10) / 10,
        })),
    [submissions],
  );

  const specialtyStats = useMemo(() => {
    const map = new Map<string, { name: string; scores: number[]; totalAvailable: number }>();
    specialties
      .filter((sp) => cases.some((c) => c.specialtyId === sp.id))
      .forEach((sp) => {
        map.set(sp.id, {
          name: lang === 'fr' ? sp.shortNameFr : sp.shortNameEn,
          scores: [],
          totalAvailable: cases.filter((c) => c.specialtyId === sp.id).length,
        });
      });

    for (const s of submissions) {
      const entry = map.get(s.specialtyId);
      if (entry) entry.scores.push((s.scoreTotal / s.maxScore) * 20);
    }

    return Array.from(map.values()).map((v) => ({
      name: v.name,
      moyenne: v.scores.length
        ? Math.round((v.scores.reduce((a, b) => a + b, 0) / v.scores.length) * 10) / 10
        : 0,
      resolus: v.scores.length,
    }));
  }, [specialties, cases, submissions, lang]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A2351]">
            {lang === 'fr' ? 'Mon parcours' : 'My Learning Journey'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {user
              ? lang === 'fr'
                ? `Statistiques synchronisées pour ${profile?.displayName || user.email}.`
                : `Synced real metrics for ${profile?.displayName || user.email}.`
              : UI_TEXT[lang].guestNotice}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('evolution')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0A2351] hover:bg-[#1557B0] text-white text-xs font-bold cursor-pointer self-start sm:self-auto"
        >
          <Award className="w-4 h-4 text-[#F96A1B]" />
          <span>{lang === 'fr' ? 'Ouvrir mon espace Évolution' : 'Open Evolution hub'}</span>
        </button>
      </div>

      {/* KPI Row — 100% real calculated values */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="surface-glass border border-slate-200/80 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">{lang === 'fr' ? 'Cas résolus' : 'Cases solved'}</p>
          <p className="text-3xl font-extrabold text-[#0A2351] mt-1">{stats.casesSolved}</p>
        </div>
        <div className="surface-glass border border-slate-200/80 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">{lang === 'fr' ? 'Solde de pièces' : 'Coin balance'}</p>
          <p className="text-3xl font-extrabold text-amber-600 mt-1">
            {(economy?.coins ?? 0).toLocaleString('fr-FR')}
          </p>
        </div>
        <div className="surface-glass border border-slate-200/80 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">{lang === 'fr' ? 'Moyenne générale' : 'Overall average'}</p>
          <p className="text-3xl font-extrabold text-[#F96A1B] mt-1">
            {stats.averageScore !== null ? `${stats.averageScore}/20` : '—'}
          </p>
        </div>
        <div className="surface-glass border border-slate-200/80 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">{lang === 'fr' ? 'Meilleure note' : 'Best score'}</p>
          <p className="text-3xl font-extrabold text-emerald-700 mt-1">
            {stats.bestScore !== null ? `${stats.bestScore}/20` : '—'}
          </p>
        </div>
      </div>

      {submissions.length === 0 ? (
        <div className="surface-glass border border-slate-200/80 rounded-2xl p-10 text-center space-y-4">
          <Award className="w-12 h-12 text-[#F96A1B] mx-auto" />
          <h2 className="text-xl font-bold text-[#0A2351]">
            {lang === 'fr' ? 'Votre progression commence ici' : 'Your progress starts here'}
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {lang === 'fr'
              ? 'Aucune fausse statistique n’est affichée. Résolvez votre premier cas clinique ouvert pour voir apparaître vos vraies notes et courbes de progression.'
              : 'No placeholder stats are shown. Submit your first open-ended clinical case to unlock real scores and charts.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('cases')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] text-white text-sm font-bold cursor-pointer"
          >
            <span>{lang === 'fr' ? 'Commencer un cas clinique' : 'Start a clinical case'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <>
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="surface-glass border border-slate-200/80 rounded-2xl p-6">
              <h2 className="text-base font-bold text-[#0A2351] mb-4">
                {lang === 'fr' ? 'Évolution de vos notes (/20)' : 'Score evolution (/20)'}
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={scoreEvolution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 20]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="note" stroke="#F96A1B" strokeWidth={3} dot={{ r: 4, fill: '#0A2351' }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="surface-glass border border-slate-200/80 rounded-2xl p-6">
              <h2 className="text-base font-bold text-[#0A2351] mb-4">
                {lang === 'fr' ? 'Moyenne par spécialité (/20)' : 'Average by specialty (/20)'}
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={specialtyStats}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" height={50} />
                    <YAxis domain={[0, 20]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="moyenne" fill="#1557B0" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="surface-glass border border-slate-200/80 rounded-2xl p-6">
            <h2 className="text-lg font-bold text-[#0A2351] mb-4">
              {lang === 'fr' ? 'Historique des cas soumis' : 'Submitted case history'}
            </h2>
            <div className="divide-y divide-slate-100">
              {submissions.map((s) => (
                <div key={s.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#0A2351]">{s.caseTitle}</p>
                    <p className="text-xs text-slate-500">
                      {s.specialtyName} · {s.chapterName} · {new Date(s.submittedAt).toLocaleDateString('fr-FR')}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-extrabold text-[#F96A1B] tabular-nums">
                      {s.scoreTotal}/{s.maxScore}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate('case-solve', { caseId: s.caseId })}
                      className="text-xs font-semibold text-[#1557B0] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {lang === 'fr' ? 'Voir correction' : 'Open'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function FavoritesPage() {
  const { lang, favorites, cases, toggleFavorite, navigate } = useApp();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A2351]">
          {lang === 'fr' ? 'Mes favoris' : 'My Favorites'}
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          {lang === 'fr'
            ? 'Retrouvez rapidement les cas cliniques que vous souhaitez réviser.'
            : 'Quickly reopen clinical cases you saved for review.'}
        </p>
      </div>

      {favorites.length === 0 ? (
        <div className="surface-glass border border-slate-200/80 rounded-2xl p-10 text-center space-y-3">
          <Heart className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm text-slate-600">
            {lang === 'fr'
              ? 'Vous n’avez pas encore enregistré de cas clinique en favori.'
              : 'You have not bookmarked any clinical cases yet.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('cases')}
            className="px-4 py-2 rounded-lg bg-[#0A2351] text-white text-xs font-semibold cursor-pointer"
          >
            {lang === 'fr' ? 'Parcourir les cas' : 'Browse cases'}
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {favorites.map((fav) => {
            const matchedCase = cases.find((c) => c.id === fav.caseId);
            return (
              <div key={fav.id} className="surface-glass border border-slate-200/80 rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">
                    {fav.specialtyName} · {DIFFICULTY_LABELS[lang][fav.difficulty]}
                  </p>
                  <h2 className="mt-1 text-base font-bold text-[#0A2351]">{fav.caseTitle}</h2>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => matchedCase && toggleFavorite(matchedCase)}
                    className="inline-flex items-center gap-1.5 text-xs text-rose-600 hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{lang === 'fr' ? 'Retirer' : 'Remove'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('case-solve', { caseId: fav.caseId })}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F96A1B] text-white text-xs font-semibold cursor-pointer"
                  >
                    <span>{lang === 'fr' ? 'Ouvrir le cas' : 'Open case'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function DownloadsPage() {
  const {
    lang,
    cases,
    submissions,
    downloads,
    economy,
    profile,
    user,
    getIdToken,
    recordDownload,
    navigate,
  } = useApp();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submissionByCase = useMemo(() => {
    const map = new Map<string, (typeof submissions)[number]>();
    for (const s of submissions) {
      if (!map.has(s.caseId)) map.set(s.caseId, s);
    }
    return map;
  }, [submissions]);

  const handleEnonce = async (caseId: string, code: string, titleFr: string) => {
    setBusyKey(`e_${caseId}`);
    setError(null);
    try {
      await downloadEnoncePdf(caseId, code);
      await recordDownload(caseId, titleFr, 'enonce');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur PDF');
    } finally {
      setBusyKey(null);
    }
  };

  const handleCorrection = async (caseId: string, code: string, titleFr: string) => {
    const sub = submissionByCase.get(caseId);
    if (!sub) return;
    setBusyKey(`c_${caseId}`);
    setError(null);
    try {
      await downloadCorrectionPdf(caseId, code, {
        receiptToken: sub.receiptSummary.receiptToken,
        studentName: profile?.displayName || user?.displayName || undefined,
        storedReceipt: {
          scoreTotal: sub.scoreTotal,
          maxScore: sub.maxScore,
          globalFeedbackFr: sub.receiptSummary.globalFeedbackFr,
          questionResults: sub.receiptSummary.questionResults,
          submittedAt: sub.submittedAt,
          receiptToken: sub.receiptSummary.receiptToken,
        },
      });
      await recordDownload(caseId, titleFr, 'correction');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur PDF');
    } finally {
      setBusyKey(null);
    }
  };

  const handleCertPdf = async (certId: string, verificationCode: string, label: string) => {
    setBusyKey(`cert_${certId}`);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Connexion requise pour télécharger votre certificat.');
      await downloadCertificatePdf(token, certId, verificationCode);
      await recordDownload(verificationCode, label, 'certificate');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de téléchargement du certificat.');
    } finally {
      setBusyKey(null);
    }
  };

  const certs = economy?.certificates || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A2351]">
          {lang === 'fr' ? 'Bibliothèque PDF & Mes téléchargements' : 'PDF Library & Downloads'}
        </h1>
        <p className="text-sm text-slate-600 mt-1">{UI_TEXT[lang].pdfFrenchOnlyNotice}</p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">{error}</div>
      )}

      {/* Merit certificates */}
      {certs.length > 0 && (
        <div className="surface-glass-strong border border-amber-200 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#0A2351] flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-600" />
            <span>{lang === 'fr' ? 'Mes Certificats de Mérite officiels (PDF)' : 'My Merit Certificates (PDF)'}</span>
          </h2>
          <div className="divide-y divide-amber-100">
            {certs.map((cert) => (
              <div key={cert.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#0A2351]">
                    Certificat de Mérite — Semestre {cert.semesterId} ({cert.scoreOn20}/20 · Mention {cert.mention})
                  </p>
                  <p className="text-xs text-slate-500 font-mono">
                    Code : {cert.verificationCode} · {new Date(cert.issuedAt).toLocaleDateString('fr-FR')}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyKey === `cert_${cert.id}`}
                  onClick={() =>
                    handleCertPdf(cert.id, cert.verificationCode, `Certificat ${cert.semesterId} (${cert.scoreOn20}/20)`)
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A2351] hover:bg-[#1557B0] text-white text-xs font-bold cursor-pointer shrink-0 disabled:opacity-60"
                >
                  {busyKey === `cert_${cert.id}` ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  <span>Télécharger le certificat</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="surface-glass border border-slate-200/80 rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-[#0A2351] flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-[#1557B0]" />
          <span>{lang === 'fr' ? 'Fiches PDF universitaires (Format A4, Français)' : 'Printable A4 PDF documents (French)'}</span>
        </h2>

        <div className="divide-y divide-slate-100">
          {cases.map((c) => {
            const sub = submissionByCase.get(c.id);
            return (
              <div key={c.id} className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500 font-mono">
                    {c.code} · {c.specialtyNameFr}
                  </p>
                  <p className="text-sm font-bold text-[#0A2351] mt-0.5">{c.titleFr}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyKey === `e_${c.id}`}
                    onClick={() => handleEnonce(c.id, c.code, c.titleFr)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-[#0A2351] text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {busyKey === `e_${c.id}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                    <span>PDF 1 : Énoncé</span>
                  </button>

                  {sub ? (
                    <button
                      type="button"
                      disabled={busyKey === `c_${c.id}`}
                      onClick={() => handleCorrection(c.id, c.code, c.titleFr)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A2351] hover:bg-[#1557B0] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {busyKey === `c_${c.id}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />}
                      <span>PDF 2 : Correction ({sub.scoreTotal}/{sub.maxScore})</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => navigate('case-solve', { caseId: c.id })}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-orange-50 text-slate-600 hover:text-[#9A3412] text-xs font-medium cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>{lang === 'fr' ? 'Soumettre pour débloquer' : 'Submit to unlock'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Download History */}
      <div className="surface-glass border border-slate-200/80 rounded-2xl p-6">
        <h2 className="text-lg font-bold text-[#0A2351] mb-3">
          {lang === 'fr' ? 'Historique de mes téléchargements' : 'My download history'}
        </h2>
        {downloads.length === 0 ? (
          <p className="text-sm text-slate-500">
            {lang === 'fr' ? 'Aucun PDF téléchargé pour le moment.' : 'No PDF downloads recorded yet.'}
          </p>
        ) : (
          <div className="divide-y divide-slate-100 text-sm">
            {downloads.map((d) => (
              <div key={d.id} className="py-2.5 flex items-center justify-between gap-4">
                <div>
                  <p className="font-semibold text-[#0A2351]">{d.caseTitle}</p>
                  <p className="text-xs text-slate-500">
                    {d.docType === 'correction'
                      ? 'Correction complète (FR)'
                      : d.docType === 'certificate'
                        ? 'Certificat de Mérite (FR)'
                        : 'Énoncé (FR)'}{' '}
                    · {new Date(d.downloadedAt).toLocaleString('fr-FR')}
                  </p>
                </div>
                <span className="font-mono text-xs text-[#1557B0]">{d.caseId}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function VideosPage() {
  const {
    lang,
    videos,
    specialties,
    economy,
    user,
    userRole,
    getIdToken,
    purchaseVideo,
    pushBackOverlay,
    popBackOverlay,
    showToast,
    navigate,
  } = useApp();

  const [filterSp, setFilterSp] = useState('all');
  const [filterAccess, setFilterAccess] = useState<'all' | 'free' | 'purchased' | 'locked'>('all');
  const [selectedVideo, setSelectedVideo] = useState<VideoResource | null>(null);
  const [confirmVideo, setConfirmVideo] = useState<VideoResource | null>(null);
  const [purchasingId, setPurchasingId] = useState<string | null>(null);
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [streamToken, setStreamToken] = useState<string | null>(null);
  const [loadingStream, setLoadingStream] = useState(false);

  const isStaff = userRole === 'SUPER_ADMIN' || userRole === 'admin' || userRole === 'editor';
  const purchasedIds = useMemo(
    () => new Set((economy?.purchasedVideos || []).map((p) => p.videoId)),
    [economy?.purchasedVideos],
  );
  const completedLessonIds = useMemo(
    () => new Set((economy?.completedLessons || []).map((l) => l.lessonId)),
    [economy?.completedLessons],
  );

  // Build lesson name map from specialties
  const lessonTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const sp of specialties) {
      for (const p of sp.parts) {
        for (const ch of p.chapters) {
          map.set(ch.id, ch.nameFr);
        }
      }
    }
    return map;
  }, [specialties]);

  const getVideoAccessState = (v: VideoResource) => {
    const paid = Boolean(v.isPaid && (v.priceCoins || 0) > 0);
    const owned = purchasedIds.has(v.id);
    const prereqs = v.prerequisiteLessonIds || [];
    const missingPrereqs = prereqs.filter((id) => !completedLessonIds.has(id));
    const canWatch = !paid || owned || isStaff;
    return {
      paid,
      owned,
      prereqs,
      missingPrereqs,
      canWatch,
      status: !paid ? 'free' : owned || isStaff ? 'purchased' : 'locked',
    } as const;
  };

  const filtered = useMemo(() => {
    return videos.filter((v) => {
      if (filterSp !== 'all' && v.specialtyId !== filterSp) return false;
      if (filterAccess !== 'all') {
        const st = getVideoAccessState(v).status;
        if (st !== filterAccess) return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videos, filterSp, filterAccess, purchasedIds, completedLessonIds, isStaff]);

  const active = useMemo(() => {
    if (selectedVideo && filtered.some((v) => v.id === selectedVideo.id)) return selectedVideo;
    return filtered[0] || null;
  }, [selectedVideo, filtered]);

  // Register Android back overlay for purchase confirmation modal
  useEffect(() => {
    if (!confirmVideo) return;
    const id = 'video-purchase-confirm';
    pushBackOverlay(id, () => setConfirmVideo(null));
    return () => popBackOverlay(id);
  }, [confirmVideo, pushBackOverlay, popBackOverlay]);

  const isManagedUpload = (v: VideoResource) =>
    Boolean(
      v.storageProvider === 'firebase_storage' ||
        v.storageProvider === 'server_disk' ||
        (v.isUploaded && v.storageProvider !== 'external'),
    );

  const isDirectVideo = (v: VideoResource) =>
    Boolean(
      isManagedUpload(v) ||
        isDirectVideoFileUrl(v.embedUrl) ||
        isDirectVideoFileUrl(v.watchUrl),
    );

  const getNormalizedExternalVideo = (v: VideoResource) => {
    const candidate = v.embedUrl || v.watchUrl || '';
    if (!candidate) return null;
    const parsed = parseVideoUrl(candidate);
    return parsed.ok ? parsed : null;
  };

  // Load authorized playback URL / short-lived HMAC stream token for uploaded or direct video files
  useEffect(() => {
    let cancelled = false;
    setStreamUrl(null);
    setStreamToken(null);
    if (!active) return;

    const access = getVideoAccessState(active);
    if (!isDirectVideo(active) || !access.canWatch) return;

    // External direct .mp4/.webm/.mov URLs play directly when free (or via access-token when paid)
    if (!isManagedUpload(active)) {
      const extUrl = (isDirectVideoFileUrl(active.embedUrl) ? active.embedUrl : active.watchUrl) || '';
      if (!access.paid && extUrl.startsWith('https://')) {
        setStreamUrl(extUrl);
        return;
      }
      if (!user) return;
      setLoadingStream(true);
      getIdToken()
        .then((tok) => (tok ? apiGetVideoAccessToken(tok, active.id) : null))
        .then((res) => {
          if (!cancelled && res?.streamUrl) {
            setStreamToken(res.token);
            setStreamUrl(res.streamUrl);
          } else if (!cancelled && extUrl.startsWith('https://')) {
            setStreamUrl(extUrl);
          }
        })
        .catch(() => {
          if (!cancelled && extUrl.startsWith('https://')) {
            setStreamUrl(extUrl);
          }
        })
        .finally(() => {
          if (!cancelled) setLoadingStream(false);
        });
      return () => {
        cancelled = true;
      };
    }

    if (!user) {
      if (!access.paid) {
        if (active.storageProvider === 'firebase_storage' && active.embedUrl?.startsWith('https://')) {
          setStreamUrl(active.embedUrl);
        } else {
          setStreamUrl(`/api/videos/stream/${encodeURIComponent(active.id)}`);
        }
      }
      return;
    }

    setLoadingStream(true);
    getIdToken()
      .then((tok) => {
        if (!tok) return null;
        return apiGetVideoAccessToken(tok, active.id);
      })
      .then((res) => {
        if (!cancelled && res) {
          setStreamToken(res.token);
          setStreamUrl(res.streamUrl);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          if (
            !access.paid &&
            active.storageProvider === 'firebase_storage' &&
            active.embedUrl?.startsWith('https://')
          ) {
            setStreamUrl(active.embedUrl);
          } else {
            showToast('error', 'Lecture indisponible', err instanceof Error ? err.message : 'Erreur d’accès vidéo.');
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingStream(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id, purchasedIds.size, user?.uid, isStaff]);

  const handleConfirmPurchase = async () => {
    if (!confirmVideo) return;
    setPurchasingId(confirmVideo.id);
    const ok = await purchaseVideo(confirmVideo.id);
    setPurchasingId(null);
    if (ok) {
      setSelectedVideo(confirmVideo);
      setConfirmVideo(null);
    }
  };

  const activeAccess = active ? getVideoAccessState(active) : null;
  const userCoins = economy?.coins ?? 0;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#F96A1B] flex items-center gap-1.5">
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{lang === 'fr' ? 'Vidéothèque & Boutique pédagogique' : 'Video Library & Shop'}</span>
          </p>
          <h1 className="text-3xl font-extrabold text-[#0A2351] mt-1">
            {lang === 'fr' ? 'Vidéothèque médicale' : 'Medical Video Library'}
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            {lang === 'fr'
              ? 'Débloquez les vidéos premium avec vos pièces gagnées en validant vos leçons. Une fois achetée, une vidéo reste accessible de façon permanente.'
              : 'Unlock premium videos using coins earned from validated lessons. Purchased videos stay permanently unlocked.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {user && (
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm font-extrabold tabular-nums">
              <Coins className="w-4 h-4 text-amber-600" />
              <span>{userCoins.toLocaleString('fr-FR')} pièces</span>
            </div>
          )}
          <select
            value={filterSp}
            onChange={(e) => setFilterSp(e.target.value)}
            className="px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white"
          >
            <option value="all">{lang === 'fr' ? 'Toutes les spécialités' : 'All specialties'}</option>
            {specialties.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {lang === 'fr' ? sp.nameFr : sp.nameEn}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'all', label: lang === 'fr' ? 'Toutes' : 'All' },
            { id: 'free', label: lang === 'fr' ? 'Gratuites' : 'Free' },
            { id: 'purchased', label: lang === 'fr' ? 'Achetées / Débloquées' : 'Purchased' },
            { id: 'locked', label: lang === 'fr' ? 'Verrouillées (Boutique)' : 'Locked (Shop)' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterAccess(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              filterAccess === tab.id
                ? 'bg-[#0A2351] text-white'
                : 'surface-glass border border-slate-200 text-slate-700 hover:border-[#1557B0]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {active && activeAccess ? (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Player / Locked Card */}
          <div className="lg:col-span-8 surface-glass-strong border border-slate-200/80 rounded-2xl p-5 space-y-4">
            <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-900 relative flex items-center justify-center">
              {!activeAccess.canWatch ? (
                <div className="absolute inset-0 bg-gradient-to-br from-[#0A2351] via-[#103371] to-[#081A3B] text-white p-6 flex flex-col items-center justify-center text-center">
                  {active.thumbnailUrl && (
                    <img
                      src={active.thumbnailUrl}
                      alt=""
                      className="absolute inset-0 w-full h-full object-cover opacity-20"
                    />
                  )}
                  <div className="relative z-10 max-w-md space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center mx-auto">
                      <Lock className="w-7 h-7 text-[#F96A1B]" />
                    </div>
                    <div>
                      <h3 className="text-xl font-extrabold">{active.titleFr}</h3>
                      <p className="text-sm text-blue-100 mt-1">
                        {lang === 'fr'
                          ? `Accès permanent pour ${active.priceCoins || 0} pièces.`
                          : `Permanent access for ${active.priceCoins || 0} coins.`}
                      </p>
                    </div>

                    {activeAccess.missingPrereqs.length > 0 && (
                      <div className="bg-amber-500/20 border border-amber-300/40 rounded-xl p-3 text-xs text-amber-100 text-left space-y-1">
                        <p className="font-bold">
                          {lang === 'fr'
                            ? 'Prérequis obligatoires avant l’achat :'
                            : 'Required lessons before purchase:'}
                        </p>
                        <ul className="list-disc pl-4 space-y-0.5">
                          {activeAccess.missingPrereqs.map((id) => (
                            <li key={id}>{lessonTitleMap.get(id) || id}</li>
                          ))}
                        </ul>
                        <button
                          type="button"
                          onClick={() => navigate('specialty-detail', { specialtyId: active.specialtyId })}
                          className="mt-2 inline-flex items-center gap-1 text-amber-200 underline font-semibold cursor-pointer"
                        >
                          <span>Valider les leçons requises</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    )}

                    {!user ? (
                      <button
                        type="button"
                        onClick={() => navigate('account')}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] text-white text-sm font-bold cursor-pointer"
                      >
                        <span>Se connecter pour débloquer</span>
                      </button>
                    ) : (
                      <div className="space-y-2">
                        <button
                          type="button"
                          disabled={activeAccess.missingPrereqs.length > 0}
                          onClick={() => setConfirmVideo(active)}
                          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] disabled:bg-slate-600 disabled:opacity-60 text-white text-sm font-bold cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ShoppingBag className="w-4 h-4" />
                          <span>Débloquer pour {active.priceCoins || 0} pièces</span>
                        </button>
                        {userCoins < (active.priceCoins || 0) && activeAccess.missingPrereqs.length === 0 && (
                          <p className="text-xs text-rose-200">
                            Solde insuffisant ({userCoins.toLocaleString('fr-FR')} pièces disponibles). Validez des leçons pour en gagner davantage.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ) : isDirectVideo(active) ? (
                loadingStream ? (
                  <div className="flex flex-col items-center gap-2 text-blue-100 text-xs">
                    <Loader2 className="w-6 h-6 animate-spin" />
                    <span>Préparation de la lecture sécurisée...</span>
                  </div>
                ) : streamUrl ? (
                  <video
                    key={streamUrl}
                    src={streamUrl}
                    poster={active.thumbnailUrl || undefined}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-contain bg-black"
                  />
                ) : (
                  <div className="text-xs text-slate-300">Flux vidéo en cours de chargement...</div>
                )
              ) : (() => {
                const norm = getNormalizedExternalVideo(active);
                const iframeSrc = norm?.embedUrl || active.embedUrl;
                return iframeSrc ? (
                  <iframe
                    key={iframeSrc}
                    src={iframeSrc}
                    title={active.titleFr}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    allowFullScreen
                  />
                ) : (
                  <div className="text-xs text-slate-300 px-4 text-center">
                    Lien vidéo invalide ou indisponible.
                  </div>
                );
              })()}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  {activeAccess.status === 'free' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                      Gratuite
                    </span>
                  )}
                  {activeAccess.status === 'purchased' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[#1557B0] text-[11px] font-bold">
                      <Unlock className="w-3 h-3" />
                      <span>Achetée · Accès permanent</span>
                    </span>
                  )}
                  {activeAccess.status === 'locked' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold tabular-nums">
                      <Coins className="w-3 h-3" />
                      <span>{active.priceCoins || 0} pièces</span>
                    </span>
                  )}
                  <span className="text-xs text-slate-500">
                    {active.duration} · {active.source}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-[#0A2351]">
                  {lang === 'fr' ? active.titleFr : active.titleEn}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isDirectVideo(active) && active.downloadable && activeAccess.canWatch && (streamToken || (!activeAccess.paid && streamUrl)) && (
                  <a
                    href={
                      isManagedUpload(active) && active.storageProvider !== 'firebase_storage' && streamToken
                        ? `/api/videos/download/${encodeURIComponent(active.id)}?token=${encodeURIComponent(streamToken)}`
                        : streamUrl || '#'
                    }
                    target={active.storageProvider === 'firebase_storage' || !isManagedUpload(active) ? '_blank' : undefined}
                    rel={active.storageProvider === 'firebase_storage' || !isManagedUpload(active) ? 'noopener noreferrer' : undefined}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A2351] hover:bg-[#1557B0] text-white text-xs font-bold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Enregistrer</span>
                  </a>
                )}
              </div>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">
              {lang === 'fr' ? active.descriptionFr : active.descriptionEn}
            </p>

            {!isDirectVideo(active) && active.watchUrl && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                <div className="text-xs text-slate-500">
                  {active.relatedResourcesFr?.join(' · ')}
                </div>
                <a
                  href={active.watchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1557B0] hover:underline"
                >
                  <span>{lang === 'fr' ? 'Ouvrir sur la source' : 'Open external source'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
          </div>

          {/* Playlist / Catalog */}
          <div className="lg:col-span-4 space-y-3 max-h-[680px] overflow-y-auto pr-1">
            {filtered.map((v) => {
              const st = getVideoAccessState(v);
              const isSelected = active.id === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedVideo(v)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#0A2351] text-white border-[#0A2351] shadow-sm'
                      : 'surface-glass text-[#0A2351] border-slate-200/80 hover:border-[#1557B0]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {v.thumbnailUrl ? (
                      <img
                        src={v.thumbnailUrl}
                        alt=""
                        className="w-16 h-12 rounded-lg object-cover shrink-0 bg-slate-200"
                      />
                    ) : (
                      <div
                        className={`w-12 h-12 rounded-lg flex items-center justify-center shrink-0 ${
                          isSelected ? 'bg-white/10' : 'bg-[#EBF3FC]'
                        }`}
                      >
                        {st.status === 'locked' ? (
                          <Lock className={`w-5 h-5 ${isSelected ? 'text-[#F96A1B]' : 'text-amber-600'}`} />
                        ) : (
                          <PlaySquare className={`w-5 h-5 ${isSelected ? 'text-[#F96A1B]' : 'text-[#1557B0]'}`} />
                        )}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold leading-snug line-clamp-2">
                        {lang === 'fr' ? v.titleFr : v.titleEn}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px]">
                        <span className={isSelected ? 'text-blue-200' : 'text-slate-500'}>
                          {v.duration}
                        </span>
                        {st.status === 'free' && (
                          <span className={isSelected ? 'text-emerald-300 font-semibold' : 'text-emerald-700 font-semibold'}>
                            Gratuite
                          </span>
                        )}
                        {st.status === 'purchased' && (
                          <span className={isSelected ? 'text-sky-300 font-semibold' : 'text-[#1557B0] font-semibold'}>
                            Débloquée
                          </span>
                        )}
                        {st.status === 'locked' && (
                          <span className={`inline-flex items-center gap-1 font-bold tabular-nums ${isSelected ? 'text-amber-300' : 'text-amber-700'}`}>
                            <Coins className="w-3 h-3" />
                            <span>{v.priceCoins || 0}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="surface-glass border border-slate-200/80 rounded-2xl p-10 text-center text-sm text-slate-500">
          {lang === 'fr' ? 'Aucune vidéo disponible pour ce filtre.' : 'No videos match this filter.'}
        </div>
      )}

      {/* In-app purchase confirmation modal */}
      {confirmVideo && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-[#0A2351]">Confirmer le déblocage</h3>
                  <p className="text-xs text-slate-500">Accès permanent après achat</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmVideo(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
              <p className="font-bold text-[#0A2351]">{confirmVideo.titleFr}</p>
              <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums pt-2 border-t border-slate-200">
                <span>Prix de la vidéo</span>
                <span className="font-extrabold text-amber-700">{confirmVideo.priceCoins || 0} pièces</span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
                <span>Votre solde actuel</span>
                <span className="font-bold text-[#0A2351]">{userCoins.toLocaleString('fr-FR')} pièces</span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
                <span>Solde après achat</span>
                <span className={`font-bold ${userCoins - (confirmVideo.priceCoins || 0) >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                  {(userCoins - (confirmVideo.priceCoins || 0)).toLocaleString('fr-FR')} pièces
                </span>
              </div>
            </div>

            {userCoins < (confirmVideo.priceCoins || 0) && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
                Solde insuffisant. Validez des leçons dans les spécialités pour gagner 50 à 100 pièces par leçon (et 1 000 pièces par cours complet).
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmVideo(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={purchasingId === confirmVideo.id || userCoins < (confirmVideo.priceCoins || 0)}
                onClick={handleConfirmPurchase}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] disabled:bg-slate-300 text-white text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
              >
                {purchasingId === confirmVideo.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirmer et débloquer</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
