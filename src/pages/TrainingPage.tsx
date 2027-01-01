import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardList,
  Clock,
  Coins,
  Download,
  FileText,
  GraduationCap,
  Layers,
  Loader2,
  Lock,
  SearchCheck,
  Shuffle,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import {
  apiFinalizeSemesterExam,
  apiStartExam,
  apiSubmitExam,
  downloadCertificatePdf,
  downloadExamPaperPdf,
  fetchCaseDetail,
  submitCaseAnswers,
  verifyCertificateCode,
} from '../lib/api.ts';
import { DIFFICULTY_LABELS } from '../lib/i18n.ts';
import {
  DifficultyLevel,
  ExamAttemptPaper,
  ExamResultSummary,
  MeritCertificate,
  PublicCaseDetail,
  SEMESTER_SPECIALTIES,
  SemesterId,
  SubmissionReceipt,
} from '../types.ts';

const EXAM_AUTOSAVE_KEY = 'dr_balo_active_exam_v1';

interface SavedExamState {
  paper: ExamAttemptPaper;
  answers: Record<string, string>;
  secondsLeft: number;
}

export function TrainingPage() {
  const {
    lang,
    specialties,
    cases,
    economy,
    user,
    profile,
    getIdToken,
    applyEconomySnapshot,
    showToast,
    navigate,
  } = useApp();

  const [selectedSp, setSelectedSp] = useState<string>(
    specialties.find((s) => cases.some((c) => c.specialtyId === s.id))?.id || specialties[0]?.id || '',
  );
  const [selectedDiff, setSelectedDiff] = useState<DifficultyLevel>('intermediaire');
  const [finalExamSp, setFinalExamSp] = useState<string>(
    specialties.find((s) => cases.some((c) => c.specialtyId === s.id))?.id || specialties[0]?.id || '',
  );

  // Active formal exam (final or semester)
  const [activePaper, setActivePaper] = useState<ExamAttemptPaper | null>(null);
  const [examAnswers, setExamAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [startingExam, setStartingExam] = useState(false);
  const [submittingExam, setSubmittingExam] = useState(false);
  const [examResult, setExamResult] = useState<ExamResultSummary | null>(null);
  const [examError, setExamError] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Semester finalization
  const [finalizingSem, setFinalizingSem] = useState<SemesterId | null>(null);
  const [semResult, setSemResult] = useState<{
    semesterId: SemesterId;
    qualified: boolean;
    averageOn20: number;
    certificate: MeritCertificate | null;
    bonusCoinsAwarded: number;
  } | null>(null);

  // Certificate verification
  const [verifyCode, setVerifyCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyOutcome, setVerifyOutcome] = useState<{
    valid: boolean;
    certificate?: {
      verificationCode: string;
      studentName: string;
      semesterId: string;
      scoreOn20: number;
      mention: string;
      issuedAt: string;
    };
    error?: string;
  } | null>(null);

  // Restore saved exam draft on mount
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(EXAM_AUTOSAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedExamState;
        if (parsed?.paper?.attemptId && parsed.secondsLeft > 0) {
          setActivePaper(parsed.paper);
          setExamAnswers(parsed.answers || {});
          setSecondsLeft(parsed.secondsLeft);
        }
      }
    } catch {
      // Ignore corrupt autosave
    }
  }, []);

  // Countdown timer & autosave
  useEffect(() => {
    if (!activePaper || examResult) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        const next = Math.max(0, prev - 1);
        try {
          window.localStorage.setItem(
            EXAM_AUTOSAVE_KEY,
            JSON.stringify({ paper: activePaper, answers: examAnswers, secondsLeft: next }),
          );
        } catch {
          // Ignore quota error
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activePaper, examAnswers, examResult]);

  const completedLessonIds = useMemo(
    () => new Set((economy?.completedLessons || []).map((l) => l.lessonId)),
    [economy?.completedLessons],
  );

  // Latest semester exam score per specialty
  const latestSemesterScoreBySp = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of economy?.examHistory || []) {
      if (item.kind === 'semester' && !map.has(item.specialtyId)) {
        map.set(item.specialtyId, item.scoreOn20);
      } else if (item.kind === 'final' && !map.has(item.specialtyId)) {
        map.set(item.specialtyId, item.scoreOn20);
      }
    }
    return map;
  }, [economy?.examHistory]);

  const getSpLessonStats = (spId: string) => {
    const sp = specialties.find((s) => s.id === spId);
    const chs = sp ? sp.parts.flatMap((p) => p.chapters) : [];
    const done = chs.filter((c) => completedLessonIds.has(c.id)).length;
    return { total: chs.length, done, ready: chs.length === 0 || done >= chs.length };
  };

  const launchFormalExam = async (specialtyId: string, kind: 'final' | 'semester', semesterId?: SemesterId) => {
    if (!user) {
      navigate('account');
      return;
    }
    setStartingExam(true);
    setExamError(null);
    setExamResult(null);
    setSemResult(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expirée.');
      const paper = await apiStartExam(token, specialtyId, kind, semesterId);
      const initialAnswers: Record<string, string> = {};
      paper.questions.forEach((q) => {
        initialAnswers[q.id] = '';
      });
      setActivePaper(paper);
      setExamAnswers(initialAnswers);
      setSecondsLeft(paper.durationMinutes * 60);
      window.localStorage.setItem(
        EXAM_AUTOSAVE_KEY,
        JSON.stringify({ paper, answers: initialAnswers, secondsLeft: paper.durationMinutes * 60 }),
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setExamError(err instanceof Error ? err.message : 'Impossible de démarrer l’épreuve.');
    } finally {
      setStartingExam(false);
    }
  };

  const handleSubmitFormalExam = async () => {
    if (!activePaper || !user) return;
    setSubmittingExam(true);
    setExamError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expirée.');
      const res = await apiSubmitExam(token, activePaper.attemptId, examAnswers);
      applyEconomySnapshot(res.economy);
      setExamResult(res.result);
      window.localStorage.removeItem(EXAM_AUTOSAVE_KEY);
      if (res.result.badgeAwarded) {
        showToast('badge', 'Badge d’honneur obtenu !', res.result.badgeAwarded.titleFr);
      } else if (res.result.passed) {
        showToast('success', `Examen réussi : ${res.result.scoreOn20}/20`, res.result.specialtyNameFr);
      } else {
        showToast('info', `Examen noté : ${res.result.scoreOn20}/20`, 'Consultez le corrigé détaillé.');
      }
    } catch (err) {
      setExamError(err instanceof Error ? err.message : 'Erreur lors de la notation.');
    } finally {
      setSubmittingExam(false);
    }
  };

  const handleFinalizeSemester = async (semId: SemesterId) => {
    if (!user) {
      navigate('account');
      return;
    }
    const spIds = SEMESTER_SPECIALTIES[semId];
    const scores = spIds.map((spId) => {
      const sp = specialties.find((s) => s.id === spId);
      const score = latestSemesterScoreBySp.get(spId);
      return {
        specialtyId: spId,
        specialtyNameFr: sp?.nameFr || spId,
        scoreOn20: score ?? -1,
      };
    });
    if (scores.some((s) => s.scoreOn20 < 0)) {
      showToast('info', 'Épreuves incomplètes', 'Terminez les 4 examens de ce semestre avant de finaliser.');
      return;
    }
    setFinalizingSem(semId);
    setExamError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expirée.');
      const res = await apiFinalizeSemesterExam(token, {
        semesterId: semId,
        studentName: profile?.displayName || user.displayName || user.email || 'Étudiant',
        specialtyScores: scores,
      });
      applyEconomySnapshot(res.snapshot);
      setSemResult({
        semesterId: semId,
        qualified: res.qualified,
        averageOn20: res.averageOn20,
        certificate: res.certificate,
        bonusCoinsAwarded: res.bonusCoinsAwarded,
      });
      if (res.qualified) {
        showToast(
          'badge',
          `Certificat de Mérite ${semId} délivré !`,
          res.bonusCoinsAwarded > 0 ? `+${res.bonusCoinsAwarded.toLocaleString('fr-FR')} pièces créditées !` : 'Moyenne ≥ 15/20 validée.',
        );
      }
    } catch (err) {
      setExamError(err instanceof Error ? err.message : 'Impossible de finaliser le semestre.');
    } finally {
      setFinalizingSem(null);
    }
  };

  const handleDownloadCert = async (cert: MeritCertificate) => {
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Connexion requise.');
      await downloadCertificatePdf(token, cert.id, cert.verificationCode);
      showToast('success', 'Certificat PDF téléchargé', cert.verificationCode);
    } catch (err) {
      showToast('error', 'Téléchargement impossible', err instanceof Error ? err.message : 'Erreur PDF');
    }
  };

  const handleVerifyCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyCode.trim()) return;
    setVerifying(true);
    setVerifyOutcome(null);
    try {
      const res = await verifyCertificateCode(verifyCode.trim());
      setVerifyOutcome(res);
    } catch {
      setVerifyOutcome({ valid: false, error: 'Erreur de vérification réseau.' });
    } finally {
      setVerifying(false);
    }
  };

  const handleDownloadExamPdf = async () => {
    if (!activePaper || !user) return;
    setDownloadingPdf(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Connexion requise.');
      await downloadExamPaperPdf(token, activePaper.attemptId, activePaper.specialtyNameFr);
      showToast('success', 'Sujet d’examen PDF téléchargé', activePaper.specialtyNameFr);
    } catch (err) {
      showToast('error', 'PDF indisponible', err instanceof Error ? err.message : 'Erreur téléchargement PDF');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const formatQuestionKind = (kind: string) => {
    if (kind === 'qcm') return 'QCM';
    if (kind === 'qroc') return 'QROC';
    if (kind === 'theory') return 'Question théorique';
    return 'Raisonnement clinique';
  };

  // Active exam view (full university-grade structure: Partie A theory + Parties B & C clinical cases)
  if (activePaper && !examResult) {
    const answeredCount = activePaper.questions.filter((q) => (examAnswers[q.id] || '').trim().length > 0).length;
    const theoryQuestions = activePaper.questions.filter((q) => q.section === 'A' || q.kind === 'theory');
    const caseList = activePaper.clinicalCases || [];
    const orphanQuestions = activePaper.questions.filter(
      (q) => q.section !== 'A' && q.kind !== 'theory' && (!q.caseId || !caseList.some((c) => c.id === q.caseId)),
    );

    const renderQuestionCard = (q: ExamAttemptPaper['questions'][number], label: string) => (
      <div key={q.id} className="surface-glass-strong border border-slate-200/80 rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-bold text-[#1557B0] uppercase">
            {label} · {formatQuestionKind(q.kind)}
            {q.difficultyLabelFr ? ` · ${q.difficultyLabelFr}` : ''}
          </span>
          <span className="font-bold text-slate-600 tabular-nums">{q.maxPoints} pts</span>
        </div>
        {q.clinicalContextFr && (
          <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3 italic">
            {q.clinicalContextFr}
          </p>
        )}
        <p className="text-sm font-bold text-[#0A2351] leading-relaxed">{q.promptFr}</p>

        {q.kind === 'qcm' && q.options ? (
          <div className="space-y-2 pt-1">
            {q.options.map((opt) => {
              const selected = examAnswers[q.id] === opt;
              return (
                <label
                  key={opt}
                  className={`min-h-[44px] flex items-center gap-3 p-3 rounded-xl border text-sm cursor-pointer transition-colors ${
                    selected
                      ? 'bg-blue-50 border-[#1557B0] text-[#0A2351] font-semibold'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name={q.id}
                    checked={selected}
                    onChange={() => setExamAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                    className="accent-[#1557B0]"
                  />
                  <span>{opt}</span>
                </label>
              );
            })}
          </div>
        ) : (
          <textarea
            rows={q.kind === 'qroc' ? 2 : 5}
            value={examAnswers[q.id] || ''}
            onChange={(e) => setExamAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
            placeholder={
              q.kind === 'qroc'
                ? 'Votre réponse courte et précise...'
                : q.kind === 'theory'
                  ? 'Rédigez une réponse universitaire structurée (définition, physiopathologie, critères, conduites à tenir)...'
                  : 'Rédigez votre raisonnement clinique complet et argumenté...'
            }
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1557B0]"
          />
        )}
      </div>
    );

    return (
      <div className="max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Sticky University Exam Header */}
        <div className="bg-[#0A2351] text-white rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[11px] font-bold text-[#FDE68A] uppercase">
                {activePaper.kind === 'semester'
                  ? `Examen blanc semestriel (${activePaper.semesterId})`
                  : 'Examen final de spécialité'}
                {activePaper.academicLevelFr ? ` · ${activePaper.academicLevelFr}` : ''}
              </p>
              <h1 className="text-xl sm:text-2xl font-extrabold">
                {activePaper.titleFr || activePaper.specialtyNameFr}
              </h1>
              <p className="text-xs text-blue-200 tabular-nums">
                Barème total : {activePaper.totalPoints ?? 20} points · Durée : {activePaper.durationMinutes} min · {activePaper.questions.length} questions
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 tabular-nums">
              <button
                type="button"
                disabled={downloadingPdf}
                onClick={handleDownloadExamPdf}
                className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {downloadingPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4 text-[#FDE68A]" />}
                <span>Télécharger le sujet PDF</span>
              </button>
              <span className="text-xs text-blue-100">
                {answeredCount}/{activePaper.questions.length}
              </span>
              <span className="px-3 py-2 rounded-xl bg-white/15 font-mono text-sm font-bold">
                {formatTimer(secondsLeft)}
              </span>
            </div>
          </div>
          {activePaper.instructionsFr && (
            <p className="text-xs text-blue-100 bg-white/10 rounded-xl px-4 py-2.5 leading-relaxed">
              {activePaper.instructionsFr}
            </p>
          )}
        </div>

        {/* Partie A : Questions théoriques approfondies */}
        {theoryQuestions.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h2 className="text-base sm:text-lg font-extrabold text-[#0A2351]">
                Partie A — Questions théoriques approfondies
              </h2>
              <span className="text-xs font-bold text-[#1557B0] tabular-nums">
                {Math.round(theoryQuestions.reduce((s, q) => s + q.maxPoints, 0) * 10) / 10} pts
              </span>
            </div>
            {theoryQuestions.map((q, idx) => renderQuestionCard(q, `A.${idx + 1}`))}
          </section>
        )}

        {/* Parties B & C : Cas cliniques complets */}
        {caseList.map((c, cIdx) => {
          const sectionLetter = cIdx === 0 ? 'B' : 'C';
          const linkedQuestions = activePaper.questions.filter((q) => q.caseId === c.id);
          return (
            <section key={c.id} className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <h2 className="text-base sm:text-lg font-extrabold text-[#0A2351]">
                  Partie {sectionLetter} — {c.labelFr}
                </h2>
                <span className="text-xs font-bold text-[#F96A1B] tabular-nums">{c.totalPoints} pts</span>
              </div>

              {/* Complete Clinical Case Dossier */}
              <div className="surface-glass-strong border border-blue-200/80 rounded-2xl p-5 sm:p-6 space-y-5">
                <div className="space-y-1">
                  <h3 className="text-lg font-extrabold text-[#0A2351]">{c.titleFr}</h3>
                  <p className="text-xs font-semibold text-[#1557B0]">
                    {c.patientIdentityFr} · Motif : {c.chiefComplaintFr}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Histoire de la maladie</p>
                  <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">{c.historyFr}</p>
                </div>

                <div className="grid md:grid-cols-3 gap-4 text-xs text-slate-700 pt-2 border-t border-slate-100">
                  <div>
                    <p className="font-bold text-[#0A2351] mb-1.5">Antécédents & terrain</p>
                    <ul className="list-disc pl-4 space-y-1">
                      {c.antecedentsFr.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-bold text-[#0A2351] mb-1.5">Signes fonctionnels</p>
                    <ul className="list-disc pl-4 space-y-1">
                      {c.functionalSignsFr.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-bold text-[#0A2351] mb-1.5">Examen clinique</p>
                    <ul className="list-disc pl-4 space-y-1">
                      {c.clinicalExamFr.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Vitals */}
                {c.vitals.length > 0 && (
                  <div className="pt-2 border-t border-slate-100">
                    <p className="text-xs font-bold text-[#0A2351] mb-2 flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-[#1557B0]" />
                      <span>Constantes vitales</span>
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                      {c.vitals.map((v) => {
                        const tone =
                          v.flag === 'critical'
                            ? 'bg-rose-50 border-rose-300 text-rose-800'
                            : v.flag === 'warning'
                              ? 'bg-amber-50 border-amber-300 text-amber-900'
                              : 'bg-slate-50 border-slate-200 text-slate-800';
                        return (
                          <div key={v.labelFr} className={`rounded-xl border px-3 py-2 ${tone}`}>
                            <p className="text-[10px] font-bold uppercase opacity-75">{v.labelFr}</p>
                            <p className="text-xs font-extrabold tabular-nums">
                              {v.value} {v.unit || ''}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Labs */}
                {c.labs && c.labs.length > 0 && (
                  <div className="space-y-3 pt-2 border-t border-slate-100">
                    {c.labs.map((panel) => (
                      <div key={panel.titleFr} className="overflow-x-auto">
                        <p className="text-xs font-bold text-[#0A2351] mb-1.5">{panel.titleFr}</p>
                        <table className="w-full text-xs border border-slate-200 rounded-xl overflow-hidden bg-white">
                          <thead className="bg-slate-50 text-slate-600">
                            <tr>
                              <th className="text-left px-3 py-2 font-bold">Paramètre</th>
                              <th className="text-left px-3 py-2 font-bold">Résultat</th>
                              <th className="text-left px-3 py-2 font-bold">Référence</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {panel.rows.map((r) => (
                              <tr key={r.param}>
                                <td className="px-3 py-1.5 font-medium text-slate-700">{r.param}</td>
                                <td
                                  className={`px-3 py-1.5 font-bold tabular-nums ${
                                    r.flag === 'critical'
                                      ? 'text-rose-700'
                                      : r.flag === 'high' || r.flag === 'low' || r.flag === 'warning'
                                        ? 'text-amber-700'
                                        : 'text-slate-800'
                                  }`}
                                >
                                  {r.value}
                                </td>
                                <td className="px-3 py-1.5 text-slate-500 tabular-nums">{r.refRange}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                  </div>
                )}

                {/* Imaging */}
                {c.imagingFr && c.imagingFr.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 text-xs text-slate-700">
                    <p className="font-bold text-[#0A2351] mb-1">Imagerie & explorations complémentaires</p>
                    <ul className="list-disc pl-4 space-y-1">
                      {c.imagingFr.map((img) => (
                        <li key={img}>{img}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="space-y-4">
                {linkedQuestions.map((q, qIdx) => renderQuestionCard(q, `${sectionLetter}.${qIdx + 1}`))}
              </div>
            </section>
          );
        })}

        {/* Legacy / ungrouped questions fallback */}
        {orphanQuestions.length > 0 && (
          <div className="space-y-4">
            {orphanQuestions.map((q, idx) => renderQuestionCard(q, `Q${idx + 1}`))}
          </div>
        )}

        {examError && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">{examError}</div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              window.localStorage.removeItem(EXAM_AUTOSAVE_KEY);
              setActivePaper(null);
            }}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
          >
            Abandonner l’épreuve
          </button>
          <button
            type="button"
            disabled={submittingExam}
            onClick={handleSubmitFormalExam}
            className="min-h-[44px] inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
          >
            {submittingExam && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Soumettre et corriger</span>
          </button>
        </div>
      </div>
    );
  }

  // Formal exam result view
  if (examResult) {
    return (
      <div className="max-w-[1000px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="bg-[#0A2351] text-white rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div>
            <p className="text-xs font-bold text-[#FDE68A] uppercase">
              {examResult.kind === 'semester' ? `Examen blanc ${examResult.semesterId}` : 'Examen final'}
              {examResult.gradingSource && (
                <span>
                  {' '}· {examResult.gradingSource === 'gemini' ? 'Correction IA sémantique' : 'Grille structurée'}
                </span>
              )}
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">
              {examResult.titleFr || examResult.specialtyNameFr}
            </h1>
            <p className="text-sm text-blue-100 mt-1">
              {examResult.passed
                ? 'Épreuve validée ! Consultez la correction détaillée ci-dessous.'
                : 'Poursuivez vos révisions sur les notions signalées ci-dessous.'}
            </p>
            {examResult.badgeAwarded && (
              <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-400/20 border border-amber-300 text-amber-200 text-xs font-bold">
                <Award className="w-4 h-4" />
                <span>Badge obtenu : {examResult.badgeAwarded.titleFr}</span>
              </div>
            )}
          </div>
          <div className={`rounded-2xl px-8 py-5 text-center tabular-nums ${examResult.passed ? 'bg-emerald-600' : 'bg-[#F96A1B]'}`}>
            <span className="text-4xl font-extrabold">{examResult.scoreOn20}</span>
            <span className="text-lg font-semibold"> /20</span>
          </div>
        </div>

        <div className="space-y-3">
          {examResult.items.map((item, idx) => (
            <div key={item.questionId} className="surface-glass border border-slate-200/80 rounded-2xl p-5 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-[11px] font-bold text-[#1557B0] uppercase">
                    {item.section ? `Partie ${item.section} · ` : ''}
                    {formatQuestionKind(item.kind)}
                  </p>
                  <p className="text-sm font-bold text-[#0A2351]">
                    Q{idx + 1}. {item.promptFr}
                  </p>
                </div>
                <span className={`inline-flex items-center gap-1 text-xs font-extrabold shrink-0 tabular-nums ${item.correct ? 'text-emerald-700' : 'text-rose-600'}`}>
                  {item.correct ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                  <span>{item.score}/{item.maxPoints}</span>
                </span>
              </div>
              <p className="text-xs text-slate-600">
                <strong>Votre réponse :</strong> {item.studentAnswer || '(non renseignée)'}
              </p>
              {item.feedbackFr && (
                <p className="text-xs text-[#0A2351] bg-blue-50 border border-blue-200 rounded-lg p-2.5">
                  <strong>Appréciation :</strong> {item.feedbackFr}
                </p>
              )}
              <p className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 whitespace-pre-line">
                <strong>Attendu :</strong> {item.expectedAnswerFr}
              </p>
              <p className="text-xs text-slate-600 italic leading-relaxed">{item.explanationFr}</p>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setActivePaper(null);
            setExamResult(null);
          }}
          className="min-h-[44px] px-6 py-3 rounded-xl bg-[#0A2351] text-white text-sm font-bold cursor-pointer"
        >
          Retour au centre d’entraînement
        </button>
      </div>
    );
  }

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

  const finalStats = getSpLessonStats(finalExamSp);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <p className="text-xs font-semibold text-[#F96A1B]">
          {lang === 'fr' ? 'Modes d’entraînement, examens finaux & certifications' : 'Training modes, final exams & certifications'}
        </p>
        <h1 className="text-3xl font-extrabold text-[#0A2351] mt-1">
          {lang === 'fr' ? 'Centre d’Entraînement Clinique' : 'Clinical Training Center'}
        </h1>
        <p className="text-sm text-slate-600 mt-2 max-w-2xl">
          {lang === 'fr'
            ? 'Entraînez-vous librement sur les cas cliniques, validez les examens finaux par spécialité ou relevez les examens blancs semestriels S1 & S2 pour obtenir votre Certificat de Mérite PDF.'
            : 'Train on clinical cases, pass specialty final exams, or complete S1 & S2 semester mock exams to earn your Merit Certificate PDF.'}
        </p>
      </div>

      {examError && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">{examError}</div>
      )}

      {/* Quick training cards */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
        <div className="surface-glass border border-slate-200/80 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <Shuffle className="w-8 h-8 text-[#F96A1B]" />
            <h2 className="mt-4 text-lg font-bold text-[#0A2351]">
              {lang === 'fr' ? 'Cas clinique aléatoire' : 'Random clinical case'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              {lang === 'fr'
                ? 'Tirez au sort un cas parmi toutes les spécialités actives.'
                : 'Draw a random case from active specialties.'}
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

        <div className="surface-glass border border-slate-200/80 rounded-2xl p-6 flex flex-col justify-between">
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

        <div className="surface-glass border border-slate-200/80 rounded-2xl p-6 flex flex-col justify-between">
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

        <div className="surface-glass border border-slate-200/80 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <ClipboardList className="w-8 h-8 text-amber-600" />
            <h2 className="mt-4 text-lg font-bold text-[#0A2351]">
              {lang === 'fr' ? 'Cas multidisciplinaires' : 'Multidisciplinary cases'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              {lang === 'fr'
                ? 'Situations transversales mêlant plusieurs disciplines cliniques.'
                : 'Cross-specialty clinical reasoning cases.'}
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

        <div className="md:col-span-2 bg-[#0A2351] text-white rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#FDE68A]">
              <Clock className="w-4 h-4 text-[#F96A1B]" />
              <span>{lang === 'fr' ? 'Épreuve chronométrée sur cas cliniques' : 'Timed clinical cases exam'}</span>
            </div>
            <h2 className="mt-3 text-2xl font-extrabold">
              {lang === 'fr' ? 'Examen blanc libre' : 'Custom Mock Exam'}
            </h2>
            <p className="mt-2 text-sm text-blue-100 max-w-xl leading-relaxed">
              {lang === 'fr'
                ? 'Enchaînez plusieurs cas cliniques ouverts en temps limité avec correction détaillée après soumission.'
                : 'Complete multiple open-ended clinical cases against a timer.'}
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

      {/* Formal Final Exam per specialty */}
      <section className="surface-glass-strong border border-slate-200/80 rounded-2xl p-6 sm:p-7 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#1557B0] uppercase flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4" />
              <span>Évaluation mixte certifiante</span>
            </p>
            <h2 className="text-xl font-extrabold text-[#0A2351] mt-1">
              Examen final par spécialité (QCM + QROC + Raisonnement)
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Tirage aléatoire noté sur 20 avec correction complète. Un score ≥ 10/20 attribue un badge d’honneur.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1 space-y-1">
            <label className="text-xs font-bold text-[#0A2351]">Choisir la spécialité</label>
            <select
              value={finalExamSp}
              onChange={(e) => setFinalExamSp(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white"
            >
              {specialties.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.nameFr}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={startingExam}
            onClick={() => launchFormalExam(finalExamSp, 'final')}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#0A2351] hover:bg-[#1557B0] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
          >
            {startingExam ? <Loader2 className="w-4 h-4 animate-spin" /> : <GraduationCap className="w-4 h-4 text-[#F96A1B]" />}
            <span>Lancer l’examen final</span>
          </button>
        </div>

        {finalStats.total > 0 && (
          <p className="text-xs text-slate-600 tabular-nums">
            Leçons validées dans cette spécialité :{' '}
            <strong className={finalStats.ready ? 'text-emerald-700' : 'text-amber-700'}>
              {finalStats.done}/{finalStats.total}
            </strong>
            {!finalStats.ready && ' (recommandé : terminez toutes les leçons pour optimiser vos chances)'}
          </p>
        )}
      </section>

      {/* Semester Mock Exams (S1 & S2) */}
      <section className="space-y-4">
        <div>
          <p className="text-xs font-bold text-[#F96A1B] uppercase flex items-center gap-1.5">
            <Award className="w-4 h-4" />
            <span>Certificat de Mérite PDF + 20 000 pièces dès 15/20</span>
          </p>
          <h2 className="text-2xl font-extrabold text-[#0A2351] mt-1">
            Examens blancs semestriels (S1 & S2)
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Chaque semestre regroupe 4 spécialités évaluées indépendamment. Obtenez au moins <strong>15/20 de moyenne générale</strong> pour débloquer votre Certificat de Mérite nominatif PDF, un badge d’honneur et un bonus unique de <strong>20 000 pièces</strong>.
          </p>
        </div>

        {semResult && (
          <div
            className={`rounded-2xl border p-6 space-y-3 ${
              semResult.qualified
                ? 'bg-gradient-to-r from-amber-50 via-yellow-50 to-emerald-50 border-amber-300'
                : 'surface-glass border-slate-200'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-extrabold text-[#0A2351] flex items-center gap-2">
                  {semResult.qualified ? (
                    <Sparkles className="w-5 h-5 text-amber-600" />
                  ) : (
                    <Clock className="w-5 h-5 text-slate-500" />
                  )}
                  <span>
                    Semestre {semResult.semesterId} — Moyenne : {semResult.averageOn20}/20
                  </span>
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  {semResult.qualified
                    ? `Félicitations ! Certificat de Mérite délivré${semResult.bonusCoinsAwarded > 0 ? ` et +${semResult.bonusCoinsAwarded.toLocaleString('fr-FR')} pièces créditées !` : '.'}`
                    : 'Le seuil requis pour le Certificat de Mérite est de 15/20. Repassez les épreuves pour améliorer votre moyenne.'}
                </p>
              </div>
              {semResult.certificate && (
                <button
                  type="button"
                  onClick={() => handleDownloadCert(semResult.certificate!)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A2351] hover:bg-[#1557B0] text-white text-xs font-bold cursor-pointer"
                >
                  <Download className="w-4 h-4 text-amber-300" />
                  <span>Télécharger le Certificat PDF</span>
                </button>
              )}
            </div>
          </div>
        )}

        <div className="grid lg:grid-cols-2 gap-5">
          {(['S1', 'S2'] as SemesterId[]).map((semId) => {
            const spIds = SEMESTER_SPECIALTIES[semId];
            const completedScores = spIds
              .map((id) => latestSemesterScoreBySp.get(id))
              .filter((v): v is number => typeof v === 'number');
            const avg =
              completedScores.length === 4
                ? Math.round((completedScores.reduce((a, b) => a + b, 0) / 4) * 10) / 10
                : null;
            const existingCert = (economy?.certificates || []).find((c) => c.semesterId === semId);

            return (
              <div key={semId} className="surface-glass-strong border border-slate-200/80 rounded-2xl p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-extrabold text-[#0A2351]">
                      Semestre {semId === 'S1' ? '1 (S1)' : '2 (S2)'}
                    </h3>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {completedScores.length}/4 spécialités évaluées
                      {avg !== null ? ` · Moyenne actuelle : ${avg}/20` : ''}
                    </p>
                  </div>
                  {existingCert && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-800 text-[11px] font-bold">
                      <Award className="w-3.5 h-3.5" />
                      <span>Certifié</span>
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  {spIds.map((spId) => {
                    const sp = specialties.find((s) => s.id === spId);
                    const score = latestSemesterScoreBySp.get(spId);
                    return (
                      <div
                        key={spId}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/80 border border-slate-200"
                      >
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-[#0A2351] truncate">
                            {sp?.nameFr || spId}
                          </p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            {score !== undefined ? (
                              <span className={score >= 15 ? 'text-emerald-700 font-bold' : 'text-[#1557B0] font-semibold'}>
                                Dernière note : {score}/20
                              </span>
                            ) : (
                              'Épreuve non passée'
                            )}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={startingExam}
                          onClick={() => launchFormalExam(spId, 'semester', semId)}
                          className="px-3 py-1.5 rounded-lg bg-[#0A2351] hover:bg-[#1557B0] text-white text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60"
                        >
                          {score !== undefined ? 'Repasser' : 'Passer'}
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={completedScores.length < 4 || finalizingSem === semId}
                    onClick={() => handleFinalizeSemester(semId)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
                  >
                    {finalizingSem === semId ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : completedScores.length < 4 ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <Coins className="w-3.5 h-3.5" />
                    )}
                    <span>Calculer le résultat & Certificat {semId}</span>
                  </button>

                  {existingCert && (
                    <button
                      type="button"
                      onClick={() => handleDownloadCert(existingCert)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1557B0] hover:underline cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF {existingCert.verificationCode}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Public Certificate Verification */}
      <section className="surface-glass border border-slate-200/80 rounded-2xl p-6 space-y-4">
        <h2 className="text-base font-extrabold text-[#0A2351] flex items-center gap-2">
          <SearchCheck className="w-5 h-5 text-[#1557B0]" />
          <span>Vérifier l’authenticité d’un Certificat de Mérite</span>
        </h2>
        <form onSubmit={handleVerifyCertificate} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={verifyCode}
            onChange={(e) => setVerifyCode(e.target.value)}
            placeholder="Ex : BALO-S1-2026-ABCD"
            className="flex-1 px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white font-mono uppercase"
          />
          <button
            type="submit"
            disabled={verifying}
            className="px-5 py-2.5 rounded-xl bg-[#0A2351] hover:bg-[#1557B0] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
          >
            {verifying ? 'Vérification...' : 'Vérifier'}
          </button>
        </form>
        {verifyOutcome && (
          <div
            className={`p-4 rounded-xl border text-sm ${
              verifyOutcome.valid && verifyOutcome.certificate
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {verifyOutcome.valid && verifyOutcome.certificate ? (
              <p>
                <strong>Certificat authentique :</strong> {verifyOutcome.certificate.studentName} · Semestre{' '}
                {verifyOutcome.certificate.semesterId} · <strong>{verifyOutcome.certificate.scoreOn20}/20</strong> (Mention{' '}
                {verifyOutcome.certificate.mention}) · Émis le{' '}
                {new Date(verifyOutcome.certificate.issuedAt).toLocaleDateString('fr-FR')}.
              </p>
            ) : (
              <p>{verifyOutcome.error || 'Aucun certificat officiel ne correspond à ce code.'}</p>
            )}
          </div>
        )}
      </section>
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
        <div className="surface-glass-strong border border-slate-200/80 rounded-2xl p-6 sm:p-8 space-y-5">
          <h1 className="text-3xl font-extrabold text-[#0A2351]">
            {lang === 'fr' ? 'Examen blanc chronométré' : 'Timed Mock Exam'}
          </h1>
          <p className="text-sm text-slate-600">
            {lang === 'fr'
              ? 'Toutes les questions de tous les cas doivent être renseignées avant soumission.'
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

        <div className="surface-glass border border-slate-200/80 rounded-2xl p-6">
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
          <div key={r.submissionId} className="surface-glass border border-slate-200/80 rounded-2xl p-6 space-y-3">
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

      <div className="surface-glass-strong border border-slate-200/80 rounded-2xl p-6 space-y-4">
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
          <div key={q.id} className="surface-glass border border-slate-200/80 rounded-2xl p-5 space-y-2">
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
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1557B0]"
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
