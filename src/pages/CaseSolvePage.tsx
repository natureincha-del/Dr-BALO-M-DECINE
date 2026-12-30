import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Heart,
  Loader2,
  Lock,
  PlaySquare,
  RotateCcw,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import {
  downloadCorrectionPdf,
  downloadEnoncePdf,
  fetchCaseDetail,
  submitCaseAnswers,
} from '../lib/api.ts';
import { DIFFICULTY_LABELS, UI_TEXT } from '../lib/i18n.ts';
import { localStore } from '../lib/storage.ts';
import { PublicCaseDetail, SubmissionReceipt } from '../types.ts';

export function CaseSolvePage() {
  const {
    lang,
    activeCaseId,
    cases,
    favorites,
    submissions,
    profile,
    user,
    recordViewedCase,
    recordSubmission,
    toggleFavorite,
    recordDownload,
    navigate,
  } = useApp();

  const [detail, setDetail] = useState<PublicCaseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SubmissionReceipt | null>(null);

  const [downloadingEnonce, setDownloadingEnonce] = useState(false);
  const [downloadingCorrection, setDownloadingCorrection] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const idempotencyRef = useRef<string>('');
  const caseSummary = useMemo(() => cases.find((c) => c.id === activeCaseId), [cases, activeCaseId]);
  const isFav = useMemo(
    () => Boolean(activeCaseId && favorites.some((f) => f.caseId === activeCaseId)),
    [favorites, activeCaseId],
  );
  const pastSubmission = useMemo(
    () => submissions.find((s) => s.caseId === activeCaseId),
    [submissions, activeCaseId],
  );

  useEffect(() => {
    if (!activeCaseId) {
      setLoading(false);
      setLoadError('Aucun cas clinique sélectionné.');
      return;
    }

    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setReceipt(null);
    setSubmitError(null);
    setPdfError(null);
    idempotencyRef.current = `${activeCaseId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    fetchCaseDetail(activeCaseId)
      .then((data) => {
        if (cancelled) return;
        setDetail(data);
        const draft = localStore.getDraftAnswers(activeCaseId);
        const initial: Record<string, string> = {};
        data.questions.forEach((q) => {
          initial[q.id] = draft[q.id] || '';
        });
        setAnswers(initial);
        const summary = cases.find((c) => c.id === activeCaseId);
        if (summary) {
          recordViewedCase(summary);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Erreur de chargement du cas.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeCaseId]);

  const handleAnswerChange = (qId: string, value: string) => {
    if (receipt) return; // Locked after submission
    setAnswers((prev) => {
      const next = { ...prev, [qId]: value };
      if (activeCaseId) localStore.saveDraftAnswers(activeCaseId, next);
      return next;
    });
  };

  const requiredQuestions = useMemo(
    () => detail?.questions.filter((q) => q.required) || [],
    [detail],
  );
  const answeredCount = useMemo(
    () => requiredQuestions.filter((q) => (answers[q.id] || '').trim().length >= 3).length,
    [requiredQuestions, answers],
  );
  const remainingCount = requiredQuestions.length - answeredCount;
  const canSubmit = remainingCount === 0 && requiredQuestions.length > 0 && !receipt && !submitting;

  const handleConfirmedSubmit = async () => {
    if (!detail || !canSubmit) return;
    setShowConfirm(false);
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await submitCaseAnswers(detail.id, answers, idempotencyRef.current);
      setReceipt(res);
      localStore.clearDraftAnswers(detail.id);
      await recordSubmission(res, answers);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Erreur lors de la soumission.');
    } finally {
      setSubmitting(false);
    }
  };

  const openPastSubmission = () => {
    if (!pastSubmission || !detail) return;
    setReceipt({
      receiptToken: pastSubmission.receiptSummary.receiptToken,
      submissionId: pastSubmission.id,
      caseId: pastSubmission.caseId,
      caseTitleFr: pastSubmission.caseTitle,
      specialtyId: pastSubmission.specialtyId,
      specialtyNameFr: pastSubmission.specialtyName,
      chapterNameFr: pastSubmission.chapterName,
      difficulty: pastSubmission.difficulty,
      scoreTotal: pastSubmission.scoreTotal,
      maxScore: pastSubmission.maxScore,
      gradingSource: 'gemini',
      needsHumanReview: pastSubmission.needsHumanReview,
      globalFeedbackFr: pastSubmission.receiptSummary.globalFeedbackFr,
      questionResults: pastSubmission.receiptSummary.questionResults,
      correction: pastSubmission.receiptSummary.correction,
      explanatoryVideo: pastSubmission.receiptSummary.explanatoryVideo,
      rubricVersion: pastSubmission.receiptSummary.rubricVersion,
      submittedAt: pastSubmission.submittedAt,
    });
    setAnswers(pastSubmission.studentAnswers || {});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetForNewAttempt = () => {
    if (!detail) return;
    const cleared: Record<string, string> = {};
    detail.questions.forEach((q) => {
      cleared[q.id] = '';
    });
    setAnswers(cleared);
    setReceipt(null);
    setSubmitError(null);
    idempotencyRef.current = `${detail.id}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  };

  const handleDownloadEnonce = async () => {
    if (!detail) return;
    setDownloadingEnonce(true);
    setPdfError(null);
    try {
      await downloadEnoncePdf(detail.id, detail.code);
      await recordDownload(detail.id, detail.titleFr, 'enonce');
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'Erreur PDF énoncé.');
    } finally {
      setDownloadingEnonce(false);
    }
  };

  const handleDownloadCorrection = async () => {
    if (!detail || !receipt) return;
    setDownloadingCorrection(true);
    setPdfError(null);
    try {
      await downloadCorrectionPdf(detail.id, detail.code, {
        receiptToken: receipt.receiptToken,
        studentName: profile?.displayName || user?.displayName || undefined,
        storedReceipt: {
          scoreTotal: receipt.scoreTotal,
          maxScore: receipt.maxScore,
          globalFeedbackFr: receipt.globalFeedbackFr,
          questionResults: receipt.questionResults,
          submittedAt: receipt.submittedAt,
          receiptToken: receipt.receiptToken,
        },
      });
      await recordDownload(detail.id, detail.titleFr, 'correction');
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'Erreur PDF correction.');
    } finally {
      setDownloadingCorrection(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1100px] mx-auto px-4 py-16 flex flex-col items-center justify-center gap-3 text-slate-600">
        <Loader2 className="w-8 h-8 animate-spin text-[#1557B0]" />
        <p className="text-sm font-medium">
          {lang === 'fr' ? 'Chargement de l’observation clinique...' : 'Loading clinical observation...'}
        </p>
      </div>
    );
  }

  if (loadError || !detail) {
    return (
      <div className="max-w-[800px] mx-auto px-4 py-12 text-center">
        <p className="text-red-700 font-medium mb-4">{loadError || 'Cas introuvable.'}</p>
        <button
          type="button"
          onClick={() => navigate('cases')}
          className="px-5 py-2.5 rounded-lg bg-[#0A2351] text-white text-sm font-semibold cursor-pointer"
        >
          {lang === 'fr' ? 'Retour au catalogue' : 'Back to catalog'}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <button
          type="button"
          onClick={() => navigate('cases')}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#1557B0] hover:text-[#0A2351] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{lang === 'fr' ? 'Retour aux cas cliniques' : 'Back to clinical cases'}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {caseSummary && (
            <button
              type="button"
              onClick={() => toggleFavorite(caseSummary)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                isFav
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
              <span>{isFav ? (lang === 'fr' ? 'Favori' : 'Saved') : lang === 'fr' ? 'Enregistrer' : 'Save'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDownloadEnonce}
            disabled={downloadingEnonce}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#0A2351] text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            {downloadingEnonce ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            <span>{lang === 'fr' ? 'PDF 1 : Énoncé' : 'PDF 1: Case (FR)'}</span>
          </button>

          {receipt ? (
            <button
              type="button"
              onClick={handleDownloadCorrection}
              disabled={downloadingCorrection}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A2351] hover:bg-[#1557B0] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {downloadingCorrection ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              <span>{lang === 'fr' ? 'PDF 2 : Correction complète' : 'PDF 2: Correction (FR)'}</span>
            </button>
          ) : (
            <span
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 text-slate-500 text-xs font-medium select-none"
              title={lang === 'fr' ? 'Disponible uniquement après soumission définitive' : 'Unlocks strictly after final submission'}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{lang === 'fr' ? 'Correction PDF verrouillée' : 'Correction PDF locked'}</span>
            </span>
          )}
        </div>
      </div>

      {pdfError && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          {pdfError}
        </div>
      )}

      {/* Case Header Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 mb-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="font-mono font-bold text-[#1557B0]">{detail.code}</span>
          <span aria-hidden="true">·</span>
          <span>{lang === 'fr' ? detail.specialtyNameFr : detail.specialtyNameEn}</span>
          <span aria-hidden="true">·</span>
          <span>{lang === 'fr' ? detail.chapterNameFr : detail.chapterNameEn}</span>
          <span aria-hidden="true">·</span>
          <span>{DIFFICULTY_LABELS[lang][detail.difficulty]}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {detail.estimatedMinutes} min
          </span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A2351] mt-2 leading-tight">
          {lang === 'fr' ? detail.titleFr : detail.titleEn}
        </h1>

        <p className="mt-2 text-xs text-slate-500">{UI_TEXT[lang].pdfFrenchOnlyNotice}</p>

        {/* Link to inspect previous submission ONLY if student already submitted this case previously */}
        {!receipt && pastSubmission && (
          <div className="mt-4 p-3.5 rounded-xl bg-[#EBF3FC] border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-[#0A2351]">
              {lang === 'fr'
                ? `Vous avez déjà soumis ce cas (dernière note : ${pastSubmission.scoreTotal}/${pastSubmission.maxScore}).`
                : `You previously submitted this case (latest score: ${pastSubmission.scoreTotal}/${pastSubmission.maxScore}).`}
            </p>
            <button
              type="button"
              onClick={openPastSubmission}
              className="px-3.5 py-2 rounded-lg bg-[#0A2351] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'fr' ? 'Consulter ma correction archivée' : 'View archived correction'}
            </button>
          </div>
        )}
      </div>

      {/* Results Banner when submitted */}
      {receipt && (
        <div className="bg-[#0A2351] text-white rounded-2xl p-6 sm:p-8 mb-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#FDE68A]">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>
                  {lang === 'fr'
                    ? 'Copie verrouillée et évaluée selon le barème officiel'
                    : 'Submission locked and graded against official rubric'}
                </span>
              </div>
              <h2 className="text-2xl font-extrabold">
                {lang === 'fr' ? 'Résultat de votre raisonnement clinique' : 'Clinical reasoning result'}
              </h2>
              <p className="text-sm text-blue-100 leading-relaxed">{receipt.globalFeedbackFr}</p>
              {receipt.needsHumanReview && (
                <div className="mt-3 p-3 rounded-xl bg-amber-500/20 border border-amber-300/40 text-amber-100 text-xs flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">
                      {lang === 'fr'
                        ? 'Relecture pédagogique recommandée'
                        : 'Human pedagogical review recommended'}
                    </p>
                    {receipt.reviewReasonFr && <p className="mt-0.5">{receipt.reviewReasonFr}</p>}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col items-center justify-center bg-[#F96A1B] rounded-2xl px-8 py-5 shrink-0 tabular-nums">
              <span className="text-4xl font-extrabold leading-none">
                {receipt.scoreTotal}
                <span className="text-xl font-semibold opacity-90">/{receipt.maxScore}</span>
              </span>
              <span className="text-xs font-semibold mt-2 text-orange-50">
                {lang === 'fr' ? 'Note globale' : 'Total score'}
              </span>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-white/15 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadCorrection}
              disabled={downloadingCorrection}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-[#0A2351] hover:bg-blue-50 text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              {downloadingCorrection ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{lang === 'fr' ? 'Télécharger PDF Correction (FR)' : 'Download Full Correction PDF (FR)'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadEnonce}
              disabled={downloadingEnonce}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{lang === 'fr' ? 'Télécharger PDF Énoncé (FR)' : 'Download Case PDF (FR)'}</span>
            </button>
            <button
              type="button"
              onClick={handleResetForNewAttempt}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/25 hover:bg-white/10 text-blue-100 text-sm font-medium cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{lang === 'fr' ? 'Nouvelle tentative' : 'Retry case'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Split Workspace: Observation Left | Questions Right */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Complete Clinical Observation */}
        <section className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="text-base font-bold text-[#0A2351] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#F96A1B]" />
                <span>{lang === 'fr' ? 'Observation médicale' : 'Clinical observation'}</span>
              </h2>
              <p className="mt-2.5 text-sm font-semibold text-[#1557B0] bg-[#EBF3FC] rounded-xl p-3">
                {lang === 'fr' ? detail.patientProfileFr : detail.patientProfileEn}
              </p>
              <p className="mt-3 text-sm text-slate-700 leading-relaxed">
                {lang === 'fr' ? detail.observationFr : detail.observationEn}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-bold text-[#0A2351] mb-2">
                {lang === 'fr' ? 'Antécédents' : 'Medical history'}
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                {(lang === 'fr' ? detail.antecedentsFr : detail.antecedentsEn).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold text-[#0A2351] mb-2">
                {lang === 'fr' ? 'Signes fonctionnels' : 'Presenting symptoms'}
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                {(lang === 'fr' ? detail.functionalSignsFr : detail.functionalSignsEn).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold text-[#0A2351] mb-2">
                {lang === 'fr' ? 'Examen clinique' : 'Physical examination'}
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                {(lang === 'fr' ? detail.clinicalExamFr : detail.clinicalExamEn).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            {/* Vitals table */}
            {detail.vitals.length > 0 && (
              <div>
                <h3 className="text-xs font-bold text-[#0A2351] mb-2">
                  {lang === 'fr' ? 'Constantes vitales' : 'Vital signs'}
                </h3>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-xs">
                    <thead className="bg-[#0A2351] text-white">
                      <tr>
                        <th className="text-left px-3 py-2 font-semibold">{lang === 'fr' ? 'Paramètre' : 'Parameter'}</th>
                        <th className="text-left px-3 py-2 font-semibold">{lang === 'fr' ? 'Valeur' : 'Value'}</th>
                        <th className="text-left px-3 py-2 font-semibold">{lang === 'fr' ? 'État' : 'Flag'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {detail.vitals.map((v) => (
                        <tr key={v.labelFr}>
                          <td className="px-3 py-2 text-slate-700">{lang === 'fr' ? v.labelFr : v.labelEn}</td>
                          <td className="px-3 py-2 font-bold text-[#0A2351]">
                            {v.value} <span className="font-normal text-slate-500">{v.unit}</span>
                          </td>
                          <td className="px-3 py-2 font-semibold">
                            {v.flag === 'critical' ? (
                              <span className="text-red-700">{lang === 'fr' ? 'Critique' : 'Critical'}</span>
                            ) : v.flag === 'warning' ? (
                              <span className="text-amber-700">{lang === 'fr' ? 'Anormal' : 'Abnormal'}</span>
                            ) : (
                              <span className="text-emerald-700">{lang === 'fr' ? 'Normal' : 'Normal'}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Available Labs */}
            {detail.labsAvailable?.map((panel) => (
              <div key={panel.titleFr}>
                <h3 className="text-xs font-bold text-[#0A2351] mb-2">
                  {lang === 'fr' ? panel.titleFr : panel.titleEn}
                </h3>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-xs">
                    <thead className="bg-[#1557B0] text-white">
                      <tr>
                        <th className="text-left px-3 py-2 font-semibold">{lang === 'fr' ? 'Paramètre' : 'Test'}</th>
                        <th className="text-left px-3 py-2 font-semibold">{lang === 'fr' ? 'Résultat' : 'Result'}</th>
                        <th className="text-left px-3 py-2 font-semibold">{lang === 'fr' ? 'Norme' : 'Ref'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {panel.rows.map((r) => (
                        <tr key={r.param}>
                          <td className="px-3 py-2 text-slate-700">{r.param}</td>
                          <td
                            className={`px-3 py-2 font-bold ${
                              r.flag === 'critical'
                                ? 'text-red-700'
                                : r.flag === 'high' || r.flag === 'low' || r.flag === 'warning'
                                  ? 'text-amber-700'
                                  : 'text-[#0A2351]'
                            }`}
                          >
                            {r.value}
                          </td>
                          <td className="px-3 py-2 text-slate-500">{r.refRange}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}

            {/* Available Imaging */}
            {detail.imagingSummaryFr && detail.imagingSummaryFr.length > 0 && (
              <div>
                <h3 className="text-xs font-bold text-[#0A2351] mb-2">
                  {lang === 'fr' ? 'Imagerie disponible' : 'Available imaging'}
                </h3>
                <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                  {(lang === 'fr' ? detail.imagingSummaryFr : detail.imagingSummaryEn || detail.imagingSummaryFr).map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        {/* Right: Open-ended Mandatory Questions (NO MCQ, NO HINTS before submission!) */}
        <section className="lg:col-span-7 space-y-5">
          {!receipt && (
            <div className="bg-[#FFF7ED] border border-orange-200 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#9A3412]">
                  {lang === 'fr'
                    ? 'Règle DR BALO : aucune réponse suggérée'
                    : 'DR BALO Rule: open-ended reasoning only'}
                </p>
                <p className="text-xs text-orange-800 mt-0.5">
                  {lang === 'fr'
                    ? 'Répondez à toutes les questions obligatoires pour activer la soumission et débloquer la correction.'
                    : 'Answer every mandatory question to enable submission and unlock the full correction.'}
                </p>
              </div>
              <div className="text-xs font-bold text-[#0A2351] bg-white px-3 py-2 rounded-lg border border-orange-200 tabular-nums whitespace-nowrap shrink-0">
                {answeredCount}/{requiredQuestions.length}{' '}
                {lang === 'fr' ? 'traitées' : 'answered'}
                {remainingCount > 0
                  ? ` · ${remainingCount} ${lang === 'fr' ? 'restante(s)' : 'remaining'}`
                  : lang === 'fr'
                    ? ' · Prêt'
                    : ' · Ready'}
              </div>
            </div>
          )}

          {detail.questions.map((q) => {
            const graded = receipt?.questionResults.find((gr) => gr.questionId === q.id);
            const answered = (answers[q.id] || '').trim().length >= 3;

            return (
              <div
                key={q.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <label htmlFor={`q-${q.id}`} className="text-sm sm:text-base font-bold text-[#0A2351] leading-snug">
                    <span className="text-[#F96A1B] mr-1.5">Q{q.order}.</span>
                    {lang === 'fr' ? q.promptFr : q.promptEn}
                  </label>
                  {graded ? (
                    <span
                      className={`text-sm font-extrabold tabular-nums whitespace-nowrap shrink-0 ${
                        graded.score >= graded.maxPoints * 0.6
                          ? 'text-emerald-700'
                          : graded.score >= graded.maxPoints * 0.4
                            ? 'text-amber-700'
                            : 'text-red-700'
                      }`}
                    >
                      {graded.score}/{graded.maxPoints} pts
                    </span>
                  ) : (
                    <span className={`text-xs font-medium whitespace-nowrap shrink-0 ${answered ? 'text-emerald-700' : 'text-slate-400'}`}>
                      {answered ? (lang === 'fr' ? 'Renseignée' : 'Answered') : lang === 'fr' ? 'Obligatoire' : 'Required'}
                    </span>
                  )}
                </div>

                <textarea
                  id={`q-${q.id}`}
                  value={answers[q.id] || ''}
                  onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                  disabled={Boolean(receipt)}
                  rows={4}
                  placeholder={lang === 'fr' ? q.placeholderFr : q.placeholderEn}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1557B0] disabled:bg-slate-50 disabled:text-slate-700 resize-y leading-relaxed"
                />

                {/* Question Feedback shown strictly AFTER submission */}
                {graded && (
                  <div className="pt-4 border-t border-slate-100 space-y-3 text-sm">
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
                      <p className="text-xs font-bold text-emerald-900 mb-1">
                        {lang === 'fr' ? 'Réponse attendue' : 'Expected answer (FR)'}
                      </p>
                      <p className="text-xs sm:text-sm text-emerald-950 leading-relaxed">{graded.expectedAnswerFr}</p>
                    </div>

                    <div className="bg-[#F8FBFF] border border-blue-100 rounded-xl p-3.5">
                      <p className="text-xs font-bold text-[#0A2351] mb-1">
                        {lang === 'fr' ? 'Explication de la notation' : 'Grading rationale (FR)'}
                      </p>
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{graded.explanationFr}</p>
                    </div>

                    {graded.strengthsFr.length > 0 && (
                      <div className="text-xs text-emerald-800">
                        <span className="font-bold">
                          {lang === 'fr' ? 'Éléments identifiés : ' : 'Correctly identified: '}
                        </span>
                        {graded.strengthsFr.join(' · ')}
                      </div>
                    )}

                    {graded.errorsAndOmissionsFr.length > 0 && (
                      <div className="text-xs text-red-800">
                        <span className="font-bold">
                          {lang === 'fr' ? 'Erreurs / omissions : ' : 'Errors & omissions: '}
                        </span>
                        {graded.errorsAndOmissionsFr.join(' · ')}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {submitError && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Mandatory Submit Button */}
          {!receipt && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="text-xs text-slate-600">
                <p className="font-semibold text-[#0A2351]">
                  {canSubmit
                    ? lang === 'fr'
                      ? 'Toutes les questions sont renseignées. Vous pouvez soumettre votre copie.'
                      : 'All mandatory questions are filled. Ready to submit.'
                    : lang === 'fr'
                      ? `Il reste ${remainingCount} question(s) obligatoire(s) à compléter avant soumission.`
                      : `${remainingCount} mandatory question(s) remaining before submission.`}
                </p>
                <p className="mt-0.5 text-slate-500">
                  {lang === 'fr'
                    ? 'Une confirmation vous sera demandée avant verrouillage définitif.'
                    : 'You will be asked to confirm before your copy is locked.'}
                </p>
              </div>
              <button
                type="button"
                disabled={!canSubmit}
                onClick={() => setShowConfirm(true)}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] disabled:bg-slate-300 disabled:text-slate-500 text-white font-bold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{lang === 'fr' ? 'Notation IA en cours...' : 'Grading copy...'}</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>{lang === 'fr' ? 'Soumettre mes réponses' : 'Submit my answers'}</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Enriched Pedagogical Correction A - G (strictly unlocked AFTER submission) */}
          {receipt && (
            <div className="space-y-5 pt-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
                <h2 className="text-xl font-extrabold text-[#0A2351]">
                  Correction pédagogique enrichie
                </h2>

                <div>
                  <h3 className="text-sm font-bold text-[#F96A1B]">A. Diagnostic retenu</h3>
                  <p className="mt-1.5 text-sm font-semibold text-[#0A2351] leading-relaxed">
                    {receipt.correction.diagnosisRetainedFr}
                  </p>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-[#1557B0]">B. Raisonnement diagnostique</h3>
                  <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                    {receipt.correction.diagnosticReasoningFr}
                  </p>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-[#1557B0]">C. Diagnostics différentiels</h3>
                  <div className="mt-2 space-y-2.5">
                    {receipt.correction.differentialDiagnosesFr.map((dd) => (
                      <div key={dd.name} className="p-3.5 rounded-xl bg-[#F8FBFF] border border-slate-200">
                        <p className="text-sm font-bold text-[#0A2351]">{dd.name}</p>
                        <p className="text-xs sm:text-sm text-slate-600 mt-0.5 leading-relaxed">{dd.distinguishing}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-[#1557B0]">D. Examens complémentaires</h3>
                  <ul className="mt-2 list-disc pl-5 space-y-1.5 text-sm text-slate-700">
                    {receipt.correction.complementaryExamsFr.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-[#1557B0]">E. Prise en charge</h3>
                  <ul className="mt-2 list-disc pl-5 space-y-1.5 text-sm text-slate-700">
                    {receipt.correction.managementFr.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-[#1557B0]">F. Surveillance et évolution</h3>
                  <ul className="mt-2 list-disc pl-5 space-y-1.5 text-sm text-slate-700">
                    {receipt.correction.surveillanceFr.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-[#FFF7ED] border border-orange-200">
                  <h3 className="text-sm font-bold text-[#9A3412]">G. Points clés à retenir</h3>
                  <ul className="mt-2 list-disc pl-5 space-y-1.5 text-sm text-orange-950 font-medium">
                    {receipt.correction.keyTakeawaysFr.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <h3 className="text-xs font-bold text-[#0A2351] mb-2">Références médicales</h3>
                  <ul className="list-disc pl-5 space-y-1 text-xs text-slate-600">
                    {receipt.correction.referencesFr.map((ref) => (
                      <li key={ref}>{ref}</li>
                    ))}
                  </ul>
                  <p className="mt-4 text-xs text-slate-500 italic">
                    {receipt.correction.medicalDisclaimerFr}
                  </p>
                </div>
              </div>

              {/* Unlocked Explanatory Video Section */}
              {receipt.explanatoryVideo && (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center gap-2 text-[#F96A1B] text-xs font-bold">
                    <PlaySquare className="w-4 h-4" />
                    <span>VIDÉO EXPLICATIVE (débloquée après soumission)</span>
                  </div>
                  <h3 className="text-lg font-bold text-[#0A2351]">{receipt.explanatoryVideo.titleFr}</h3>
                  <p className="text-sm text-slate-600">{receipt.explanatoryVideo.descriptionFr}</p>
                  <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-900 border border-slate-200">
                    <iframe
                      src={receipt.explanatoryVideo.embedUrl}
                      title={receipt.explanatoryVideo.titleFr}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      Durée : {receipt.explanatoryVideo.duration} · {receipt.explanatoryVideo.source}
                    </span>
                    <a
                      href={receipt.explanatoryVideo.watchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#1557B0] font-semibold hover:underline"
                    >
                      <span>Ouvrir la recherche associée</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Confirmation Modal */}
      {showConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-extrabold text-[#0A2351]">
              {lang === 'fr' ? 'Confirmer la soumission définitive ?' : 'Confirm final submission?'}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {lang === 'fr'
                ? 'Une fois soumise, votre copie sera verrouillée, évaluée sur 20 par le système pédagogique assisté par IA selon le barème officiel, et vous accéderez immédiatement à la correction détaillée et au PDF.'
                : 'Once submitted, your answers will be locked, graded out of 20 against the official rubric, and you will immediately unlock the full correction and PDF download.'}
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirm(false)}
                className="px-4 py-2.5 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {lang === 'fr' ? 'Relire mes réponses' : 'Review answers'}
              </button>
              <button
                type="button"
                onClick={handleConfirmedSubmit}
                className="px-5 py-2.5 rounded-lg bg-[#F96A1B] hover:bg-[#E0580E] text-white text-sm font-bold cursor-pointer"
              >
                {lang === 'fr' ? 'Confirmer et noter' : 'Confirm & grade'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
