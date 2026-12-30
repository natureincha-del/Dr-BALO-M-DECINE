import {
  Activity,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  GraduationCap,
  HeartPulse,
  Microscope,
  Play,
  PlaySquare,
  Stethoscope,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { SpecialtyIllustration } from '../components/SpecialtyIllustrations.tsx';
import { useApp } from '../context/AppContext.tsx';
import { STATUS_LABELS, UI_TEXT } from '../lib/i18n.ts';

export function HomePage() {
  const { lang, specialties, cases, stats, user, navigate } = useApp();
  const t = UI_TEXT[lang];
  const visibleSpecialties = specialties.filter((s) => s.enabled);

  const ringRadius = 42;
  const ringCirc = 2 * Math.PI * ringRadius;
  const percentVal = stats.overallPercent ?? 0;
  const ringOffset = ringCirc - (percentVal / 100) * ringCirc;

  return (
    <div>
      {/* Hero Banner faithful to official DR BALO mockup */}
      <section className="brand-hero-gradient relative overflow-hidden border-b border-blue-200/70">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-14 lg:pt-12 lg:pb-16">
          <div className="grid lg:grid-cols-12 gap-8 items-center">
            {/* Left Copy Column */}
            <div className="lg:col-span-5 space-y-5 z-10">
              <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#1557B0] bg-white/85 px-3.5 py-1.5 rounded-lg border border-blue-200/80">
                <GraduationCap className="w-4 h-4 text-[#F96A1B]" />
                <span>{t.hero.kicker}</span>
              </div>

              <div>
                <h1 className="text-4xl sm:text-5xl xl:text-[56px] font-extrabold leading-[1.03] tracking-tight text-[#0A2351]">
                  Dr BALO
                  <span className="block text-[#F96A1B] mt-1">MÉDECINE</span>
                </h1>
                <p className="mt-3 text-xl sm:text-2xl font-bold text-[#0A2351] tracking-tight">
                  {t.hero.tagline}
                </p>
                <div className="mt-1.5 h-1.5 w-48 rounded-full bg-[#F96A1B]" aria-hidden="true" />
              </div>

              <p className="text-sm sm:text-base text-[#1E3A5F] leading-relaxed max-w-lg">
                {t.hero.subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('cases')}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] text-white font-bold text-sm sm:text-base shadow-sm transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{t.hero.ctaPrimary}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('specialties')}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white/90 hover:bg-white text-[#0A2351] font-semibold text-sm border border-blue-200 transition-colors cursor-pointer"
                >
                  <span>{t.hero.ctaSecondary}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Center Official Doctor Illustration */}
            <div className="lg:col-span-4 flex justify-center relative z-10">
              <div className="relative p-2.5 rounded-full bg-gradient-to-br from-[#EDF5FE]/65 via-[#7DB7F2]/40 to-[#F96A1B]/25 shadow-2xl border border-white/50">
                <div className="relative w-64 h-64 sm:w-80 sm:h-80 rounded-full bg-gradient-to-b from-[#F4F8FE] via-[#E8F1FC] to-[#D4E6FA] overflow-hidden flex items-center justify-center ring-4 ring-white/60">
                  <img
                    src="/assets/aistudio/IMG-20261230-WA1541_2c1f4d17.jpg"
                    alt="Illustration officielle du médecin DR BALO MÉDECINE"
                    className="w-full h-full object-contain p-1"
                    referrerPolicy="no-referrer"
                  />
                </div>
              </div>
            </div>

            {/* Right Inspirational Phrase & Medical Hex Icons */}
            <div className="hidden lg:flex lg:col-span-3 flex-col items-end text-right gap-6 z-10">
              <div>
                <p className="text-xl font-bold text-white leading-snug drop-shadow-xs">
                  {t.hero.sidePhrase}
                </p>
                <div className="ml-auto mt-2 h-1 w-28 rounded-full bg-[#F96A1B]" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { icon: <Activity className="w-7 h-7" />, label: lang === 'fr' ? 'Réa' : 'ICU' },
                  { icon: <Stethoscope className="w-7 h-7" />, label: lang === 'fr' ? 'Pneumo' : 'Lung' },
                  { icon: <HeartPulse className="w-7 h-7" />, label: lang === 'fr' ? 'Cardio' : 'Cardio' },
                  { icon: <Microscope className="w-7 h-7" />, label: lang === 'fr' ? 'Anapath' : 'Path' },
                ].map((hex) => (
                  <div
                    key={hex.label}
                    className="w-20 h-20 rounded-2xl bg-[#0A2351]/55 border border-white/40 text-white flex flex-col items-center justify-center gap-1"
                  >
                    {hex.icon}
                    <span className="text-[11px] font-medium text-blue-100">{hex.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Nos Spécialités Strip (All 8 exact specialties) */}
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 -mt-7 relative z-20">
        <div className="flex justify-center mb-3">
          <button
            type="button"
            onClick={() => navigate('specialties')}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#0A2351] text-white font-bold text-sm shadow-sm hover:bg-[#0F306B] transition-colors cursor-pointer"
          >
            <ClipboardList className="w-4 h-4 text-[#F96A1B]" />
            <span>{t.home.ourSpecialties} ({visibleSpecialties.length})</span>
          </button>
        </div>

        <div className="surface-glass rounded-2xl p-4 sm:p-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
            {visibleSpecialties.map((sp) => {
              const caseCount = cases.filter((c) => c.specialtyId === sp.id).length;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => navigate('specialty-detail', { specialtyId: sp.id })}
                  className="group flex flex-col items-center justify-between text-center rounded-xl border border-[#B6CEE9]/80 bg-[#F2F7FE]/90 hover:bg-[#DCEBFC] hover:border-[#1557B0] p-2.5 transition-all cursor-pointer"
                >
                  <SpecialtyIllustration
                    specialtyId={sp.id}
                    className="w-16 h-16 transition-transform duration-200 group-hover:scale-105"
                  />
                  <div className="mt-2 w-full flex items-center justify-between gap-1">
                    <span className="text-[12px] font-bold text-[#0A2351] leading-tight text-left line-clamp-2">
                      {lang === 'fr' ? sp.shortNameFr : sp.shortNameEn}
                    </span>
                    <span className="w-6 h-6 rounded-full bg-[#0A2351] group-hover:bg-[#F96A1B] text-white flex items-center justify-center shrink-0 transition-colors">
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <p className="mt-1.5 w-full text-left text-[11px] text-slate-500">
                    {STATUS_LABELS[lang][sp.status]}
                    {caseCount > 0 ? ` · ${caseCount} cas` : ''}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Guest notice banner (only when not signed in) */}
      {!user && (
        <section className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 mt-6">
          <div className="surface-glass-strong rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-[#0A2351] leading-relaxed">{t.guestNotice}</p>
            <button
              type="button"
              onClick={() => navigate('account')}
              className="px-4 py-2 rounded-lg bg-[#0A2351] hover:bg-[#0F306B] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'fr' ? 'Créer / connecter un compte' : 'Sign in / Create account'}
            </button>
          </div>
        </section>
      )}

      {/* 3-Column Feature Strip faithful to DR BALO mockup */}
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 mt-7 grid lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Votre tableau de bord (REAL data only!) */}
        <div className="lg:col-span-4 rounded-2xl bg-[#0A2351] text-white p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight">{t.home.dashboardCardTitle}</h2>
            <p className="text-xs text-blue-200 mt-1">{t.home.dashboardCardSubtitle}</p>

            {stats.casesSolved === 0 && stats.casesViewed === 0 ? (
              <div className="mt-5 p-4 rounded-xl bg-white/10 border border-white/15">
                <p className="text-sm font-medium text-blue-50 leading-relaxed">
                  {t.home.emptyProgress}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('cases')}
                  className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-[#F96A1B] hover:underline cursor-pointer"
                >
                  <span>{lang === 'fr' ? 'Ouvrir le catalogue des cas' : 'Browse clinical cases'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="mt-5 flex items-center gap-5">
                <div className="relative w-24 h-24 shrink-0">
                  <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r={ringRadius} stroke="rgba(255,255,255,0.18)" strokeWidth="10" fill="none" />
                    <circle
                      cx="50"
                      cy="50"
                      r={ringRadius}
                      stroke="#F96A1B"
                      strokeWidth="10"
                      fill="none"
                      strokeDasharray={ringCirc}
                      strokeDashoffset={ringOffset}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-lg font-extrabold tabular-nums">
                      {stats.overallPercent !== null ? `${stats.overallPercent}%` : '—'}
                    </span>
                  </div>
                </div>

                <div className="space-y-2 text-sm flex-1 tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-blue-200">{t.home.casesSolved}</span>
                    <span className="font-bold text-white">{stats.casesSolved}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-blue-200">{t.home.casesViewed}</span>
                    <span className="font-bold text-white">{stats.casesViewed}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-blue-200">{t.home.average}</span>
                    <span className="font-bold text-[#F96A1B]">
                      {stats.averageScore !== null ? `${stats.averageScore} /20` : '—'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-white/15 flex items-center justify-between">
            <span className="text-xs text-blue-200">
              {stats.casesSolved > 0 ? t.home.overallSuccess : lang === 'fr' ? 'Aucune tentative enregistrée' : 'No attempts recorded yet'}
            </span>
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EBF3FC] hover:bg-white text-[#0A2351] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{t.home.seeJourney}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Center: Pourquoi choisir Dr BALO ? */}
        <div className="lg:col-span-4 rounded-2xl surface-glass p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#0A2351]">{t.home.whyChooseTitle}</h2>
            <ul className="mt-4 space-y-3">
              {t.home.whyItems.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-[#1E3A5F] leading-snug">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-5 flex items-center justify-between pt-4 border-t border-[#BFD4EC]/70">
            <p className="text-xs text-[#315078] max-w-[230px]">
              {lang === 'fr'
                ? 'Aucune réponse suggérée avant soumission : vous raisonnez comme en examen.'
                : 'No suggested answers before submission: train like a real medical exam.'}
            </p>
            <div className="w-12 h-12 rounded-xl bg-amber-50/90 border border-amber-200 flex items-center justify-center shrink-0">
              <Trophy className="w-6 h-6 text-amber-500" />
            </div>
          </div>
        </div>

        {/* Right: Accès rapide */}
        <div className="lg:col-span-4 rounded-2xl surface-glass-strong p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-[#1557B0]" />
              <h2 className="text-lg font-bold text-[#0A2351]">{t.home.quickAccess}</h2>
            </div>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => navigate('training')}
                className="flex items-center gap-3 p-3.5 rounded-xl bg-white hover:bg-[#0A2351] hover:text-white border border-blue-100 text-left transition-colors group cursor-pointer"
              >
                <Target className="w-5 h-5 text-[#1557B0] group-hover:text-[#F96A1B] shrink-0" />
                <span className="text-xs font-bold leading-tight">{t.home.quickTraining}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('mock-exam')}
                className="flex items-center gap-3 p-3.5 rounded-xl bg-white hover:bg-[#0A2351] hover:text-white border border-blue-100 text-left transition-colors group cursor-pointer"
              >
                <ClipboardList className="w-5 h-5 text-[#1557B0] group-hover:text-[#F96A1B] shrink-0" />
                <span className="text-xs font-bold leading-tight">{t.home.quickMockExam}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('downloads')}
                className="flex items-center gap-3 p-3.5 rounded-xl bg-white hover:bg-[#0A2351] hover:text-white border border-blue-100 text-left transition-colors group cursor-pointer"
              >
                <BookOpen className="w-5 h-5 text-[#1557B0] group-hover:text-[#F96A1B] shrink-0" />
                <span className="text-xs font-bold leading-tight">{t.home.quickPdf}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('videos')}
                className="flex items-center gap-3 p-3.5 rounded-xl bg-white hover:bg-[#0A2351] hover:text-white border border-blue-100 text-left transition-colors group cursor-pointer"
              >
                <PlaySquare className="w-5 h-5 text-[#1557B0] group-hover:text-[#F96A1B] shrink-0" />
                <span className="text-xs font-bold leading-tight">{t.home.quickVideos}</span>
              </button>
            </div>
          </div>

          <p className="mt-4 text-xs text-[#1E3A5F]">
            {cases.length}{' '}
            {lang === 'fr'
              ? 'cas cliniques complets disponibles immédiatement sans inscription.'
              : 'full clinical cases ready to solve immediately without sign-up.'}
          </p>
        </div>
      </section>
    </div>
  );
}
