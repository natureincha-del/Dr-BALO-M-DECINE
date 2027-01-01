import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Coins,
  FolderOpen,
  GraduationCap,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { SpecialtyIllustration } from '../components/SpecialtyIllustrations.tsx';
import { useApp } from '../context/AppContext.tsx';
import { DIFFICULTY_LABELS, PART_STATUS_LABELS, STATUS_LABELS } from '../lib/i18n.ts';
import { CourseStatus, PROGRESSION_LEVEL_LABELS } from '../types.ts';

function statusTextClass(status: CourseStatus): string {
  if (status === 'terminee') return 'text-emerald-700 font-semibold';
  if (status === 'en_cours') return 'text-amber-700 font-semibold';
  return 'text-slate-500 font-medium';
}

export function SpecialtiesPage() {
  const { lang, specialties, cases, economy, navigate } = useApp();
  const visible = specialties.filter((s) => s.enabled);

  const completedLessonIds = useMemo(
    () => new Set((economy?.completedLessons || []).map((l) => l.lessonId)),
    [economy?.completedLessons],
  );
  const completedCourses = useMemo(
    () => new Set(economy?.completedSpecialtyCourses || []),
    [economy?.completedSpecialtyCourses],
  );

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <p className="text-xs font-semibold text-[#F96A1B]">
          {lang === 'fr' ? 'Programme universitaire évolutif' : 'Evolving university curriculum'}
        </p>
        <h1 className="text-3xl font-extrabold text-[#0A2351] mt-1">
          {lang === 'fr' ? 'Les 8 Spécialités Médicales' : 'The 8 Medical Specialties'}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-2xl">
          {lang === 'fr'
            ? 'Chaque leçon validée rapporte entre 50 et 100 pièces. Complétez tous les chapitres d’une spécialité pour décrocher son badge d’honneur et un bonus unique de 1 000 pièces.'
            : 'Each validated lesson awards 50–100 coins. Complete all chapters in a specialty to earn an Honor Badge and a one-time 1,000-coin bonus.'}
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {visible.map((sp) => {
          const spCases = cases.filter((c) => c.specialtyId === sp.id);
          const allChapters = sp.parts.flatMap((p) => p.chapters);
          const totalChapters = allChapters.length;
          const doneChapters = allChapters.filter((ch) => completedLessonIds.has(ch.id)).length;
          const pct = totalChapters > 0 ? Math.round((doneChapters / totalChapters) * 100) : 0;
          const courseDone = completedCourses.has(sp.id);

          return (
            <button
              key={sp.id}
              type="button"
              onClick={() => navigate('specialty-detail', { specialtyId: sp.id })}
              className="text-left surface-glass border border-slate-200/80 hover:border-[#1557B0] rounded-2xl p-5 flex flex-col justify-between transition-all hover:shadow-md cursor-pointer group"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <SpecialtyIllustration specialtyId={sp.id} className="w-16 h-16" />
                  <div className="flex flex-col items-end gap-1.5">
                    <span className="w-8 h-8 rounded-full bg-[#EBF3FC] group-hover:bg-[#0A2351] text-[#0A2351] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                      <ArrowRight className="w-4 h-4" />
                    </span>
                    {courseDone && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
                        <Award className="w-3 h-3" />
                        <span>Honneur</span>
                      </span>
                    )}
                  </div>
                </div>

                <h2 className="mt-4 text-lg font-bold text-[#0A2351] leading-snug">
                  {lang === 'fr' ? sp.nameFr : sp.nameEn}
                </h2>
                <p className={`mt-1 text-xs ${statusTextClass(sp.status)}`}>
                  {STATUS_LABELS[lang][sp.status]}
                </p>
                <p className="mt-2.5 text-xs text-slate-600 leading-relaxed line-clamp-3">
                  {lang === 'fr' ? sp.descriptionFr : sp.descriptionEn}
                </p>

                {totalChapters > 0 && (
                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 tabular-nums">
                      <span>
                        {doneChapters}/{totalChapters} {lang === 'fr' ? 'leçons' : 'lessons'}
                      </span>
                      <span className={courseDone ? 'text-emerald-700' : 'text-[#1557B0]'}>{pct}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          courseDone ? 'bg-emerald-500' : 'bg-[#1557B0]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 tabular-nums">
                <span>
                  {totalChapters} {lang === 'fr' ? 'chapitres' : 'chapters'}
                </span>
                <span>
                  {spCases.length} {lang === 'fr' ? 'cas cliniques' : 'cases'}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SpecialtyDetailPage() {
  const {
    lang,
    activeSpecialtyId,
    specialties,
    cases,
    submissions,
    economy,
    user,
    validateLesson,
    navigate,
  } = useApp();
  const [validatingId, setValidatingId] = useState<string | null>(null);

  const specialty = specialties.find((s) => s.id === activeSpecialtyId);

  const completedLessonIds = useMemo(
    () => new Set((economy?.completedLessons || []).map((l) => l.lessonId)),
    [economy?.completedLessons],
  );
  const completedCourses = useMemo(
    () => new Set(economy?.completedSpecialtyCourses || []),
    [economy?.completedSpecialtyCourses],
  );

  if (!specialty) {
    return (
      <div className="max-w-[960px] mx-auto px-4 py-12 text-center">
        <p className="text-slate-600 mb-4">
          {lang === 'fr' ? 'Spécialité introuvable.' : 'Specialty not found.'}
        </p>
        <button
          type="button"
          onClick={() => navigate('specialties')}
          className="px-4 py-2 rounded-lg bg-[#0A2351] text-white text-sm font-semibold cursor-pointer"
        >
          {lang === 'fr' ? 'Retour aux spécialités' : 'Back to specialties'}
        </button>
      </div>
    );
  }

  const spCases = cases.filter((c) => c.specialtyId === specialty.id);
  const solvedCaseIds = new Set(submissions.map((s) => s.caseId));
  const allChapters = specialty.parts.flatMap((p) => p.chapters);
  const totalLessons = allChapters.length;
  const doneLessons = allChapters.filter((ch) => completedLessonIds.has(ch.id)).length;
  const progressPct = totalLessons > 0 ? Math.round((doneLessons / totalLessons) * 100) : 0;
  const isCourseCompleted = completedCourses.has(specialty.id);

  const handleValidate = async (lessonId: string, lessonTitleFr: string) => {
    if (!user) {
      navigate('account');
      return;
    }
    setValidatingId(lessonId);
    try {
      await validateLesson(specialty.id, lessonId, lessonTitleFr);
    } finally {
      setValidatingId(null);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <button
        type="button"
        onClick={() => navigate('specialties')}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#1557B0] hover:text-[#0A2351] mb-5 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{lang === 'fr' ? 'Toutes les spécialités' : 'All specialties'}</span>
      </button>

      {/* Hero header */}
      <div className="surface-glass-strong border border-slate-200/80 rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row items-start justify-between gap-6 mb-8">
        <div className="flex flex-col sm:flex-row items-start gap-6 flex-1">
          <SpecialtyIllustration specialtyId={specialty.id} className="w-24 h-24 shrink-0" />
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className={statusTextClass(specialty.status)}>{STATUS_LABELS[lang][specialty.status]}</span>
              <span aria-hidden="true">·</span>
              <span>
                {spCases.length} {lang === 'fr' ? 'cas cliniques disponibles' : 'clinical cases available'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A2351] mt-1">
              {lang === 'fr' ? specialty.nameFr : specialty.nameEn}
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-2xl leading-relaxed">
              {lang === 'fr' ? specialty.descriptionFr : specialty.descriptionEn}
            </p>

            {totalLessons > 0 && (
              <div className="mt-4 max-w-md space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
                  <span className="text-[#0A2351]">
                    {lang === 'fr'
                      ? `Progression des leçons : ${doneLessons}/${totalLessons}`
                      : `Lesson progress: ${doneLessons}/${totalLessons}`}
                  </span>
                  <span className={isCourseCompleted ? 'text-emerald-700' : 'text-[#1557B0]'}>
                    {progressPct}%
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isCourseCompleted ? 'bg-emerald-500' : 'bg-[#1557B0]'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2.5 shrink-0 w-full lg:w-auto">
          <button
            type="button"
            onClick={() => navigate('training')}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0A2351] hover:bg-[#1557B0] text-white text-sm font-bold cursor-pointer transition-colors"
          >
            <GraduationCap className="w-4 h-4 text-[#F96A1B]" />
            <span>{lang === 'fr' ? 'Passer l’examen final' : 'Take final exam'}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('videos')}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0A2351] text-xs font-semibold cursor-pointer"
          >
            <span>{lang === 'fr' ? 'Voir les vidéos de la spécialité' : 'View specialty videos'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Course Honor Badge banner */}
      {isCourseCompleted && (
        <div className="mb-8 rounded-2xl bg-gradient-to-r from-amber-50 via-yellow-50 to-emerald-50 border border-amber-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-[#0A2351] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-600" />
                <span>
                  {lang === 'fr'
                    ? 'Cours complet validé — Badge d’honneur obtenu !'
                    : 'Full course completed — Honor Badge earned!'}
                </span>
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                {lang === 'fr'
                  ? 'Le bonus unique de 1 000 pièces a été crédité sur votre solde et les prérequis vidéo de cette matière sont débloqués.'
                  : 'The one-time 1,000-coin bonus has been credited and video prerequisites for this specialty are unlocked.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('evolution')}
            className="px-4 py-2 rounded-xl bg-[#0A2351] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            {lang === 'fr' ? 'Voir mon évolution' : 'View evolution'}
          </button>
        </div>
      )}

      {/* Parts & Chapters */}
      {specialty.parts.length === 0 ? (
        <div className="surface-glass border border-slate-200/80 rounded-2xl p-8 text-center">
          <FolderOpen className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-[#0A2351]">
            {lang === 'fr' ? 'Programme universitaire à venir' : 'Curriculum coming soon'}
          </h2>
          <p className="text-sm text-slate-600 mt-2 max-w-lg mx-auto">
            {lang === 'fr'
              ? specialty.emptyMessageFr || 'Spécialité créée. Programme universitaire à compléter ultérieurement.'
              : specialty.emptyMessageEn || 'Specialty created. University curriculum to be added later.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {specialty.parts.map((part) => (
            <div key={part.id} className="surface-glass border border-slate-200/80 rounded-2xl p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
                <h2 className="text-xl font-bold text-[#0A2351]">
                  {lang === 'fr' ? part.titleFr : part.titleEn}
                </h2>
                <span className={`text-xs ${statusTextClass(part.status)}`}>
                  {PART_STATUS_LABELS[lang][part.status]}
                </span>
              </div>

              {part.noteFr && (
                <p className="mt-3 text-sm text-slate-600 italic">
                  {lang === 'fr' ? part.noteFr : part.noteEn || part.noteFr}
                </p>
              )}

              {part.chapters.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">
                  {lang === 'fr'
                    ? 'Aucun chapitre renseigné pour le moment.'
                    : 'No chapters listed yet.'}
                </p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {part.chapters.map((ch) => {
                    const chCases = spCases.filter((c) => c.chapterId === ch.id);
                    const isDone = completedLessonIds.has(ch.id);
                    const reward = ch.rewardCoins || 75;
                    const isBusy = validatingId === ch.id;

                    return (
                      <div key={ch.id} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          {isDone ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                          ) : (
                            <BookOpen className="w-4 h-4 text-[#1557B0] mt-1 shrink-0" />
                          )}
                          <div>
                            <p className="text-sm font-semibold text-[#0A2351]">
                              {lang === 'fr' ? ch.nameFr : ch.nameEn}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-slate-500">
                              <span>
                                {chCases.length > 0
                                  ? lang === 'fr'
                                    ? `${chCases.length} cas clinique${chCases.length > 1 ? 's' : ''}`
                                    : `${chCases.length} clinical case${chCases.length > 1 ? 's' : ''}`
                                  : lang === 'fr'
                                    ? 'Leçon théorique'
                                    : 'Theory lesson'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-amber-700 font-semibold tabular-nums">
                                <Coins className="w-3.5 h-3.5" />
                                <span>+{reward} {lang === 'fr' ? 'pièces' : 'coins'}</span>
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {isDone ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{lang === 'fr' ? 'Leçon validée' : 'Validated'}</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleValidate(ch.id, ch.nameFr)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-bold whitespace-nowrap cursor-pointer disabled:opacity-60 transition-colors"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Coins className="w-3.5 h-3.5 text-amber-600" />
                              )}
                              <span>
                                {user
                                  ? lang === 'fr'
                                    ? `Valider (+${reward} pièces)`
                                    : `Validate (+${reward})`
                                  : lang === 'fr'
                                    ? `Connexion pour +${reward}`
                                    : `Sign in for +${reward}`}
                              </span>
                            </button>
                          )}

                          {chCases.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                chCases.length === 1
                                  ? navigate('case-solve', { caseId: chCases[0].id })
                                  : navigate('cases', { specialtyId: specialty.id, chapterId: ch.id })
                              }
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F96A1B] hover:bg-[#E0580E] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                            >
                              <span>
                                {chCases.length > 1
                                  ? lang === 'fr'
                                    ? `Voir les ${chCases.length} cas`
                                    : `View ${chCases.length} cases`
                                  : lang === 'fr'
                                    ? 'Résoudre le cas'
                                    : 'Solve case'}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Cases belonging to this specialty */}
      {spCases.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-bold text-[#0A2351] mb-4">
            {lang === 'fr' ? 'Cas cliniques disponibles dans cette spécialité' : 'Available clinical cases in this specialty'}
          </h2>
          <div className="grid md:grid-cols-2 gap-4">
            {spCases.map((c) => {
              const solved = solvedCaseIds.has(c.id);
              const lvl = c.progressionLevel || 1;
              return (
                <div key={c.id} className="surface-glass border border-slate-200/80 rounded-xl p-5 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-[#1557B0]">{c.code}</span>
                      <span>
                        {PROGRESSION_LEVEL_LABELS[lvl].shortFr} · {DIFFICULTY_LABELS[lang][c.difficulty]} · {c.estimatedMinutes} min
                      </span>
                    </div>
                    <h3 className="mt-2 text-base font-bold text-[#0A2351]">
                      {lang === 'fr' ? c.titleFr : c.titleEn}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">
                      {lang === 'fr' ? c.chapterNameFr : c.chapterNameEn}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                      {solved ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>{lang === 'fr' ? 'Déjà soumis' : 'Submitted'}</span>
                        </>
                      ) : (
                        <>
                          <Clock className="w-4 h-4 text-slate-400" />
                          <span>{c.questionCount} {lang === 'fr' ? 'questions ouvertes' : 'open questions'}</span>
                        </>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate('case-solve', { caseId: c.id })}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A2351] hover:bg-[#1557B0] text-white text-xs font-semibold cursor-pointer"
                    >
                      <span>{lang === 'fr' ? 'Ouvrir' : 'Open'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
