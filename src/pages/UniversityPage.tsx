import { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Edit3,
  FileText,
  GraduationCap,
  Loader2,
  Plus,
  Sparkles,
  Stethoscope,
  Trash2,
  Video,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { generateUniversityCasesApi } from '../lib/api.ts';
import { db } from '../lib/firebase.ts';
import {
  ACADEMIC_YEAR_LABELS,
  AcademicYear,
  Correction11Sections,
  UniversityCase,
  UniversitySubject,
} from '../types.ts';

type WorkspaceTab = 'chapters' | 'courses' | 'pdfs' | 'videos' | 'cases' | 'exams' | 'progress';

const YEARS: AcademicYear[] = [4, 5, 6, 7, 8];

function computeProgress(subj: UniversitySubject): number {
  const total = subj.chapters.length + subj.courses.length;
  if (total === 0) return 0;
  const done =
    subj.chapters.filter((c) => c.completed).length +
    subj.courses.filter((c) => c.completed).length;
  return Math.round((done / total) * 100);
}

function Correction11View({ c }: { c: Correction11Sections }) {
  return (
    <div className="space-y-3 text-xs text-slate-700 leading-relaxed pt-3 border-t border-slate-200">
      <div>
        <p className="font-extrabold text-[#0A2351]">1. Résumé du tableau clinique</p>
        <p className="mt-0.5">{c.resumeCliniqueFr}</p>
      </div>
      <div>
        <p className="font-extrabold text-[#0A2351]">2. Analyse des signes importants</p>
        <p className="mt-0.5">{c.analyseSignesFr}</p>
      </div>
      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
        <p className="font-extrabold text-emerald-900">3. Diagnostic principal</p>
        <p className="mt-0.5 font-semibold text-emerald-800">{c.diagnosticPrincipalFr}</p>
      </div>
      <div>
        <p className="font-extrabold text-[#0A2351]">4. Arguments diagnostiques</p>
        <ul className="list-disc pl-5 mt-0.5 space-y-0.5">
          {c.argumentsDiagnostiquesFr.map((x, i) => <li key={i}>{x}</li>)}
        </ul>
      </div>
      <div>
        <p className="font-extrabold text-[#0A2351]">5. Diagnostics différentiels</p>
        <ul className="list-disc pl-5 mt-0.5 space-y-0.5">
          {c.diagnosticsDifferentielsFr.map((d, i) => (
            <li key={i}><strong>{d.name} :</strong> {d.distinguishing}</li>
          ))}
        </ul>
      </div>
      <div>
        <p className="font-extrabold text-[#0A2351]">6. Examens complémentaires à demander</p>
        <ul className="list-disc pl-5 mt-0.5 space-y-0.5">
          {c.examensComplementairesFr.map((x, i) => <li key={i}>{x}</li>)}
        </ul>
      </div>
      <div>
        <p className="font-extrabold text-[#0A2351]">7. Interprétation des résultats</p>
        <p className="mt-0.5">{c.interpretationResultatsFr}</p>
      </div>
      <div>
        <p className="font-extrabold text-[#0A2351]">8. Conduite à tenir</p>
        <ul className="list-disc pl-5 mt-0.5 space-y-0.5">
          {c.conduiteATenirFr.map((x, i) => <li key={i}>{x}</li>)}
        </ul>
      </div>
      <div>
        <p className="font-extrabold text-[#0A2351]">9. Principes thérapeutiques</p>
        <ul className="list-disc pl-5 mt-0.5 space-y-0.5">
          {c.principesTherapeutiquesFr.map((x, i) => <li key={i}>{x}</li>)}
        </ul>
      </div>
      <div>
        <p className="font-extrabold text-[#0A2351]">10. Surveillance et complications</p>
        <ul className="list-disc pl-5 mt-0.5 space-y-0.5">
          {c.surveillanceComplicationsFr.map((x, i) => <li key={i}>{x}</li>)}
        </ul>
      </div>
      <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
        <p className="font-extrabold text-[#0A2351]">11. Conclusion pédagogique</p>
        <p className="mt-0.5">{c.conclusionPedagogiqueFr}</p>
      </div>
    </div>
  );
}

export function UniversityPage() {
  const { user, getIdToken, navigate, showToast } = useApp();

  const [activeYear, setActiveYear] = useState<AcademicYear>(4);
  const [subjects, setSubjects] = useState<UniversitySubject[]>([]);
  const [uniCases, setUniCases] = useState<UniversityCase[]>([]);
  const [loading, setLoading] = useState(false);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [wsTab, setWsTab] = useState<WorkspaceTab>('cases');
  const [expandedCaseId, setExpandedCaseId] = useState<string | null>(null);
  const [revealedCaseIds, setRevealedCaseIds] = useState<Record<string, boolean>>({});

  // Add/Edit subject modal/form
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [subjName, setSubjName] = useState('');
  const [subjDesc, setSubjDesc] = useState('');
  const [savingSubj, setSavingSubj] = useState(false);
  const [generatingCases, setGeneratingCases] = useState(false);

  // Simple workspace item inputs
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemExtra, setNewItemExtra] = useState('');

  const loadPersonalData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [sSnap, cSnap] = await Promise.all([
        getDocs(query(collection(db, 'universitySubjects'), where('userId', '==', user.uid))),
        getDocs(query(collection(db, 'universityCases'), where('userId', '==', user.uid))),
      ]);
      const loadedSubj = sSnap.docs
        .map((d) => d.data() as UniversitySubject)
        .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
      const loadedCases = cSnap.docs
        .map((d) => d.data() as UniversityCase)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      setSubjects(loadedSubj);
      setUniCases(loadedCases);
    } catch (err) {
      console.error('University load error:', err);
      showToast('error', 'Chargement impossible', 'Impossible d’accéder à votre espace Mon Université.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPersonalData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  const yearSubjects = useMemo(
    () => subjects.filter((s) => s.yearLevel === activeYear),
    [subjects, activeYear],
  );
  const activeSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) || null,
    [subjects, selectedSubjectId],
  );
  const subjectCases = useMemo(
    () => (activeSubject ? uniCases.filter((c) => c.subjectId === activeSubject.id) : []),
    [uniCases, activeSubject],
  );

  const persistSubject = async (next: UniversitySubject) => {
    const recalculated = {
      ...next,
      progressPercent: computeProgress(next),
      updatedAt: new Date().toISOString(),
    };
    await setDoc(doc(db, 'universitySubjects', recalculated.id), recalculated);
    setSubjects((prev) =>
      prev.some((s) => s.id === recalculated.id)
        ? prev.map((s) => (s.id === recalculated.id ? recalculated : s))
        : [...prev, recalculated],
    );
    return recalculated;
  };

  const generateCasesForSubject = async (subject: UniversitySubject, count = 2) => {
    setGeneratingCases(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expirée.');
      const existingTitles = uniCases
        .filter((c) => c.subjectId === subject.id)
        .map((c) => c.titleFr);

      const generated = await generateUniversityCasesApi(token, {
        yearLevel: subject.yearLevel,
        subjectName: subject.name,
        description: subject.description,
        existingTitles,
        count,
      });

      const createdCases: UniversityCase[] = [];
      for (const gc of generated.cases) {
        const caseId = `ucase_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const record: UniversityCase = {
          id: caseId,
          userId: user!.uid,
          subjectId: subject.id,
          subjectName: subject.name,
          yearLevel: subject.yearLevel,
          theme: gc.theme,
          titleFr: gc.titleFr,
          difficulty: gc.difficulty,
          patientProfileFr: gc.patientProfileFr,
          observationFr: gc.observationFr,
          antecedentsFr: gc.antecedentsFr,
          functionalSignsFr: gc.functionalSignsFr,
          clinicalExamFr: gc.clinicalExamFr,
          vitals: gc.vitals,
          labsAvailable: gc.labsAvailable,
          imagingSummaryFr: gc.imagingSummaryFr,
          questions: gc.questions,
          correction11: gc.correction11,
          createdAt: new Date().toISOString(),
        };
        await setDoc(doc(db, 'universityCases', caseId), record);
        createdCases.push(record);
      }

      if (generated.themes.length > 0 && subject.aiThemes.length === 0) {
        await persistSubject({ ...subject, aiThemes: generated.themes });
      }
      setUniCases((prev) => [...createdCases, ...prev]);
      showToast(
        'success',
        `${createdCases.length} cas clinique(s) généré(s)`,
        `Intégrés automatiquement dans ${subject.name}.`,
      );
    } catch (err) {
      showToast(
        'error',
        'Génération IA impossible',
        err instanceof Error ? err.message : 'Vérifiez votre connexion et réessayez.',
      );
    } finally {
      setGeneratingCases(false);
    }
  };

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !subjName.trim() || savingSubj) return;
    setSavingSubj(true);
    try {
      const now = new Date().toISOString();
      if (editingSubjectId) {
        const existing = subjects.find((s) => s.id === editingSubjectId);
        if (!existing) return;
        await persistSubject({
          ...existing,
          name: subjName.trim(),
          description: subjDesc.trim(),
        });
        showToast('success', 'Matière modifiée', subjName.trim());
      } else {
        const id = `usubj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const created: UniversitySubject = {
          id,
          userId: user.uid,
          yearLevel: activeYear,
          name: subjName.trim(),
          description: subjDesc.trim(),
          chapters: [],
          courses: [],
          pdfs: [],
          videos: [],
          exams: [],
          progressPercent: 0,
          aiThemes: [],
          createdAt: now,
          updatedAt: now,
        };
        await persistSubject(created);
        setSelectedSubjectId(created.id);
        setWsTab('cases');
        showToast('success', 'Matière ajoutée', 'Génération automatique des cas cliniques...');
        // Auto-generate clinical cases immediately after adding subject!
        void generateCasesForSubject(created, 2);
      }
      setShowAddForm(false);
      setEditingSubjectId(null);
      setSubjName('');
      setSubjDesc('');
    } catch (err) {
      showToast('error', 'Erreur d’enregistrement', err instanceof Error ? err.message : 'Erreur Firestore.');
    } finally {
      setSavingSubj(false);
    }
  };

  const handleDeleteSubject = async (subj: UniversitySubject) => {
    try {
      await deleteDoc(doc(db, 'universitySubjects', subj.id));
      const relatedCases = uniCases.filter((c) => c.subjectId === subj.id);
      await Promise.all(relatedCases.map((c) => deleteDoc(doc(db, 'universityCases', c.id))));
      setSubjects((prev) => prev.filter((s) => s.id !== subj.id));
      setUniCases((prev) => prev.filter((c) => c.subjectId !== subj.id));
      if (selectedSubjectId === subj.id) setSelectedSubjectId(null);
      showToast('info', 'Matière supprimée', subj.name);
    } catch {
      showToast('error', 'Suppression impossible', 'Réessayez dans quelques instants.');
    }
  };

  const addWorkspaceItem = async (kind: 'chapters' | 'courses' | 'pdfs' | 'videos' | 'exams') => {
    if (!activeSubject || !newItemTitle.trim()) return;
    const itemId = `${kind}_${Date.now()}`;
    const next: UniversitySubject = { ...activeSubject };
    if (kind === 'chapters') {
      next.chapters = [...next.chapters, { id: itemId, title: newItemTitle.trim(), completed: false }];
    } else if (kind === 'courses') {
      next.courses = [
        ...next.courses,
        { id: itemId, title: newItemTitle.trim(), summary: newItemExtra.trim(), completed: false },
      ];
    } else if (kind === 'pdfs') {
      next.pdfs = [
        ...next.pdfs,
        { id: itemId, title: newItemTitle.trim(), url: newItemExtra.trim() || '' },
      ];
    } else if (kind === 'videos') {
      next.videos = [
        ...next.videos,
        { id: itemId, title: newItemTitle.trim(), url: newItemExtra.trim() || '' },
      ];
    } else if (kind === 'exams') {
      const score = newItemExtra.trim() ? Number(newItemExtra.replace(',', '.')) : null;
      next.exams = [
        ...next.exams,
        { id: itemId, title: newItemTitle.trim(), scoreOn20: Number.isFinite(score) ? score : null },
      ];
    }
    await persistSubject(next);
    setNewItemTitle('');
    setNewItemExtra('');
  };

  // Unused import guard for addDoc if linted
  void addDoc;

  if (!user) {
    return (
      <div className="max-w-[760px] mx-auto px-4 sm:px-6 py-12">
        <div className="surface-glass-strong border border-slate-200/80 rounded-3xl p-8 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-[#0A2351] text-white flex items-center justify-center mx-auto">
            <GraduationCap className="w-8 h-8 text-[#F96A1B]" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A2351]">Mon Université (4e → 8e année)</h1>
          <p className="text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
            Organisez votre parcours personnel de la 4e à la 8e année de médecine : vos matières, cours, chapitres, PDF, vidéos, examens et cas cliniques générés par IA sont strictement privés.
          </p>
          <button
            type="button"
            onClick={() => navigate('account')}
            className="min-h-[46px] px-6 py-3 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] text-white text-sm font-bold cursor-pointer"
          >
            Se connecter pour ouvrir mon espace
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-[#F96A1B]">
            Espace personnel privé · 4e à 8e année
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A2351] mt-1">
            Mon Université
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Ajoutez librement vos matières universitaires : l’IA identifie automatiquement les thèmes clés et intègre des cas cliniques corrigés adaptés à votre année.
          </p>
        </div>

        {!activeSubject && (
          <button
            type="button"
            onClick={() => {
              setEditingSubjectId(null);
              setSubjName('');
              setSubjDesc('');
              setShowAddForm(true);
            }}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F96A1B] hover:bg-[#E0580E] text-white text-sm font-bold cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Ajouter une matière</span>
          </button>
        )}
      </div>

      {/* Year tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {YEARS.map((yr) => {
          const count = subjects.filter((s) => s.yearLevel === yr).length;
          return (
            <button
              key={yr}
              type="button"
              onClick={() => {
                setActiveYear(yr);
                setSelectedSubjectId(null);
              }}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                activeYear === yr
                  ? 'bg-[#0A2351] text-white border-[#0A2351]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {ACADEMIC_YEAR_LABELS[yr].shortFr}
              {count > 0 && (
                <span className={`ml-1.5 text-[11px] ${activeYear === yr ? 'text-amber-300' : 'text-slate-400'}`}>
                  · {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Add / Edit subject form */}
      {showAddForm && (
        <form
          onSubmit={handleSaveSubject}
          className="surface-glass-strong border border-[#1557B0]/30 rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-base font-extrabold text-[#0A2351]">
            {editingSubjectId
              ? 'Modifier la matière'
              : `Nouvelle matière — ${ACADEMIC_YEAR_LABELS[activeYear].fr}`}
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nom de la matière</label>
              <input
                type="text"
                required
                value={subjName}
                onChange={(e) => setSubjName(e.target.value)}
                placeholder="Ex : Pédiatrie, Gynécologie-Obstétrique, Neurologie..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Objectifs / chapitres clés (optionnel)</label>
              <input
                type="text"
                value={subjDesc}
                onChange={(e) => setSubjDesc(e.target.value)}
                placeholder="Ex : Convulsions fébriles, déshydratation, bronchiolite..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={savingSubj}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A2351] hover:bg-[#1557B0] text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              {savingSubj ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#F96A1B]" />}
              <span>{editingSubjectId ? 'Enregistrer' : 'Créer & générer les cas IA'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setEditingSubjectId(null);
              }}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Annuler
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="py-12 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#1557B0] mx-auto" />
        </div>
      ) : activeSubject ? (
        /* ── Subject Workspace ── */
        <div className="space-y-5">
          <div className="surface-glass-strong border border-slate-200/80 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => setSelectedSubjectId(null)}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-[#0A2351] hover:bg-slate-50 cursor-pointer"
                aria-label="Retour aux matières"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div>
                <p className="text-[11px] font-bold uppercase text-[#1557B0]">
                  {ACADEMIC_YEAR_LABELS[activeSubject.yearLevel].fr}
                </p>
                <h2 className="text-xl font-extrabold text-[#0A2351]">{activeSubject.name}</h2>
                {activeSubject.description && (
                  <p className="text-xs text-slate-600 mt-0.5">{activeSubject.description}</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={generatingCases}
                onClick={() => generateCasesForSubject(activeSubject, 2)}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F5C4D] hover:bg-[#0A473B] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {generatingCases ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-emerald-200" />}
                <span>{generatingCases ? 'Génération en cours...' : 'Compléter avec l’IA (+2 cas)'}</span>
              </button>
            </div>
          </div>

          {activeSubject.aiThemes.length > 0 && (
            <p className="text-xs text-slate-600 px-1">
              <strong className="text-[#0A2351]">Thèmes majeurs identifiés :</strong>{' '}
              {activeSubject.aiThemes.join(' · ')}
            </p>
          )}

          {/* Workspace Tabs */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: 'cases', label: `Cas IA (${subjectCases.length})`, icon: <Stethoscope className="w-3.5 h-3.5" /> },
                { id: 'chapters', label: `Chapitres (${activeSubject.chapters.length})`, icon: <BookOpen className="w-3.5 h-3.5" /> },
                { id: 'courses', label: `Cours (${activeSubject.courses.length})`, icon: <GraduationCap className="w-3.5 h-3.5" /> },
                { id: 'pdfs', label: `PDF (${activeSubject.pdfs.length})`, icon: <FileText className="w-3.5 h-3.5" /> },
                { id: 'videos', label: `Vidéos (${activeSubject.videos.length})`, icon: <Video className="w-3.5 h-3.5" /> },
                { id: 'exams', label: `Examens (${activeSubject.exams.length})`, icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
                { id: 'progress', label: `Progression (${activeSubject.progressPercent}%)`, icon: <Sparkles className="w-3.5 h-3.5" /> },
              ] as { id: WorkspaceTab; label: string; icon: React.ReactNode }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setWsTab(t.id)}
                className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border ${
                  wsTab === t.id
                    ? 'bg-[#1557B0] text-white border-[#1557B0]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {/* Tab contents */}
          {wsTab === 'cases' && (
            <div className="space-y-4">
              {subjectCases.length === 0 ? (
                <div className="surface-glass border border-slate-200 rounded-2xl p-8 text-center space-y-3">
                  <Stethoscope className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-sm text-slate-600">
                    {generatingCases
                      ? 'L’IA prépare vos premiers cas cliniques adaptés à cette matière...'
                      : 'Aucun cas clinique encore enregistré pour cette matière.'}
                  </p>
                  {!generatingCases && (
                    <button
                      type="button"
                      onClick={() => generateCasesForSubject(activeSubject, 2)}
                      className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F5C4D] text-white text-xs font-bold cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Générer mes cas cliniques</span>
                    </button>
                  )}
                </div>
              ) : (
                subjectCases.map((uc) => {
                  const isExpanded = expandedCaseId === uc.id;
                  const revealed = Boolean(revealedCaseIds[uc.id]);
                  return (
                    <div key={uc.id} className="surface-glass-strong border border-slate-200/80 rounded-2xl p-5 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-[#1557B0]">
                            {uc.theme} · {uc.difficulty}
                          </p>
                          <h3 className="text-base font-extrabold text-[#0A2351] mt-0.5">{uc.titleFr}</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setExpandedCaseId(isExpanded ? null : uc.id)}
                          className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs font-bold text-[#0A2351] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <span>{isExpanded ? 'Réduire' : 'Ouvrir'}</span>
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="space-y-4 pt-3 border-t border-slate-100 text-sm text-slate-800">
                          <div className="p-3.5 rounded-xl bg-[#F4F8FD] space-y-1.5">
                            <p className="font-bold text-[#0A2351]">{uc.patientProfileFr}</p>
                            <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-line">{uc.observationFr}</p>
                          </div>

                          {uc.vitals?.length > 0 && (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              {uc.vitals.map((v, vi) => (
                                <div key={vi} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                                  <span className="text-slate-500 block text-[10px] font-semibold">{v.labelFr}</span>
                                  <span className="font-extrabold text-[#0A2351]">{v.value} {v.unit || ''}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {uc.labsAvailable?.map((lab, li) => (
                            <div key={li} className="overflow-x-auto border border-slate-200 rounded-xl">
                              <table className="w-full text-xs">
                                <thead className="bg-slate-50 text-slate-600">
                                  <tr>
                                    <th className="text-left px-3 py-2">{lab.titleFr}</th>
                                    <th className="text-left px-3 py-2">Valeur</th>
                                    <th className="text-left px-3 py-2">Réf.</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {lab.rows.map((r, ri) => (
                                    <tr key={ri}>
                                      <td className="px-3 py-1.5 font-medium">{r.param}</td>
                                      <td className="px-3 py-1.5 font-bold text-[#0A2351]">{r.value}</td>
                                      <td className="px-3 py-1.5 text-slate-500">{r.refRange}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ))}

                          <div className="space-y-2">
                            <p className="text-xs font-extrabold uppercase text-[#F96A1B]">Questions cliniques</p>
                            {uc.questions.map((q, qi) => (
                              <div key={qi} className="p-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm">
                                <strong className="text-[#1557B0]">Q{qi + 1}.</strong> {q}
                              </div>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={() => setRevealedCaseIds((p) => ({ ...p, [uc.id]: !revealed }))}
                            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0A2351] text-white text-xs font-bold cursor-pointer"
                          >
                            {revealed ? 'Masquer la correction en 11 rubriques' : 'Afficher la correction structurée (11 rubriques)'}
                          </button>

                          {revealed && <Correction11View c={uc.correction11} />}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {(wsTab === 'chapters' || wsTab === 'courses' || wsTab === 'pdfs' || wsTab === 'videos' || wsTab === 'exams') && (
            <div className="surface-glass-strong border border-slate-200/80 rounded-2xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newItemTitle}
                  onChange={(e) => setNewItemTitle(e.target.value)}
                  placeholder={
                    wsTab === 'chapters'
                      ? 'Titre du chapitre...'
                      : wsTab === 'courses'
                        ? 'Titre du cours...'
                        : wsTab === 'pdfs'
                          ? 'Nom du document PDF...'
                          : wsTab === 'videos'
                            ? 'Titre de la vidéo...'
                            : 'Intitulé de l’examen...'
                  }
                  className="flex-1 px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white"
                />
                {wsTab !== 'chapters' && (
                  <input
                    type="text"
                    value={newItemExtra}
                    onChange={(e) => setNewItemExtra(e.target.value)}
                    placeholder={
                      wsTab === 'courses'
                        ? 'Résumé bref...'
                        : wsTab === 'exams'
                          ? 'Note /20 (optionnel)'
                          : 'Lien HTTPS (optionnel)'
                    }
                    className="sm:w-56 px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white"
                  />
                )}
                <button
                  type="button"
                  onClick={() => addWorkspaceItem(wsTab)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0A2351] text-white text-xs font-bold cursor-pointer"
                >
                  Ajouter
                </button>
              </div>

              {wsTab === 'chapters' && (
                <div className="divide-y divide-slate-100">
                  {activeSubject.chapters.map((ch) => (
                    <div key={ch.id} className="py-2.5 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          persistSubject({
                            ...activeSubject,
                            chapters: activeSubject.chapters.map((x) =>
                              x.id === ch.id ? { ...x, completed: !x.completed } : x,
                            ),
                          })
                        }
                        className="flex items-center gap-2.5 text-sm text-left cursor-pointer"
                      >
                        {ch.completed ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-300 shrink-0" />
                        )}
                        <span className={ch.completed ? 'line-through text-slate-400' : 'text-[#0A2351] font-semibold'}>
                          {ch.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          persistSubject({
                            ...activeSubject,
                            chapters: activeSubject.chapters.filter((x) => x.id !== ch.id),
                          })
                        }
                        className="text-slate-400 hover:text-red-600 cursor-pointer p-1"
                        aria-label="Supprimer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {activeSubject.chapters.length === 0 && (
                    <p className="text-xs text-slate-500 py-4 text-center">Aucun chapitre ajouté pour l’instant.</p>
                  )}
                </div>
              )}

              {wsTab === 'courses' && (
                <div className="divide-y divide-slate-100">
                  {activeSubject.courses.map((co) => (
                    <div key={co.id} className="py-2.5 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          persistSubject({
                            ...activeSubject,
                            courses: activeSubject.courses.map((x) =>
                              x.id === co.id ? { ...x, completed: !x.completed } : x,
                            ),
                          })
                        }
                        className="flex items-start gap-2.5 text-left cursor-pointer"
                      >
                        {co.completed ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-300 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <p className={`text-sm font-semibold ${co.completed ? 'line-through text-slate-400' : 'text-[#0A2351]'}`}>
                            {co.title}
                          </p>
                          {co.summary && <p className="text-xs text-slate-500">{co.summary}</p>}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          persistSubject({
                            ...activeSubject,
                            courses: activeSubject.courses.filter((x) => x.id !== co.id),
                          })
                        }
                        className="text-slate-400 hover:text-red-600 cursor-pointer p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {activeSubject.courses.length === 0 && (
                    <p className="text-xs text-slate-500 py-4 text-center">Aucun cours ajouté pour l’instant.</p>
                  )}
                </div>
              )}

              {wsTab === 'pdfs' && (
                <div className="divide-y divide-slate-100">
                  {activeSubject.pdfs.map((d) => (
                    <div key={d.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0A2351] truncate">{d.title}</p>
                        {d.url && d.url.startsWith('https://') && (
                          <a href={d.url} target="_blank" rel="noopener noreferrer" className="text-xs text-[#1557B0] hover:underline">
                            Ouvrir le lien PDF
                          </a>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          persistSubject({
                            ...activeSubject,
                            pdfs: activeSubject.pdfs.filter((x) => x.id !== d.id),
                          })
                        }
                        className="text-slate-400 hover:text-red-600 cursor-pointer p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {activeSubject.pdfs.length === 0 && (
                    <p className="text-xs text-slate-500 py-4 text-center">Aucun document PDF référencé.</p>
                  )}
                </div>
              )}

              {wsTab === 'videos' && (
                <div className="divide-y divide-slate-100">
                  {activeSubject.videos.map((v) => (
                    <div key={v.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0A2351] truncate">{v.title}</p>
                        {v.url && v.url.startsWith('https://') && (
                          <a href={v.url} target="_blank" rel="noopener noreferrer" className="text-xs text-[#1557B0] hover:underline">
                            Regarder la vidéo
                          </a>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          persistSubject({
                            ...activeSubject,
                            videos: activeSubject.videos.filter((x) => x.id !== v.id),
                          })
                        }
                        className="text-slate-400 hover:text-red-600 cursor-pointer p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {activeSubject.videos.length === 0 && (
                    <p className="text-xs text-slate-500 py-4 text-center">Aucune vidéo ajoutée.</p>
                  )}
                </div>
              )}

              {wsTab === 'exams' && (
                <div className="divide-y divide-slate-100">
                  {activeSubject.exams.map((ex) => (
                    <div key={ex.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                      <span className="font-semibold text-[#0A2351]">{ex.title}</span>
                      <div className="flex items-center gap-3">
                        {ex.scoreOn20 !== null && ex.scoreOn20 !== undefined && (
                          <span className="font-extrabold text-[#1557B0] tabular-nums">{ex.scoreOn20}/20</span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            persistSubject({
                              ...activeSubject,
                              exams: activeSubject.exams.filter((x) => x.id !== ex.id),
                            })
                          }
                          className="text-slate-400 hover:text-red-600 cursor-pointer p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {activeSubject.exams.length === 0 && (
                    <p className="text-xs text-slate-500 py-4 text-center">Aucun examen personnel enregistré.</p>
                  )}
                </div>
              )}
            </div>
          )}

          {wsTab === 'progress' && (
            <div className="surface-glass-strong border border-slate-200/80 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-[#0A2351]">Suivi de progression — {activeSubject.name}</h3>
                <span className="text-2xl font-extrabold text-[#1557B0] tabular-nums">{activeSubject.progressPercent}%</span>
              </div>
              <div className="h-3 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full bg-[#1557B0] transition-all duration-300"
                  style={{ width: `${activeSubject.progressPercent}%` }}
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block">Chapitres validés</span>
                  <span className="text-lg font-extrabold text-[#0A2351]">
                    {activeSubject.chapters.filter((c) => c.completed).length}/{activeSubject.chapters.length}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block">Cours terminés</span>
                  <span className="text-lg font-extrabold text-[#0A2351]">
                    {activeSubject.courses.filter((c) => c.completed).length}/{activeSubject.courses.length}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block">Cas IA intégrés</span>
                  <span className="text-lg font-extrabold text-[#0F5C4D]">{subjectCases.length}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block">Examens notés</span>
                  <span className="text-lg font-extrabold text-[#F96A1B]">{activeSubject.exams.length}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ── Subject Cards Grid ── */
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {yearSubjects.map((subj) => {
            const count = uniCases.filter((c) => c.subjectId === subj.id).length;
            return (
              <div
                key={subj.id}
                className="surface-glass-strong border border-slate-200/80 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-extrabold text-[#0A2351]">{subj.name}</h3>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSubjectId(subj.id);
                          setSubjName(subj.name);
                          setSubjDesc(subj.description);
                          setShowAddForm(true);
                        }}
                        className="p-1.5 text-slate-400 hover:text-[#1557B0] cursor-pointer"
                        aria-label="Modifier"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSubject(subj)}
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                        aria-label="Supprimer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {subj.description && (
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{subj.description}</p>
                  )}
                  <p className="text-xs text-slate-600 mt-3 tabular-nums">
                    {subj.chapters.length} chap. · {subj.courses.length} cours · <strong>{count} cas IA</strong>
                  </p>
                  <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden mt-2">
                    <div className="h-full bg-[#1557B0]" style={{ width: `${subj.progressPercent}%` }} />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSubjectId(subj.id);
                    setWsTab('cases');
                  }}
                  className="min-h-[44px] w-full rounded-xl bg-[#0A2351] hover:bg-[#1557B0] text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  Ouvrir la matière
                </button>
              </div>
            );
          })}

          {yearSubjects.length === 0 && (
            <div className="sm:col-span-2 lg:col-span-3 surface-glass border border-dashed border-slate-300 rounded-2xl p-10 text-center space-y-3">
              <GraduationCap className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-[#0A2351]">
                Aucune matière enregistrée en {ACADEMIC_YEAR_LABELS[activeYear].fr}.
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Ajoutez votre première matière : l’IA générera automatiquement des cas cliniques corrigés en 11 rubriques adaptés à votre année.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingSubjectId(null);
                  setSubjName('');
                  setSubjDesc('');
                  setShowAddForm(true);
                }}
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F96A1B] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Ajouter ma première matière</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
