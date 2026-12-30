import { BookOpen, MessageCircle, PenTool, Stethoscope } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

export function AboutPage() {
  const { lang, founderPhotoUrl } = useApp();

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-10">
      {/* Intro Mission */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 space-y-4">
        <div className="flex flex-wrap items-center gap-4">
          <img
            src="/assets/aistudio/IMG-20261230-WA7106_0fe32c17.jpg"
            alt="Logo officiel DR BALO MÉDECINE"
            className="h-16 w-auto object-contain"
            referrerPolicy="no-referrer"
          />
          <div>
            <h1 className="text-3xl font-extrabold text-[#0A2351]">DR BALO MÉDECINE</h1>
            <p className="text-sm font-semibold text-[#F96A1B]">« Le diagnostic avant tout. »</p>
          </div>
        </div>
        <p className="text-sm sm:text-base text-slate-700 leading-relaxed max-w-3xl">
          {lang === 'fr'
            ? 'DR BALO MÉDECINE est une plateforme universitaire dédiée aux étudiants en médecine souhaitant consolider leurs connaissances cliniques, développer leur raisonnement diagnostique à travers des réponses ouvertes sans suggestion et se préparer efficacement aux examens universitaires.'
            : 'DR BALO MÉDECINE is a university medical learning platform dedicated to helping medical students sharpen their clinical reasoning through open-ended clinical cases, detailed corrections, and exam preparation.'}
        </p>
      </section>

      {/* LE FONDATEUR — strictly respecting user specifications */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="bg-[#0A2351] px-6 sm:px-10 py-4">
          <h2 className="text-sm font-bold tracking-wider text-white uppercase">LE FONDATEUR</h2>
        </div>

        <div className="p-6 sm:p-10 grid md:grid-cols-12 gap-8 items-start">
          {/* Left: Founder Photo Placeholder (MD monogram) or admin-uploaded real photo */}
          <div className="md:col-span-4 flex flex-col items-center">
            <div className="w-56 h-64 sm:w-64 sm:h-72 rounded-2xl overflow-hidden border-2 border-[#0A2351]/15 bg-gradient-to-br from-[#0A2351] via-[#1557B0] to-[#0A2351] flex flex-col items-center justify-center shadow-sm">
              {founderPhotoUrl ? (
                <img
                  src={founderPhotoUrl}
                  alt="Mathieu DOVONOU — Fondateur de DR BALO MÉDECINE"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="text-center text-white px-4">
                  <span className="text-6xl font-extrabold tracking-tight block">MD</span>
                  <div className="w-12 h-1 bg-[#F96A1B] rounded-full mx-auto my-3" />
                  <p className="text-xs font-medium text-blue-100">Mathieu DOVONOU</p>
                </div>
              )}
            </div>
            <p className="mt-3 text-xs text-slate-500 text-center max-w-[240px]">
              {founderPhotoUrl
                ? 'Portrait officiel du fondateur'
                : 'Emplacement réservé à la photo personnelle du fondateur (modifiable depuis l’espace administrateur).'}
            </p>
          </div>

          {/* Right: Presentation */}
          <div className="md:col-span-8 space-y-5">
            <div>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-[#0A2351]">Mathieu DOVONOU</h3>
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Stethoscope className="w-4 h-4 text-[#1557B0]" />
                  <span>Étudiant en médecine</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <PenTool className="w-4 h-4 text-[#F96A1B]" />
                  <span>Écrivain-poète</span>
                </span>
              </div>
            </div>

            <div className="space-y-3 text-sm sm:text-base text-slate-700 leading-relaxed">
              <p>Je suis Mathieu DOVONOU, étudiant en médecine et écrivain-poète.</p>
              <p>
                DR BALO MÉDECINE est un projet né de mon intérêt pour la médecine, l’apprentissage et le
                raisonnement clinique.
              </p>
              <p>
                À travers cette plateforme, mon ambition est de proposer aux étudiants en médecine un espace
                d’entraînement, de réflexion et d’apprentissage pratique, fondé sur des cas cliniques et des
                corrections pédagogiques de qualité.
              </p>
              <p>
                Je souhaite faire de DR BALO MÉDECINE un outil qui encourage les étudiants à développer leur
                raisonnement clinique, à approfondir leurs connaissances et à mieux se préparer aux exigences de
                leur formation médicale.
              </p>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <a
                href="https://wa.me/2290159669946"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] text-white font-bold text-sm transition-colors shadow-sm"
              >
                <MessageCircle className="w-5 h-5" />
                <span>Contacter le fondateur sur WhatsApp</span>
              </a>
              <span className="text-xs font-mono text-slate-500">+229 01 59 66 99 46</span>
            </div>
          </div>
        </div>
      </section>

      {/* Pedagogical commitment note */}
      <section className="bg-[#EBF3FC] border border-blue-200 rounded-2xl p-6 flex items-start gap-4">
        <BookOpen className="w-6 h-6 text-[#1557B0] shrink-0 mt-0.5" />
        <p className="text-xs sm:text-sm text-[#0A2351] leading-relaxed">
          Les exercices proposés sur DR BALO MÉDECINE sont des scénarios pédagogiques fictifs ou anonymisés
          destinés exclusivement à la formation. Ils ne remplacent ni une évaluation médicale réelle ni les
          protocoles hospitaliers locaux.
        </p>
      </section>

      <p className="text-center text-xs text-slate-500 pt-2">
        DR BALO MÉDECINE — Une initiative de Mathieu DOVONOU.
      </p>
    </div>
  );
}
