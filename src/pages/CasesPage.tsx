import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  Heart,
  Layers,
  Lock,
  Search,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { downloadEnoncePdf } from '../lib/api.ts';
import { DIFFICULTY_LABELS } from '../lib/i18n.ts';
import { DifficultyLevel, PROGRESSION_LEVEL_LABELS, ProgressionLevel } from '../types.ts';

function levelAccent(lvl: ProgressionLevel): string {
  if (lvl === 1) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (lvl === 2) return 'bg-sky-50 text-[#1557B0] border-sky-200';
  if (lvl === 3) return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-rose-50 text-rose-700 border-rose-200';
}

export function CasesPage() {
  const {
    lang,
    specialties,
    cases,
    favorites,
    submissions,
    userRole,
    activeSpecialtyId,
    activeChapterId,
    toggleFavorite,
    recordDownload,
    navigate,
  } = useApp();

  const [selectedSpecialty, setSelectedSpecialty] = useState<string>(activeSpecialtyId || 'all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all');
  const [selectedLevel, setSelectedLevel] = useState<number>(0); // 0 = all
  const [onlyMulti, setOnlyMulti] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);

  const isStaff = userRole === 'SUPER_ADMIN' || userRole === 'admin' || userRole === 'editor';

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

  // Compute solved counts per specialty & progression level for pedagogical progressive unlock
  const unlockedMaxLevelBySp = useMemo(() => {
    const solvedIds = new Set(submissions.map((s) => s.caseId));
    const solvedTotal = solvedIds.size;
    const map = new Map<string, ProgressionLevel>();
    for (const sp of specialties) {
      if (isStaff) {
        map.set(sp.id, 4);
        continue;
      }
      const spCases = cases.filter((c) => c.specialtyId === sp.id);
      const solvedInSp = (lvl: ProgressionLevel) =>
        spCases.filter((c) => (c.progressionLevel || 1) === lvl && solvedIds.has(c.id)).length;
      const totalSolvedInSp = spCases.filter((c) => solvedIds.has(c.id)).length;

      let maxLvl: ProgressionLevel = 1;
      if (solvedInSp(1) >= 1 || totalSolvedInSp >= 1 || solvedTotal >= 2) maxLvl = 2;
      if (maxLvl >= 2 && (solvedInSp(2) >= 1 || totalSolvedInSp >= 2 || solvedTotal >= 4)) maxLvl = 3;
      if (maxLvl >= 3 && (solvedInSp(3) >= 1 || totalSolvedInSp >= 4 || solvedTotal >= 6)) maxLvl = 4;
      map.set(sp.id, maxLvl);
    }
    return map;
  }, [specialties, cases, submissions, isStaff]);

  const levelCounts = useMemo(() => {
    const counts: Record<ProgressionLevel, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    for (const c of cases) {
      if (selectedSpecialty !== 'all' && c.specialtyId !== selectedSpecialty) continue;
      const lvl = (c.progressionLevel || 1) as ProgressionLevel;
      counts[lvl] += 1;
    }
    return counts;
  }, [cases, selectedSpecialty]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cases
      .filter((c) => {
        if (selectedSpecialty !== 'all' && c.specialtyId !== selectedSpecialty) return false;
        if (activeChapterId && selectedSpecialty === activeSpecialtyId && c.chapterId !== activeChapterId) {
          return false;
        }
        if (selectedDifficulty !== 'all' && c.difficulty !== selectedDifficulty) return false;
        if (selectedLevel > 0 && (c.progressionLevel || 1) !== selectedLevel) return false;
        if (onlyMulti && !c.isMultidisciplinary) return false;
        if (q) {
          const hay = `${c.code} ${c.titleFr} ${c.titleEn} ${c.specialtyNameFr} ${c.chapterNameFr}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.progressionLevel || 1) - (b.progressionLevel || 1));
  }, [cases, selectedSpecialty, selectedDifficulty, selectedLevel, onlyMulti, searchQuery, activeChapterId, activeSpecialtyId]);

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
          {lang === 'fr' ? 'Entraînement clinique progressif en 4 niveaux' : '4-level progressive clinical reasoning'}
        </p>
        <h1 className="text-3xl font-extrabold text-[#0A2351] mt-1">
          {lang === 'fr' ? 'Catalogue des Cas Cliniques' : 'Clinical Cases Catalog'}
        </h1>
        <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
          {lang === 'fr'
            ? 'Progressez du Niveau 1 (Initiation) au Niveau 4 (Expert). Les 96 cas cliniques sont conservés avec correction détaillée et note sur 20 débloquées après soumission.'
            : 'Progress from Level 1 (Initiation) to Level 4 (Expert). All 96 clinical cases feature open-ended grading and full corrections after submission.'}
        </p>
      </div>

      {/* 4-Level progression selector */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 mb-5">
        <button
          type="button"
          onClick={() => setSelectedLevel(0)}
          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
            selectedLevel === 0
              ? 'bg-[#0A2351] text-white border-[#0A2351]'
              : 'surface-glass border-slate-200/80 text-[#0A2351] hover:border-[#1557B0]'
          }`}
        >
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <Layers className="w-3.5 h-3.5" />
            <span>{lang === 'fr' ? 'Tous les niveaux' : 'All levels'}</span>
          </div>
          <p className={`text-[11px] mt-1 tabular-nums ${selectedLevel === 0 ? 'text-blue-200' : 'text-slate-500'}`}>
            {levelCounts[1] + levelCounts[2] + levelCounts[3] + levelCounts[4]} cas
          </p>
        </button>

        {([1, 2, 3, 4] as ProgressionLevel[]).map((lvl) => {
          const active = selectedLevel === lvl;
          const activeMax =
            selectedSpecialty !== 'all'
              ? unlockedMaxLevelBySp.get(selectedSpecialty) || 1
              : Math.max(...Array.from(unlockedMaxLevelBySp.values()), 1);
          const locked = !isStaff && lvl > activeMax;
          return (
            <button
              key={lvl}
              type="button"
              onClick={() => setSelectedLevel(lvl)}
              className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                active
                  ? 'bg-[#0A2351] text-white border-[#0A2351]'
                  : 'surface-glass border-slate-200/80 text-[#0A2351] hover:border-[#1557B0]'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-xs font-bold">
                <span className="truncate">{PROGRESSION_LEVEL_LABELS[lvl].shortFr}</span>
                {locked && <Lock className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-amber-300' : 'text-slate-400'}`} />}
              </div>
              <p className={`text-[11px] mt-1 tabular-nums ${active ? 'text-blue-200' : 'text-slate-500'}`}>
                Niv. {lvl} · {levelCounts[lvl]} cas
              </p>
            </button>
          );
        })}
      </div>

      {/* Filters toolbar */}
      <div className="surface-glass border border-slate-200/80 rounded-2xl p-4 mb-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'fr' ? 'Rechercher un cas ou chapitre...' : 'Search case or chapter...'}
            className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#1557B0]"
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
          <option value="all">{lang === 'fr' ? 'Toutes difficultés' : 'All difficulties'}</option>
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
        <div className="surface-glass border border-slate-200/80 rounded-2xl p-10 text-center">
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
            const lvl = (c.progressionLevel || 1) as ProgressionLevel;
            const maxUnlocked = unlockedMaxLevelBySp.get(c.specialtyId) || 1;
            const isLocked = !isStaff && lvl > maxUnlocked && !scoreInfo;

            return (
              <div
                key={c.id}
                className={`surface-glass border rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isLocked
                    ? 'border-slate-200/60 opacity-85'
                    : 'border-slate-200/80 hover:border-[#1557B0]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${levelAccent(lvl)}`}>
                        Niv. {lvl} · {PROGRESSION_LEVEL_LABELS[lvl].shortFr}
                      </span>
                      <span className="font-mono font-semibold text-[#1557B0]">{c.code}</span>
                      <span aria-hidden="true">·</span>
                      <span>{lang === 'fr' ? c.specialtyNameFr : c.specialtyNameEn}</span>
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

                  <h2 className="mt-2.5 text-lg font-bold text-[#0A2351] leading-snug">
                    {lang === 'fr' ? c.titleFr : c.titleEn}
                  </h2>

                  <p className="mt-1.5 text-xs text-slate-600">
                    {lang === 'fr' ? c.chapterNameFr : c.chapterNameEn}
                    {' · '}
                    {DIFFICULTY_LABELS[lang][c.difficulty]}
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
                    ) : isLocked ? (
                      <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
                        <Lock className="w-3.5 h-3.5" />
                        <span>
                          Validez le niveau {lvl - 1} pour débloquer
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
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#0A2351] text-xs font-semibold cursor-pointer disabled:opacity-60"
                      title={lang === 'fr' ? 'Télécharger l’énoncé PDF (en français)' : 'Download case handout PDF (in French)'}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
                    {isLocked ? (
                      <button
                        type="button"
                        onClick={() => setSelectedLevel(Math.max(1, lvl - 1))}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer hover:bg-slate-300"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Voir Niv. {lvl - 1}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => navigate('case-solve', { caseId: c.id })}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F96A1B] hover:bg-[#E0580E] text-white text-xs font-semibold cursor-pointer"
                      >
                        <span>{lang === 'fr' ? 'Commencer' : 'Start case'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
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
