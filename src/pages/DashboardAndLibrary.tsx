import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  Heart,
  Loader2,
  Lock,
  PlaySquare,
  Trash2,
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
import { downloadCorrectionPdf, downloadEnoncePdf } from '../lib/api.ts';
import { DIFFICULTY_LABELS, UI_TEXT } from '../lib/i18n.ts';
import { VideoResource } from '../types.ts';

export function DashboardPage() {
  const { lang, stats, submissions, specialties, cases, user, profile, navigate } = useApp();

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

      {/* KPI Row — 100% real calculated values */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">{lang === 'fr' ? 'Cas résolus' : 'Cases solved'}</p>
          <p className="text-3xl font-extrabold text-[#0A2351] mt-1">{stats.casesSolved}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">{lang === 'fr' ? 'Cas consultés' : 'Cases viewed'}</p>
          <p className="text-3xl font-extrabold text-[#1557B0] mt-1">{stats.casesViewed}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">{lang === 'fr' ? 'Moyenne générale' : 'Overall average'}</p>
          <p className="text-3xl font-extrabold text-[#F96A1B] mt-1">
            {stats.averageScore !== null ? `${stats.averageScore}/20` : '—'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">{lang === 'fr' ? 'Meilleure note' : 'Best score'}</p>
          <p className="text-3xl font-extrabold text-emerald-700 mt-1">
            {stats.bestScore !== null ? `${stats.bestScore}/20` : '—'}
          </p>
        </div>
      </div>

      {submissions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-4">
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
            <div className="bg-white border border-slate-200 rounded-2xl p-6">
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

            <div className="bg-white border border-slate-200 rounded-2xl p-6">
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

          <div className="bg-white border border-slate-200 rounded-2xl p-6">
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
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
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
              <div key={fav.id} className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4">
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
  const { lang, cases, submissions, downloads, profile, user, recordDownload, navigate } = useApp();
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

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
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
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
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
                    {d.docType === 'correction' ? 'Correction complète (FR)' : 'Énoncé (FR)'} ·{' '}
                    {new Date(d.downloadedAt).toLocaleString('fr-FR')}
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
  const { lang, videos, specialties } = useApp();
  const [selectedVideo, setSelectedVideo] = useState<VideoResource | null>(videos[0] || null);
  const [filterSp, setFilterSp] = useState('all');

  const filtered = useMemo(
    () => videos.filter((v) => filterSp === 'all' || v.specialtyId === filterSp),
    [videos, filterSp],
  );

  const active = selectedVideo && filtered.some((v) => v.id === selectedVideo.id) ? selectedVideo : filtered[0] || null;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#F96A1B]">
            {lang === 'fr' ? 'Ressources multimédias médicales' : 'Medical video resources'}
          </p>
          <h1 className="text-3xl font-extrabold text-[#0A2351] mt-1">
            {lang === 'fr' ? 'Vidéothèque pédagogique' : 'Educational Video Library'}
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            {lang === 'fr'
              ? 'Les vidéos méthodologiques générales sont accessibles ici. Les vidéos expliquant directement la correction d’un cas clinique restent verrouillées jusqu’à la soumission du cas.'
              : 'General methodology videos are available here. Case-specific correction videos remain locked until case submission.'}
          </p>
        </div>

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

      {active ? (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-900">
              <iframe
                src={active.embedUrl}
                title={active.titleFr}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            <div>
              <h2 className="text-xl font-bold text-[#0A2351]">
                {lang === 'fr' ? active.titleFr : active.titleEn}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {active.duration} · {active.source}
              </p>
              <p className="text-sm text-slate-700 mt-3 leading-relaxed">
                {lang === 'fr' ? active.descriptionFr : active.descriptionEn}
              </p>
            </div>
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
          </div>

          <div className="lg:col-span-4 space-y-3">
            {filtered.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelectedVideo(v)}
                className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                  active.id === v.id
                    ? 'bg-[#0A2351] text-white border-[#0A2351]'
                    : 'bg-white text-[#0A2351] border-slate-200 hover:border-[#1557B0]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <PlaySquare className={`w-5 h-5 shrink-0 mt-0.5 ${active.id === v.id ? 'text-[#F96A1B]' : 'text-[#1557B0]'}`} />
                  <div>
                    <p className="text-sm font-bold leading-snug">{lang === 'fr' ? v.titleFr : v.titleEn}</p>
                    <p className={`text-xs mt-1 ${active.id === v.id ? 'text-blue-200' : 'text-slate-500'}`}>
                      {v.duration} · {v.source}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
          {lang === 'fr' ? 'Aucune vidéo publique dans cette catégorie.' : 'No public videos in this category.'}
        </div>
      )}
    </div>
  );
}
