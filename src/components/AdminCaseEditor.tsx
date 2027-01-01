import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { generateAiCorrection11Api, generateAiFullCaseProposalApi } from '../lib/api.ts';
import {
  ACADEMIC_YEAR_LABELS,
  AcademicYear,
  AdminCasePayload,
  AdminCaseQuestion,
  Correction11Sections,
  CorrectionStatus,
  DifficultyLevel,
  LabResultRow,
  Specialty,
  VitalSign,
} from '../types.ts';

interface AdminCaseEditorProps {
  initialCase: AdminCasePayload | null;
  specialties: Specialty[];
  getIdToken: () => Promise<string | null>;
  onSave: (payload: AdminCasePayload) => Promise<void>;
  onCancel: () => void;
}

const DEFAULT_DISCLAIMER =
  'Ce cas clinique est un scénario pédagogique fictif et anonymisé destiné exclusivement à la formation médicale. Il ne remplace en aucun cas une évaluation médicale réelle ni les protocoles hospitaliers locaux actualisés.';

function createEmptyCase(specialties: Specialty[]): AdminCasePayload {
  const firstSp = specialties.find((s) => s.parts.some((p) => p.chapters.length > 0)) || specialties[0];
  const firstCh = firstSp?.parts.flatMap((p) => p.chapters)[0];
  const suffix = String(Date.now()).slice(-4);
  const code = `CUSTOM-${suffix}`;
  return {
    id: code,
    code,
    specialtyId: firstSp?.id || 'anesthesie-reanimation',
    specialtyNameFr: firstSp?.nameFr || 'Anesthésie-Réanimation',
    specialtyNameEn: firstSp?.nameEn || 'Anesthesiology & Critical Care',
    chapterId: firstCh?.id || 'ar-choc',
    chapterNameFr: firstCh?.nameFr || 'États de choc et choc septique',
    chapterNameEn: firstCh?.nameEn || 'Shock states and septic shock',
    difficulty: 'intermediaire',
    isMultidisciplinary: false,
    titleFr: '',
    titleEn: '',
    estimatedMinutes: 20,
    published: false,
    correctionStatus: 'draft',
    rubricVersion: 1,
    isCustom: true,
    mediaUrl: '',
    correctionVideoId: '',
    academicYear: 5,
    patientIdentityFr: '',
    chiefComplaintFr: '',
    historyFr: '',
    patientProfileFr: '',
    observationFr: '',
    antecedentsFr: [],
    functionalSignsFr: [],
    clinicalExamFr: [],
    vitals: [
      { labelFr: 'PA', labelEn: 'BP', value: '', unit: 'mmHg', flag: 'normal' },
      { labelFr: 'FC', labelEn: 'HR', value: '', unit: 'bpm', flag: 'normal' },
      { labelFr: 'T°', labelEn: 'Temp', value: '', unit: '°C', flag: 'normal' },
      { labelFr: 'SpO2', labelEn: 'SpO2', value: '', unit: '%', flag: 'normal' },
    ],
    labsAvailable: [],
    imagingSummaryFr: [],
    questions: [
      { id: 'q1', order: 1, promptFr: '', required: true, maxPoints: 5, expectedAnswerFr: '', rubricKeywordsFr: [], rubricCriteriaFr: '' },
      { id: 'q2', order: 2, promptFr: '', required: true, maxPoints: 5, expectedAnswerFr: '', rubricKeywordsFr: [], rubricCriteriaFr: '' },
      { id: 'q3', order: 3, promptFr: '', required: true, maxPoints: 5, expectedAnswerFr: '', rubricKeywordsFr: [], rubricCriteriaFr: '' },
      { id: 'q4', order: 4, promptFr: '', required: true, maxPoints: 5, expectedAnswerFr: '', rubricKeywordsFr: [], rubricCriteriaFr: '' },
    ],
    correction: {
      diagnosisRetainedFr: '',
      diagnosticReasoningFr: '',
      differentialDiagnosesFr: [],
      complementaryExamsFr: [],
      managementFr: [],
      surveillanceFr: [],
      keyTakeawaysFr: [],
      referencesFr: [],
      medicalDisclaimerFr: DEFAULT_DISCLAIMER,
    },
  };
}

function splitLines(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
}

