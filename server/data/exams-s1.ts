import { ExamClinicalCasePublic } from '../../src/types.ts';

export interface BankQuestionInternal {
  id: string;
  section: 'A' | 'B' | 'C';
  caseId?: string;
  kind: 'qcm' | 'qroc' | 'reasoning' | 'theory';
  difficultyLabelFr: string;
  promptFr: string;
  options?: string[];
  correctOptionIndex?: number;
  expectedAnswerFr: string;
  keywords: string[];
  explanationFr: string;
  maxPoints: number;
}

export interface FullExamBlueprint {
  specialtyId: string;
  titleFr: string;
  academicLevelFr: string;
  instructionsFr: string;
  durationMinutes: number;
  clinicalCases: ExamClinicalCasePublic[];
  questions: BankQuestionInternal[];
}

export const EXAMS_S1: Record<string, FullExamBlueprint> = {
  'anesthesie-reanimation': {
    specialtyId: 'anesthesie-reanimation',
    titleFr: 'Épreuve universitaire d’Anesthésie-Réanimation — Urgences vitales et défaillances aiguës',
    academicLevelFr: 'Externat avancé / DCEM 3–4 (Semestre 1)',
    instructionsFr:
      'Épreuve écrite complète notée sur 20 points (Partie A : 6 pts · Cas clinique n° 1 : 7 pts · Cas clinique n° 2 : 7 pts). Justifiez chaque réponse avec rigueur physiopathologique et hiérarchisez vos conduites à tenir. Les formulations médicalement équivalentes sont acceptées.',
    durationMinutes: 90,
    clinicalCases: [
      {
        id: 'ar-case-1',
        labelFr: 'Cas clinique n° 1',
        titleFr: 'État de choc septique secondaire à une pyélonéphrite aiguë obstructive',
        patientIdentityFr: 'M. K. A., homme de 67 ans, retraité, poids 78 kg',
        chiefComplaintFr: 'Fièvre élevée avec frissons, confusion aiguë et oligurie depuis 12 heures.',
        historyFr:
          'Le patient présente depuis 48 heures des lombalgies droites brutales associées à des brûlures mictionnelles et une pollakiurie. Depuis le matin, l’entourage rapporte des frissons solennels, une somnolence inhabituelle et l’absence d’émission d’urines depuis environ 8 heures malgré une prise hydrique orale. Il est amené au déchocage par les secours.',
        antecedentsFr: [
          'Diabète de type 2 depuis 14 ans (HbA1c 8,4 %) sous metformine et gliclazide',
          'Hypertrophie bénigne de la prostate connue, non opérée',
          'HTA traitée par ramipril 5 mg/j et amlodipine 5 mg/j',
          'Épisode de lithiase urinaire droite traitée il y a 5 ans',
        ],
        functionalSignsFr: [
          'Lombalgie droite intense non soulagée par le paracétamol',
          'Dysurie majeure puis anurie relative',
          'Nausées sans vomissements hémorragiques',
          'Confusion temporo-spatiale d’installation rapide',
        ],
        clinicalExamFr: [
          'Conscience altérée : Glasgow 13/15 (Y3 V4 M6), agitation intermittente',
          'Extrémités froides, marbrures étendues dépassant les genoux (score de marbrures = 3), TRC = 5 secondes',
          'Abdomen souple mais douleur exquise à l’ébranlement de la fosse lombaire droite (Giordano +)',
          'Auscultation pulmonaire : murmure vésiculaire symétrique, pas de foyer crépitant franc',
          'Auscultation cardiaque : tachycardie régulière sans souffle nouveau',
        ],
        vitals: [
          { labelFr: 'PA', labelEn: 'BP', value: '72/40 (PAM 51)', unit: 'mmHg', flag: 'critical' },
          { labelFr: 'FC', labelEn: 'HR', value: '132', unit: 'bpm', flag: 'critical' },
          { labelFr: 'FR', labelEn: 'RR', value: '28', unit: '/min', flag: 'critical' },
          { labelFr: 'SpO2', labelEn: 'SpO2', value: '90', unit: '% AA', flag: 'warning' },
          { labelFr: 'T°', labelEn: 'Temp', value: '39,6', unit: '°C', flag: 'critical' },
          { labelFr: 'Glycémie cap.', labelEn: 'BG', value: '3,42', unit: 'g/L', flag: 'warning' },
        ],
        labs: [
          {
            titleFr: 'Bilan biologique et gazométrie artérielle à l’admission',
            rows: [
              { param: 'Leucocytes', value: '22 400 /mm³ (91 % PNN)', refRange: '4 000–10 000', flag: 'critical' },
              { param: 'Plaquettes', value: '88 G/L', refRange: '150–400', flag: 'low' },
              { param: 'CRP / Procalcitonine', value: '312 mg/L / 48 ng/mL', refRange: '< 5 / < 0,1', flag: 'critical' },
              { param: 'Créatinine / Urée', value: '38 mg/L (336 µmol/L) / 1,42 g/L', refRange: '7–13 / 0,15–0,45', flag: 'critical' },
              { param: 'Kaliémie', value: '5,9 mmol/L', refRange: '3,5–5,0', flag: 'critical' },
              { param: 'Lactate artériel', value: '5,4 mmol/L', refRange: '< 2,0', flag: 'critical' },
              { param: 'pH / PaCO2 / HCO3⁻', value: '7,26 / 28 mmHg / 12 mmol/L', refRange: '7,35–7,45 / 35–45 / 22–26', flag: 'critical' },
              { param: 'TP / INR', value: '58 % / 1,45', refRange: '70–100 %', flag: 'warning' },
            ],
          },
        ],
        imagingFr: [
          'Échographie rénale au lit : dilatation pyélocalicielle droite marquée (bassinet à 26 mm) en amont d’un calcul pyélo-urétéral obstructif de 11 mm.',
          'Radiographie thoracique au lit : pas de foyer alvéolaire systématisé ni de pneumothorax.',
        ],
        totalPoints: 7,
      },
      {
        id: 'ar-case-2',
        labelFr: 'Cas clinique n° 2',
        titleFr: 'Détresse respiratoire et collapsus cardiovasculaire après anesthésie rachidienne / embolie pulmonaire post-opératoire',
        patientIdentityFr: 'Mme S. D., femme de 54 ans, poids 84 kg, J+5 d’une arthroplastie totale de hanche',
        chiefComplaintFr: 'Dyspnée brutale, douleur thoracique basi-thoracique droite et malaise lipothymique.',
        historyFr:
          'Hospitalisée en rééducation après prothèse totale de hanche droite posée 5 jours plus tôt, la patiente a interrompu prématurément son traitement anticoagulant préventif par erreur depuis 48 heures. En se levant pour marcher, elle présente brutalement une sensation d’oppression thoracique, une soif d’air intense et s’effondre sans perte de connaissance prolongée.',
        antecedentsFr: [
          'Obésité modérée (IMC 31 kg/m²)',
          'Varices des membres inférieurs évoluées',
          'Tabagisme actif (15 PA)',
          'Aucune pathologie cardiaque connue en préopératoire',
        ],
        functionalSignsFr: [
          'Dyspnée aiguë de repos brutale',
          'Douleur thoracique latéralisée à droite majorée à l’inspiration profonde',
          'Toux sèche irritative sans hémoptysie',
          'Angoisse majeure et sueurs profuses',
        ],
        clinicalExamFr: [
          'Patiente agitée, anxieuse, discours haché (phrases courtes)',
          'Turgescence jugulaire spontanée bilatérale, reflux hépato-jugulaire positif',
          'Auscultation pulmonaire claire, sans râles crépitants ni sibilants',
          'Mollet gauche légèrement empâté et douloureux à la dorsiflexion, œdème asymétrique (+3 cm)',
          'Signe de Harzer perçu, éclat de B2 au foyer pulmonaire',
        ],
        vitals: [
          { labelFr: 'PA', labelEn: 'BP', value: '78/48 (PAM 58)', unit: 'mmHg', flag: 'critical' },
          { labelFr: 'FC', labelEn: 'HR', value: '124', unit: 'bpm', flag: 'critical' },
          { labelFr: 'FR', labelEn: 'RR', value: '32', unit: '/min', flag: 'critical' },
          { labelFr: 'SpO2', labelEn: 'SpO2', value: '86', unit: '% AA', flag: 'critical' },
          { labelFr: 'T°', labelEn: 'Temp', value: '37,3', unit: '°C', flag: 'normal' },
        ],
        labs: [
          {
            titleFr: 'Bilan biologique et ECG en urgence',
            rows: [
              { param: 'PaO2 / PaCO2 (AA)', value: '52 mmHg / 27 mmHg', refRange: '80–100 / 35–45', flag: 'critical' },
              { param: 'Troponine Ic hs', value: '245 ng/L', refRange: '< 14', flag: 'high' },
              { param: 'BNP', value: '680 pg/mL', refRange: '< 100', flag: 'high' },
              { param: 'Hémoglobine', value: '11,4 g/dL', refRange: '12–16', flag: 'low' },
              { param: 'Créatinine', value: '11 mg/L (DFG 58)', refRange: '6–11', flag: 'normal' },
              { param: 'Lactate artériel', value: '3,8 mmol/L', refRange: '< 2,0', flag: 'critical' },
            ],
          },
        ],
        imagingFr: [
          'ECG 12 dérivations : tachycardie sinusale à 124/min, aspect S1Q3T3, ondes T négatives de V1 à V4, bloc de branche droit incomplet nouveau.',
          'Échocardiographie transthoracique au lit : dilatation importante du ventricule droit (ratio VD/VG = 1,3), septum interventriculaire paradoxal, IT modérée avec PAPs estimée à 54 mmHg, veine cave inférieure dilatée peu compliante.',
        ],
        totalPoints: 7,
      },
    ],
    questions: [
      {
        id: 'ar-a1',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Fondamental',
        promptFr:
          'Définissez précisément le sepsis et le choc septique selon les critères Sepsis-3. Expliquez le rôle physiopathologique de la dysrégulation immunitaire et microcirculatoire dans la survenue de l’hyperlactatémie.',
        expectedAnswerFr:
          'Sepsis : dysfonction d’organe menaçant le pronostic vital due à une réponse dérégulée de l’hôte à une infection (augmentation du score SOFA ≥ 2 points). Choc septique : sous-ensemble du sepsis associant une hypotension persistante nécessitant des vasopresseurs pour maintenir PAM ≥ 65 mmHg ET une lactatémie > 2 mmol/L malgré une expansion volémique adéquate. Physiopathologie : orage cytokinique, vasodilatation médiée par le NO, perméabilité capillaire accrue, microthromboses endothéliales et dysfonction mitochondriale (dysoxie cellulaire) orientant vers le métabolisme anaérobie et la production accrue de lactate.',
        keywords: ['sofa', 'vasopresseurs', 'pam 65', 'lactate', 'remplissage', 'cytokines', 'no', 'microcirculation', 'mitochondrie'],
        explanationFr:
          'Sepsis-3 remplace les anciens critères SIRS par la dysfonction d’organe (SOFA ≥ 2). L’hyperlactatémie traduit à la fois l’hypoperfusion tissulaire et la dysfonction métabolique cellulaire.',
        maxPoints: 2,
      },
      {
        id: 'ar-a2',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Intermédiaire',
        promptFr:
          'Comparez les quatre grands mécanismes d’état de choc (hypovolémique, cardiogénique, distributif, obstructif) selon leurs profils hémodynamiques (précharge/PVC, index cardiaque, résistances vasculaires systémiques, signes cliniques).',
        expectedAnswerFr:
          'Hypovolémique : PVC basse, IC bas, RVS élevées (vasoconstriction, extrémités froides, marbrures, pas de turgescence jugulaire). Cardiogénique : PVC élevée, IC bas, RVS élevées (signes congestifs gauches/droits, extrémités froides). Distributif (septique, anaphylactique) : PVC basse ou normale, IC normal ou élevé (phase hyperkinétique), RVS effondrées (vasoplégie, pouls bondissants initialement). Obstructif (EP massive, tamponnade, pneumothorax compressif) : PVC élevée, IC bas, RVS élevées (turgescence jugulaire sans OAP dans l’EP/tamponnade).',
        keywords: ['hypovolemique', 'cardiogenique', 'distributif', 'obstructif', 'pvc', 'rvs', 'index cardiaque', 'vasoplegie', 'tamponnade'],
        explanationFr:
          'Cette classification hémodynamique guide immédiatement la stratégie thérapeutique : remplissage, inotropes, vasopresseurs ou levée mécanique d’un obstacle.',
        maxPoints: 2,
      },
      {
        id: 'ar-a3',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Avancé',
        promptFr:
          'Expliquez les principes et complications majeures d’une hyperkaliémie menaçante en réanimation : signes ECG progressifs, mesures immédiates d’urgence et mécanisme d’action respectif de chaque traitement.',
        expectedAnswerFr:
          'Signes ECG : ondes T amples pointues symétriques, aplatissement/disparition de l’onde P, allongement PR, élargissement du QRS puis aspect sinusoïdal et FV/asystolie. Urgences : (1) Gluconate/chlorure de calcium IV : stabilisation membranaire myocardique immédiate sans baisser la kaliémie ; (2) Insuline + glucose IV (et bêta-2 mimétiques inhalés) : transfert intracellulaire du potassium en 15–30 min ; (3) Bicarbonate de sodium IV seulement si acidose métabolique sévère ; (4) Élimination (diurétiques de l’anse si diurèse conservée, résines échangeuses, ou hémodialyse en urgence si IRA anurique/réfractaire). Complications : arrêt cardiaque brutal.',
        keywords: ['ondes t', 'qrs', 'calcium', 'stabilisation membranaire', 'insuline', 'glucose', 'bicarbonate', 'hemodialyse', 'arret cardiaque'],
        explanationFr:
          'Il faut distinguer les traitements cardioprotecteurs (calcium), les traitements de transfert intracellulaire (insuline-glucose, salbutamol) et l’épuration réelle du stock potassique.',
        maxPoints: 2,
      },
      {
        id: 'ar-b1',
        section: 'B',
        caseId: 'ar-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Diagnostic',
        promptFr:
          'Posez le diagnostic syndromique et étiologique précis. Justifiez tous les critères de gravité cliniques et biologiques présents chez ce patient (incluant la signification de l’acidose et de l’hyperkaliémie).',
        expectedAnswerFr:
          'Choc septique d’origine urinaire (urosepsis) sur pyélonéphrite aiguë obstructive droite lithiasique (calcul de 11 mm) chez un patient diabétique déséquilibré. Critères de gravité : PAM 51 mmHg (< 65), marbrures score 3, TRC 5 s, confusion (GCS 13), polypnée 28/min, SpO2 90 %, anurie, lactate 5,4 mmol/L (> 2), acidose métabolique lactique sévère partiellement compensée (pH 7,26, HCO3⁻ 12, PaCO2 28), IRA sévère (créatinine 336 µmol/L) avec hyperkaliémie menaçante (5,9 mmol/L), thrombopénie (88 G/L, début CIVD/dysfonction hématologique), TP abaissé à 58 %. Attention au risque d’acidose lactique sous metformine !',
        keywords: ['choc septique', 'pyelonephrite', 'obstructive', 'lithiase', 'metformine', 'acidose lactique', 'ira', 'hyperkaliemie', 'thrombopenie'],
        explanationFr:
          'Le contexte diabétique sous metformine + IRA aiguë + choc septique expose à une acidose lactique mixte (septique + toxique) particulièrement sévère.',
        maxPoints: 2,
      },
      {
        id: 'ar-b2',
        section: 'B',
        caseId: 'ar-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Réanimation',
        promptFr:
          'Détaillez de façon chronologique votre prise en charge hémodynamique, respiratoire et métabolique durant les 60 premières minutes (incluant la conduite face à la kaliémie et aux traitements antérieurs).',
        expectedAnswerFr:
          'Conditionnement déchocage, scope continu, 2 VVP gros calibre, sonde urinaire après drainage/surveillance horaire, oxygénothérapie titrée pour SpO2 94–96 %. Expansion volémique initiale par cristalloïdes équilibrés (Ringer Lactate ou NaCl 0,9 % : 30 mL/kg soit ~2,3 L réévalués dynamiquement). Introduction précoce de noradrénaline IVSE (objectif PAM ≥ 65 mmHg) sur voie dédiée/VVC si persistance de l’hypotension. ECG immédiat pour hyperkaliémie : calcium IV si signes ECG, insuline-glucose IV (précaution car glycémie élevée 3,42 g/L : insulinothérapie adaptée pour cible glycémique 1,4–1,8 g/L). Arrêt immédiat de la metformine et du ramipril/amlodipine.',
        keywords: ['cristalloides', '30 ml/kg', 'noradrenaline', 'pam 65', 'oxygene', 'ecg', 'calcium', 'insuline', 'metformine', 'ramipril'],
        explanationFr:
          'L’arrêt des néphrotoxiques/IEC et de la metformine est indispensable dès l’admission, et la noradrénaline ne doit pas être retardée lorsque la PAM est à 51 mmHg.',
        maxPoints: 2.5,
      },
      {
        id: 'ar-b3',
        section: 'B',
        caseId: 'ar-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Contrôle source & suivi',
        promptFr:
          'Quel est le traitement étiologique urgent indispensable et comment organisez-vous l’antibiothérapie ainsi que la surveillance rapprochée (clinique et biologique) ?',
        expectedAnswerFr:
          'Antibiothérapie probabiliste IV bactéricide dans l’heure suivant les hémocultures (et ECBU/urines pyéliques) : ex. C3G (céfotaxime ou ceftriaxone) ou pipéracilline-tazobactam / carbapénème selon risque BLSE + amikacine en dose unique adaptée à la fonction rénale/choc (sans retarder la première dose). URGENCE ABSOLUE : dérivation urinaire/levée d’obstacle en urgence (sonde double J ou néphrostomie percutanée) en coordination avec l’urologue. Surveillance : PAM, FC, score de marbrures, TRC, diurèse horaire (objectif ≥ 0,5 mL/kg/h), GCS, lactate toutes les 2–4 h (clairance du lactate), gazométrie, kaliémie, créatinine, plaquettes/CIVD, hémocultures et antibiogramme pour désescalade à 48–72 h.',
        keywords: ['hemocultures', 'antibiotherapie', 'c3g', 'amikacine', 'drainage', 'double j', 'nephrostomie', 'lactate', 'diurese', 'desescalade'],
        explanationFr:
          'Sans drainage urinaire en urgence, l’antibiothérapie seule échoue sur une pyélonéphrite obstructive et la mortalité dépasse 40 %.',
        maxPoints: 2.5,
      },
      {
        id: 'ar-c1',
        section: 'C',
        caseId: 'ar-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Analyse',
        promptFr:
          'Quel diagnostic principal retenez-vous et quel niveau de risque pronostique ? Citez les 3 principaux diagnostics différentiels à éliminer dans ce contexte post-opératoire.',
        expectedAnswerFr:
          'Diagnostic : embolie pulmonaire aiguë à haut risque (anciennement massive) compliquée de choc obstructif (cœur pulmonaire aigu décompensé) secondaire à une thrombose veineuse profonde post-opératoire. Diagnostics différentiels majeurs : (1) Syndrome coronarien aigu / choc cardiogénique (troponine et BNP élevés, mais ECG + VD dilaté orientent vers EP) ; (2) Tamponnade péricardique (pas d’épanchement à l’ETT) ; (3) Choc hémorragique post-opératoire (hémoglobine relativement stable, absence de signe de saignement actif, mais à surveiller avant thrombolyse) ; (4) Pneumothorax suffocant ou sepsis post-opératoire.',
        keywords: ['embolie pulmonaire', 'haut risque', 'choc obstructif', 'tvp', 'coeur pulmonaire aigu', 'sca', 'tamponnade', 'hemorragique'],
        explanationFr:
          'Toute EP avec instabilité hémodynamique (PAS < 90 mmHg ou chute ≥ 40 mmHg) est classée à haut risque et impose une stratégie de reperfusion immédiate.',
        maxPoints: 2,
      },
      {
        id: 'ar-c2',
        section: 'C',
        caseId: 'ar-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Stratégie thérapeutique',
        promptFr:
          'Expliquez le dilemme thérapeutique lié à la chirurgie récente (J+5) et détaillez votre décision de reperfusion, d’anticoagulation et de support hémodynamique/respiratoire.',
        expectedAnswerFr:
          'Support vital : oxygénothérapie titrée (cible SpO2 ≥ 94 %), prudence sur le remplissage (petits bolus ≤ 250–500 mL car risque de surdistension du VD et compression du VG par bascule septale), noradrénaline en première intention pour restaurer la pression de perfusion coronaire du VD (PAM ≥ 65 mmHg). Dilemme : J+5 de PTH constitue une contre-indication relative (risque hémorragique majeur du site opératoire) à la thrombolyse systémique. Décision collégiale urgente : anticoagulation immédiate par héparine non fractionnée (HNF IVSE, demi-vie courte et antagonisable par protamine) ; discuter reperfusion : thrombolyse systémique de sauvetage si détérioration/choc réfractaire, ou alternative mécanique (embolectomie chirurgicale ou thrombectomie par cathéter si plateau technique disponible).',
        keywords: ['remplissage prudent', 'noradrenaline', 'hnf', 'protamine', 'contre-indication relative', 'thrombolyse', 'embolectomie', 'catheter'],
        explanationFr:
          'L’HNF IV est préférée aux HBPM/AOD à la phase aiguë du choc car elle est rapidement réversible en cas de saignement ou d’intervention d’urgence.',
        maxPoints: 3,
      },
      {
        id: 'ar-c3',
        section: 'C',
        caseId: 'ar-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Prévention & complications',
        promptFr:
          'Quelles sont les complications évolutives immédiates à surveiller et quelle prévention aurait dû être sécurisée après prothèse totale de hanche ?',
        expectedAnswerFr:
          'Complications : arrêt cardiaque (dissociation électromécanique / activité électrique sans pouls), récidive embolique fatale, hémorragie sévère (hématome profond de hanche, hémorragie intracrânienne si thrombolyse), hypoxémie réfractaire, insuffisance rénale aiguë, puis HTAP thromboembolique chronique à long terme. Prévention post-PTH : thromboprophylaxie systématique prolongée (35 jours : HBPM, fondaparinux ou AOD) dès contrôle du risque hémorragique, mobilisation précoce, bas de contention, éducation thérapeutique écrite du patient pour éviter toute interruption accidentelle.',
        keywords: ['arret cardiaque', 'hemorragie', 'recidive', 'htap', '35 jours', 'thromboprophylaxie', 'education', 'mobilisation'],
        explanationFr:
          'L’arthroplastie totale de hanche est une chirurgie à très haut risque thromboembolique nécessitant une prophylaxie de longue durée.',
        maxPoints: 2,
      },
    ],
  },

  pneumologie: {
    specialtyId: 'pneumologie',
    titleFr: 'Épreuve universitaire de Pneumologie — Insuffisances respiratoires et pathologies pleurales',
    academicLevelFr: 'Externat avancé / DCEM 3–4 (Semestre 1)',
    instructionsFr:
      'Épreuve écrite complète notée sur 20 points (Partie A : 6 pts · Cas clinique n° 1 : 7 pts · Cas clinique n° 2 : 7 pts). Appuyez vos interprétations sur les gaz du sang, les critères diagnostiques validés et la hiérarchie thérapeutique.',
    durationMinutes: 90,
    clinicalCases: [
      {
        id: 'pn-case-1',
        labelFr: 'Cas clinique n° 1',
        titleFr: 'Exacerbation sévère de BPCO avec acidose respiratoire décompensée',
        patientIdentityFr: 'M. B. L., homme de 66 ans, ancien soudeur',
        chiefComplaintFr: 'Aggravation progressive d’une dyspnée avec expectorations purulentes et somnolence.',
        historyFr:
          'Suivi pour BPCO post-tabagique GOLD 3 (VEMS 38 % de la théorique), le patient décrit depuis 4 jours une augmentation nette de sa dyspnée d’effort puis de repos, un accroissement du volume des expectorations devenues verdâtres, et une fièvre modérée. Depuis cette nuit, son épouse le trouve confus et très somnolent.',
        antecedentsFr: [
          'Tabagisme sevré il y a 2 ans, évalué à 50 paquets-années',
          'Exacerbation sévère hospitalisée il y a 8 mois',
          'Traitement de fond : association LABA + LAMA + corticostéroïdes inhalés',
          'Cardiopathie ischémique stable (stent IVA il y a 4 ans)',
        ],
        functionalSignsFr: [
          'Dyspnée stade 4 mMRC',
          'Toux productive, expectorations purulentes abondantes',
          'Céphalées matinales et hypersomnie diurne récente',
          'Pas de douleur thoracique constrictive ni d’hémoptysie',
        ],
        clinicalExamFr: [
          'Obnubilation modérée : Glasgow 13/15, flapping tremor (astérixis) présent',
          'Cyanose des lèvres et des extrémités, sueurs profuses frontales',
          'Tirage sus-claviculaire et intercostal, respiration abdominale paradoxale débutante',
          'Auscultation : diminution diffuse du murmure vésiculaire, sibilants expiratoires diffus et quelques ronchi bilatéraux',
          'Œdèmes modérés des chevilles bilatéraux, turgescence jugulaire discrète',
        ],
        vitals: [
          { labelFr: 'PA', labelEn: 'BP', value: '148/86', unit: 'mmHg', flag: 'warning' },
          { labelFr: 'FC', labelEn: 'HR', value: '112', unit: 'bpm', flag: 'warning' },
          { labelFr: 'FR', labelEn: 'RR', value: '30', unit: '/min', flag: 'critical' },
          { labelFr: 'SpO2', labelEn: 'SpO2', value: '82', unit: '% AA', flag: 'critical' },
          { labelFr: 'T°', labelEn: 'Temp', value: '38,4', unit: '°C', flag: 'warning' },
        ],
        labs: [
          {
            titleFr: 'Gaz du sang artériel (en air ambiant) et biologie',
            rows: [
              { param: 'pH', value: '7,28', refRange: '7,35–7,45', flag: 'critical' },
              { param: 'PaCO2', value: '68 mmHg', refRange: '35–45', flag: 'critical' },
              { param: 'PaO2', value: '48 mmHg', refRange: '80–100', flag: 'critical' },
              { param: 'HCO3⁻', value: '31 mmol/L', refRange: '22–26', flag: 'high' },
              { param: 'Leucocytes / CRP', value: '14 800 /mm³ / 84 mg/L', refRange: '4–10 000 / < 5', flag: 'high' },
              { param: 'BNP / Troponine', value: '290 pg/mL / 18 ng/L', refRange: '< 100 / < 14', flag: 'warning' },
            ],
          },
        ],
        imagingFr: [
          'Radiographie thoracique : distension thoracique (horizontali­sation des côtes, coupoles aplaties), pas de pneumothorax ni de foyer lobaire franc.',
        ],
        totalPoints: 7,
      },
      {
        id: 'pn-case-2',
        labelFr: 'Cas clinique n° 2',
        titleFr: 'Épanchement pleural fébrile unilatéral chez un adulte jeune',
        patientIdentityFr: 'M. Y. T., homme de 29 ans, enseignant',
        chiefComplaintFr: 'Douleur basithoracique gauche, fièvre vespérale et amaigrissement.',
        historyFr:
          'Le patient consulte pour une douleur thoracique gauche d’allure pleurale apparue progressivement depuis 3 semaines, accompagnée d’une toux sèche, d’une fièvre oscillant entre 38 °C et 38,8 °C le soir, de sueurs nocturnes abondantes et d’une perte pondérale involontaire de 5 kg en deux mois. Il vit dans un foyer collectif et mentionne la toux persistante d’un colocataire.',
        antecedentsFr: [
          'Aucun antécédent médical ou chirurgical notable',
          'Absence de tabagisme actif',
          'Sérologie VIH inconnue',
        ],
        functionalSignsFr: [
          'Point de côté basithoracique gauche majoré à la toux',
          'Dyspnée d’effort récente',
          'Asthénie marquée, anorexie, sueurs nocturnes',
          'Toux sèche persistante depuis 4 semaines',
        ],
        clinicalExamFr: [
          'Température à 38,5 °C, état général altéré (amaigrissement visible)',
          'Hémithorax gauche : diminution de l’ampliation thoracique, matité franche de la base jusqu’à mi-champ, abolition des vibrations vocales et du murmure vésiculaire',
          'Pas d’adénopathie périphérique palpable, pas de signes d’insuffisance cardiaque',
        ],
        vitals: [
          { labelFr: 'PA', labelEn: 'BP', value: '116/72', unit: 'mmHg', flag: 'normal' },
          { labelFr: 'FC', labelEn: 'HR', value: '102', unit: 'bpm', flag: 'warning' },
          { labelFr: 'FR', labelEn: 'RR', value: '22', unit: '/min', flag: 'warning' },
          { labelFr: 'SpO2', labelEn: 'SpO2', value: '94', unit: '% AA', flag: 'normal' },
          { labelFr: 'T°', labelEn: 'Temp', value: '38,5', unit: '°C', flag: 'warning' },
        ],
        labs: [
          {
            titleFr: 'Bilan sanguin et ponction pleurale exploratrice (liquide citrin)',
            rows: [
              { param: 'Protides pleuraux / sériques', value: '52 g/L / 68 g/L', refRange: 'ratio < 0,5', flag: 'high' },
              { param: 'LDH pleurales / sériques', value: '480 UI/L / 220 UI/L', refRange: 'ratio < 0,6', flag: 'high' },
              { param: 'Cellules pleurales', value: '1 800 /mm³ (88 % lymphocytes)', refRange: '< 300', flag: 'high' },
              { param: 'Glycopleurie / pH pleural', value: '0,62 g/L / 7,36', refRange: '> 0,6 / > 7,30', flag: 'normal' },
              { param: 'ADA pleurale (adénosine désaminase)', value: '74 UI/L', refRange: '< 40', flag: 'critical' },
              { param: 'CRP sanguine', value: '62 mg/L', refRange: '< 5', flag: 'high' },
            ],
          },
        ],
        imagingFr: [
          'Radiographie thoracique : opacité basithoracique gauche homogène à limite supérieure concave en haut et en dedans (ligne de Damoiseau) effaçant le cul-de-sac costodiaphragmatique, atteignant le hile gauche. Pas d’image cavitaire évidente au sommet.',
        ],
        totalPoints: 7,
      },
    ],
    questions: [
      {
        id: 'pn-a1',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Fondamental',
        promptFr:
          'Énoncez les critères de Light permettant de différencier un transsudat d’un exsudat pleural. Citez trois causes majeures de transsudat et trois causes majeures d’exsudat.',
        expectedAnswerFr:
          'Critères de Light (1 seul critère suffit pour définir un exsudat) : protides pleuraux / protides sériques > 0,5 ; LDH pleurales / LDH sériques > 0,6 ; LDH pleurales > 2/3 de la limite supérieure de la normale sérique. Causes de transsudat : insuffisance cardiaque gauche, cirrhose décompensée (hydrothorax hépatique), syndrome néphrotique. Causes d’exsudat : infections (pleurésie parapneumonique/empyème, tuberculose), néoplasies (métastases pleurales, mésothéliome), embolie pulmonaire / maladies inflammatoires.',
        keywords: ['0,5', '0,6', '2/3', 'ldh', 'protides', 'insuffisance cardiaque', 'cirrhose', 'nephrotique', 'tuberculose', 'neoplasie'],
        explanationFr:
          'La classification transsudat vs exsudat oriente immédiatement le bilan étiologique vers une cause mécanique/systémique ou une atteinte inflammatoire/tumorale de la plèvre.',
        maxPoints: 2,
      },
      {
        id: 'pn-a2',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Intermédiaire',
        promptFr:
          'Décrivez les signes cliniques et gazométriques de gravité d’un asthme aigu grave (AAG) et expliquez pourquoi la normocapnie y est un signe d’alarme majeur.',
        expectedAnswerFr:
          'Signes cliniques AAG : incapacité à parler ou tousser, orthopnée, tirage intense, sueurs, cyanose, agitation/troubles de conscience, silence auscultatoire, FR > 30/min, FC > 120/min, pouls paradoxal > 20 mmHg, DEP < 150 L/min (< 30 % théorique), SpO2 < 90 %. Normalement la crise d’asthme s’accompagne d’une hyperventilation avec hypocapnie (< 35 mmHg) ; la normocapnie (≥ 40–42 mmHg) ou l’hypercapnie signe l’épuisement des muscles respiratoires et l’imminence de l’arrêt respiratoire.',
        keywords: ['silence auscultatoire', 'parler', 'dep', 'epuisement', 'normocapnie', 'hypercapnie', 'arret respiratoire', 'pouls paradoxal'],
        explanationFr:
          'Une PaCO2 « faussement rassurante » chez un asthmatique en détresse traduit un épuisement ventilatoire critique.',
        maxPoints: 2,
      },
      {
        id: 'pn-a3',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Avancé',
        promptFr:
          'Comparez la physiopathologie, les indications et les contre-indications de la ventilation non invasive (VNI) dans la décompensation aiguë de BPCO.',
        expectedAnswerFr:
          'Physiopathologie : la VNI (aide inspiratoire + PEP) réduit le travail des muscles respiratoires, corrige l’hypoventilation alvéolaire, lutte contre la PEP intrinsèque et améliore la PaCO2 et le pH. Indications : exacerbation de BPCO avec acidose respiratoire (pH ≤ 7,35 et PaCO2 > 45 mmHg) malgré un traitement médical optimal. Contre-indications absolues : arrêt cardiorespiratoire, coma/GCS bas non lié à la narcose hypercapnique réversible, instabilité hémodynamique sévère, vomissements incontrôlables/hémorragie digestive haute, traumatisme facial majeur, obstruction des voies aériennes supérieures.',
        keywords: ['pep', 'aide inspiratoire', 'hypoventilation', '7,35', '45', 'coma', 'instabilite hemodynamique', 'arret', 'vomissements'],
        explanationFr:
          'La VNI est le traitement de référence de l’acidose respiratoire hypercapnique de la BPCO, réduisant significativement la mortalité et le recours à l’intubation.',
        maxPoints: 2,
      },
      {
        id: 'pn-b1',
        section: 'B',
        caseId: 'pn-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Gazométrie',
        promptFr:
          'Interprétez avec précision la gazométrie artérielle et identifiez l’ensemble des signes de gravité cliniques présents chez ce patient (et le facteur déclenchant probable).',
        expectedAnswerFr:
          'Acidose respiratoire aiguë sur chronique partiellement compensée : pH 7,28 (< 7,35), hypercapnie sévère à 68 mmHg, bicarbonates élevés à 31 mmol/L traduisant une compensation rénale chronique préexistante mais dépassée par la décompensation aiguë, associée à une hypoxémie sévère (PaO2 48 mmHg). Signes de gravité : troubles de conscience/astérixis (encéphalopathie hypercapnique), respiration abdominale paradoxale, cyanose, sueurs, FR 30/min, SpO2 82 %, pH < 7,30. Facteur déclenchant probable : surinfection bronchique bactérienne (triade d’Anthonisen complète : dyspnée accrue, volume et purulence des expectorations).',
        keywords: ['acidose respiratoire', 'aigue sur chronique', 'hypercapnie', 'asterixis', 'encephalopathie', 'anthonisen', 'paradoxale', 'hypoxemie'],
        explanationFr:
          'Le taux élevé de HCO3⁻ (31 mmol/L) distingue une décompensation d’insuffisance respiratoire chronique d’une hypercapnie purement aiguë.',
        maxPoints: 2,
      },
      {
        id: 'pn-b2',
        section: 'B',
        caseId: 'pn-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Oxygène & VNI',
        promptFr:
          'Précisez votre objectif de SpO2, le risque d’une oxygénothérapie non titrée à haut débit, et l’indication exacte du support ventilatoire.',
        expectedAnswerFr:
          'Objectif strict de SpO2 : 88–92 % (oxygénothérapie contrôlée par lunettes nasales ou masque Venturi). Risque de l’O2 à haut débit : aggravation de l’hypercapnie et de l’acidose respiratoire (effet Haldane, levée de la vasoconstriction hypoxique augmentant l’espace mort, dépression modérée du drive ventilatoire). Support ventilatoire : VNI immédiate (BiPAP/VS-AI-PEP) en USI/réanimation devant pH 7,28 ≤ 7,35 et PaCO2 68 mmHg, avec surveillance rapprochée de la conscience et gazométrie à 1 heure (préparation à l’intubation si aggravation ou échec).',
        keywords: ['88', '92', 'haldane', 'espace mort', 'hypercapnie', 'vni', 'reanimation', 'gazometrie', '1 heure', 'intubation'],
        explanationFr:
          'La titration stricte de l’O2 (88–92 %) et la VNI précoce constituent le double pilier vital de la décompensation BPCO.',
        maxPoints: 2.5,
      },
      {
        id: 'pn-b3',
        section: 'B',
        caseId: 'pn-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Traitement médical',
        promptFr:
          'Prescrivez le traitement médicamenteux complet (bronchodilatateurs, corticoïdes, antibiothérapie, prophylaxies) et la surveillance des 24 premières heures.',
        expectedAnswerFr:
          'Bronchodilatateurs nébulisés (propulsés sous air ou O2 contrôlé) : bêta-2 mimétiques de courte durée d’action (salbutamol) + anticholinergique (ipratropium). Corticothérapie systémique courte : prednisolone 40 mg/j (ou équivalent IV) pendant 5 jours. Antibiothérapie probabiliste justifiée par la purulence des crachats et la gravité (amoxicilline-acide clavulanique ou C3G/macrolide selon contexte et risque Pseudomonas). Thromboprophylaxie HBPM, kinésithérapie douce à distance, éviction des sédatifs. Surveillance : conscience/GCS, FR, SpO2 88–92 %, tolérance VNI, gaz du sang à H1–H2 puis H6, ionogramme, BNP/troponine (éliminer décompensation cardiaque associée).',
        keywords: ['salbutamol', 'ipratropium', 'corticoide', 'prednisolone', '5 jours', 'antibiotique', 'hbpm', 'sedatifs', 'gaz du sang'],
        explanationFr:
          'Les sédatifs (benzodiazépines) sont formellement contre-indiqués car ils précipitent l’arrêt respiratoire.',
        maxPoints: 2.5,
      },
      {
        id: 'pn-c1',
        section: 'C',
        caseId: 'pn-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Analyse pleurale',
        promptFr:
          'Analysez le liquide pleural à l’aide des critères de Light et de la cytologie. Quel diagnostic principal suspectez-vous et quels diagnostics différentiels évoquez-vous ?',
        expectedAnswerFr:
          'Rapport protides P/S = 52/68 = 0,76 (> 0,5) et rapport LDH P/S = 480/220 = 2,18 (> 0,6) : exsudat franc. Cytologie à nette prédominance lymphocytaire (88 %) associée à une ADA nettement élevée (74 UI/L > 40). Chez un adulte jeune fébrile amaigri avec contage possible : pleurésie tuberculeuse (tuberculose pleurale). Différentiels : pleurésie néoplasique/lymphome, mésothéliome (rare à 29 ans sans exposition), maladie systémique (lupus, polyarthrite), pleurésie virale ou embolie pulmonaire.',
        keywords: ['0,76', '2,18', 'exsudat', 'lymphocytaire', 'ada', 'tuberculose', 'pleurale', 'neoplasique', 'lymphome'],
        explanationFr:
          'Un exsudat lymphocytaire avec ADA élevée dans un contexte de contage et d’altération de l’état général est hautement évocateur de tuberculose pleurale.',
        maxPoints: 2,
      },
      {
        id: 'pn-c2',
        section: 'C',
        caseId: 'pn-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Bilan de confirmation',
        promptFr:
          'Quels examens complémentaires indispensables demandez-vous pour confirmer le diagnostic et réaliser le bilan initial (sans oublier le terrain) ?',
        expectedAnswerFr:
          'Recherches microbiologiques : examen direct BAAR, culture sur milieux solides/liquides et PCR GeneXpert MTB/RIF sur le liquide pleural ET sur expectorations/tubage gastrique (pour rechercher une atteinte parenchymateuse contagieuse associée). Biopsie pleurale (aveugle d’Abrams ou sous thoracoscopie médicale) pour histologie (granulome épithélioïde gigantocellulaire avec nécrose caséeuse) + culture, très rentable car la sensibilité bactériologique du liquide pleural seul est faible. Sérologie VIH systématique (avec accord), bilan pré-thérapeutique hépatique (ASAT/ALAT, bilirubine), créatinine, uricémie, NFS, glycémie, fond d’œil/vision des couleurs (éthambutol).',
        keywords: ['genexpert', 'baar', 'culture', 'crachats', 'biopsie pleurale', 'granulome', 'caseum', 'vih', 'hepatique', 'ethambutol'],
        explanationFr:
          'La sérologie VIH et la recherche d’une tuberculose pulmonaire associée sont obligatoires devant toute tuberculose extrapulmonaire.',
        maxPoints: 2.5,
      },
      {
        id: 'pn-c3',
        section: 'C',
        caseId: 'pn-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Traitement & suivi',
        promptFr:
          'Détaillez le schéma thérapeutique standard, sa durée, les effets indésirables majeurs à surveiller et les mesures de santé publique.',
        expectedAnswerFr:
          'Quadrithérapie antituberculeuse standard (2 mois) : Rifampicine (R) + Isoniazide (H) + Pyrazinamide (Z) + Éthambutol (E), suivie d’une bithérapie (4 mois) : R + H (durée totale 6 mois). Prise unique à jeun le matin, vit. B6 (pyridoxine) selon terrain à risque de neuropathie. Effets indésirables majeurs : hépatotoxicité (H, R, Z — surveiller transaminases), névrite optique rétrobulbaire (E), neuropathie périphérique (H), hyperuricémie/arthralgies (Z), coloration rouge-orangée des sécrétions et interactions enzymatiques (R). Santé publique : déclaration obligatoire, isolement respiratoire tant qu’une forme pulmonaire bacillifère n’est pas écartée, dépistage du colocataire et de l’entourage proche, évacuation pleurale si gêne respiratoire.',
        keywords: ['rhze', '2 mois', '4 mois', '6 mois', 'hepatotoxicite', 'nevrite optique', 'neuropathie', 'interactions', 'declaration', 'depistage'],
        explanationFr:
          'L’observance thérapeutique stricte évite l’émergence de souches multirésistantes et les séquelles pleurales (pachypleurite).',
        maxPoints: 2.5,
      },
    ],
  },

  'gastro-enterologie': {
    specialtyId: 'gastro-enterologie',
    titleFr: 'Épreuve universitaire de Gastro-Entérologie & Hépatologie',
    academicLevelFr: 'Externat avancé / DCEM 3–4 (Semestre 1)',
    instructionsFr:
      'Épreuve écrite complète notée sur 20 points (Partie A : 6 pts · Cas clinique n° 1 : 7 pts · Cas clinique n° 2 : 7 pts). Précisez les scores pronostiques, la chronologie des gestes urgents et les mécanismes physiopathologiques.',
    durationMinutes: 90,
    clinicalCases: [
      {
        id: 'ge-case-1',
        labelFr: 'Cas clinique n° 1',
        titleFr: 'Hémorragie digestive haute sur rupture de varices œsophagiennes chez un cirrhotique',
        patientIdentityFr: 'M. H. M., homme de 58 ans, poids 74 kg',
        chiefComplaintFr: 'Hématémèse abondante de sang rouge vif et méléna avec malaise.',
        historyFr:
          'Atteint d’une cirrhose post-hépatitique B décompensée sur le mode ascitique il y a un an, le patient présente depuis 3 heures deux épisodes d’hématémèse abondante contenant des caillots, suivis d’une selle noire fétide. Il a interrompu son bêtabloquant depuis plusieurs mois. Il présente une soif intense et des vertiges.',
        antecedentsFr: [
          'Cirrhose Child-Pugh B connue (Ag HBs positif)',
          'Varices œsophagiennes grade 2 dépistées il y a 18 mois',
          'Absence de traitement antiviral régulier',
          'Pas d’allergie médicamenteuse connue',
        ],
        functionalSignsFr: [
          'Hématémèse franche récidivante',
          'Méléna fétide',
          'Lipothymie au lever, soif intense',
          'Ralentissement idéomoteur débutant',
        ],
        clinicalExamFr: [
          'Pâleur cutanéo-muqueuse marquée, sueurs froides, extrémités fraîches',
          'Ictère conjonctival modéré, angiomes stellaires thoraciques, érythème palmaire',
          'Abdomen distendu avec matité déclive mobile des flancs (ascite modérée), circulation veineuse collatérale',
          'Astérixis discret présent ; TR : méléna franc sur le doigtier',
        ],
        vitals: [
          { labelFr: 'PA', labelEn: 'BP', value: '82/46', unit: 'mmHg', flag: 'critical' },
          { labelFr: 'FC', labelEn: 'HR', value: '126', unit: 'bpm', flag: 'critical' },
          { labelFr: 'FR', labelEn: 'RR', value: '24', unit: '/min', flag: 'warning' },
          { labelFr: 'SpO2', labelEn: 'SpO2', value: '95', unit: '% AA', flag: 'normal' },
          { labelFr: 'T°', labelEn: 'Temp', value: '36,7', unit: '°C', flag: 'normal' },
        ],
        labs: [
          {
            titleFr: 'Bilan d’urgence à l’admission',
            rows: [
              { param: 'Hémoglobine / Plaquettes', value: '6,4 g/dL / 62 G/L', refRange: '13–17 / 150–400', flag: 'critical' },
              { param: 'TP / INR', value: '44 % / 1,85', refRange: '70–100 % / 1,0', flag: 'critical' },
              { param: 'Bilirubine totale', value: '48 µmol/L', refRange: '< 17', flag: 'high' },
              { param: 'Albumine', value: '26 g/L', refRange: '35–50', flag: 'low' },
              { param: 'Créatinine / Urée', value: '16 mg/L / 1,18 g/L', refRange: '7–13 / 0,15–0,45', flag: 'high' },
              { param: 'Lactate artériel', value: '3,6 mmol/L', refRange: '< 2,0', flag: 'critical' },
            ],
          },
        ],
        imagingFr: [
          'FOGD non encore réalisée (à programmer après stabilisation hémodynamique dans les 12 heures).',
        ],
        totalPoints: 7,
      },
      {
        id: 'ge-case-2',
        labelFr: 'Cas clinique n° 2',
        titleFr: 'Pancréatite aiguë lithiasique sévère compliquée',
        patientIdentityFr: 'Mme N. K., femme de 46 ans, poids 76 kg',
        chiefComplaintFr: 'Douleur épigastrique en barre transfixiante et vomissements répétés depuis 18 heures.',
        historyFr:
          'Après un repas copieux, la patiente a développé une douleur épigastrique brutale, intense, irradiant vers le dos et les deux hypochondres, résistante aux antalgiques usuels et calmée partiellement en position chien de fusil. Elle décrit de nombreux vomissements bilieux et un arrêt des gaz depuis le début de la crise.',
        antecedentsFr: [
          'Coliques hépatiques répétées négligées depuis 2 ans',
          'Dyslipidémie modérée',
          'Consommation d’alcool déclarée nulle',
        ],
        functionalSignsFr: [
          'Douleur épigastrique transfixiante 9/10',
          'Vomissements bilieux incoercibles',
          'Météorisme abdominal douloureux',
          'Dyspnée récente modérée',
        ],
        clinicalExamFr: [
          'Sensibilité et défense épigastrique modérée sans contracture généralisée',
          'Bruits hydro-aériques nettement diminués',
          'Subictère conjonctival discret',
          'Diminution du murmure vésiculaire à la base pulmonaire gauche',
        ],
        vitals: [
          { labelFr: 'PA', labelEn: 'BP', value: '96/60', unit: 'mmHg', flag: 'warning' },
          { labelFr: 'FC', labelEn: 'HR', value: '116', unit: 'bpm', flag: 'warning' },
          { labelFr: 'FR', labelEn: 'RR', value: '25', unit: '/min', flag: 'warning' },
          { labelFr: 'SpO2', labelEn: 'SpO2', value: '92', unit: '% AA', flag: 'warning' },
          { labelFr: 'T°', labelEn: 'Temp', value: '38,1', unit: '°C', flag: 'warning' },
        ],
        labs: [
          {
            titleFr: 'Bilan biologique initial et à H24',
            rows: [
              { param: 'Lipasémie', value: '2 450 UI/L (40 N)', refRange: '< 60', flag: 'critical' },
              { param: 'ASAT / ALAT', value: '310 / 420 UI/L', refRange: '< 35', flag: 'critical' },
              { param: 'Bilirubine tot. / PAL', value: '42 µmol/L / 260 UI/L', refRange: '< 17 / < 120', flag: 'high' },
              { param: 'Leucocytes / CRP (H24)', value: '17 800 /mm³ / 215 mg/L', refRange: '4–10 000 / < 5', flag: 'critical' },
              { param: 'Hématocrite', value: '47 %', refRange: '37–45 %', flag: 'high' },
              { param: 'Calcémie corrigée', value: '1,92 mmol/L', refRange: '2,20–2,60', flag: 'low' },
              { param: 'Créatinine', value: '19 mg/L', refRange: '6–11', flag: 'high' },
            ],
          },
        ],
        imagingFr: [
          'Échographie abdominale : vésicule biliaire multi-lithiasique à paroi fine, voie biliaire principale mesurée à 9 mm avec un doute sur un microcalcul enclavé distal.',
        ],
        totalPoints: 7,
      },
    ],
    questions: [
      {
        id: 'ge-a1',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Fondamental',
        promptFr:
          'Définissez la cirrhose et décrivez les 5 items du score de Child-Pugh ainsi que les principales complications de l’hypertension portale.',
        expectedAnswerFr:
          'Cirrhose : stade terminal irréversible des hépatopathies chroniques associant histologiquement fibrose annulaire extensive et nodules de régénération désorganisant l’architecture vasculaire. Score de Child-Pugh (5 à 15 pts, classes A/B/C) : bilirubine totale, albumine, TP/INR, ascite, encéphalopathie hépatique. Complications de l’HTP : rupture de varices œso-gastriques (hémorragie digestive haute), ascite et infection spontanée du liquide d’ascite, syndrome hépato-rénal, hypersplénisme, encéphalopathie hépatique (shunts porto-systémiques), hydrothorax hépatique.',
        keywords: ['fibrose', 'nodules de regeneration', 'bilirubine', 'albumine', 'tp', 'ascite', 'encephalopathie', 'varices', 'hepato-renal'],
        explanationFr:
          'Le score de Child-Pugh reste incontournable au lit du malade pour stratifier la sévérité et le pronostic de la cirrhose.',
        maxPoints: 2,
      },
      {
        id: 'ge-a2',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Intermédiaire',
        promptFr:
          'Comparez la maladie de Crohn et la rectocolite hémorragique (RCH) sur le plan topographique, endoscopique, histologique et des complications.',
        expectedAnswerFr:
          'Crohn : tout le tube digestif de la bouche à l’anus (atteinte iléo-cæcale fréquente), lésions discontinues avec intervalles sains, ulcérations profondes/aphtoïdes, atteinte transmurale, granulome épithélioïde sans nécrose caséeuse (non constant), fistules/abcès/sténoses et lésions ano-périnéales. RCH : rectum toujours atteint, extension continue vers l’amont limitée au côlon, muqueuse granitée/fragile/saignant au contact, atteinte superficielle (muqueuse et sous-muqueuse), abcès cryptiques sans granulome, risque de colectasie/mégacôlon toxique et de cancer colorectal.',
        keywords: ['discontinue', 'transmurale', 'granulome', 'fistule', 'rectum', 'continue', 'muqueuse', 'megacolon', 'cryptiques'],
        explanationFr:
          'Les différences histologiques et topographiques commandent le suivi endoscopique et la stratégie chirurgicale.',
        maxPoints: 2,
      },
      {
        id: 'ge-a3',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Avancé',
        promptFr:
          'Expliquez les mécanismes physiopathologiques de la pancréatite aiguë (activation enzymatique précoce) et les critères diagnostiques d’Atlanta révisés ainsi que les marqueurs de sévérité.',
        expectedAnswerFr:
          'Physiopathologie : obstruction canalaire ou toxicité cellulaire → activation intracellulaire prématurée du trypsinogène en trypsine → autodigestion pancréatique et péri-pancréatique, cascade inflammatoire systémique (SIRS), perméabilité capillaire, hypovolémie relative et défaillances d’organes. Diagnostic (2/3 critères d’Atlanta) : douleur abdominale typique, lipasémie ≥ 3× la normale, imagerie compatible. Sévérité : défaillance d’organe persistante > 48 h (respiratoire, rénale, hémodynamique — Marshall), nécrose pancréatique infectée ou non, CRP > 150 mg/L à H48, hémoconcentration (Ht > 44 %), hypocalcémie, score BISAP/CTSI.',
        keywords: ['trypsinogene', 'autodigestion', 'lipasemie', '3', 'atlanta', '48 h', 'necrose', 'crp 150', 'hemoconcentration'],
        explanationFr:
          'Le pronostic de la pancréatite aiguë est bimodale : précoce (défaillances d’organes/SIRS) et tardive (surinfection de la nécrose).',
        maxPoints: 2,
      },
      {
        id: 'ge-b1',
        section: 'B',
        caseId: 'ge-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Gravité',
        promptFr:
          'Quel diagnostic urgent retenez-vous ? Calculez/estimez le stade de Child-Pugh du patient et expliquez pourquoi l’urée est disproportionnée par rapport à la créatinine.',
        expectedAnswerFr:
          'Hémorragie digestive haute grave par rupture probable de varices œsophagiennes compliquée de choc hémorragique et d’encéphalopathie hépatique déclenchée par le saignement. Child-Pugh actuel : C (≥ 10 pts : bilirubine 48 µmol/L = 2 pts, albumine 26 g/L = 3 pts, TP 44 %/INR 1,85 = 2 pts, ascite modérée = 2 pts, encéphalopathie grade 1–2 = 2 pts → total 11/15, classe C). Urée élevée disproportionnée : liée à la digestion et résorption intestinale des protéines sanguines (hémoglobine) + hypovolémie/hypoperfusion rénale (insuffisance rénale fonctionnelle).',
        keywords: ['varices', 'choc hemorragique', 'child', '11', 'classe c', 'encephalopathie', 'digestion', 'sang', 'uree'],
        explanationFr:
          'Le saignement digestif est un facteur déclenchant classique d’encéphalopathie hépatique chez le cirrhotique par charge ammoniacale.',
        maxPoints: 2,
      },
      {
        id: 'ge-b2',
        section: 'B',
        caseId: 'ge-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Réanimation',
        promptFr:
          'Détaillez la stratégie de transfusion (objectif exact d’Hb et pourquoi), le traitement vasoactif, l’antibioprophylaxie et le geste endoscopique urgent.',
        expectedAnswerFr:
          'Réanimation immédiate : 2 VVP gros calibre, remplissage prudent (ne pas aggraver l’HTP), groupage/RAI. Stratégie transfusionnelle RESTRICTIVE chez le cirrhotique (seuil 7 g/dL, cible 7–9 g/dL) : une surtransfusion élève la pression portale et favorise la récidive hémorragique ! Traitement vasoactif IV dès la suspicion (terlipressine, somatostatine ou octréotide) pendant 2–5 jours. Antibioprophylaxie systématique (ceftriaxone 1 g/j IV pendant 7 jours) pour prévenir l’infection du liquide d’ascite et réduire la mortalité. IPP IV en attente de la confirmation étiologique. Endoscopie (FOGD) dans les 12 heures après stabilisation pour ligature élastique des varices (avec protection des voies aériennes si encéphalopathie/hématémèse massive).',
        keywords: ['restrictive', '7', '9', 'pression portale', 'terlipressine', 'octreotide', 'ceftriaxone', 'ligature', '12 heures'],
        explanationFr:
          'La triade « transfusion restrictive + vasoactif + antibioprophylaxie » avant la ligature endoscopique a transformé le pronostic de la rupture de VO.',
        maxPoints: 3,
      },
      {
        id: 'ge-b3',
        section: 'B',
        caseId: 'ge-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Prévention',
        promptFr:
          'En cas d’hémorragie réfractaire, quelle solution de sauvetage envisagez-vous ? Comment organisez-vous la prophylaxie secondaire à la sortie ?',
        expectedAnswerFr:
          'Sauvetage si échec de la ligature : tamponnement provisoire par sonde de Blackmore (ou prothèse œsophagienne couverte de Danis) en pont vers un TIPS de sauvetage (shunt porto-systémique intrahépatique transjugulaire) ou TIPS précoce (≤ 72 h) car le patient est Child-Pugh C (< 14). Prophylaxie secondaire : reprise de bêtabloquants non cardiosélectifs (propranolol ou carvédilol) + séances répétées de ligature jusqu’à éradication des varices, lactulose pour prévenir l’encéphalopathie, et prise en charge antivirale de l’hépatite B.',
        keywords: ['blackmore', 'danis', 'tips', 'propranolol', 'carvedilol', 'ligature', 'lactulose', 'antiviral'],
        explanationFr:
          'Le TIPS précoce (« pre-emptive TIPS ») améliore nettement la survie des cirrhotiques Child-Pugh C ou B avec saignement actif.',
        maxPoints: 2,
      },
      {
        id: 'ge-c1',
        section: 'C',
        caseId: 'ge-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Diagnostic',
        promptFr:
          'Affirmez le diagnostic positif et étiologique en argumentant sur la biologie et l’échographie. Listez les signes de gravité présents dès H24.',
        expectedAnswerFr:
          'Diagnostic : pancréatite aiguë d’origine biliaire (lithiasique) avec suspicion d’angiocholite / obstruction biliaire associée (lipasémie > 3 N = 40 N + douleur typique ; origine biliaire affirmée par ALAT élevée > 3 N, bilirubine et PAL élevées, et lithiase vésiculaire + VBP dilatée à 9 mm avec doute sur microcalcul). Signes de gravité : tachycardie 116, polypnée 25, SpO2 92 %, épanchement pleural gauche probable, hémoconcentration (Ht 47 %), CRP élevée 215 mg/L, hypocalcémie (1,92 mmol/L), insuffisance rénale (créatinine 19 mg/L), fièvre 38,1 °C.',
        keywords: ['pancreatite aigue', 'biliaire', 'lithiasique', 'alat', 'vbp', 'angiocholite', 'hemoconcentration', 'crp', 'hypocalcemie', 'ira'],
        explanationFr:
          'Chez la femme sans consommation d’alcool, une élévation des ALAT > 3 N possède une très forte valeur prédictive positive pour l’origine biliaire.',
        maxPoints: 2,
      },
      {
        id: 'ge-c2',
        section: 'C',
        caseId: 'ge-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Prise en charge',
        promptFr:
          'Décrivez la prise en charge des 48 premières heures : remplissage, analgésie, nutrition, imagerie programmée et place (ou non) des antibiotiques et de la CPRE.',
        expectedAnswerFr:
          'Hospitalisation en surveillance rapprochée/USC. Remplissage vasculaire modéré guidé par objectifs (Ringer Lactate, éviter la surcharge) avec réévaluation fréquente de la diurèse, Ht et créatinine. Analgésie multimodale efficace (paracétamol + morphiniques IV titrés si besoin). Nutrition : jeûne bref si vomissements incoercibles puis reprise précoce de l’alimentation entérale dès tolérance (ne pas laisser à jeun prolongé inutilement). Pas d’antibioprophylaxie systématique ! Antibiothérapie uniquement si angiocholite avérée ou infection de nécrose prouvée. CPRE avec sphinctérotomie endoscopique en urgence si angiocholite ou ictère obstructif persistant. Scanner abdominal injecté optimalement à H72–H96 pour évaluer la nécrose (CTSI de Balthazar).',
        keywords: ['ringer lactate', 'analgesie', 'morphine', 'enterale', 'pas d\'antibioprophylaxie', 'angiocholite', 'cpre', 'sphincterotomie', 'scanner', '72'],
        explanationFr:
          'Le scanner abdominal est souvent réalisé trop tôt : avant 48–72 h, il peut sous-estimer la nécrose pancréatique.',
        maxPoints: 3,
      },
      {
        id: 'ge-c3',
        section: 'C',
        caseId: 'ge-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Complications & suite',
        promptFr:
          'Citez les complications locales et générales redoutées dans les semaines suivantes et la mesure préventive indispensable avant la sortie.',
        expectedAnswerFr:
          'Complications générales : SDRA, insuffisance rénale aiguë, choc, défaillance multiviscérale, CIVD, thrombose porte/splénique. Complications locales : collections liquidiennes aiguës, pseudokyste pancréatique (> 4 semaines), nécrose pancréatique stérile puis surinfectée, hémorragie sur faux anévrisme artériel, fistule. Prévention indispensable des récidives : cholécystectomie durant la même hospitalisation (si forme légère/résolue) ou dès résolution de l’inflammation aiguë.',
        keywords: ['sdra', 'necrose infectee', 'pseudokyste', 'thrombose', 'faux anevrisme', 'cholecystectomie', 'recidive'],
        explanationFr:
          'Sans cholécystectomie après une pancréatite biliaire, le risque de récidive dans l’année est élevé (25–50 %).',
        maxPoints: 2,
      },
    ],
  },

  hematologie: {
    specialtyId: 'hematologie',
    titleFr: 'Épreuve universitaire d’Hématologie clinique et biologique',
    academicLevelFr: 'Externat avancé / DCEM 3–4 (Semestre 1)',
    instructionsFr:
      'Épreuve écrite complète notée sur 20 points (Partie A : 6 pts · Cas clinique n° 1 : 7 pts · Cas clinique n° 2 : 7 pts). Justifiez vos interprétations hémocytométriques et vos décisions urgentes.',
    durationMinutes: 90,
    clinicalCases: [
      {
        id: 'he-case-1',
        labelFr: 'Cas clinique n° 1',
        titleFr: 'Leucémie aiguë avec CIVD et syndrome hémorragique grave',
        patientIdentityFr: 'Mme C. R., femme de 34 ans, sans profession',
        chiefComplaintFr: 'Gingivorragies spontanées, ecchymoses multiples et fièvre depuis 5 jours.',
        historyFr:
          'La patiente consulte pour une asthénie intense apparue en 3 semaines, associée depuis quelques jours à des saignements des gencives spontanés, des ménorragies abondantes anormales et l’apparition d’ecchymoses diffuses aux membres inférieurs sans traumatisme. Elle est fébrile à 38,6 °C depuis la veille.',
        antecedentsFr: [
          'Aucun antécédent notable',
          'Deux grossesses menées à terme sans complication hémorragique',
          'Aucune prise d’anticoagulant ou d’AINS',
        ],
        functionalSignsFr: [
          'Dyspnée au moindre effort et palpitations',
          'Gingivorragies spontanées et épistaxis récidivantes',
          'Fièvre à 38,6 °C sans foyer évident',
          'Céphalées modérées récentes sans déficit focal',
        ],
        clinicalExamFr: [
          'Pâleur cutanéo-muqueuse marquée',
          'Purpura pétéchial des membres inférieurs et du voile du palais, ecchymoses étendues aux cuisses',
          'Saignements aux points de ponction veineuse',
          'Pas d’hypertrophie gingivale majeure, pas d’adénopathies ni d’hépatosplénomégalie volumineuse',
        ],
        vitals: [
          { labelFr: 'PA', labelEn: 'BP', value: '104/64', unit: 'mmHg', flag: 'normal' },
          { labelFr: 'FC', labelEn: 'HR', value: '114', unit: 'bpm', flag: 'warning' },
          { labelFr: 'FR', labelEn: 'RR', value: '20', unit: '/min', flag: 'normal' },
          { labelFr: 'SpO2', labelEn: 'SpO2', value: '97', unit: '% AA', flag: 'normal' },
          { labelFr: 'T°', labelEn: 'Temp', value: '38,6', unit: '°C', flag: 'warning' },
        ],
        labs: [
          {
            titleFr: 'Hémogramme et bilan d’hémostase d’urgence',
            rows: [
              { param: 'Hémoglobine / VGM', value: '7,2 g/dL / 92 fL', refRange: '12–16 / 80–100', flag: 'critical' },
              { param: 'Leucocytes', value: '3 200 /mm³ (PNN 400 /mm³, blastes 62 %)', refRange: '4–10 000', flag: 'critical' },
              { param: 'Plaquettes', value: '18 G/L', refRange: '150–400', flag: 'critical' },
              { param: 'TP / TCA ratio', value: '48 % / 1,52', refRange: '70–100 % / < 1,2', flag: 'critical' },
              { param: 'Fibrinogène', value: '0,9 g/L', refRange: '2,0–4,0', flag: 'critical' },
              { param: 'D-dimères / PDF', value: '12 400 ng/mL (très élevés)', refRange: '< 500', flag: 'critical' },
              { param: 'Acide urique / LDH', value: '520 µmol/L / 890 UI/L', refRange: '< 360 / < 250', flag: 'high' },
            ],
          },
        ],
        imagingFr: [
          'Frottis sanguin : blastes promyélocytaires hypergranuleux avec nombreux bâtonnets d’Auer disposés en fagots.',
        ],
        totalPoints: 7,
      },
      {
        id: 'he-case-2',
        labelFr: 'Cas clinique n° 2',
        titleFr: 'Anémie macrocytaire arégénérative avec troubles neurologiques',
        patientIdentityFr: 'M. G. D., homme de 64 ans, végétalien depuis 12 ans',
        chiefComplaintFr: 'Asthénie progressive, paresthésies des pieds et troubles de l’équilibre.',
        historyFr:
          'Le patient présente depuis 6 mois une fatigabilité croissante, une dyspnée d’effort, des sensations de brûlures langue/bouche et des fourmillements symétriques des membres inférieurs remontant aux mollets. Depuis quelques semaines, sa marche est devenue instable surtout dans l’obscurité.',
        antecedentsFr: [
          'Régime végétalien strict depuis 12 ans sans supplémentation',
          'Vitiligo localisé aux mains',
          'Thyroïdite d’Hashimoto traitée par lévothyroxine',
        ],
        functionalSignsFr: [
          'Dyspnée d’effort récente et acouphènes',
          'Glossite (langue rouge, lisse et douloureuse)',
          'Paresthésies « en chaussettes » des membres inférieurs',
          'Instabilité à la marche en terrain sombre',
        ],
        clinicalExamFr: [
          'Pâleur cutanéo-muqueuse avec discret subictère conjonctival',
          'Langue dépapillée lisse (glossite de Hunter)',
          'Signe de Romberg positif, ataxie proprioceptive (perte de la sensibilité vibratoire au diapason aux malléoles)',
          'Réflexes achilléens diminués et signe de Babinski bilatéral douteux',
        ],
        vitals: [
          { labelFr: 'PA', labelEn: 'BP', value: '122/74', unit: 'mmHg', flag: 'normal' },
          { labelFr: 'FC', labelEn: 'HR', value: '98', unit: 'bpm', flag: 'warning' },
          { labelFr: 'FR', labelEn: 'RR', value: '18', unit: '/min', flag: 'normal' },
          { labelFr: 'SpO2', labelEn: 'SpO2', value: '97', unit: '% AA', flag: 'normal' },
          { labelFr: 'T°', labelEn: 'Temp', value: '36,8', unit: '°C', flag: 'normal' },
        ],
        labs: [
          {
            titleFr: 'Bilan hématologique et biochimique',
            rows: [
              { param: 'Hémoglobine / VGM', value: '6,8 g/dL / 124 fL', refRange: '13–17 / 80–100', flag: 'critical' },
              { param: 'Réticulocytes', value: '28 G/L', refRange: '20–120 (> 120 si régénératif)', flag: 'low' },
              { param: 'Leucocytes / Plaquettes', value: '3 100 /mm³ / 118 G/L', refRange: '4–10 000 / 150–400', flag: 'low' },
              { param: 'Frottis sanguin', value: 'PNN hypersegmentés, macro-ovalocytes', refRange: 'Normal', flag: 'warning' },
              { param: 'Bilirubine libre / LDH / Haptoglobine', value: '32 µmol/L / 1 420 UI/L / < 0,1 g/L', refRange: 'Normaux', flag: 'high' },
              { param: 'Vitamine B12 / Folates', value: '68 pg/mL / 11 ng/mL', refRange: '200–900 / 4–20', flag: 'critical' },
            ],
          },
        ],
        imagingFr: [
          'FOGD programmée à distance (recherche de gastrite atrophique auto-immune).',
        ],
        totalPoints: 7,
      },
    ],
    questions: [
      {
        id: 'he-a1',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Fondamental',
        promptFr:
          'Expliquez la démarche diagnostique devant une anémie en utilisant les indices érythrocytaires (VGM, CCMH) et le taux de réticulocytes. Citez trois causes d’anémie microcytaire et trois causes d’anémie régénérative.',
        expectedAnswerFr:
          '1) VGM distingue anémie microcytaire (< 80 fL), normocytaire (80–100 fL) et macrocytaire (> 100 fL). 2) Réticulocytes distinguent arégénérative (< 120 G/L : origine centrale) et régénérative (≥ 120 G/L : origine périphérique). Causes microcytaires : carence martiale, inflammation chronique, thalassémie (et anémie sidéroblastique). Causes régénératives : hémorragie aiguë, hémolyse corpusculaire ou extracorpusculaire, phase de récupération d’une carence traitée.',
        keywords: ['vgm', '80', '100', 'reticulocytes', '120', 'martiale', 'inflammatoire', 'thalassemie', 'hemorragie', 'hemolyse'],
        explanationFr:
          'Le couple VGM + réticulocytes évite toute erreur d’exploration inutile et cible immédiatement l’étiologie.',
        maxPoints: 2,
      },
      {
        id: 'he-a2',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Intermédiaire',
        promptFr:
          'Définissez la coagulation intravasculaire disséminée (CIVD) et la neutropénie fébrile. Expliquez les mécanismes biologiques expliquant l’effondrement du fibrinogène et la hausse des D-dimères dans la CIVD.',
        expectedAnswerFr:
          'CIVD : activation systémique excessive de la coagulation entraînant microthromboses diffuses puis consommation des plaquettes et des facteurs de coagulation (fibrinogène bas, TP bas, TCA allongé) et fibrinolyse réactionnelle (hausse massive des D-dimères/PDF) causant un syndrome hémorragique. Neutropénie fébrile : PNN < 0,5 G/L (ou < 1 G/L attendu < 0,5) + température ≥ 38,3 °C unique ou ≥ 38 °C pendant 1 heure ; urgence infectieuse absolue.',
        keywords: ['civd', 'consommation', 'fibrinogene', 'd-dimeres', 'fibrinolyse', 'pnn', '0,5', '38,3', 'urgence'],
        explanationFr:
          'La CIVD combine paradoxalement risque thrombotique microcirculatoire et risque hémorragique cataclysmique.',
        maxPoints: 2,
      },
      {
        id: 'he-a3',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Avancé',
        promptFr:
          'Expliquez la physiopathologie du syndrome de lyse tumorale (SLT), ses critères biologiques et les principes de sa prévention/prise en charge en hématologie.',
        expectedAnswerFr:
          'Physiopathologie : destruction massive et rapide de cellules tumorales (spontanée ou après chimiothérapie dans les LA/lymphomes agressifs) libérant brutalement des constituants intracellulaires : hyperkaliémie, hyperphosphatémie, hyperuricémie (précipitation tubulaire rénale → IRA) et hypocalcémie secondaire (précipitation phosphocalcique). Conséquences : arythmies fatales, convulsions, IRA anurique. Prévention/traitement : hyperhydratation IV vigoureuse (2–3 L/m²/j sans alcalinisation excessive), hypo-uricémiant (allopurinol en prévention risque modéré, rasburicase en urgence si haut risque/hyperuricémie), correction prudente des troubles ioniques et dialyse si réfractaire.',
        keywords: ['hyperkaliemie', 'hyperphosphatemie', 'hyperuricemie', 'hypocalcemie', 'ira', 'hydratation', 'allopurinol', 'rasburicase'],
        explanationFr:
          'Le syndrome de lyse tumorale doit toujours être anticipé avant de démarrer une chimiothérapie sur une tumeur à forte masse proliférative.',
        maxPoints: 2,
      },
      {
        id: 'he-b1',
        section: 'B',
        caseId: 'he-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Diagnostic',
        promptFr:
          'Quel diagnostic précis suspectez-vous d’emblée sur le tableau clinico-biologique et le frottis ? Quelle anomalie cytogénétique moléculaire caractéristique recherchez-vous en urgence ?',
        expectedAnswerFr:
          'Diagnostic : leucémie aiguë promyélocytaire (LAP / LAM3) révélée par une pancytopénie, un syndrome hémorragique sévère (purpura muqueux) et une CIVD grave (plaquettes 18 G/L, fibrinogène 0,9 g/L, TP 48 %, D-dimères très élevés). Morphologie typique : promyélocytes hypergranuleux avec bâtonnets d’Auer en fagots. Anomalie cytogénétique/moléculaire caractéristique : translocation t(15;17)(q24;q21) générant le transcrit de fusion PML-RARA.',
        keywords: ['promyelocytaire', 'lap', 'lam3', 'civd', 'auer', 'fagots', 't(15;17)', 'pml-rara'],
        explanationFr:
          'La LAP est une urgence absolue : la mortalité précoce est essentiellement due aux hémorragies cérébrales liées à la CIVD avant l’efficacité du traitement spécifique.',
        maxPoints: 2,
      },
      {
        id: 'he-b2',
        section: 'B',
        caseId: 'he-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Urgences vitales',
        promptFr:
          'Détaillez votre conduite à tenir immédiate des premières heures : traitement spécifique urgent (sans attendre la confirmation génétique), support transfusionnel et antibiothérapie.',
        expectedAnswerFr:
          '1) Initiation immédiate dès la suspicion cytologique d’acide tout-trans-rétinoïque (ATRA) qui lève rapidement la coagulopathie (en association avec le trioxyde d’arsenic ATO ou chimiothérapie selon risque). 2) Support transfusionnel agressif anti-CIVD : plaquettes pour maintenir > 30–50 G/L, fibrinogène / plasma frais congelé pour fibrinogène > 1,5 g/L, culots globulaires pour Hb > 7–8 g/dL. Éviter les gestes invasifs inutiles (ponction lombaire/VVC non indispensables). 3) Neutropénie fébrile (PNN 400 + 38,6 °C) : hémocultures et antibiothérapie IV large spectre immédiate (ex. pipéracilline-tazobactam ou céfépime) dans l’heure.',
        keywords: ['atra', 'arsenic', 'plaquettes', '30', '50', 'fibrinogene', '1,5', 'pfc', 'neutropenie febrile', 'antibiotique'],
        explanationFr:
          'Dans la LAP, on n’attend JAMAIS la confirmation PCR/caryotype pour administrer l’ATRA devant une forte suspicion clinique et morphologique.',
        maxPoints: 3,
      },
      {
        id: 'he-b3',
        section: 'B',
        caseId: 'he-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Complications',
        promptFr:
          'Quelles sont les trois complications majeures à surveiller au cours du traitement initial de cette leucémie aiguë ?',
        expectedAnswerFr:
          '(1) Hémorragie viscérale/cérébrale fatale secondaire à la CIVD/hyperfibrinolyse ; (2) Syndrome de différenciation (syndrome de l’ATRA : fièvre, dyspnée, œdèmes/prise de poids, infiltrats pulmonaires, hypotension — traité en urgence par dexaméthasone IV) ; (3) Choc septique sur neutropénie fébrile et syndrome de lyse tumorale.',
        keywords: ['hemorragie cerebrale', 'syndrome de differenciation', 'dexamethasone', 'sepsis', 'lyse tumorale'],
        explanationFr:
          'Reconnaître précocement le syndrome de différenciation permet de sauver le patient grâce à une corticothérapie rapide.',
        maxPoints: 2,
      },
      {
        id: 'he-c1',
        section: 'C',
        caseId: 'he-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Analyse biologique',
        promptFr:
          'Interprétez l’ensemble des anomalies biologiques (incluant la pancytopénie et les signes d’hémolyse). Expliquez pourquoi l’haptoglobine est effondrée alors que les réticulocytes sont bas.',
        expectedAnswerFr:
          'Anémie sévère macrocytaire (VGM 124 fL) arégénérative (réticulocytes 28 G/L) avec bicytopénie/pancytopénie (neutropénie + thrombopénie modérée) liée à une carence profonde en vitamine B12 (68 pg/mL). Le frottis (macro-ovalocytes, PNN hypersegmentés) confirme le défaut de synthèse d’ADN (mégaloblastose). Hémolyse INTRAMÉDULLAIRE (avortement intramédullaire / érythropoïèse inefficace) : les érythroblastes mégaloblastiques fragiles sont détruits dans la moelle avant libération → hausse massive LDH + bilirubine libre et effondrement de l’haptoglobine, mais réticulocytes bas car la production efficace reste bloquée !',
        keywords: ['carence b12', 'megaloblastique', 'pancytopenie', 'hemolyse intramedullaire', 'erythropoiese inefficace', 'adn', 'pnn hypersegmentes'],
        explanationFr:
          'C’est le piège classique de l’hématologie : une hémolyse intramédullaire mime une hémolyse périphérique mais reste arégénérative.',
        maxPoints: 2.5,
      },
      {
        id: 'he-c2',
        section: 'C',
        caseId: 'he-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Neurologie & étiologie',
        promptFr:
          'Nommez le syndrome neurologique présenté par ce patient. Malgré le végétalisme, pourquoi une seconde étiologie doit-elle impérativement être recherchée chez ce patient ?',
        expectedAnswerFr:
          'Syndrome neurologique : sclérose combinée de la moelle (atteinte des cordons postérieurs → ataxie proprioceptive, Romberg +, perte pallesthésie, et atteinte pyramidale → Babinski). Seconde étiologie à rechercher impérativement : maladie de Biermer (gastrite auto-immune) devant l’association à d’autres maladies auto-immunes (vitiligo + thyroïdite d’Hashimoto) et la glossite de Hunter ! Examens : anticorps anti-facteur intrinsèque et anti-cellules pariétales, gastrinémie, et FOGD avec biopsies fundiques (dépistage du risque de néoplasie gastrique).',
        keywords: ['sclerose combinee', 'cordons posterieurs', 'pyramidal', 'biermer', 'auto-immune', 'anti-facteur intrinseque', 'biopsies fundiques'],
        explanationFr:
          'L’existence d’un terrain auto-immun (vitiligo, Hashimoto) ne permet jamais de se contenter du régime végétalien comme seule explication.',
        maxPoints: 2.5,
      },
      {
        id: 'he-c3',
        section: 'C',
        caseId: 'he-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Traitement',
        promptFr:
          'Précisez les modalités du traitement substitutif, les précautions face à l’anémie (transfusion ?) et le risque d’une supplémentation isolée en folates.',
        expectedAnswerFr:
          'Supplémentation en vitamine B12 parentérale (cyanocobalamine ou hydroxocobalamine IM : dose de charge quotidienne ou hebdomadaire puis entretien mensuel à vie si Biermer confirmé). Éviter la transfusion systématique (bien tolérée hémodynamiquement et risque de surcharge cardiaque sur anémie chronique), ne transfuser que si décompensation clinique/cardiaque. Surveiller la crise réticulocytaire vers J5–J10 et l’hypokaliémie précoce de recharge. Contre-indication absolue des folates seuls : ils peuvent corriger partiellement l’anémie tout en aggravant de manière irréversible les lésions neurologiques.',
        keywords: ['vitamine b12', 'im', 'a vie', 'crise reticulocytaire', 'hypokaliemie', 'transfusion', 'folates seuls', 'neurologiques'],
        explanationFr:
          'La régression des signes neurologiques est d’autant plus complète que la vitamine B12 parentérale est débutée tôt.',
        maxPoints: 2,
      },
    ],
  },
};
