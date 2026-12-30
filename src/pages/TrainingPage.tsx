import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Layers,
  Loader2,
  Shuffle,
  Target,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { fetchCaseDetail, submitCaseAnswers } from '../lib/api.ts';
import { DIFFICULTY_LABELS } from '../lib/i18n.ts';
import { DifficultyLevel, PublicCaseDetail, SubmissionReceipt } from '../types.ts';

export function TrainingPage() {
  const { lang, specialties, cases, navigate } = useApp();
  const [selectedSp, setSelectedSp] = useState<string>(specialties.find((s) => cases.some((c) => c.specialtyId === s.id))?.id || '');
  const [selectedDiff, setSelectedDiff] = useState<DifficultyLevel>('intermediaire');

  const handleRandomCase = () => {
    if (cases.length === 0) return;
    const pick = cases[Math.floor(Math.random() * cases.length)];
    navigate('case-solve', { caseId: pick.id });
  };

  const handleByDifficulty = () => {
    const pool = cases.filter((c) => c.difficulty === selectedDiff);
    const pick = pool[Math.floor(Math.random() * pool.length)] || cases[0];
    if (pick) navigate('case-solve', { caseId: pick.id });
  };

  const handleMultidisciplinary = () => {
    const pool = cases.filter((c) => c.isMultidisciplinary);
    const pick = pool[Math.floor(Math.random() * pool.length)] || cases[0];
    if (pick) navigate('case-solve', { caseId: pick.id });
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <p className="text-xs font-semibold text-[#F96A1B]">
          {lang === 'fr' ? 'Modes d’entraînement progressif' : 'Progressive training modes'}
        </p>
        <h1 className="text-3xl font-extrabold text-[#0A2351] mt-1">
          {lang === 'fr' ? 'Centre d’Entraînement Clinique' : 'Clinical Training Center'}
        </h1>
        <p className="text-sm text-slate-600 mt-2 max-w-2xl">
          {lang === 'fr'
            ? 'Choisissez un mode ciblé pour travailler votre raisonnement diagnostique ou lancez un examen blanc chronométré.'
            : 'Pick a focused training mode to sharpen your diagnostic reasoning or launch a timed mock exam.'}
        </p>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* 1. Random */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <Shuffle className="w-8 h-8 text-[#F96A1B]" />
            <h2 className="mt-4 text-lg font-bold text-[#0A2351]">
              {lang === 'fr' ? 'Cas clinique aléatoire' : 'Random clinical case'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              {lang === 'fr'
                ? 'Tirez au sort un cas parmi toutes les spécialités actives pour tester votre polyvalence.'
                : 'Draw a random case from active specialties to test your versatility.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleRandomCase}
            className="mt-5 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0A2351] hover:bg-[#1557B0] text-white text-sm font-semibold cursor-pointer"
          >
            <span>{lang === 'fr' ? 'Tirer un cas' : 'Start random case'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* 2. By Specialty */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <Target className="w-8 h-8 text-[#1557B0]" />
            <h2 className="mt-4 text-lg font-bold text-[#0A2351]">
              {lang === 'fr' ? 'Par spécialité / chapitre' : 'By specialty / chapter'}
            </h2>
            <select
              value={selectedSp}
              onChange={(e) => setSelectedSp(e.target.value)}
              className="mt-3 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {specialties
                .filter((s) => cases.some((c) => c.specialtyId === s.id))
                .map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {lang === 'fr' ? sp.nameFr : sp.nameEn}
                  </option>
                ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => navigate('specialty-detail', { specialtyId: selectedSp })}
            className="mt-5 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1557B0] hover:bg-[#0A2351] text-white text-sm font-semibold cursor-pointer"
          >
            <span>{lang === 'fr' ? 'Voir les chapitres' : 'Browse chapters'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* 3. By Difficulty */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <Layers className="w-8 h-8 text-emerald-600" />
            <h2 className="mt-4 text-lg font-bold text-[#0A2351]">
              {lang === 'fr' ? 'Par niveau de difficulté' : 'By difficulty level'}
            </h2>
            <select
              value={selectedDiff}
              onChange={(e) => setSelectedDiff(e.target.value as DifficultyLevel)}
              className="mt-3 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {(['debutant', 'intermediaire', 'avance'] as DifficultyLevel[]).map((d) => (
                <option key={d} value={d}>
                  {DIFFICULTY_LABELS[lang][d]}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleByDifficulty}
            className="mt-5 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold cursor-pointer"
          >
            <span>{lang === 'fr' ? 'Lancer' : 'Launch'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* 4. Multidisciplinary */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <ClipboardList className="w-8 h-8 text-amber-600" />
            <h2 className="mt-4 text-lg font-bold text-[#0A2351]">
              {lang === 'fr' ? 'Cas multidisciplinaires' : 'Multidisciplinary cases'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              {lang === 'fr'
                ? 'Entraînez-vous sur des situations transversales mêlant réanimation, médecine interne, pneumologie et cardiologie.'
                : 'Practice cross-specialty cases combining ICU, internal medicine, pulmonology, and cardiology.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleMultidisciplinary}
            className="mt-5 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold cursor-pointer"
          >
            <span>{lang === 'fr' ? 'Démarrer' : 'Start'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* 5. Mock Exam */}
        <div className="md:col-span-2 bg-[#0A2351] text-white rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#FDE68A]">
              <Clock className="w-4 h-4 text-[#F96A1B]" />
              <span>{lang === 'fr' ? 'Épreuve chronométrée' : 'Timed exam simulation'}</span>
            </div>
            <h2 className="mt-3 text-2xl font-extrabold">
              {lang === 'fr' ? 'Examen blanc universitaire' : 'University Mock Exam'}
            </h2>
            <p className="mt-2 text-sm text-blue-100 max-w-xl leading-relaxed">
              {lang === 'fr'
                ? 'Enchaînez plusieurs cas cliniques à réponses ouvertes en temps limité. Soumission obligatoire avant accès à la note globale et aux corrections détaillées.'
                : 'Complete multiple open-ended clinical cases against a configurable timer. Final submission unlocks your global grade and corrections.'}
            </p>
          </div>
          <div className="mt-6">
            <button
              type="button"
              onClick={() => navigate('mock-exam')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] text-white text-sm font-bold cursor-pointer"
            >
              <span>{lang === 'fr' ? 'Configurer un examen blanc' : 'Configure mock exam'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MockExamPage() {
  const { lang, cases, mockExams, recordMockExam, recordSubmission } = useApp();
  const [caseCount, setCaseCount] = useState(2);
  const [durationMinutes, setDurationMinutes] = useState(40);
  const [examCases, setExamCases] = useState<PublicCaseDetail[]>([]);
  const [answersByCase, setAnswersByCase] = useState<Record<string, Record<string, string>>>({});
  const [activeIndex, setActiveIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipts, setReceipts] = useState<SubmissionReceipt[]>([]);

  useEffect(() => {
    if (examCases.length === 0 || receipts.length > 0 || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [examCases.length, receipts.length, secondsLeft]);

  const startExam = async () => {
    setStarting(true);
    setError(null);
    setReceipts([]);
    try {
      const shuffled = [...cases].sort(() => Math.random() - 0.5).slice(0, Math.min(caseCount, cases.length));
      const loaded = await Promise.all(shuffled.map((c) => fetchCaseDetail(c.id)));
      setExamCases(loaded);
      const initAnswers: Record<string, Record<string, string>> = {};
      loaded.forEach((c) => {
        initAnswers[c.id] = {};
        c.questions.forEach((q) => {
          initAnswers[c.id][q.id] = '';
        });
      });
      setAnswersByCase(initAnswers);
      setActiveIndex(0);
      setSecondsLeft(durationMinutes * 60);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du démarrage de l’examen blanc.');
    } finally {
      setStarting(false);
    }
  };

  const totalRequired = examCases.reduce((acc, c) => acc + c.questions.filter((q) => q.required).length, 0);
  const totalAnswered = examCases.reduce(
    (acc, c) =>
      acc + c.questions.filter((q) => q.required && (answersByCase[c.id]?.[q.id] || '').trim().length >= 3).length,
    0,
  );
  const canSubmitExam = totalRequired > 0 && totalAnswered === totalRequired && !submitting;

  const submitExam = async () => {
    if (!canSubmitExam) return;
    setSubmitting(true);
    setError(null);
    try {
      const graded: SubmissionReceipt[] = [];
      for (const c of examCases) {
        const ans = answersByCase[c.id] || {};
        const r = await submitCaseAnswers(c.id, ans, `mock_${c.id}_${Date.now()}`);
        graded.push(r);
        await recordSubmission(r, ans);
      }
      setReceipts(graded);
      const scoreSum = graded.reduce((a, b) => a + b.scoreTotal, 0);
      const maxSum = graded.reduce((a, b) => a + b.maxScore, 0);
      await recordMockExam(
        `Examen blanc (${examCases.length} cas)`,
        durationMinutes,
        Math.round(scoreSum * 10) / 10,
        maxSum,
        examCases.length,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la notation de l’examen blanc.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (examCases.length === 0) {
    return (
      <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
          <h1 className="text-3xl font-extrabold text-[#0A2351]">
            {lang === 'fr' ? 'Examen blanc chronométré' : 'Timed Mock Exam'}
          </h1>
          <p className="text-sm text-slate-600">
            {lang === 'fr'
              ? 'Toutes les questions de tous les cas doivent être renseignées avant soumission. La note globale sur 20 et les corrections sont affichées uniquement après validation.'
              : 'All mandatory questions across all cases must be answered before submission.'}
          </p>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#0A2351] mb-1.5">
                {lang === 'fr' ? 'Nombre de cas cliniques' : 'Number of cases'}
              </label>
              <select
                value={caseCount}
                onChange={(e) => setCaseCount(Number(e.target.value))}
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value={2}>2 cas (40 points)</option>
                <option value={3}>3 cas (60 points)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0A2351] mb-1.5">
                {lang === 'fr' ? 'Durée (minutes)' : 'Duration (minutes)'}
              </label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value={20}>20 min</option>
                <option value={40}>40 min</option>
                <option value={60}>60 min</option>
                <option value={90}>90 min</option>
              </select>
            </div>
          </div>

          {error && <p className="text-sm text-red-700">{error}</p>}

          <button
            type="button"
            onClick={startExam}
            disabled={starting || cases.length === 0}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] text-white font-bold text-sm cursor-pointer disabled:opacity-60"
          >
            {starting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Clock className="w-4 h-4" />}
            <span>{lang === 'fr' ? 'Démarrer l’épreuve' : 'Start mock exam'}</span>
          </button>
        </div>

        {/* History */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <h2 className="text-lg font-bold text-[#0A2351] mb-3">
            {lang === 'fr' ? 'Historique de vos examens blancs' : 'Your mock exam history'}
          </h2>
          {mockExams.length === 0 ? (
            <p className="text-sm text-slate-500">
              {lang === 'fr' ? 'Aucun examen blanc réalisé pour le moment.' : 'No mock exams completed yet.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {mockExams.map((ex) => (
                <div key={ex.id} className="py-3 flex items-center justify-between gap-4 text-sm tabular-nums">
                  <div>
                    <p className="font-semibold text-[#0A2351]">{ex.title}</p>
                    <p className="text-xs text-slate-500">
                      {new Date(ex.completedAt).toLocaleDateString('fr-FR')} · {ex.durationMinutes} min
                    </p>
                  </div>
                  <span className="font-extrabold text-[#F96A1B]">
                    {ex.scoreTotal} / {ex.maxScore}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (receipts.length > 0) {
    const scoreSum = receipts.reduce((a, b) => a + b.scoreTotal, 0);
    const maxSum = receipts.reduce((a, b) => a + b.maxScore, 0);
    const on20 = Math.round((scoreSum / maxSum) * 20 * 10) / 10;

    return (
      <div className="max-w-[1000px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="bg-[#0A2351] text-white rounded-2xl p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="w-4 h-4" />
              <span>{lang === 'fr' ? 'Examen blanc terminé et noté' : 'Mock exam graded'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-2">
              {lang === 'fr' ? 'Résultat global de l’épreuve' : 'Global mock exam score'}
            </h1>
            <p className="text-sm text-blue-100 mt-1">
              {scoreSum} / {maxSum} points cumulés ({receipts.length} cas).
            </p>
          </div>
          <div className="bg-[#F96A1B] rounded-2xl px-8 py-5 text-center tabular-nums">
            <span className="text-4xl font-extrabold">{on20}</span>
            <span className="text-lg font-semibold"> /20</span>
          </div>
        </div>

        {receipts.map((r) => (
          <div key={r.submissionId} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg font-bold text-[#0A2351]">{r.caseTitleFr}</h2>
              <span className="font-extrabold text-[#F96A1B] tabular-nums">
                {r.scoreTotal}/{r.maxScore}
              </span>
            </div>
            <p className="text-sm text-slate-600">{r.globalFeedbackFr}</p>
            <p className="text-xs font-semibold text-[#1557B0]">
              Diagnostic retenu : {r.correction.diagnosisRetainedFr}
            </p>
          </div>
        ))}

        <button
          type="button"
          onClick={() => {
            setExamCases([]);
            setReceipts([]);
          }}
          className="px-5 py-2.5 rounded-xl bg-[#0A2351] text-white text-sm font-semibold cursor-pointer"
        >
          {lang === 'fr' ? 'Nouvel examen blanc' : 'New mock exam'}
        </button>
      </div>
    );
  }

  const current = examCases[activeIndex];
  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <div className="bg-[#0A2351] text-white rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto">
          {examCases.map((c, idx) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                idx === activeIndex ? 'bg-[#F96A1B] text-white' : 'bg-white/10 text-blue-100 hover:bg-white/20'
              }`}
            >
              Cas {idx + 1} · {c.code}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4 tabular-nums">
          <span className="text-xs text-blue-100">
            {totalAnswered}/{totalRequired} {lang === 'fr' ? 'réponses' : 'answered'}
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-white/15 font-mono text-sm font-bold">
            {formatTimer(secondsLeft)}
          </span>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <h2 className="text-xl font-bold text-[#0A2351]">{lang === 'fr' ? current.titleFr : current.titleEn}</h2>
        <p className="text-sm text-slate-700 leading-relaxed">{lang === 'fr' ? current.observationFr : current.observationEn}</p>
        <div className="grid sm:grid-cols-2 gap-3 text-xs text-slate-700 pt-2 border-t border-slate-100">
          <div>
            <p className="font-bold text-[#0A2351] mb-1">Constantes</p>
            {current.vitals.map((v) => (
              <p key={v.labelFr}>
                {v.labelFr} : <strong>{v.value} {v.unit}</strong>
              </p>
            ))}
          </div>
          <div>
            <p className="font-bold text-[#0A2351] mb-1">Examen clinique</p>
            <ul className="list-disc pl-4 space-y-0.5">
              {current.clinicalExamFr.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {current.questions.map((q) => (
          <div key={q.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
            <label className="text-sm font-bold text-[#0A2351] block">
              Q{q.order}. {lang === 'fr' ? q.promptFr : q.promptEn}
            </label>
            <textarea
              rows={3}
              value={answersByCase[current.id]?.[q.id] || ''}
              onChange={(e) =>
                setAnswersByCase((prev) => ({
                  ...prev,
                  [current.id]: { ...prev[current.id], [q.id]: e.target.value },
                }))
              }
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1557B0]"
            />
          </div>
        ))}
      </div>

      {error && <p className="text-sm text-red-700">{error}</p>}

      <div className="flex items-center justify-between gap-4">
        <span className="text-xs text-slate-600">
          {totalAnswered}/{totalRequired} questions obligatoires complétées.
        </span>
        <button
          type="button"
          disabled={!canSubmitExam}
          onClick={submitExam}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] disabled:bg-slate-300 text-white font-bold text-sm cursor-pointer disabled:cursor-not-allowed"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{lang === 'fr' ? 'Soumettre tout l’examen blanc' : 'Submit mock exam'}</span>
        </button>
      </div>
    </div>
  );
}
