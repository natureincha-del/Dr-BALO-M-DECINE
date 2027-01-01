import { GoogleGenAI } from '@google/genai';
import {
  AcademicYear,
  Correction11Sections,
  DifficultyLevel,
  EsmeraldaMessage,
  EsmeraldaReference,
  EsmeraldaVisual,
  LabResultRow,
  VitalSign,
} from '../src/types.ts';

const GEMINI_MODEL = 'gemini-helium';
const ESMERALDA_FAST_MODEL = 'gemini-3.5-flash-lite';

let cachedAiClient: GoogleGenAI | null = null;
let cachedAiKey = '';
// Circuit-breaker: skip doomed google_search calls for 5 min after a 429 quota error
let googleSearchCooldownUntil = 0;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY || '';
  if (!apiKey) return null;
  if (cachedAiClient && cachedAiKey === apiKey) return cachedAiClient;
  cachedAiClient = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  cachedAiKey = apiKey;
  return cachedAiClient;
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.toLowerCase().includes('quota');
}

function assertAiClient(): GoogleGenAI {
  const ai = getAiClient();
  if (!ai) {
    throw new Error(
      'Clé API Gemini manquante côté serveur (GEMINI_API_KEY). Configurez la variable d’environnement puis réessayez.',
    );
  }
  return ai;
}

// ── 1. ESMERALDA — University-level medical AI assistant (with Google Search grounding & pedagogical visuals) ──

function classifyMedicalReference(url: string, rawTitle?: string): {
  kind: EsmeraldaReference['kind'];
  sourceOrAuthors: string;
  year?: string;
  isOlderOrUnverified?: boolean;
} {
  let hostname = '';
  try {
    hostname = new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    hostname = '';
  }

  const label = rawTitle || hostname || 'Source médicale';
  const yearMatch = `${label} ${url}`.match(/\b(19\d{2}|20[0-2]\d)\b/);
  const year = yearMatch ? yearMatch[1] : undefined;
  const numericYear = year ? Number(year) : null;
  const isOlderOrUnverified = numericYear !== null && numericYear < 2018;

  const guidelineHosts = [
    'who.int',
    'has-sante.fr',
    'escardio.org',
    'srlf.org',
    'sfar.org',
    'infectiologie.com',
    'nice.org.uk',
    'cdc.gov',
    'ecdc.europa.eu',
    'santepubliquefrance.fr',
    'ansm.sante.fr',
    'idsociety.org',
    'ersnet.org',
    'goldcopd.org',
    'kdigo.org',
    'gastroenterology.org',
    'snfge.org',
    'survivingsepsis.org',
    'acc.org',
    'heart.org',
    'diabetes.org',
  ];
  const studyHosts = [
    'pubmed.ncbi.nlm.nih.gov',
    'pmc.ncbi.nlm.nih.gov',
    'ncbi.nlm.nih.gov',
    'nejm.org',
    'thelancet.com',
    'bmj.com',
    'jamanetwork.com',
    'cochranelibrary.com',
    'nature.com',
    'sciencedirect.com',
    'springer.com',
    'wiley.com',
    'ahajournals.org',
    'academic.oup.com',
    'ersjournals.com',
    'journal.chestnet.org',
  ];
  const textbookHosts = [
    'msdmanuals.com',
    'vidal.fr',
    'uptodate.com',
    'campus.cerimes.fr',
    'medecine.sorbonne-universite.fr',
    'sfmu.org',
    'college-',
    'cuen.fr',
    'cnp-hge.fr',
    'cep.splf.fr',
    'wikipedia.org',
  ];

  let kind: EsmeraldaReference['kind'] = 'other';
  if (guidelineHosts.some((h) => hostname.includes(h))) {
    kind = 'guideline';
  } else if (studyHosts.some((h) => hostname.includes(h))) {
    kind = 'study';
  } else if (textbookHosts.some((h) => hostname.includes(h))) {
    kind = 'textbook';
  }

  const friendlySourceMap: [string, string][] = [
    ['who.int', 'OMS (Organisation mondiale de la Santé)'],
    ['has-sante.fr', 'Haute Autorité de Santé (HAS)'],
    ['escardio.org', 'European Society of Cardiology (ESC)'],
    ['pubmed.ncbi.nlm.nih.gov', 'PubMed (NCBI / NLM)'],
    ['pmc.ncbi.nlm.nih.gov', 'PubMed Central (PMC / NCBI)'],
    ['ncbi.nlm.nih.gov', 'NCBI / StatPearls'],
    ['nejm.org', 'New England Journal of Medicine (NEJM)'],
    ['thelancet.com', 'The Lancet'],
    ['bmj.com', 'The BMJ'],
    ['jamanetwork.com', 'JAMA Network'],
    ['cochranelibrary.com', 'Cochrane Library'],
    ['msdmanuals.com', 'Manuel MSD (édition professionnelle)'],
    ['vidal.fr', 'VIDAL'],
    ['nice.org.uk', 'NICE (UK)'],
    ['cdc.gov', 'CDC'],
    ['kdigo.org', 'KDIGO'],
    ['goldcopd.org', 'GOLD'],
    ['srlf.org', 'SRLF'],
    ['sfar.org', 'SFAR'],
    ['sfmu.org', 'SFMU'],
    ['snfge.org', 'SNFGE'],
    ['cep.splf.fr', 'Collège des Enseignants de Pneumologie'],
    ['cuen.fr', 'Collège Universitaire des Enseignants de Néphrologie'],
    ['infectiologie.com', 'SPILF / Infectiologie.com'],
    ['santepubliquefrance.fr', 'Santé publique France'],
    ['ansm.sante.fr', 'ANSM'],
  ];
  const matched = friendlySourceMap.find(([host]) => hostname.includes(host));
  const sourceOrAuthors = matched ? matched[1] : hostname || 'Source web';

  return { kind, sourceOrAuthors, year, isOlderOrUnverified };
}

