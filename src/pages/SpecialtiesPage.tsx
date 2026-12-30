import { ArrowLeft, ArrowRight, BookOpen, Clock, CheckCircle2, FolderOpen } from 'lucide-react';
import { SpecialtyIllustration } from '../components/SpecialtyIllustrations.tsx';
import { useApp } from '../context/AppContext.tsx';
import { DIFFICULTY_LABELS, PART_STATUS_LABELS, STATUS_LABELS } from '../lib/i18n.ts';
import { CourseStatus } from '../types.ts';

function statusTextClass(status: CourseStatus): string {
  if (status === 'terminee') return 'text-emerald-700 font-semibold';
  if (status === 'en_cours') return 'text-amber-700 font-semibold';
  return 'text-slate-500 font-medium';
}

export function SpecialtiesPage() {
  const { lang, specialties, cases, navigate } = useApp();
  const visible = specialties.filter((s) => s.enabled);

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
            ? 'Chaque spécialité distingue clairement les cours terminés, les cours en cours et les programmes non commencés. Aucun chapitre non enseigné n’est présenté comme réalisé.'
            : 'Each specialty clearly distinguishes completed courses, ongoing courses, and sections not yet started.'}
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {visible.map((sp) => {
          const spCases = cases.filter((c) => c.specialtyId === sp.id);
          const totalChapters = sp.parts.reduce((acc, p) => acc + p.chapters.length, 0);
          return (
            <button
              key={sp.id}
              type="button"
              onClick={() => navigate('specialty-detail', { specialtyId: sp.id })}
              className="text-left bg-white border border-slate-200 hover:border-[#1557B0] rounded-2xl p-5 flex flex-col justify-between transition-all hover:shadow-sm cursor-pointer group"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <SpecialtyIllustration specialtyId={sp.id} className="w-16 h-16" />
                  <span className="w-8 h-8 rounded-full bg-[#EBF3FC] group-hover:bg-[#0A2351] text-[#0A2351] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                    <ArrowRight className="w-4 h-4" />
                  </span>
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
  const { lang, activeSpecialtyId, specialties, cases, submissions, navigate } = useApp();
  const specialty = specialties.find((s) => s.id === activeSpecialtyId);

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

      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-start gap-6 mb-8">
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
        </div>
      </div>

      {/* Parts & Chapters */}
      {specialty.parts.length === 0 ? (
        <div className="bg-[#F8FBFF] border border-slate-200 rounded-2xl p-8 text-center">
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
            <div key={part.id} className="bg-white border border-slate-200 rounded-2xl p-6">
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
                    return (
                      <div key={ch.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <BookOpen className="w-4 h-4 text-[#1557B0] mt-0.5 shrink-0" />
                          <div>
                            <p className="text-sm font-semibold text-[#0A2351]">
                              {lang === 'fr' ? ch.nameFr : ch.nameEn}
                            </p>
                            <p className="text-xs text-slate-500">
                              {chCases.length > 0
                                ? lang === 'fr'
                                  ? `${chCases.length} cas clinique${chCases.length > 1 ? 's' : ''} disponible${chCases.length > 1 ? 's' : ''}`
                                  : `${chCases.length} clinical case${chCases.length > 1 ? 's' : ''} available`
                                : lang === 'fr'
                                  ? 'Aucun cas clinique disponible pour le moment'
                                  : 'No clinical cases available yet'}
                            </p>
                          </div>
                        </div>

                        {chCases.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              chCases.length === 1
                                ? navigate('case-solve', { caseId: chCases[0].id })
                                : navigate('cases', { specialtyId: specialty.id, chapterId: ch.id })
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F96A1B] hover:bg-[#E0580E] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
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
              return (
                <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-[#1557B0]">{c.code}</span>
                      <span>
                        {DIFFICULTY_LABELS[lang][c.difficulty]} · {c.estimatedMinutes} min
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
