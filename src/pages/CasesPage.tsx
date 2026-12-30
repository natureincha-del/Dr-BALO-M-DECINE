import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  Heart,
  Search,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { downloadEnoncePdf } from '../lib/api.ts';
import { DIFFICULTY_LABELS } from '../lib/i18n.ts';
import { DifficultyLevel } from '../types.ts';

export function CasesPage() {
  const {
    lang,
    specialties,
    cases,
    favorites,
    submissions,
    activeSpecialtyId,
    activeChapterId,
    toggleFavorite,
    recordDownload,
    navigate,
  } = useApp();

  const [selectedSpecialty, setSelectedSpecialty] = useState<string>(activeSpecialtyId || 'all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all');
  const [onlyMulti, setOnlyMulti] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);

  const favIds = useMemo(() => new Set(favorites.map((f) => f.caseId)), [favorites]);
  const latestScoreByCase = useMemo(() => {
    const map = new Map<string, { score: number; max: number }>();
    for (const s of submissions) {
      if (!map.has(s.caseId)) {
        map.set(s.caseId, { score: s.scoreTotal, max: s.maxScore });
      }
    }
    return map;
  }, [submissions]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cases.filter((c) => {
      if (selectedSpecialty !== 'all' && c.specialtyId !== selectedSpecialty) return false;
      if (activeChapterId && selectedSpecialty === activeSpecialtyId && c.chapterId !== activeChapterId) {
        return false;
      }
      if (selectedDifficulty !== 'all' && c.difficulty !== selectedDifficulty) return false;
      if (onlyMulti && !c.isMultidisciplinary) return false;
      if (q) {
        const hay = `${c.code} ${c.titleFr} ${c.titleEn} ${c.specialtyNameFr} ${c.chapterNameFr}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cases, selectedSpecialty, selectedDifficulty, onlyMulti, searchQuery, activeChapterId, activeSpecialtyId]);

  const handleDownloadEnonce = async (caseId: string, code: string, titleFr: string) => {
    setDownloadingId(caseId);
    setPdfNotice(null);
    try {
      await downloadEnoncePdf(caseId, code);
      await recordDownload(caseId, titleFr, 'enonce');
    } catch (err) {
      setPdfNotice(err instanceof Error ? err.message : 'Erreur de téléchargement PDF.');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <p className="text-xs font-semibold text-[#F96A1B]">
          {lang === 'fr' ? 'Entraînement clinique à réponses ouvertes' : 'Open-ended clinical reasoning'}
        </p>
        <h1 className="text-3xl font-extrabold text-[#0A2351] mt-1">
          {lang === 'fr' ? 'Catalogue des Cas Cliniques' : 'Clinical Cases Catalog'}
        </h1>
        <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
          {lang === 'fr'
            ? 'Aucune réponse suggérée ni QCM : rédigez votre propre raisonnement médical. La note sur 20, la correction détaillée et la vidéo explicative sont débloquées uniquement après soumission définitive.'
            : 'No multiple-choice guesses: write your own clinical reasoning. Your /20 score, detailed correction, and explanatory video unlock strictly after final submission.'}
        </p>
      </div>

      {/* Filters toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 mb-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'fr' ? 'Rechercher un cas ou chapitre...' : 'Search case or chapter...'}
            className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#1557B0]"
          />
        </div>

        <select
          value={selectedSpecialty}
          onChange={(e) => setSelectedSpecialty(e.target.value)}
          className="px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#1557B0]"
        >
          <option value="all">{lang === 'fr' ? 'Toutes les spécialités' : 'All specialties'}</option>
          {specialties.filter((s) => s.enabled).map((sp) => (
            <option key={sp.id} value={sp.id}>
              {lang === 'fr' ? sp.nameFr : sp.nameEn}
            </option>
          ))}
        </select>

        <select
          value={selectedDifficulty}
          onChange={(e) => setSelectedDifficulty(e.target.value)}
          className="px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#1557B0]"
        >
          <option value="all">{lang === 'fr' ? 'Tous niveaux' : 'All levels'}</option>
          {(['debutant', 'intermediaire', 'avance'] as DifficultyLevel[]).map((d) => (
            <option key={d} value={d}>
              {DIFFICULTY_LABELS[lang][d]}
            </option>
          ))}
        </select>

        <label className="flex items-center gap-2.5 px-3 py-2 text-sm text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={onlyMulti}
            onChange={(e) => setOnlyMulti(e.target.checked)}
            className="w-4 h-4 accent-[#0A2351]"
          />
          <span>{lang === 'fr' ? 'Cas multidisciplinaires' : 'Multidisciplinary cases'}</span>
        </label>
      </div>

      {pdfNotice && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          {pdfNotice}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <p className="text-slate-600 text-sm">
            {lang === 'fr'
              ? 'Aucun cas clinique ne correspond à vos filtres.'
              : 'No clinical cases match your current filters.'}
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {filtered.map((c) => {
            const isFav = favIds.has(c.id);
            const scoreInfo = latestScoreByCase.get(c.id);
            return (
              <div
                key={c.id}
                className="bg-white border border-slate-200 hover:border-[#1557B0] rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-semibold text-[#1557B0]">{c.code}</span>
                      <span aria-hidden="true">·</span>
                      <span>{lang === 'fr' ? c.specialtyNameFr : c.specialtyNameEn}</span>
                      <span aria-hidden="true">·</span>
                      <span>{DIFFICULTY_LABELS[lang][c.difficulty]}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleFavorite(c)}
                      className={`p-2 rounded-lg transition-colors cursor-pointer ${
                        isFav ? 'text-rose-600 bg-rose-50' : 'text-slate-400 hover:text-rose-600 hover:bg-slate-50'
                      }`}
                      aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <h2 className="mt-2 text-lg font-bold text-[#0A2351] leading-snug">
                    {lang === 'fr' ? c.titleFr : c.titleEn}
                  </h2>

                  <p className="mt-1.5 text-xs text-slate-600">
                    {lang === 'fr' ? c.chapterNameFr : c.chapterNameEn}
                    {c.isMultidisciplinary
                      ? lang === 'fr'
                        ? ' · Multidisciplinaire'
                        : ' · Multidisciplinary'
                      : ''}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 text-xs text-slate-600 tabular-nums">
                    {scoreInfo ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {scoreInfo.score}/{scoreInfo.max}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{c.estimatedMinutes} min · {c.questionCount} Q</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadEnonce(c.id, c.code, c.titleFr)}
                      disabled={downloadingId === c.id}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-[#0A2351] text-xs font-semibold cursor-pointer disabled:opacity-60"
                      title={lang === 'fr' ? 'Télécharger l’énoncé PDF (en français)' : 'Download case handout PDF (in French)'}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('case-solve', { caseId: c.id })}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F96A1B] hover:bg-[#E0580E] text-white text-xs font-semibold cursor-pointer"
                    >
                      <span>{lang === 'fr' ? 'Commencer' : 'Start case'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