function extractGroundedReferences(interaction: { steps?: unknown[] }): EsmeraldaReference[] {
  const seenUrls = new Set<string>();
  const refs: EsmeraldaReference[] = [];

  for (const rawStep of interaction.steps ?? []) {
    const step = rawStep as {
      type?: string;
      content?: Array<{
        type?: string;
        annotations?: Array<{ type?: string; url?: string; title?: string }>;
      }>;
    };
    if (step?.type !== 'model_output' || !Array.isArray(step.content)) continue;
    for (const block of step.content) {
      if (block?.type !== 'text' || !Array.isArray(block.annotations)) continue;
      for (const ann of block.annotations) {
        if (ann?.type !== 'url_citation' || !ann.url) continue;
        const cleanUrl = ann.url.trim();
        if (!/^https?:\/\//i.test(cleanUrl) || seenUrls.has(cleanUrl)) continue;
        seenUrls.add(cleanUrl);
        const cls = classifyMedicalReference(cleanUrl, ann.title);
        refs.push({
          id: `ref_${refs.length + 1}`,
          title: (ann.title || cls.sourceOrAuthors).trim().slice(0, 200),
          sourceOrAuthors: cls.sourceOrAuthors,
          ...(cls.year ? { year: cls.year } : {}),
          kind: cls.kind,
          url: cleanUrl,
          ...(cls.isOlderOrUnverified
            ? { isOlderOrUnverified: true, note: 'Source antérieure à 2018 — vérifiez les mises à jour récentes.' }
            : {}),
        });
        if (refs.length >= 8) return refs;
      }
    }
  }
  return refs;
}

function shouldGenerateMedicalVisual(question: string, answerText: string): boolean {
  const combined = `${question}\n${answerText}`.toLowerCase();
  const explicitVisual =
    /\b(sch[eé]ma|diagramme|arbre d[eé]cisionnel|algorithme|tableau|compar(e|er|aison|atif)|graphique|illustration|carte mentale|organigramme|logigramme)\b/.test(
      question.toLowerCase(),
    );
  if (explicitVisual) return true;

  const medicalVisualTopics =
    /\b(physiopatholog|m[eé]canisme|cascade|cat\b|conduite [aà] tenir|prise en charge|raisonnement|strat[eé]gie diagnostique|crit[eè]res|classification|score|stade|diff[eé]rentiel|interpr[eé]t(er|ation)|gaz du sang|ecg|bilan|s[eé]psis|choc|dyspn[eé]e|acidose|alcalose|crohn|rch|glomerul|insuffisance|embolie|infarctus|avc|m[eé]ningite|diab[eè]te|an[eé]mie|ict[eè]re|h[eé]morragie)\b/.test(
      combined,
    );
  return medicalVisualTopics;
}

async function generatePedagogicalVisual(
  ai: GoogleGenAI,
  question: string,
  answerText: string,
): Promise<EsmeraldaVisual[]> {
  const schema = {
    type: 'object',
    properties: {
      useful: { type: 'boolean' },
      type: { type: 'string', enum: ['flowchart', 'mechanism', 'table', 'comparison'] },
      title: { type: 'string' },
      caption: { type: 'string' },
      nodes: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            label: { type: 'string' },
            detail: { type: 'string' },
            tone: { type: 'string', enum: ['primary', 'secondary', 'warning', 'danger', 'success'] },
          },
          required: ['id', 'label', 'tone'],
        },
      },
      edges: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            from: { type: 'string' },
            to: { type: 'string' },
            label: { type: 'string' },
          },
          required: ['from', 'to'],
        },
      },
      headers: { type: 'array', items: { type: 'string' } },
      rows: {
        type: 'array',
        items: { type: 'array', items: { type: 'string' } },
      },
    },
    required: ['useful', 'type', 'title', 'caption'],
  };

  const prompt = `À partir de la question médicale et de la réponse validée ci-dessous, décide si UN support visuel pédagogique améliore réellement la compréhension universitaire.
- Si oui, construis EXACTEMENT UN support visuel rigoureux, médicalement exact et entièrement légendé en français :
  * Pour un tableau comparatif ou un diagnostic différentiel / interprétation chiffrée : type "comparison" ou "table" avec headers (2 à 4 colonnes) et rows (3 à 7 lignes concises).
  * Pour un mécanisme physiopathologique : type "mechanism" avec nodes ordonnés (4 à 6 étapes max) et edges.
  * Pour un arbre décisionnel / conduite à tenir / algorithme : type "flowchart" avec nodes (4 à 6 étapes max) et edges claires.
- Reste STRICTEMENT fidèle aux faits médicaux de la réponse. Ne crée pas d'image inutile (mets useful=false si la question est purement narrative ou trop simple).

QUESTION : ${question.slice(0, 600)}

RÉPONSE D'ESMERALDA :
${answerText.slice(0, 3200)}`;

  try {
    const res = await ai.interactions.create({
      model: ESMERALDA_FAST_MODEL,
      input: prompt,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema,
      },
      store: false,
    });
    const parsed = JSON.parse(res.output_text || '{}') as Partial<EsmeraldaVisual> & { useful?: boolean };
    if (!parsed.useful || !parsed.title || !parsed.caption || !parsed.type) return [];

    const hasTable =
      (parsed.type === 'table' || parsed.type === 'comparison') &&
      Array.isArray(parsed.headers) &&
      parsed.headers.length >= 2 &&
      Array.isArray(parsed.rows) &&
      parsed.rows.length >= 1;
    const hasNodes =
      (parsed.type === 'flowchart' || parsed.type === 'mechanism') &&
      Array.isArray(parsed.nodes) &&
      parsed.nodes.length >= 2;

    if (!hasTable && !hasNodes) return [];

    return [
      {
        id: `vis_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: parsed.type,
        title: parsed.title.slice(0, 140),
        caption: parsed.caption.slice(0, 260),
        disclaimer:
          'Schéma pédagogique synthétique — ne constitue pas une image radiologique, anatomopathologique ou clinique provenant d’un patient.',
        ...(hasNodes
          ? {
              nodes: parsed.nodes!.slice(0, 7).map((n) => ({
                id: String(n.id).slice(0, 24),
                label: String(n.label).slice(0, 90),
                ...(n.detail ? { detail: String(n.detail).slice(0, 130) } : {}),
                tone: n.tone || 'primary',
              })),
              edges: (Array.isArray(parsed.edges) ? parsed.edges : []).slice(0, 10).map((e) => ({
                from: String(e.from).slice(0, 24),
                to: String(e.to).slice(0, 24),
                ...(e.label ? { label: String(e.label).slice(0, 48) } : {}),
              })),
            }
          : {}),
        ...(hasTable
          ? {
              headers: parsed.headers!.slice(0, 5).map((h) => String(h).slice(0, 48)),
              rows: parsed.rows!.slice(0, 10).map((r) =>
                (Array.isArray(r) ? r : []).slice(0, 5).map((cell) => String(cell).slice(0, 140)),
              ),
            }
          : {}),
      },
    ];
  } catch (err) {
    console.warn('Esmeralda visual generation skipped:', err instanceof Error ? err.message : err);
    return [];
  }
}

export interface EsmeraldaReplyBundle {
  content: string;
  references: EsmeraldaReference[];
  referencesNotice?: string;
  visuals: EsmeraldaVisual[];
}

function buildEsmeraldaPromptParts(params: {
  history: EsmeraldaMessage[];
  userQuestion: string;
  yearLevel?: AcademicYear;
  specialty?: string;
}) {
  // Keep recent context tight for faster Time-To-First-Token while preserving coherence
  const recent = params.history.slice(-8).map((m) => {
    const label = m.role === 'user' ? 'Étudiant' : 'Esmeralda';
    return `${label} : ${m.content.slice(0, 900)}`;
  });

  const levelInfo = params.yearLevel
    ? `Niveau de l’étudiant : ${params.yearLevel}e année de médecine.`
    : 'Niveau : externe / interne en médecine.';
  const spInfo = params.specialty ? `Matière / contexte : ${params.specialty}.` : '';

  const systemInstruction = `Tu es ESMERALDA, l’assistante médicale universitaire pédagogique de la plateforme DR BALO MÉDECINE.
Mission : aider les étudiants en médecine (4e à 8e année) dans toutes les disciplines (sémiologie, pathologies, physiopathologie, diagnostic, examens complémentaires, biologie médicale, traitements, urgences, cas cliniques, diagnostics différentiels, conduites à tenir).

Règles scientifiques et pédagogiques strictes :
1. Réponds exclusivement en français médical précis, structuré (titres ## / ###, puces claires), concis mais complet, pédagogique et adapté au niveau universitaire.
2. Explique clairement le raisonnement médical et physiopathologique. Va droit à l’essentiel sans remplissage inutile.
3. Distingue explicitement les FAITS établis des HYPOTHÈSES diagnostiques ou thérapeutiques.
4. Signale honnêtement toute incertitude clinique ou variabilité entre recommandations locales/internationales.
5. Appuie tes affirmations sur des sources médicales fiables et récentes (OMS/WHO, HAS, sociétés savantes ESC/SRLF/SPILF/SFMU/NICE/KDIGO/GOLD, PubMed, NEJM, Lancet, Manuel MSD).
6. N’invente JAMAIS une référence bibliographique, une URL, une année ou un DOI fictif. Ne cite aucune source que tu n’as pas réellement consultée via la recherche.
7. N’écris PAS de liste d’URLs inventées : la plateforme affichera automatiquement la rubrique « Références médicales » avec les liens vérifiés issus de la recherche.
8. Rappelle brièvement en fin de réponse que cette explication a un but strictement éducatif et ne remplace pas un avis médical réel ni les protocoles hospitaliers locaux.`;

  const input = [
    levelInfo,
    spInfo,
    recent.length > 0 ? `\nHistorique récent de la session :\n${recent.join('\n\n')}` : '',
    `\nNouvelle question de l’étudiant :\n${params.userQuestion.trim()}`,
  ]
    .filter(Boolean)
    .join('\n');

  return { systemInstruction, input };
}

export async function generateEsmeraldaReply(params: {
  history: EsmeraldaMessage[];
  userQuestion: string;
  yearLevel?: AcademicYear;
  specialty?: string;
}): Promise<EsmeraldaReplyBundle> {
  const ai = assertAiClient();
  const { systemInstruction, input } = buildEsmeraldaPromptParts(params);

  let text = '';
  let references: EsmeraldaReference[] = [];
  let referencesNotice: string | undefined;

  const canTrySearch = Date.now() >= googleSearchCooldownUntil;
  if (canTrySearch) {
    try {
      const interaction = await ai.interactions.create({
        model: ESMERALDA_FAST_MODEL,
        system_instruction: systemInstruction,
        input,
        tools: [{ type: 'google_search' }],
        generation_config: { thinking_level: 'low' },
        store: false,
      });
      text = (interaction.output_text || '').trim();
      references = extractGroundedReferences(interaction as { steps?: unknown[] });
    } catch (searchErr) {
      if (isQuotaError(searchErr)) {
        googleSearchCooldownUntil = Date.now() + 5 * 60_000;
      }
      console.warn(
        'Esmeralda google_search grounding failed, retrying without web search:',
        searchErr instanceof Error ? searchErr.message : searchErr,
      );
      referencesNotice =
        'Recherche bibliographique web momentanément indisponible : vérifiez manuellement les recommandations officielles actualisées (OMS, HAS, PubMed, sociétés savantes).';
    }
  } else {
    referencesNotice =
      'Recherche bibliographique web temporairement en pause (quota atteint) : vérifiez manuellement les recommandations officielles actualisées (OMS, HAS, PubMed, sociétés savantes).';
  }

  if (!text) {
    const fallback = await ai.interactions.create({
      model: ESMERALDA_FAST_MODEL,
      system_instruction: systemInstruction,
      input,
      generation_config: { thinking_level: 'low' },
      store: false,
    });
    text = (fallback.output_text || '').trim();
  }

  if (!text) {
    throw new Error('Esmeralda n’a pas pu générer de réponse. Reformulez votre question.');
  }

  if (references.length === 0 && !referencesNotice) {
    referencesNotice =
      'Aucune source web directe vérifiable n’a été retournée pour cette réponse. Consultez les recommandations officielles récentes (OMS, HAS, sociétés savantes, PubMed).';
  }

  const visuals = shouldGenerateMedicalVisual(params.userQuestion, text)
    ? await generatePedagogicalVisual(ai, params.userQuestion, text)
    : [];

  return {
    content: text,
    references,
    ...(referencesNotice ? { referencesNotice } : {}),
    visuals,
  };
}

/**
 * Low-latency streaming Esmeralda generator using Interactions API SSE deltas.
 * Emits text chunks immediately as they arrive, followed by references and optional visuals.
 */
export async function streamEsmeraldaReply(params: {
  history: EsmeraldaMessage[];
  userQuestion: string;
  yearLevel?: AcademicYear;
  specialty?: string;
  onDelta: (chunk: string) => void;
  onReferences?: (payload: { references: EsmeraldaReference[]; referencesNotice?: string }) => void;
}): Promise<EsmeraldaReplyBundle> {
  const ai = assertAiClient();
  const { systemInstruction, input } = buildEsmeraldaPromptParts(params);

  let text = '';
  let references: EsmeraldaReference[] = [];
  let referencesNotice: string | undefined;

  const consumeStream = async (withSearch: boolean, isCanceled?: () => boolean) => {
    let streamedSteps: unknown[] | undefined;
    const stream = await ai.interactions.create({
      model: ESMERALDA_FAST_MODEL,
      system_instruction: systemInstruction,
      input,
      ...(withSearch ? { tools: [{ type: 'google_search' }] } : {}),
      generation_config: { thinking_level: 'low' },
      stream: true,
      store: false,
    });

    for await (const event of stream) {
      if (isCanceled?.()) return;
      if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
        text += event.delta.text;
        params.onDelta(event.delta.text);
      } else if (
        event.event_type === 'interaction.completed' &&
        'interaction' in event &&
        event.interaction &&
        Array.isArray((event.interaction as { steps?: unknown[] }).steps)
      ) {
        streamedSteps = (event.interaction as { steps?: unknown[] }).steps;
      }
    }
    if (withSearch && streamedSteps && !isCanceled?.()) {
      references = extractGroundedReferences({ steps: streamedSteps });
    }
  };

  const canTrySearch = Date.now() >= googleSearchCooldownUntil;
  if (canTrySearch) {
    let searchTimedOut = false;
    try {
      const searchPromise = consumeStream(true, () => searchTimedOut);
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          searchPromise,
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => {
              // Only abort if no text chunk has arrived yet
              if (!text) {
                searchTimedOut = true;
                reject(new Error('GOOGLE_SEARCH_TIMEOUT'));
              }
            }, 6000);
          }),
        ]);
      } catch (raceErr) {
        searchPromise.catch(() => {});
        throw raceErr;
      } finally {
        if (timer) clearTimeout(timer);
      }
    } catch (searchErr) {
      const msg = searchErr instanceof Error ? searchErr.message : String(searchErr || '');
      if (isQuotaError(searchErr) || msg === 'GOOGLE_SEARCH_TIMEOUT') {
        googleSearchCooldownUntil = Date.now() + 15 * 60_000;
      }
      console.warn(
        'Esmeralda streaming google_search skipped:',
        msg === 'GOOGLE_SEARCH_TIMEOUT' ? 'délai dépassé (fallback rapide activé)' : msg,
      );
      referencesNotice =
        'Recherche bibliographique web momentanément indisponible : vérifiez manuellement les recommandations officielles actualisées (OMS, HAS, PubMed, sociétés savantes).';
      if (!text) {
        await consumeStream(false);
      }
    }
  } else {
    referencesNotice =
      'Recherche bibliographique web temporairement en pause (quota atteint) : vérifiez manuellement les recommandations officielles actualisées (OMS, HAS, PubMed, sociétés savantes).';
    await consumeStream(false);
  }

  const finalText = text.trim();
  if (!finalText) {
    throw new Error('Esmeralda n’a pas pu générer de réponse. Reformulez votre question.');
  }

  if (references.length === 0 && !referencesNotice) {
    referencesNotice =
      'Aucune source web directe vérifiable n’a été retournée pour cette réponse. Consultez les recommandations officielles récentes (OMS, HAS, sociétés savantes, PubMed).';
  }

  // Push references right after text completes (do NOT make the user wait for diagram generation!)
  params.onReferences?.({ references, referencesNotice });

  const visuals = shouldGenerateMedicalVisual(params.userQuestion, finalText)
    ? await generatePedagogicalVisual(ai, params.userQuestion, finalText)
    : [];

  return {
    content: finalText,
    references,
    ...(referencesNotice ? { referencesNotice } : {}),
    visuals,
  };
}

// ── 2. Auto-generate Clinical Cases for "MON UNIVERSITÉ" ──

export interface GeneratedUniversityCasePayload {
  theme: string;
  titleFr: string;
  difficulty: DifficultyLevel;
  patientProfileFr: string;
  observationFr: string;
  antecedentsFr: string[];
  functionalSignsFr: string[];
  clinicalExamFr: string[];
  vitals: VitalSign[];
  labsAvailable: { titleFr: string; rows: LabResultRow[] }[];
  imagingSummaryFr: string[];
  questions: string[];
  correction11: Correction11Sections;
}

const CORRECTION_11_SCHEMA = {
  type: 'object',
  properties: {
    resumeCliniqueFr: { type: 'string' },
    analyseSignesFr: { type: 'string' },
    diagnosticPrincipalFr: { type: 'string' },
    argumentsDiagnostiquesFr: { type: 'array', items: { type: 'string' } },
    diagnosticsDifferentielsFr: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          distinguishing: { type: 'string' },
        },
        required: ['name', 'distinguishing'],
      },
    },
    examensComplementairesFr: { type: 'array', items: { type: 'string' } },
    interpretationResultatsFr: { type: 'string' },
    conduiteATenirFr: { type: 'array', items: { type: 'string' } },
    principesTherapeutiquesFr: { type: 'array', items: { type: 'string' } },
    surveillanceComplicationsFr: { type: 'array', items: { type: 'string' } },
    conclusionPedagogiqueFr: { type: 'string' },
  },
  required: [
    'resumeCliniqueFr',
    'analyseSignesFr',
    'diagnosticPrincipalFr',
    'argumentsDiagnostiquesFr',
    'diagnosticsDifferentielsFr',
    'examensComplementairesFr',
    'interpretationResultatsFr',
    'conduiteATenirFr',
    'principesTherapeutiquesFr',
    'surveillanceComplicationsFr',
    'conclusionPedagogiqueFr',
  ],
};

export async function generateUniversityCasesForSubject(params: {
  yearLevel: AcademicYear;
  subjectName: string;
  description?: string;
  existingTitles: string[];
  count: number;
}): Promise<{ themes: string[]; cases: GeneratedUniversityCasePayload[] }> {
  const ai = assertAiClient();
  const safeCount = Math.max(1, Math.min(3, params.count));

  const schema = {
    type: 'object',
    properties: {
      themes: { type: 'array', items: { type: 'string' } },
      cases: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            theme: { type: 'string' },
            titleFr: { type: 'string' },
            difficulty: { type: 'string', enum: ['debutant', 'intermediaire', 'avance'] },
            patientProfileFr: { type: 'string' },
            observationFr: { type: 'string' },
            antecedentsFr: { type: 'array', items: { type: 'string' } },
            functionalSignsFr: { type: 'array', items: { type: 'string' } },
            clinicalExamFr: { type: 'array', items: { type: 'string' } },
            vitals: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  labelFr: { type: 'string' },
                  labelEn: { type: 'string' },
                  value: { type: 'string' },
                  unit: { type: 'string' },
                  flag: { type: 'string', enum: ['normal', 'warning', 'critical'] },
                },
                required: ['labelFr', 'labelEn', 'value', 'unit', 'flag'],
              },
            },
            labTitleFr: { type: 'string' },
            labRows: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  param: { type: 'string' },
                  value: { type: 'string' },
                  refRange: { type: 'string' },
                  flag: { type: 'string', enum: ['normal', 'high', 'low', 'warning', 'critical'] },
                },
                required: ['param', 'value', 'refRange', 'flag'],
              },
            },
            imagingSummaryFr: { type: 'array', items: { type: 'string' } },
            questions: { type: 'array', items: { type: 'string' } },
            correction11: CORRECTION_11_SCHEMA,
          },
          required: [
            'theme',
            'titleFr',
            'difficulty',
            'patientProfileFr',
            'observationFr',
            'antecedentsFr',
            'functionalSignsFr',
            'clinicalExamFr',
            'vitals',
            'labTitleFr',
            'labRows',
            'imagingSummaryFr',
            'questions',
            'correction11',
          ],
        },
      },
    },
    required: ['themes', 'cases'],
  };

  const prompt = `Tu es professeur agrégé de médecine rédigeant des cas cliniques pédagogiques originaux pour DR BALO MÉDECINE.

Matière universitaire : ${params.subjectName}
Année d’étude : ${params.yearLevel}e année de médecine
Précisions étudiant : ${params.description || 'Programme standard universitaire'}
Nombre de NOUVEAUX cas cliniques à générer : ${safeCount}
Titres déjà existants à NE PAS dupliquer (choisis d’autres thèmes/pathologies !) :
${params.existingTitles.length > 0 ? params.existingTitles.map((t) => `- ${t}`).join('\n') : '(aucun)'}

Exigences médicales strictes :
- Identifie 6 à 8 thèmes majeurs de cette matière dans "themes".
- Génère exactement ${safeCount} cas cliniques réalistes, variés en difficulté, strictement cohérents scientifiquement (constantes vitales et biologies chiffrées cohérentes avec la pathologie, jamais de valeurs absurdes).
- Chaque cas doit comporter :
  * Un profil patient, une observation clinique détaillée (motif + histoire chronologique), des antécédents, signes fonctionnels, examen physique, 4–5 constantes vitales, un bilan biologique chiffré réaliste, un résumé d’imagerie si pertinent.
  * 4 questions progressives ouvertes de raisonnement clinique (aucun QCM).
  * Une correction complète en 11 rubriques rigoureuses strictement cohérentes avec les données de l’observation.
- Ne cite aucune étude inventée.`;

  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    input: prompt,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
    store: false,
  });

  const parsed = JSON.parse(interaction.output_text || '{}') as {
    themes?: string[];
    cases?: (Omit<GeneratedUniversityCasePayload, 'labsAvailable'> & {
      labTitleFr?: string;
      labRows?: LabResultRow[];
    })[];
  };

  const rawCases = Array.isArray(parsed.cases) ? parsed.cases : [];
  if (rawCases.length === 0) {
    throw new Error('L’IA n’a retourné aucun cas clinique valide.');
  }

  return {
    themes: Array.isArray(parsed.themes) ? parsed.themes.slice(0, 10) : [],
    cases: rawCases.map((c) => ({
      theme: c.theme || params.subjectName,
      titleFr: c.titleFr,
      difficulty: c.difficulty || 'intermediaire',
      patientProfileFr: c.patientProfileFr,
      observationFr: c.observationFr,
      antecedentsFr: c.antecedentsFr || [],
      functionalSignsFr: c.functionalSignsFr || [],
      clinicalExamFr: c.clinicalExamFr || [],
      vitals: c.vitals || [],
      labsAvailable:
        Array.isArray(c.labRows) && c.labRows.length > 0
          ? [{ titleFr: c.labTitleFr || 'Bilan biologique', rows: c.labRows }]
          : [],
      imagingSummaryFr: c.imagingSummaryFr || [],
      questions: c.questions || [],
      correction11: c.correction11,
    })),
  };
}

// ── 3. Admin — Generate 11-section AI correction strictly from case data ──

export async function generate11SectionCorrectionWithGemini(draft: {
  titleFr: string;
  academicYear?: AcademicYear;
  specialtyNameFr: string;
  chapterNameFr: string;
  difficulty: DifficultyLevel;
  patientIdentityFr?: string;
  chiefComplaintFr?: string;
  historyFr?: string;
  patientProfileFr: string;
  observationFr: string;
  antecedentsFr: string[];
  functionalSignsFr: string[];
  clinicalExamFr: string[];
  vitals: { labelFr: string; value: string; unit?: string }[];
  labsSummary?: string;
  imagingSummaryFr?: string[];
  questions: { id: string; order: number; promptFr: string; maxPoints?: number }[];
}): Promise<{
  correctionStatus: 'ai_draft';
  questionRubrics: {
    questionId: string;
    maxPoints: number;
    expectedAnswerFr: string;
    rubricKeywordsFr: string[];
    rubricCriteriaFr: string;
  }[];
  correction11: Correction11Sections;
  referencesFr: string[];
  aiWarningNoteFr: string;
}> {
  const ai = assertAiClient();

  const schema = {
    type: 'object',
    properties: {
      questionRubrics: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            questionId: { type: 'string' },
            maxPoints: { type: 'number' },
            expectedAnswerFr: { type: 'string' },
            rubricKeywordsFr: { type: 'array', items: { type: 'string' } },
            rubricCriteriaFr: { type: 'string' },
          },
          required: ['questionId', 'maxPoints', 'expectedAnswerFr', 'rubricKeywordsFr', 'rubricCriteriaFr'],
        },
      },
      correction11: CORRECTION_11_SCHEMA,
      referencesFr: { type: 'array', items: { type: 'string' } },
      aiWarningNoteFr: { type: 'string' },
    },
    required: ['questionRubrics', 'correction11', 'referencesFr', 'aiWarningNoteFr'],
  };

  const prompt = `Tu es un médecin enseignant expert assistant un administrateur de DR BALO MÉDECINE.
Rédige un BROUILLON DE CORRECTION STRUCTURÉ EN 11 RUBRIQUES OBLIGATOIRES (statut : ai_draft).

RÈGLE ABSOLUE D’INTÉGRITÉ :
- Appuie-toi STRICTEMENT sur les données fournies ci-dessous.
- N’INVENTE AUCUN résultat biologique, signe d’examen ou élément d’imagerie absent de l’énoncé. Si un examen manque, précise « Non fourni dans l’énoncé — à demander ».
- Ne fabrique aucune référence bibliographique inventée ; indique « [À vérifier] » si nécessaire.
- Le total de questionRubrics[].maxPoints doit être EXACTEMENT égal à 20 points.

CAS CLINIQUE FOURNI :
- Titre : ${draft.titleFr}
- Niveau : ${draft.academicYear ? `${draft.academicYear}e année` : 'Non précisé'} · Difficulté : ${draft.difficulty}
- Spécialité : ${draft.specialtyNameFr} · Chapitre : ${draft.chapterNameFr}
- Identité patient : ${draft.patientIdentityFr || draft.patientProfileFr}
- Motif : ${draft.chiefComplaintFr || 'Non précisé séparément'}
- Histoire / Observation : ${[draft.historyFr, draft.observationFr].filter(Boolean).join('\n')}
- Antécédents : ${draft.antecedentsFr.join('; ') || 'Non précisés'}
- Signes fonctionnels : ${draft.functionalSignsFr.join('; ') || 'Non précisés'}
- Examen clinique : ${draft.clinicalExamFr.join('; ') || 'Non précisé'}
- Constantes : ${draft.vitals.map((v) => `${v.labelFr}: ${v.value} ${v.unit || ''}`).join(', ') || 'Non précisées'}
- Biologie fournie : ${draft.labsSummary || 'Non fournie'}
- Imagerie fournie : ${(draft.imagingSummaryFr || []).join('; ') || 'Non fournie'}

QUESTIONS À CORRIGER :
${draft.questions.map((q) => `- [${q.id}] Q${q.order} (${q.maxPoints ?? 'à répartir'} pts): ${q.promptFr}`).join('\n')}

Produis exactement les 11 sections de correction11 :
1. resumeCliniqueFr (résumé du tableau clinique)
2. analyseSignesFr (analyse des signes importants)
3. diagnosticPrincipalFr (diagnostic principal)
4. argumentsDiagnostiquesFr (arguments diagnostiques)
5. diagnosticsDifferentielsFr (diagnostics différentiels avec distinction)
6. examensComplementairesFr (examens complémentaires à demander)
7. interpretationResultatsFr (interprétation uniquement des résultats réellement fournis)
8. conduiteATenirFr (conduite à tenir hiérarchisée)
9. principesTherapeutiquesFr (principes thérapeutiques)
10. surveillanceComplicationsFr (surveillance et complications)
11. conclusionPedagogiqueFr (conclusion pédagogique et messages clés)`;

  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    input: prompt,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
    store: false,
  });

  const parsed = JSON.parse(interaction.output_text || '{}') as {
    questionRubrics: {
      questionId: string;
      maxPoints: number;
      expectedAnswerFr: string;
      rubricKeywordsFr: string[];
      rubricCriteriaFr: string;
    }[];
    correction11: Correction11Sections;
    referencesFr: string[];
    aiWarningNoteFr: string;
  };

  if (!parsed.correction11 || !Array.isArray(parsed.questionRubrics)) {
    throw new Error('Réponse IA incomplète lors de la génération de la correction en 11 rubriques.');
  }

  return {
    correctionStatus: 'ai_draft',
    questionRubrics: parsed.questionRubrics,
    correction11: parsed.correction11,
    referencesFr: parsed.referencesFr || [],
    aiWarningNoteFr:
      parsed.aiWarningNoteFr ||
      'Brouillon généré par IA (ai_draft). Relisez, modifiez si nécessaire et validez médicalement avant publication.',
  };
}

// ── 4. Admin — Propose a complete clinical case + 11-section correction ──

export async function generateFullCaseProposalWithGemini(params: {
  academicYear: AcademicYear;
  specialtyNameFr: string;
  chapterNameFr: string;
  difficulty: DifficultyLevel;
  topicHint?: string;
}): Promise<{
  titleFr: string;
  patientIdentityFr: string;
  patientProfileFr: string;
  chiefComplaintFr: string;
  historyFr: string;
  observationFr: string;
  antecedentsFr: string[];
  functionalSignsFr: string[];
  clinicalExamFr: string[];
  vitals: VitalSign[];
  labTitleFr: string;
  labRows: LabResultRow[];
  imagingSummaryFr: string[];
  questions: {
    id: string;
    order: number;
    promptFr: string;
    maxPoints: number;
    expectedAnswerFr: string;
    rubricKeywordsFr: string[];
    rubricCriteriaFr: string;
  }[];
  correction11: Correction11Sections;
  referencesFr: string[];
}> {
  const ai = assertAiClient();

  const schema = {
    type: 'object',
    properties: {
      titleFr: { type: 'string' },
      patientIdentityFr: { type: 'string' },
      patientProfileFr: { type: 'string' },
      chiefComplaintFr: { type: 'string' },
      historyFr: { type: 'string' },
      observationFr: { type: 'string' },
      antecedentsFr: { type: 'array', items: { type: 'string' } },
      functionalSignsFr: { type: 'array', items: { type: 'string' } },
      clinicalExamFr: { type: 'array', items: { type: 'string' } },
      vitals: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            labelFr: { type: 'string' },
            labelEn: { type: 'string' },
            value: { type: 'string' },
            unit: { type: 'string' },
            flag: { type: 'string', enum: ['normal', 'warning', 'critical'] },
          },
          required: ['labelFr', 'labelEn', 'value', 'unit', 'flag'],
        },
      },
      labTitleFr: { type: 'string' },
      labRows: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            param: { type: 'string' },
            value: { type: 'string' },
            refRange: { type: 'string' },
            flag: { type: 'string', enum: ['normal', 'high', 'low', 'warning', 'critical'] },
          },
          required: ['param', 'value', 'refRange', 'flag'],
        },
      },
      imagingSummaryFr: { type: 'array', items: { type: 'string' } },
      questions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            order: { type: 'number' },
            promptFr: { type: 'string' },
            maxPoints: { type: 'number' },
            expectedAnswerFr: { type: 'string' },
            rubricKeywordsFr: { type: 'array', items: { type: 'string' } },
            rubricCriteriaFr: { type: 'string' },
          },
          required: ['id', 'order', 'promptFr', 'maxPoints', 'expectedAnswerFr', 'rubricKeywordsFr', 'rubricCriteriaFr'],
        },
      },
      correction11: CORRECTION_11_SCHEMA,
      referencesFr: { type: 'array', items: { type: 'string' } },
    },
    required: [
      'titleFr',
      'patientIdentityFr',
      'patientProfileFr',
      'chiefComplaintFr',
      'historyFr',
      'observationFr',
      'antecedentsFr',
      'functionalSignsFr',
      'clinicalExamFr',
      'vitals',
      'labTitleFr',
      'labRows',
      'imagingSummaryFr',
      'questions',
      'correction11',
      'referencesFr',
    ],
  };

  const prompt = `Tu es professeur agrégé de médecine rédigeant une PROPOSITION COMPLÈTE de cas clinique inédit pour validation humaine par un administrateur de DR BALO MÉDECINE.

Spécialité : ${params.specialtyNameFr}
Chapitre : ${params.chapterNameFr}
Année universitaire : ${params.academicYear}e année de médecine
Difficulté : ${params.difficulty}
Orientation demandée (optionnelle) : ${params.topicHint || 'Choix pertinent pour ce chapitre'}

Exigences strictes :
- Scénario 100 % réaliste, cohérent scientifiquement, données chiffrées crédibles.
- Exactement 4 questions ouvertes progressives dont la somme des maxPoints vaut EXACTEMENT 20 points.
- Correction complète en 11 rubriques rigoureuses strictement alignées avec les données fournies.
- Aucune citation fictive (indiquez « [À vérifier] » si incertain).`;

  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    input: prompt,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
    store: false,
  });

  const parsed = JSON.parse(interaction.output_text || '{}');
  if (!parsed?.titleFr || !parsed?.correction11 || !Array.isArray(parsed?.questions)) {
    throw new Error('Proposition de cas incomplète reçue de l’IA.');
  }
  return parsed;
}

// ── 5. Semantic Exam Grading (accepts medically equivalent formulations) ──

export async function gradeOpenExamAnswersWithGemini(params: {
  specialtyNameFr: string;
  items: {
    questionId: string;
    promptFr: string;
    expectedAnswerFr: string;
    maxPoints: number;
    studentAnswer: string;
  }[];
}): Promise<{ questionId: string; score: number; feedbackFr: string }[] | null> {
  const ai = getAiClient();
  if (!ai) return null;

  const schema = {
    type: 'object',
    properties: {
      results: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            questionId: { type: 'string' },
            score: { type: 'number' },
            feedbackFr: { type: 'string' },
          },
          required: ['questionId', 'score', 'feedbackFr'],
        },
      },
    },
    required: ['results'],
  };

  const prompt = `Tu es correcteur universitaire de médecine en ${params.specialtyNameFr}.
Note objectivement chaque réponse d’étudiant de 0 à maxPoints (pas de 0,5 autorisé).
Accepte toute formulation médicalement équivalente et rigoureuse, même si le vocabulaire diffère légèrement du corrigé. Ne donne aucun point aux affirmations dangereuses ou hors sujet. Donne un feedback bref et pédagogique (1–2 phrases).

QUESTIONS À NOTER :
${params.items
  .map(
    (it) =>
      `---\nID: ${it.questionId} | Max: ${it.maxPoints} pts\nÉnoncé: ${it.promptFr}\nAttendu: ${it.expectedAnswerFr}\nRéponse étudiant: ${it.studentAnswer}`,
  )
  .join('\n')}`;

  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    input: prompt,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
    store: false,
  });

  const parsed = JSON.parse(interaction.output_text || '{}') as {
    results?: { questionId: string; score: number; feedbackFr: string }[];
  };
  return Array.isArray(parsed.results) ? parsed.results : null;
}