export function AdminCaseEditor({
  initialCase,
  specialties,
  getIdToken,
  onSave,
  onCancel,
}: AdminCaseEditorProps) {
  const [form, setForm] = useState<AdminCasePayload>(() =>
    initialCase ? JSON.parse(JSON.stringify(initialCase)) : createEmptyCase(specialties),
  );
  const [antecedentsText, setAntecedentsText] = useState(() => (initialCase?.antecedentsFr || []).join('\n'));
  const [signsText, setSignsText] = useState(() => (initialCase?.functionalSignsFr || []).join('\n'));
  const [examText, setExamText] = useState(() => (initialCase?.clinicalExamFr || []).join('\n'));
  const [imagingText, setImagingText] = useState(() => (initialCase?.imagingSummaryFr || []).join('\n'));
  const [examsCorrText, setExamsCorrText] = useState(() => (initialCase?.correction.complementaryExamsFr || []).join('\n'));
  const [mgmtText, setMgmtText] = useState(() => (initialCase?.correction.managementFr || []).join('\n'));
  const [survText, setSurvText] = useState(() => (initialCase?.correction.surveillanceFr || []).join('\n'));
  const [takeawaysText, setTakeawaysText] = useState(() => (initialCase?.correction.keyTakeawaysFr || []).join('\n'));
  const [refsText, setRefsText] = useState(() => (initialCase?.correction.referencesFr || []).join('\n'));
  const [diffText, setDiffText] = useState(() =>
    (initialCase?.correction.differentialDiagnosesFr || [])
      .map((d) => `${d.name} :: ${d.distinguishing}`)
      .join('\n'),
  );

  const [labTitle, setLabTitle] = useState(initialCase?.labsAvailable?.[0]?.titleFr || 'Bilan biologique initial');
  const [labRows, setLabRows] = useState<LabResultRow[]>(initialCase?.labsAvailable?.[0]?.rows || []);

  const [aiLoading, setAiLoading] = useState(false);
  const [fullCaseAiLoading, setFullCaseAiLoading] = useState(false);
  const [topicHint, setTopicHint] = useState('');
  const [showFullCaseModal, setShowFullCaseModal] = useState(false);
  const [sections11, setSections11] = useState<Correction11Sections | null>(
    initialCase?.correction.sections11 || null,
  );
  const [aiWarning, setAiWarning] = useState<string | null>(
    initialCase?.correctionStatus === 'ai_draft'
      ? 'Ce cas contient un brouillon de correction généré par IA. Relisez et vérifiez chaque élément avant validation.'
      : null,
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const selectedSpecialty = useMemo(
    () => specialties.find((s) => s.id === form.specialtyId),
    [specialties, form.specialtyId],
  );
  const availableChapters = useMemo(
    () => selectedSpecialty?.parts.flatMap((p) => p.chapters) || [],
    [selectedSpecialty],
  );

  const totalPoints = useMemo(
    () => Math.round(form.questions.reduce((acc, q) => acc + (Number(q.maxPoints) || 0), 0) * 10) / 10,
    [form.questions],
  );
  const pointsValid = Math.abs(totalPoints - 20) <= 0.05;

  const buildCurrentPayload = (override?: { published?: boolean; correctionStatus?: CorrectionStatus }): AdminCasePayload => {
    const cleanDiffs = splitLines(diffText).map((line) => {
      const [name, ...rest] = line.split('::');
      return { name: (name || '').trim(), distinguishing: rest.join('::').trim() || 'À distinguer cliniquement.' };
    });

    const cleanLabs =
      labRows.filter((r) => r.param.trim() && r.value.trim()).length > 0
        ? [
            {
              titleFr: labTitle.trim() || 'Bilan biologique',
              rows: labRows.filter((r) => r.param.trim() && r.value.trim()),
            },
          ]
        : [];

    const nextStatus = override?.correctionStatus ?? form.correctionStatus;
    const nextPublished = nextStatus === 'validated' ? Boolean(override?.published ?? form.published) : false;

    return {
      ...form,
      id: form.id.trim().replace(/[^a-zA-Z0-9_-]/g, '-'),
      code: form.code.trim() || form.id.trim(),
      titleEn: form.titleEn || form.titleFr,
      published: nextPublished,
      correctionStatus: nextStatus,
      antecedentsFr: splitLines(antecedentsText),
      functionalSignsFr: splitLines(signsText),
      clinicalExamFr: splitLines(examText),
      imagingSummaryFr: splitLines(imagingText),
      vitals: form.vitals.filter((v) => v.labelFr.trim() && v.value.trim()),
      labsAvailable: cleanLabs,
      questions: form.questions.map((q, idx) => ({
        ...q,
        id: q.id || `q${idx + 1}`,
        order: idx + 1,
        maxPoints: Number(q.maxPoints) || 0,
      })),
      correction: {
        ...form.correction,
        differentialDiagnosesFr: cleanDiffs,
        complementaryExamsFr: splitLines(examsCorrText),
        managementFr: splitLines(mgmtText),
        surveillanceFr: splitLines(survText),
        keyTakeawaysFr: splitLines(takeawaysText),
        referencesFr: splitLines(refsText),
        medicalDisclaimerFr: form.correction.medicalDisclaimerFr || DEFAULT_DISCLAIMER,
        ...(sections11 ? { sections11 } : {}),
      },
    };
  };

  const handleSpecialtyChange = (spId: string) => {
    const sp = specialties.find((s) => s.id === spId);
    const firstCh = sp?.parts.flatMap((p) => p.chapters)[0];
    setForm((prev) => ({
      ...prev,
      specialtyId: spId,
      specialtyNameFr: sp?.nameFr || spId,
      specialtyNameEn: sp?.nameEn || sp?.nameFr || spId,
      chapterId: firstCh?.id || '',
      chapterNameFr: firstCh?.nameFr || '',
      chapterNameEn: firstCh?.nameEn || firstCh?.nameFr || '',
    }));
  };

  const handleChapterChange = (chId: string) => {
    const ch = availableChapters.find((c) => c.id === chId);
    setForm((prev) => ({
      ...prev,
      chapterId: chId,
      chapterNameFr: ch?.nameFr || chId,
      chapterNameEn: ch?.nameEn || ch?.nameFr || chId,
    }));
  };

  const updateQuestion = (index: number, patch: Partial<AdminCaseQuestion>) => {
    setForm((prev) => ({
      ...prev,
      questions: prev.questions.map((q, idx) => (idx === index ? { ...q, ...patch } : q)),
    }));
  };

  const addQuestion = () => {
    setForm((prev) => {
      const nextNum = prev.questions.length + 1;
      return {
        ...prev,
        questions: [
          ...prev.questions,
          {
            id: `q${nextNum}`,
            order: nextNum,
            promptFr: '',
            required: true,
            maxPoints: 0,
            expectedAnswerFr: '',
            rubricKeywordsFr: [],
            rubricCriteriaFr: '',
          },
        ],
      };
    });
  };

  const removeQuestion = (index: number) => {
    if (form.questions.length <= 1) return;
    setForm((prev) => ({
      ...prev,
      questions: prev.questions.filter((_, idx) => idx !== index).map((q, i) => ({ ...q, order: i + 1 })),
    }));
  };

  const updateVital = (idx: number, patch: Partial<VitalSign>) => {
    setForm((prev) => ({
      ...prev,
      vitals: prev.vitals.map((v, i) => (i === idx ? { ...v, ...patch } : v)),
    }));
  };

  const applyCorrection11ToForm = (c11: Correction11Sections, refs: string[]) => {
    setSections11(c11);
    setForm((prev) => ({
      ...prev,
      correction: {
        ...prev.correction,
        diagnosisRetainedFr: c11.diagnosticPrincipalFr,
        diagnosticReasoningFr: [c11.resumeCliniqueFr, c11.analyseSignesFr, c11.argumentsDiagnostiquesFr.join(' ; ')].filter(Boolean).join('\n\n'),
        sections11: c11,
      },
    }));
    setDiffText(
      c11.diagnosticsDifferentielsFr.map((d) => `${d.name} :: ${d.distinguishing}`).join('\n'),
    );
    setExamsCorrText(c11.examensComplementairesFr.join('\n'));
    setMgmtText([...c11.conduiteATenirFr, ...c11.principesTherapeutiquesFr].join('\n'));
    setSurvText(c11.surveillanceComplicationsFr.join('\n'));
    setTakeawaysText(c11.conclusionPedagogiqueFr);
    setRefsText(refs.join('\n'));
  };

  const handleGenerateAiDraft = async () => {
    setErrorMsg(null);
    if (!form.titleFr.trim() || !form.observationFr.trim() || form.questions.some((q) => !q.promptFr.trim())) {
      setErrorMsg('Renseignez d’abord le titre, l’observation clinique et l’énoncé de toutes vos questions ouvertes avant de solliciter l’IA.');
      return;
    }

    setAiLoading(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session administrateur expirée. Reconnectez-vous.');

      const payload = buildCurrentPayload();
      const labsSummary =
        payload.labsAvailable && payload.labsAvailable[0]
          ? payload.labsAvailable[0].rows.map((r) => `${r.param}: ${r.value} (réf ${r.refRange})`).join('; ')
          : undefined;

      const generated = await generateAiCorrection11Api(token, {
        titleFr: payload.titleFr,
        academicYear: payload.academicYear,
        specialtyNameFr: payload.specialtyNameFr,
        chapterNameFr: payload.chapterNameFr,
        difficulty: payload.difficulty,
        patientIdentityFr: payload.patientIdentityFr,
        chiefComplaintFr: payload.chiefComplaintFr,
        historyFr: payload.historyFr,
        patientProfileFr: payload.patientProfileFr || payload.patientIdentityFr || 'Patient adulte',
        observationFr: payload.observationFr,
        antecedentsFr: payload.antecedentsFr,
        functionalSignsFr: payload.functionalSignsFr,
        clinicalExamFr: payload.clinicalExamFr,
        vitals: payload.vitals.map((v) => ({ labelFr: v.labelFr, value: v.value, unit: v.unit })),
        labsSummary,
        imagingSummaryFr: payload.imagingSummaryFr,
        questions: payload.questions.map((q) => ({
          id: q.id,
          order: q.order,
          promptFr: q.promptFr,
          maxPoints: q.maxPoints > 0 ? q.maxPoints : undefined,
        })),
      });

      const rubricMap = new Map(generated.questionRubrics.map((r) => [r.questionId, r]));
      setForm((prev) => ({
        ...prev,
        correctionStatus: 'ai_draft',
        published: false,
        questions: prev.questions.map((q) => {
          const r = rubricMap.get(q.id);
          if (!r) return q;
          return {
            ...q,
            maxPoints: r.maxPoints,
            expectedAnswerFr: r.expectedAnswerFr,
            rubricKeywordsFr: r.rubricKeywordsFr,
            rubricCriteriaFr: r.rubricCriteriaFr,
          };
        }),
      }));
      applyCorrection11ToForm(generated.correction11, generated.referencesFr || []);
      setAiWarning(generated.aiWarningNoteFr);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la préparation IA.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleProposeFullCase = async () => {
    setErrorMsg(null);
    setFullCaseAiLoading(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session administrateur expirée. Reconnectez-vous.');
      const res = await generateAiFullCaseProposalApi(token, {
        academicYear: form.academicYear || 5,
        specialtyNameFr: form.specialtyNameFr,
        chapterNameFr: form.chapterNameFr || form.specialtyNameFr,
        difficulty: form.difficulty,
        topicHint: topicHint.trim() || undefined,
      });
      const p = res.proposal;
      setForm((prev) => ({
        ...prev,
        titleFr: p.titleFr,
        patientIdentityFr: p.patientIdentityFr,
        patientProfileFr: p.patientProfileFr,
        chiefComplaintFr: p.chiefComplaintFr,
        historyFr: p.historyFr,
        observationFr: p.observationFr,
        vitals: p.vitals.length > 0 ? p.vitals : prev.vitals,
        correctionStatus: 'ai_draft',
        published: false,
        questions: p.questions.map((q, idx) => ({
          id: q.id || `q${idx + 1}`,
          order: q.order || idx + 1,
          promptFr: q.promptFr,
          required: true,
          maxPoints: q.maxPoints,
          expectedAnswerFr: q.expectedAnswerFr,
          rubricKeywordsFr: q.rubricKeywordsFr,
          rubricCriteriaFr: q.rubricCriteriaFr,
        })),
      }));
      setAntecedentsText(p.antecedentsFr.join('\n'));
      setSignsText(p.functionalSignsFr.join('\n'));
      setExamText(p.clinicalExamFr.join('\n'));
      setLabTitle(p.labTitleFr || 'Bilan biologique initial');
      setLabRows(p.labRows || []);
      setImagingText((p.imagingSummaryFr || []).join('\n'));
      applyCorrection11ToForm(p.correction11, p.referencesFr || []);
      setAiWarning(
        'Proposition complète générée par IA (statut : ai_draft). Vérifiez attentivement les valeurs cliniques, biologiques et la correction en 11 rubriques avant publication.',
      );
      setShowFullCaseModal(false);
      setTopicHint('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la proposition complète IA.');
    } finally {
      setFullCaseAiLoading(false);
    }
  };

  const handleSaveAction = async (mode: 'draft' | 'validate' | 'publish') => {
    setErrorMsg(null);
    if (!form.id.trim() || !form.titleFr.trim() || !form.patientProfileFr.trim() || !form.observationFr.trim()) {
      setErrorMsg('Veuillez compléter l’identifiant, le titre, le profil patient et l’observation clinique.');
      return;
    }
    if (!form.chapterId) {
      setErrorMsg('Sélectionnez une spécialité et un chapitre existants.');
      return;
    }
    if (form.mediaUrl && form.mediaUrl.trim() && !form.mediaUrl.trim().startsWith('https://')) {
      setErrorMsg('L’URL d’illustration doit commencer par https://');
      return;
    }
    if (mode === 'validate' || mode === 'publish') {
      if (!pointsValid) {
        setErrorMsg(`Le barème total doit être exactement égal à 20 points (actuellement ${totalPoints}/20).`);
        return;
      }
      if (form.questions.some((q) => q.expectedAnswerFr.trim().length < 5)) {
        setErrorMsg('Chaque question doit comporter une réponse attendue avant validation ou publication.');
        return;
      }
    }

    const nextStatus: CorrectionStatus = mode === 'draft' ? form.correctionStatus === 'validated' ? 'draft' : form.correctionStatus : 'validated';
    const nextPublished = mode === 'publish';

    setSaving(true);
    try {
      const payload = buildCurrentPayload({
        correctionStatus: nextStatus,
        published: nextPublished,
      });
      await onSave(payload);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-[#0A2351] hover:bg-slate-50 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Retour</span>
          </button>
          <div>
            <h2 className="text-lg font-extrabold text-[#0A2351]">
              {initialCase ? `Modifier ${initialCase.code}` : 'Nouveau cas clinique'}
            </h2>
            <p className="text-xs text-slate-500">
              Statut correction :{' '}
              <span
                className={
                  form.correctionStatus === 'validated'
                    ? 'font-bold text-emerald-700'
                    : form.correctionStatus === 'ai_draft'
                      ? 'font-bold text-amber-700'
                      : 'font-bold text-slate-600'
                }
              >
                {form.correctionStatus === 'validated'
                  ? 'Validée'
                  : form.correctionStatus === 'ai_draft'
                    ? 'Brouillon IA (à valider)'
                    : 'Brouillon'}
              </span>{' '}
              · Version barème v{form.rubricVersion}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFullCaseModal(true)}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-xs font-bold text-white cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Proposer un cas complet avec l’IA</span>
          </button>
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-[#0A2351] hover:bg-slate-50 cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            <span>Aperçu</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSaveAction('draft')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#0A2351] cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Enregistrer brouillon</span>
          </button>
          <button
            type="button"
            disabled={saving || !pointsValid}
            onClick={() => handleSaveAction('validate')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1557B0] hover:bg-[#0A2351] disabled:opacity-50 text-xs font-bold text-white cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Valider la correction</span>
          </button>
          <button
            type="button"
            disabled={saving || !pointsValid}
            onClick={() => handleSaveAction('publish')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F96A1B] hover:bg-[#E0580E] disabled:opacity-50 text-xs font-bold text-white cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>Valider & Publier</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">{errorMsg}</div>
      )}

      {aiWarning && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 flex items-start gap-3 text-xs text-amber-900">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Relecture médicale humaine obligatoire (statut : ai_draft)</p>
            <p className="mt-0.5 leading-relaxed">{aiWarning}</p>
          </div>
        </div>
      )}

      {/* Identification & Classification */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <h3 className="text-base font-bold text-[#0A2351]">1. Identification & Programme</h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Identifiant unique</label>
            <input
              type="text"
              value={form.id}
              disabled={Boolean(initialCase)}
              onChange={(e) => setForm((p) => ({ ...p, id: e.target.value.toUpperCase(), code: e.target.value.toUpperCase() }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Spécialité</label>
            <select
              value={form.specialtyId}
              onChange={(e) => handleSpecialtyChange(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {specialties.map((s) => (
                <option key={s.id} value={s.id}>{s.nameFr}</option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Chapitre</label>
            <select
              value={form.chapterId}
              onChange={(e) => handleChapterChange(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {availableChapters.length === 0 ? (
                <option value="">Aucun chapitre disponible</option>
              ) : (
                availableChapters.map((c) => (
                  <option key={c.id} value={c.id}>{c.nameFr}</option>
                ))
              )}
            </select>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Titre du cas clinique</label>
            <input
              type="text"
              value={form.titleFr}
              onChange={(e) => setForm((p) => ({ ...p, titleFr: e.target.value }))}
              placeholder="Ex : Dyspnée aiguë et douleur thoracique pleurale chez une patiente sous contraception"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Année universitaire</label>
            <select
              value={form.academicYear || 5}
              onChange={(e) => setForm((p) => ({ ...p, academicYear: Number(e.target.value) as AcademicYear }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {([4, 5, 6, 7, 8] as AcademicYear[]).map((yr) => (
                <option key={yr} value={yr}>{ACADEMIC_YEAR_LABELS[yr].shortFr}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Difficulté</label>
            <select
              value={form.difficulty}
              onChange={(e) => setForm((p) => ({ ...p, difficulty: e.target.value as DifficultyLevel }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="debutant">Débutant</option>
              <option value="intermediaire">Intermédiaire</option>
              <option value="avance">Avancé</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Durée estimée (min)</label>
            <input
              type="number"
              min={5}
              max={120}
              value={form.estimatedMinutes}
              onChange={(e) => setForm((p) => ({ ...p, estimatedMinutes: Number(e.target.value) || 20 }))}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">URL illustration / média HTTPS (optionnel)</label>
            <input
              type="url"
              value={form.mediaUrl || ''}
              onChange={(e) => setForm((p) => ({ ...p, mediaUrl: e.target.value }))}
              placeholder="https://..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 pt-5 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isMultidisciplinary}
              onChange={(e) => setForm((p) => ({ ...p, isMultidisciplinary: e.target.checked }))}
              className="accent-[#0A2351]"
            />
            <span>Cas transversal / multidisciplinaire</span>
          </label>
        </div>
      </section>

      {/* Clinical Observation & Data */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <h3 className="text-base font-bold text-[#0A2351]">2. Observation clinique & Examen</h3>
        <div className="grid md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Identité / âge / sexe du patient</label>
            <input
              type="text"
              value={form.patientIdentityFr || ''}
              onChange={(e) => setForm((p) => ({ ...p, patientIdentityFr: e.target.value }))}
              placeholder="Ex : Mme K., 48 ans, enseignante"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Motif de consultation</label>
            <input
              type="text"
              value={form.chiefComplaintFr || ''}
              onChange={(e) => setForm((p) => ({ ...p, chiefComplaintFr: e.target.value }))}
              placeholder="Ex : Dyspnée aiguë et douleur basi-thoracique droite"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Profil du patient</label>
          <input
            type="text"
            value={form.patientProfileFr}
            onChange={(e) => setForm((p) => ({ ...p, patientProfileFr: e.target.value }))}
            placeholder="Ex : Femme de 48 ans consultant aux urgences pour..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Histoire de la maladie</label>
          <textarea
            rows={2}
            value={form.historyFr || ''}
            onChange={(e) => setForm((p) => ({ ...p, historyFr: e.target.value }))}
            placeholder="Début, mode évolutif, facteurs déclenchants, traitements déjà pris..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Observation clinique complète</label>
          <textarea
            rows={4}
            value={form.observationFr}
            onChange={(e) => setForm((p) => ({ ...p, observationFr: e.target.value }))}
            placeholder="Histoire de la maladie détaillée, chronologie, contexte..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Antécédents (1 par ligne)</label>
            <textarea rows={3} value={antecedentsText} onChange={(e) => setAntecedentsText(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Signes fonctionnels (1 par ligne)</label>
            <textarea rows={3} value={signsText} onChange={(e) => setSignsText(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Examen clinique (1 par ligne)</label>
            <textarea rows={3} value={examText} onChange={(e) => setExamText(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg" />
          </div>
        </div>

        {/* Vitals */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-600">Constantes vitales</label>
            <button
              type="button"
              onClick={() => setForm((p) => ({ ...p, vitals: [...p.vitals, { labelFr: '', labelEn: '', value: '', unit: '', flag: 'normal' }] }))}
              className="text-xs font-semibold text-[#1557B0] hover:underline cursor-pointer"
            >
              + Ajouter une constante
            </button>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {form.vitals.map((v, idx) => (
              <div key={idx} className="flex items-center gap-1 bg-slate-50 p-2 rounded-lg border border-slate-200">
                <input value={v.labelFr} onChange={(e) => updateVital(idx, { labelFr: e.target.value, labelEn: e.target.value })} placeholder="PA" className="w-14 px-2 py-1 text-xs border border-slate-200 rounded bg-white" />
                <input value={v.value} onChange={(e) => updateVital(idx, { value: e.target.value })} placeholder="120/80" className="flex-1 min-w-0 px-2 py-1 text-xs border border-slate-200 rounded bg-white" />
                <input value={v.unit || ''} onChange={(e) => updateVital(idx, { unit: e.target.value })} placeholder="mmHg" className="w-14 px-1.5 py-1 text-xs border border-slate-200 rounded bg-white" />
                <button type="button" onClick={() => setForm((p) => ({ ...p, vitals: p.vitals.filter((_, i) => i !== idx) }))} className="text-slate-400 hover:text-red-600 cursor-pointer" aria-label="Retirer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Labs */}
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={labTitle}
              onChange={(e) => setLabTitle(e.target.value)}
              placeholder="Titre du bilan biologique"
              className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg"
            />
            <button
              type="button"
              onClick={() => setLabRows((p) => [...p, { param: '', value: '', refRange: '', flag: 'normal' }])}
              className="text-xs font-semibold text-[#1557B0] hover:underline cursor-pointer"
            >
              + Ajouter une ligne biologique
            </button>
          </div>
          {labRows.map((row, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2 items-center">
              <input value={row.param} onChange={(e) => setLabRows((p) => p.map((r, i) => (i === idx ? { ...r, param: e.target.value } : r)))} placeholder="Paramètre" className="col-span-4 px-2.5 py-1.5 text-xs border border-slate-200 rounded" />
              <input value={row.value} onChange={(e) => setLabRows((p) => p.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r)))} placeholder="Valeur" className="col-span-3 px-2.5 py-1.5 text-xs border border-slate-200 rounded" />
              <input value={row.refRange} onChange={(e) => setLabRows((p) => p.map((r, i) => (i === idx ? { ...r, refRange: e.target.value } : r)))} placeholder="Référence" className="col-span-2 px-2.5 py-1.5 text-xs border border-slate-200 rounded" />
              <select value={row.flag || 'normal'} onChange={(e) => setLabRows((p) => p.map((r, i) => (i === idx ? { ...r, flag: e.target.value as LabResultRow['flag'] } : r)))} className="col-span-2 px-1.5 py-1.5 text-xs border border-slate-200 rounded bg-white">
                <option value="normal">Normal</option>
                <option value="high">Élevé</option>
                <option value="low">Bas</option>
                <option value="warning">Alerte</option>
                <option value="critical">Critique</option>
              </select>
              <button type="button" onClick={() => setLabRows((p) => p.filter((_, i) => i !== idx))} className="col-span-1 text-red-500 flex justify-center cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          ))}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Imagerie disponible (1 ligne par examen, optionnel)</label>
          <textarea rows={2} value={imagingText} onChange={(e) => setImagingText(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg" />
        </div>
      </section>

      {/* Open-ended Questions & Mode A / Mode B */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#0A2351]">3. Questions ouvertes & Barème (/20)</h3>
            <p className={`text-xs font-bold mt-0.5 ${pointsValid ? 'text-emerald-700' : 'text-red-600'}`}>
              Total actuel : {totalPoints} / 20 points {pointsValid ? '✓' : '(doit être exactement 20)'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={aiLoading}
              onClick={handleGenerateAiDraft}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0A2351] hover:bg-[#1557B0] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
            >
              {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#F96A1B]" />}
              <span>{aiLoading ? 'Génération IA (11 rubriques)...' : 'Générer la correction (11 rubriques) avec l’IA'}</span>
            </button>
            <button
              type="button"
              onClick={addQuestion}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-[#0A2351] hover:bg-slate-50 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Ajouter question</span>
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {form.questions.map((q, idx) => (
            <div key={q.id} className="p-4 rounded-xl border border-slate-200 bg-[#F8FBFF] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#0A2351]">Question {idx + 1}</span>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-600">Points :</label>
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    max={20}
                    value={q.maxPoints}
                    onChange={(e) => updateQuestion(idx, { maxPoints: Number(e.target.value) })}
                    className="w-20 px-2 py-1 text-xs font-bold border border-slate-200 rounded bg-white text-center"
                  />
                  {form.questions.length > 1 && (
                    <button type="button" onClick={() => removeQuestion(idx)} className="p-1 text-red-500 hover:bg-red-50 rounded cursor-pointer" aria-label="Supprimer question">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              <textarea
                rows={2}
                value={q.promptFr}
                onChange={(e) => updateQuestion(idx, { promptFr: e.target.value })}
                placeholder="Énoncé de la question ouverte (aucun QCM)"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              />
              <textarea
                rows={2}
                value={q.expectedAnswerFr}
                onChange={(e) => updateQuestion(idx, { expectedAnswerFr: e.target.value })}
                placeholder="Mode A : Réponse attendue (ou cliquez sur 'Préparer la correction avec l’IA' en Mode B)"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              />
              <div className="grid sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={q.rubricCriteriaFr}
                  onChange={(e) => updateQuestion(idx, { rubricCriteriaFr: e.target.value })}
                  placeholder="Critères de notation détaillés..."
                  className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                />
                <input
                  type="text"
                  value={q.rubricKeywordsFr.join(', ')}
                  onChange={(e) =>
                    updateQuestion(idx, {
                      rubricKeywordsFr: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                    })
                  }
                  placeholder="Concepts / mots-clés équivalents (séparés par virgule)"
                  className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Pedagogical Correction */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <h3 className="text-base font-bold text-[#0A2351]">4. Correction pédagogique complète (A–G)</h3>
        <div className="grid md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">A. Diagnostic retenu</label>
            <input type="text" value={form.correction.diagnosisRetainedFr} onChange={(e) => setForm((p) => ({ ...p, correction: { ...p.correction, diagnosisRetainedFr: e.target.value } }))} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">B. Raisonnement diagnostique</label>
            <textarea rows={3} value={form.correction.diagnosticReasoningFr} onChange={(e) => setForm((p) => ({ ...p, correction: { ...p.correction, diagnosticReasoningFr: e.target.value } }))} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">C. Diagnostics différentiels (Nom :: distinction)</label>
            <textarea rows={3} value={diffText} onChange={(e) => setDiffText(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">D. Examens complémentaires (1 par ligne)</label>
            <textarea rows={3} value={examsCorrText} onChange={(e) => setExamsCorrText(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">E. Prise en charge thérapeutique (1 par ligne)</label>
            <textarea rows={3} value={mgmtText} onChange={(e) => setMgmtText(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">F. Surveillance (1 par ligne)</label>
            <textarea rows={3} value={survText} onChange={(e) => setSurvText(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">G. Points essentiels à retenir (1 par ligne)</label>
            <textarea rows={3} value={takeawaysText} onChange={(e) => setTakeawaysText(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Références médicales vérifiables (1 par ligne)</label>
            <textarea rows={3} value={refsText} onChange={(e) => setRefsText(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg" />
          </div>
        </div>
      </section>

      {/* Structured 11-section AI correction panel (editable, never auto-published) */}
      {sections11 && (
        <section className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#0A2351]">5. Correction universitaire en 11 rubriques</h3>
              <p className="text-xs text-emerald-800">
                Générée à partir de vos données cliniques · modifiable librement avant validation humaine.
              </p>
            </div>
          </div>
          <div className="grid md:grid-cols-2 gap-3 text-xs">
            <div className="md:col-span-2">
              <label className="block font-bold text-[#0A2351] mb-1">1. Résumé clinique</label>
              <textarea
                rows={2}
                value={sections11.resumeCliniqueFr}
                onChange={(e) => setSections11((s) => (s ? { ...s, resumeCliniqueFr: e.target.value } : s))}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-bold text-[#0A2351] mb-1">2. Analyse des signes cliniques et paracliniques</label>
              <textarea
                rows={2}
                value={sections11.analyseSignesFr}
                onChange={(e) => setSections11((s) => (s ? { ...s, analyseSignesFr: e.target.value } : s))}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-bold text-[#0A2351] mb-1">3. Diagnostic principal</label>
              <input
                type="text"
                value={sections11.diagnosticPrincipalFr}
                onChange={(e) => setSections11((s) => (s ? { ...s, diagnosticPrincipalFr: e.target.value } : s))}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-bold text-[#0A2351] mb-1">4. Arguments diagnostiques (1/ligne)</label>
              <textarea
                rows={3}
                value={sections11.argumentsDiagnostiquesFr.join('\n')}
                onChange={(e) => setSections11((s) => (s ? { ...s, argumentsDiagnostiquesFr: splitLines(e.target.value) } : s))}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-bold text-[#0A2351] mb-1">7. Interprétation des résultats</label>
              <textarea
                rows={3}
                value={sections11.interpretationResultatsFr}
                onChange={(e) => setSections11((s) => (s ? { ...s, interpretationResultatsFr: e.target.value } : s))}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-bold text-[#0A2351] mb-1">8. Conduite à tenir (1/ligne)</label>
              <textarea
                rows={3}
                value={sections11.conduiteATenirFr.join('\n')}
                onChange={(e) => setSections11((s) => (s ? { ...s, conduiteATenirFr: splitLines(e.target.value) } : s))}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-bold text-[#0A2351] mb-1">9. Principes thérapeutiques (1/ligne)</label>
              <textarea
                rows={3}
                value={sections11.principesTherapeutiquesFr.join('\n')}
                onChange={(e) => setSections11((s) => (s ? { ...s, principesTherapeutiquesFr: splitLines(e.target.value) } : s))}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-bold text-[#0A2351] mb-1">10. Surveillance & complications (1/ligne)</label>
              <textarea
                rows={2}
                value={sections11.surveillanceComplicationsFr.join('\n')}
                onChange={(e) => setSections11((s) => (s ? { ...s, surveillanceComplicationsFr: splitLines(e.target.value) } : s))}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-bold text-[#0A2351] mb-1">11. Conclusion pédagogique</label>
              <textarea
                rows={2}
                value={sections11.conclusionPedagogiqueFr}
                onChange={(e) => setSections11((s) => (s ? { ...s, conclusionPedagogiqueFr: e.target.value } : s))}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
              />
            </div>
          </div>
        </section>
      )}

      {/* Full Case AI Proposal Modal */}
      {showFullCaseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-[#0A2351]">Proposer un cas complet avec l’IA</h3>
              <button type="button" onClick={() => setShowFullCaseModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              L’IA rédigera une proposition complète en statut <strong>brouillon IA (ai_draft)</strong> pour{' '}
              <strong>{ACADEMIC_YEAR_LABELS[form.academicYear || 5].shortFr}</strong> ·{' '}
              <strong>{form.specialtyNameFr}</strong> · {form.chapterNameFr || 'chapitre actif'}.
              Rien ne sera publié sans votre validation humaine.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Thème ou orientation souhaitée (optionnel)</label>
              <input
                type="text"
                value={topicHint}
                onChange={(e) => setTopicHint(e.target.value)}
                placeholder="Ex : Choc septique à point de départ urinaire chez un diabétique"
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowFullCaseModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={fullCaseAiLoading}
                onClick={handleProposeFullCase}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
              >
                {fullCaseAiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{fullCaseAiLoading ? 'Génération en cours...' : 'Générer le brouillon complet'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-extrabold text-[#0A2351]">Aperçu étudiant : {form.titleFr || '(Sans titre)'}</h3>
              <button type="button" onClick={() => setPreviewOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <p className="text-xs font-semibold text-[#1557B0]">
              {ACADEMIC_YEAR_LABELS[form.academicYear || 5].shortFr} · {form.specialtyNameFr} · {form.chapterNameFr} · {form.difficulty}
            </p>
            <div className="p-4 rounded-xl bg-[#F4F8FD] text-sm text-slate-800 space-y-2">
              {form.patientIdentityFr && <p className="font-bold">{form.patientIdentityFr}</p>}
              {form.chiefComplaintFr && <p className="text-xs font-semibold text-[#1557B0]">Motif : {form.chiefComplaintFr}</p>}
              <p className="font-semibold">{form.patientProfileFr}</p>
              {form.historyFr && <p className="whitespace-pre-line text-xs text-slate-700">{form.historyFr}</p>}
              <p className="whitespace-pre-line">{form.observationFr}</p>
            </div>
            {labRows.some((r) => r.param.trim()) && (
              <div className="text-xs border border-slate-200 rounded-xl overflow-hidden">
                <p className="font-bold px-3 py-2 bg-slate-50">{labTitle}</p>
                {labRows.filter((r) => r.param.trim()).map((r, i) => (
                  <div key={i} className="grid grid-cols-3 px-3 py-1.5 border-t border-slate-100">
                    <span>{r.param}</span>
                    <span className="font-bold">{r.value}</span>
                    <span className="text-slate-500">{r.refRange}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="space-y-2">
              <h4 className="text-sm font-bold text-[#0A2351]">Questions ouvertes (sans barème visible côté étudiant)</h4>
              {form.questions.map((q, i) => (
                <div key={q.id} className="p-3 border border-slate-200 rounded-lg text-sm">
                  <span className="font-bold text-[#F96A1B]">Q{i + 1}.</span> {q.promptFr}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
