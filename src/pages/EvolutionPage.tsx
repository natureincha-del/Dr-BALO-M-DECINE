import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Coins,
  Download,
  GraduationCap,
  Loader2,
  TrendingDown,
  TrendingUp,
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
import { downloadCertificatePdf } from '../lib/api.ts';
import { SEMESTER_SPECIALTIES, SemesterId } from '../types.ts';

type EvoTab = 'academic' | 'performance' | 'rewards' | 'semesters';

export function EvolutionPage() {
  const {
    lang,
    specialties,
    cases,
    submissions,
    economy,
    stats,
    user,
    getIdToken,
    showToast,
    navigate,
  } = useApp();

  const [tab, setTab] = useState<EvoTab>('academic');
  const [downloadingCertId, setDownloadingCertId] = useState<string | null>(null);

  const completedLessonIds = useMemo(
    () => new Set((economy?.completedLessons || []).map((l) => l.lessonId)),
    [economy?.completedLessons],
  );
  const completedCourses = useMemo(
    () => new Set(economy?.completedSpecialtyCourses || []),
    [economy?.completedSpecialtyCourses],
  );

  // Academic counts across all specialties
  const academic = useMemo(() => {
    const allChapters = specialties.flatMap((s) => s.parts.flatMap((p) => p.chapters));
    const totalLessons = allChapters.length;
    const validatedLessons = allChapters.filter((ch) => completedLessonIds.has(ch.id)).length;
    const remainingLessons = Math.max(0, totalLessons - validatedLessons);
    const totalCases = cases.length;
    const solvedCases = new Set(submissions.map((s) => s.caseId)).size;

    const perSpecialty = specialties.map((sp) => {
      const spChs = sp.parts.flatMap((p) => p.chapters);
      const spDone = spChs.filter((ch) => completedLessonIds.has(ch.id)).length;
      const spCases = cases.filter((c) => c.specialtyId === sp.id);
      const spSolved = new Set(submissions.filter((s) => s.specialtyId === sp.id).map((s) => s.caseId)).size;
      const pct = spChs.length > 0 ? Math.round((spDone / spChs.length) * 100) : 0;
      return {
        id: sp.id,
        nameFr: sp.nameFr,
        shortNameFr: sp.shortNameFr,
        totalLessons: spChs.length,
        doneLessons: spDone,
        totalCases: spCases.length,
        solvedCases: spSolved,
        pct,
        courseCompleted: completedCourses.has(sp.id),
      };
    });

    const startedCount = perSpecialty.filter((s) => s.doneLessons > 0 || s.solvedCases > 0).length;
    const completedCount = perSpecialty.filter((s) => s.courseCompleted).length;
    const globalPct =
      totalLessons + totalCases > 0
        ? Math.round(((validatedLessons + solvedCases) / (totalLessons + totalCases)) * 100)
        : 0;

    return {
      totalLessons,
      validatedLessons,
      remainingLessons,
      totalCases,
      solvedCases,
      startedCount,
      completedCount,
      globalPct,
      perSpecialty,
    };
  }, [specialties, cases, submissions, completedLessonIds, completedCourses]);

  // Performance analytics from real submissions + examHistory
  const performance = useMemo(() => {
    const scoreTimeline = [
      ...submissions.map((s) => ({
        date: s.submittedAt,
        label: new Date(s.submittedAt).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }),
        note: Math.round((s.scoreTotal / s.maxScore) * 20 * 10) / 10,
      })),
      ...(economy?.examHistory || []).map((ex) => ({
        date: ex.completedAt,
        label: `${ex.kind === 'semester' ? ex.semesterId : 'Ex'} ${new Date(ex.completedAt).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}`,
        note: ex.scoreOn20,
      })),
    ]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-20);

    const bySp = new Map<string, { name: string; scores: number[] }>();
    for (const s of submissions) {
      const sp = specialties.find((x) => x.id === s.specialtyId);
      const entry = bySp.get(s.specialtyId) || { name: sp?.shortNameFr || s.specialtyName, scores: [] };
      entry.scores.push((s.scoreTotal / s.maxScore) * 20);
      bySp.set(s.specialtyId, entry);
    }
    for (const ex of economy?.examHistory || []) {
      const sp = specialties.find((x) => x.id === ex.specialtyId);
      const entry = bySp.get(ex.specialtyId) || { name: sp?.shortNameFr || ex.specialtyNameFr, scores: [] };
      entry.scores.push(ex.scoreOn20);
      bySp.set(ex.specialtyId, entry);
    }

    const chartData = Array.from(bySp.values()).map((v) => ({
      name: v.name,
      moyenne: Math.round((v.scores.reduce((a, b) => a + b, 0) / v.scores.length) * 10) / 10,
      count: v.scores.length,
    }));

    const strengths = [...chartData].filter((x) => x.moyenne >= 14).sort((a, b) => b.moyenne - a.moyenne);
    const toImprove = [...chartData].filter((x) => x.moyenne < 14).sort((a, b) => a.moyenne - b.moyenne);

    return { scoreTimeline, chartData, strengths, toImprove };
  }, [submissions, economy?.examHistory, specialties]);

  const handleDownloadCert = async (certId: string, code: string) => {
    setDownloadingCertId(certId);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Connexion requise.');
      await downloadCertificatePdf(token, certId, code);
      showToast('success', 'Certificat téléchargé', code);
    } catch (err) {
      showToast('error', 'Téléchargement impossible', err instanceof Error ? err.message : 'Erreur PDF');
    } finally {
      setDownloadingCertId(null);
    }
  };

  const tabs: { id: EvoTab; label: string; icon: React.ReactNode }[] = [
    { id: 'academic', label: lang === 'fr' ? 'Progression académique' : 'Academic progress', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'performance', label: lang === 'fr' ? 'Performances' : 'Performance', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'rewards', label: lang === 'fr' ? 'Récompenses' : 'Rewards', icon: <Coins className="w-4 h-4" /> },
    { id: 'semesters', label: lang === 'fr' ? 'Semestres S1 & S2' : 'Semesters S1 & S2', icon: <GraduationCap className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#F96A1B]">
            {lang === 'fr' ? 'Suivi intégral en temps réel' : 'Real-time comprehensive tracking'}
          </p>
          <h1 className="text-3xl font-extrabold text-[#0A2351] mt-1">
            {lang === 'fr' ? 'Mon Évolution' : 'My Evolution'}
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            {user
              ? 'Retrouvez votre progression par matière, vos graphiques de performance, vos pièces, vos badges d’honneur et l’avancement des semestres S1 & S2.'
              : 'Connectez-vous pour sauvegarder vos leçons validées, vos pièces, vos badges et vos certificats de mérite sur tous vos appareils.'}
          </p>
        </div>
        {!user && (
          <button
            type="button"
            onClick={() => navigate('account')}
            className="px-5 py-2.5 rounded-xl bg-[#F96A1B] text-white text-sm font-bold cursor-pointer self-start"
          >
            Se connecter / Créer un compte
          </button>
        )}
      </div>

      {/* Top KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="surface-glass border border-slate-200/80 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Progression globale</p>
          <p className="text-3xl font-extrabold text-[#0A2351] mt-1">{academic.globalPct}%</p>
        </div>
        <div className="surface-glass border border-slate-200/80 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Leçons validées</p>
          <p className="text-3xl font-extrabold text-[#1557B0] mt-1">
            {academic.validatedLessons}
            <span className="text-base font-semibold text-slate-400">/{academic.totalLessons}</span>
          </p>
        </div>
        <div className="surface-glass border border-slate-200/80 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Pièces disponibles</p>
          <p className="text-3xl font-extrabold text-amber-600 mt-1">
            {(economy?.coins ?? 0).toLocaleString('fr-FR')}
          </p>
        </div>
        <div className="surface-glass border border-slate-200/80 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Badges & Certificats</p>
          <p className="text-3xl font-extrabold text-emerald-700 mt-1">
            {(economy?.badges.length ?? 0) + (economy?.certificates.length ?? 0)}
          </p>
        </div>
      </div>

      {/* Section tabs */}
      <div className="flex flex-wrap gap-2 surface-glass border border-slate-200/80 rounded-xl p-1.5">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
              tab === item.id ? 'bg-[#0A2351] text-white' : 'text-slate-600 hover:bg-white/70'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* ── 1. PROGRESSION ACADÉMIQUE ── */}
      {tab === 'academic' && (
        <div className="space-y-5">
          <div className="grid sm:grid-cols-3 gap-4 tabular-nums">
            <div className="surface-glass border border-slate-200/80 rounded-2xl p-5">
              <p className="text-xs text-slate-500">Spécialités terminées / entamées</p>
              <p className="text-2xl font-extrabold text-[#0A2351] mt-1">
                {academic.completedCount} / {academic.startedCount}
              </p>
            </div>
            <div className="surface-glass border border-slate-200/80 rounded-2xl p-5">
              <p className="text-xs text-slate-500">Leçons restantes</p>
              <p className="text-2xl font-extrabold text-[#1557B0] mt-1">{academic.remainingLessons}</p>
            </div>
            <div className="surface-glass border border-slate-200/80 rounded-2xl p-5">
              <p className="text-xs text-slate-500">Cas cliniques résolus</p>
              <p className="text-2xl font-extrabold text-[#F96A1B] mt-1">
                {academic.solvedCases} / {academic.totalCases}
              </p>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {academic.perSpecialty.map((sp) => (
              <div key={sp.id} className="surface-glass border border-slate-200/80 rounded-2xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[#0A2351]">{sp.nameFr}</h3>
                    <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                      {sp.doneLessons}/{sp.totalLessons} leçons · {sp.solvedCases}/{sp.totalCases} cas résolus
                    </p>
                  </div>
                  {sp.courseCompleted && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[11px] font-bold">
                      <Award className="w-3 h-3" />
                      <span>Honneur</span>
                    </span>
                  )}
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-semibold tabular-nums">
                    <span className="text-slate-500">Avancement des leçons</span>
                    <span className={sp.courseCompleted ? 'text-emerald-700' : 'text-[#1557B0]'}>{sp.pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        sp.courseCompleted ? 'bg-emerald-500' : 'bg-[#1557B0]'
                      }`}
                      style={{ width: `${sp.pct}%` }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('specialty-detail', { specialtyId: sp.id })}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1557B0] hover:underline cursor-pointer"
                >
                  <span>Continuer cette spécialité</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── 2. PERFORMANCES ── */}
      {tab === 'performance' && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-3 gap-4 tabular-nums">
            <div className="surface-glass border border-slate-200/80 rounded-2xl p-5">
              <p className="text-xs text-slate-500">Moyenne cas cliniques</p>
              <p className="text-2xl font-extrabold text-[#F96A1B] mt-1">
                {stats.averageScore !== null ? `${stats.averageScore}/20` : '—'}
              </p>
            </div>
            <div className="surface-glass border border-slate-200/80 rounded-2xl p-5">
              <p className="text-xs text-slate-500">Meilleure note</p>
              <p className="text-2xl font-extrabold text-emerald-700 mt-1">
                {stats.bestScore !== null ? `${stats.bestScore}/20` : '—'}
              </p>
            </div>
            <div className="surface-glass border border-slate-200/80 rounded-2xl p-5">
              <p className="text-xs text-slate-500">Examens finaux / semestriels</p>
              <p className="text-2xl font-extrabold text-[#0A2351] mt-1">
                {economy?.examHistory.length ?? 0}
              </p>
            </div>
          </div>

          {performance.scoreTimeline.length === 0 ? (
            <div className="surface-glass border border-slate-200/80 rounded-2xl p-10 text-center space-y-3">
              <BarChart3 className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm text-slate-600">
                Soumettez un cas clinique ou passez un examen pour visualiser vos courbes réelles de progression.
              </p>
              <button
                type="button"
                onClick={() => navigate('training')}
                className="px-5 py-2.5 rounded-xl bg-[#0A2351] text-white text-xs font-bold cursor-pointer"
              >
                Aller au centre d’entraînement
              </button>
            </div>
          ) : (
            <>
              <div className="grid lg:grid-cols-2 gap-6">
                <div className="surface-glass border border-slate-200/80 rounded-2xl p-6">
                  <h3 className="text-base font-bold text-[#0A2351] mb-4">Courbe d’évolution des notes (/20)</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={performance.scoreTimeline}>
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
                  <h3 className="text-base font-bold text-[#0A2351] mb-4">Moyenne par spécialité (/20)</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={performance.chartData}>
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

              <div className="grid md:grid-cols-2 gap-5">
                <div className="surface-glass border border-emerald-200 rounded-2xl p-5 space-y-2.5">
                  <h3 className="text-sm font-extrabold text-emerald-800 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4" />
                    <span>Points forts (≥ 14/20)</span>
                  </h3>
                  {performance.strengths.length === 0 ? (
                    <p className="text-xs text-slate-500">Aucun point fort ≥ 14/20 enregistré pour le moment.</p>
                  ) : (
                    performance.strengths.map((s) => (
                      <div key={s.name} className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-[#0A2351]">{s.name}</span>
                        <span className="text-emerald-700 tabular-nums">{s.moyenne}/20</span>
                      </div>
                    ))
                  )}
                </div>

                <div className="surface-glass border border-amber-200 rounded-2xl p-5 space-y-2.5">
                  <h3 className="text-sm font-extrabold text-amber-800 flex items-center gap-2">
                    <TrendingDown className="w-4 h-4" />
                    <span>À renforcer (&lt; 14/20)</span>
                  </h3>
                  {performance.toImprove.length === 0 ? (
                    <p className="text-xs text-slate-500">Excellent travail : aucune matière sous 14/20 !</p>
                  ) : (
                    performance.toImprove.map((s) => (
                      <div key={s.name} className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-[#0A2351]">{s.name}</span>
                        <span className="text-amber-700 tabular-nums">{s.moyenne}/20</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── 3. RÉCOMPENSES ── */}
      {tab === 'rewards' && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-3 gap-4 tabular-nums">
            <div className="surface-glass border border-slate-200/80 rounded-2xl p-5">
              <p className="text-xs text-slate-500">Solde actuel</p>
              <p className="text-2xl font-extrabold text-amber-600 mt-1">
                {(economy?.coins ?? 0).toLocaleString('fr-FR')} pièces
              </p>
            </div>
            <div className="surface-glass border border-slate-200/80 rounded-2xl p-5">
              <p className="text-xs text-slate-500">Total gagné</p>
              <p className="text-2xl font-extrabold text-emerald-700 mt-1">
                +{(economy?.totalCoinsEarned ?? 0).toLocaleString('fr-FR')}
              </p>
            </div>
            <div className="surface-glass border border-slate-200/80 rounded-2xl p-5">
              <p className="text-xs text-slate-500">Total utilisé (boutique)</p>
              <p className="text-2xl font-extrabold text-[#1557B0] mt-1">
                {(economy?.totalCoinsSpent ?? 0).toLocaleString('fr-FR')}
              </p>
            </div>
          </div>

          {/* Badges Gallery */}
          <div className="surface-glass border border-slate-200/80 rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-extrabold text-[#0A2351] flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-600" />
              <span>Badges d’honneur obtenus ({economy?.badges.length ?? 0})</span>
            </h3>
            {(economy?.badges.length ?? 0) === 0 ? (
              <p className="text-sm text-slate-500">
                Complétez une spécialité entière, réussissez un examen final ou validez un semestre pour collectionner vos badges.
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {economy!.badges.map((b) => (
                  <div key={b.id} className="rounded-xl bg-gradient-to-br from-amber-50 to-white border border-amber-200 p-4 space-y-1">
                    <p className="text-sm font-bold text-[#0A2351]">{b.titleFr}</p>
                    <p className="text-xs text-slate-600">{b.descriptionFr}</p>
                    <p className="text-[11px] text-amber-700 font-semibold pt-1">
                      Obtenu le {new Date(b.earnedAt).toLocaleDateString('fr-FR')}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Merit Certificates */}
          {(economy?.certificates.length ?? 0) > 0 && (
            <div className="surface-glass-strong border border-amber-200 rounded-2xl p-6 space-y-3">
              <h3 className="text-base font-extrabold text-[#0A2351]">Certificats de Mérite officiels</h3>
              <div className="divide-y divide-amber-100">
                {economy!.certificates.map((cert) => (
                  <div key={cert.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-[#0A2351]">
                        Semestre {cert.semesterId} — {cert.scoreOn20}/20 (Mention {cert.mention})
                      </p>
                      <p className="text-xs text-slate-500 font-mono">Code : {cert.verificationCode}</p>
                    </div>
                    <button
                      type="button"
                      disabled={downloadingCertId === cert.id}
                      onClick={() => handleDownloadCert(cert.id, cert.verificationCode)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A2351] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      {downloadingCertId === cert.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5 text-amber-300" />
                      )}
                      <span>Télécharger PDF</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Transactions Ledger */}
          <div className="surface-glass border border-slate-200/80 rounded-2xl p-6 space-y-3">
            <h3 className="text-base font-extrabold text-[#0A2351]">
              Historique des pièces ({economy?.transactions.length ?? 0})
            </h3>
            {(economy?.transactions.length ?? 0) === 0 ? (
              <p className="text-sm text-slate-500">Aucune transaction enregistrée pour le moment.</p>
            ) : (
              <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                {economy!.transactions.map((tx) => (
                  <div key={tx.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#0A2351]">{tx.reason}</p>
                      <p className="text-slate-500">{new Date(tx.createdAt).toLocaleString('fr-FR')}</p>
                    </div>
                    <span className={`font-extrabold tabular-nums shrink-0 ${tx.amount >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {tx.amount >= 0 ? '+' : ''}
                      {tx.amount.toLocaleString('fr-FR')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── 4. SEMESTRES S1 & S2 ── */}
      {tab === 'semesters' && (
        <div className="grid lg:grid-cols-2 gap-6">
          {(['S1', 'S2'] as SemesterId[]).map((semId) => {
            const spIds = SEMESTER_SPECIALTIES[semId];
            const cert = (economy?.certificates || []).find((c) => c.semesterId === semId);
            const items = spIds.map((spId) => {
              const sp = academic.perSpecialty.find((x) => x.id === spId);
              const exam = (economy?.examHistory || []).find((e) => e.specialtyId === spId);
              return {
                id: spId,
                nameFr: sp?.nameFr || spId,
                lessonPct: sp?.pct ?? 0,
                doneLessons: sp?.doneLessons ?? 0,
                totalLessons: sp?.totalLessons ?? 0,
                examScore: exam?.scoreOn20,
              };
            });
            const examsDone = items.filter((i) => i.examScore !== undefined).length;

            return (
              <div key={semId} className="surface-glass-strong border border-slate-200/80 rounded-2xl p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-extrabold text-[#0A2351]">
                      Semestre {semId === 'S1' ? '1 (S1)' : '2 (S2)'}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {examsDone}/4 épreuves réalisées · Objectif Certificat : 15/20 de moyenne
                    </p>
                  </div>
                  {cert ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-800 text-[11px] font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Validé ({cert.scoreOn20}/20)</span>
                    </span>
                  ) : null}
                </div>

                <div className="space-y-3">
                  {items.map((it) => (
                    <div key={it.id} className="rounded-xl bg-white/80 border border-slate-200 p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[#0A2351]">{it.nameFr}</p>
                        <span className="text-xs font-extrabold tabular-nums text-[#1557B0]">
                          {it.examScore !== undefined ? `${it.examScore}/20` : 'Non évalué'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                        <span>Leçons : {it.doneLessons}/{it.totalLessons}</span>
                        <span>{it.lessonPct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <div className="h-full bg-[#1557B0]" style={{ width: `${it.lessonPct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => navigate('training')}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0A2351] hover:bg-[#1557B0] text-white text-xs font-bold cursor-pointer"
                >
                  <span>Accéder aux examens du semestre {semId}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
