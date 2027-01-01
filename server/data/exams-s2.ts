import { FullExamBlueprint } from './exams-s1.ts';

export const EXAMS_S2: Record<string, FullExamBlueprint> = {
  cardiologie: {
    specialtyId: 'cardiologie',
    titleFr: 'Épreuve universitaire de Cardiologie — Urgences coronariennes et insuffisance cardiaque',
    academicLevelFr: 'Externat avancé / DCEM 3–4 (Semestre 2)',
    instructionsFr:
      'Épreuve écrite complète notée sur 20 points (Partie A : 6 pts · Cas clinique n° 1 : 7 pts · Cas clinique n° 2 : 7 pts). Analysez soigneusement les données cliniques, électrocardiographiques et biologiques.',
    durationMinutes: 90,
    clinicalCases: [
      {
        id: 'ca-case-1',
        labelFr: 'Cas clinique n° 1',
        titleFr: 'Syndrome coronarien aigu ST+ antérieur compliqué d’insuffisance ventriculaire gauche aiguë',
        patientIdentityFr: 'M. D. P., homme de 61 ans, chauffeur routier',
        chiefComplaintFr: 'Douleur thoracique rétrosternale constrictive intense depuis 2 heures.',
        historyFr:
          'La douleur est survenue au repos à 06h00, en barre rétrosternale, à type d’étau, irradiant dans la mâchoire et le bras gauche, résistante à la trinitrine sublinguale, accompagnée de sueurs froides, de nausées et d’une dyspnée croissante.',
        antecedentsFr: [
          'Tabagisme actif (40 PA)',
          'HTA traitée irrégulièrement',
          'Diabète de type 2 découvert il y a 5 ans',
          'Dyslipidémie non traitée',
        ],
        functionalSignsFr: [
          'Douleur thoracique 9/10 persistante depuis 2 h',
          'Dyspnée aiguë avec orthopnée',
          'Sueurs profuses, sensation de mort imminente',
        ],
        clinicalExamFr: [
          'Patient pâle, couvert de sueurs, polypnéique',
          'Râles crépitants aux deux bases pulmonaires jusqu’à mi-champs (stade Killip II)',
          'Bruits du cœur assourdis, galop B3 audible à la pointe, pas de souffle systolique',
          'Pouls périphériques présents et symétriques',
        ],
        vitals: [
          { labelFr: 'PA', labelEn: 'BP', value: '98/62', unit: 'mmHg', flag: 'warning' },
          { labelFr: 'FC', labelEn: 'HR', value: '108', unit: 'bpm', flag: 'warning' },
          { labelFr: 'FR', labelEn: 'RR', value: '26', unit: '/min', flag: 'warning' },
          { labelFr: 'SpO2', labelEn: 'SpO2', value: '91', unit: '% AA', flag: 'warning' },
          { labelFr: 'T°', labelEn: 'Temp', value: '36,6', unit: '°C', flag: 'normal' },
        ],
        labs: [
          {
            titleFr: 'Bilan biologique à l’admission',
            rows: [
              { param: 'Troponine Ic hs', value: '1 840 ng/L', refRange: '< 14', flag: 'critical' },
              { param: 'Créatinine / Kaliémie', value: '12 mg/L / 4,1 mmol/L', refRange: '7–13 / 3,5–5,0', flag: 'normal' },
              { param: 'Hémoglobine / Plaquettes', value: '14,2 g/dL / 245 G/L', refRange: '13–17 / 150–400', flag: 'normal' },
              { param: 'Glycémie veineuse', value: '2,35 g/L', refRange: '0,70–1,10', flag: 'high' },
            ],
          },
        ],
        imagingFr: [
          'ECG 12 dérivations : rythme sinusal, sus-décalage convexe du segment ST de 4 mm en V1, V2, V3, V4, V5 et DI/aVL avec miroir en DII, DIII, aVF.',
          'Délai estimé d’accès à une salle de coronarographie interventionnelle : 45 minutes.',
        ],
        totalPoints: 7,
      },
      {
        id: 'ca-case-2',
        labelFr: 'Cas clinique n° 2',
        titleFr: 'Œdème aigu pulmonaire cardiogénique sur fibrillation atriale rapide',
        patientIdentityFr: 'Mme R. B., femme de 74 ans',
        chiefComplaintFr: 'Orthopnée brutale et expectorations mousseuses rosées en pleine nuit.',
        historyFr:
          'Suivie pour une insuffisance cardiaque à fraction d’éjection altérée (FEVG 35 %), la patiente est réveillée vers 02h00 du matin par une étouffement majeur imposant la position assise jambes pendantes. Elle reconnaît avoir mangé salé et oublié son diurétique depuis 3 jours.',
        antecedentsFr: [
          'Cardiomyopathie dilatée ischémique (FEVG 35 %)',
          'HTA ancienne',
          'Insuffisance rénale chronique modérée (DFG 48 mL/min)',
        ],
        functionalSignsFr: [
          'Orthopnée majeure, angoisse intense',
          'Toux grasse avec expectorations mousseuses rosées',
          'Palpitations rapides irrégulières ressenties depuis la veille',
        ],
        clinicalExamFr: [
          'Patiente assise, tirage respiratoire, lèvres cyanosées',
          'Râles crépitants en « marée montante » dépassant les sommets des omoplates',
          'Bruits du cœur rapides et totalement irréguliers',
          'Œdèmes des membres inférieurs prenant le godet bilatéraux, turgescence jugulaire',
        ],
        vitals: [
          { labelFr: 'PA', labelEn: 'BP', value: '184/106', unit: 'mmHg', flag: 'critical' },
          { labelFr: 'FC', labelEn: 'HR', value: '142', unit: 'bpm irrég.', flag: 'critical' },
          { labelFr: 'FR', labelEn: 'RR', value: '32', unit: '/min', flag: 'critical' },
          { labelFr: 'SpO2', labelEn: 'SpO2', value: '85', unit: '% AA', flag: 'critical' },
          { labelFr: 'T°', labelEn: 'Temp', value: '36,9', unit: '°C', flag: 'normal' },
        ],
        labs: [
          {
            titleFr: 'Bilan d’urgence',
            rows: [
              { param: 'NT-proBNP', value: '8 400 pg/mL', refRange: '< 300', flag: 'critical' },
              { param: 'Troponine Ic hs', value: '48 ng/L (stable à H3)', refRange: '< 14', flag: 'high' },
              { param: 'Créatinine / Kaliémie', value: '18 mg/L / 4,6 mmol/L', refRange: '6–11 / 3,5–5,0', flag: 'high' },
              { param: 'Gazométrie (AA)', value: 'pH 7,34 / PaO2 54 / PaCO2 42', refRange: 'Normale', flag: 'warning' },
            ],
          },
        ],
        imagingFr: [
          'ECG : fibrillation atriale rapide à 142/min, sans sus-décalage ST.',
          'Radiographie thoracique au lit : syndrome alvéolaire bilatéral péri-hilaire en « ailes de papillon », cardiomégalie, lignes B de Kerley.',
        ],
        totalPoints: 7,
      },
    ],
    questions: [
      {
        id: 'ca-a1',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Fondamental',
        promptFr:
          'Décrivez la classification des syndromes coronariens aigus (SCA) selon l’ECG et la troponine. Quels critères ECG font évoquer un SCA ST+ ?',
        expectedAnswerFr:
          'SCA ST+ (STEMI) : sus-décalage persistant (> 20 min) du segment ST au point J dans ≥ 2 dérivations contiguës (≥ 1 mm sauf V2–V3 où seuils plus élevés) ou bloc de branche gauche nouveau/symptomatique. SCA ST− (NSTEMI) : absence de sus-ST persistant mais élévation/cinétique de troponine. Angor instable : symptômes ischémiques au repos/crescendo sans nécrose (troponine normale).',
        keywords: ['stemi', 'nstemi', 'angor instable', 'point j', '2 derivations', 'contigu', 'troponine'],
        explanationFr:
          'La distinction ST+ vs ST− détermine immédiatement le degré d’urgence de la reperfusion myocardique.',
        maxPoints: 2,
      },
      {
        id: 'ca-a2',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Intermédiaire',
        promptFr:
          'Expliquez la physiopathologie et les 4 piliers médicamenteux modernes de l’insuffisance cardiaque chronique à fraction d’éjection réduite (ICFEr).',
        expectedAnswerFr:
          'Physiopathologie : baisse du débit cardiaque → activation neuro-hormonale délétère (système sympathique et SRAA) → remodelage ventriculaire, rétention hydrosodée, fibrose. Les 4 piliers améliorant la mortalité : (1) IEC ou ARNI (sacubitril-valsartan) ; (2) Bêtabloquants cardiosélectifs (bisoprolol, carvédilol, métoprolol succinate) ; (3) Antagonistes des récepteurs des minéralocorticoïdes (spironolactone/éplérénone) ; (4) Inhibiteurs de SGLT2 (dapagliflozine/empagliflozine).',
        keywords: ['sraa', 'sympathique', 'remodelage', 'arni', 'iec', 'betabloquant', 'spironolactone', 'sglt2'],
        explanationFr:
          'Ces 4 classes thérapeutiques doivent être introduites précocement à doses progressivement titrées.',
        maxPoints: 2,
      },
      {
        id: 'ca-a3',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Avancé',
        promptFr:
          'Décrivez les principes du score CHA₂DS₂-VASc dans la fibrillation atriale et comparez les indications des AVK versus AOD.',
        expectedAnswerFr:
          'CHA₂DS₂-VASc : C (insuffisance cardiaque +1), H (HTA +1), A₂ (âge ≥ 75 +2), D (diabète +1), S₂ (AVC/AIT +2), V (maladie vasculaire +1), A (âge 65–74 +1), Sc (sexe féminin +1). Anticoagulation recommandée si ≥ 2 (homme) ou ≥ 3 (femme). AOD (apixaban, rivaroxaban, dabigatran, édoxaban) en première intention dans la FA non valvulaire (moins d’hémorragies intracrâniennes, pas de suivi INR). AVK obligatoires en cas de rétrécissement mitral modéré/sévère ou valve mécanique.',
        keywords: ['cha2ds2', 'avc', 'aod', 'avk', 'valve mecanique', 'retrecissement mitral', 'hemorragie intracranienne'],
        explanationFr:
          'Le choix de l’anticoagulant dépend impérativement du caractère valvulaire ou non de la fibrillation atriale.',
        maxPoints: 2,
      },
      {
        id: 'ca-b1',
        section: 'B',
        caseId: 'ca-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Diagnostic',
        promptFr:
          'Posez le diagnostic précis, localisez le territoire anatomique et l’artère coronaire probablement occluse. Quelle est la signification de la classe Killip II ?',
        expectedAnswerFr:
          'Syndrome coronarien aigu avec sus-décalage persistant du ST (IDM/STEMI) antéro-septo-apical et latéral haut (V1–V5, DI, aVL) par occlusion aiguë proximale de l’artère interventriculaire antérieure (IVA). Killip II : insuffisance cardiaque gauche modérée (crépitants < 50 % des champs + galop B3), associée à un risque accru de mortalité hospitalière (~15–20 %).',
        keywords: ['stemi', 'anterieur', 'lateral', 'iva', 'proximale', 'killip ii', 'insuffisance cardiaque'],
        explanationFr:
          'L’association DI/aVL et V1–V5 signe une occlusion proximale de l’IVA mettant en péril une large masse myocardique.',
        maxPoints: 2,
      },
      {
        id: 'ca-b2',
        section: 'B',
        caseId: 'ca-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Reperfusion',
        promptFr:
          'Choisissez et justifiez la stratégie de reperfusion optimale (délai ≤ 120 min) et détaillez le traitement antithrombotique et symptomatique immédiat.',
        expectedAnswerFr:
          'Reperfusion : angioplastie primaire (coronarographie + stent actif) en urgence absolue car délai estimé 45 min (< 120 min recommandés). Ne pas attendre la troponine pour reperfuser ! Traitement antithrombotique : aspirine (dose de charge 150–300 mg) + inhibiteur P2Y12 puissant (ticagrélor ou prasugrel) + anticoagulant parentéral (HNF ou énoxaparine). Symptomatique : oxygène titré seulement car SpO2 91 % (objectif 94–98 %), morphinique titré si douleur persistante, diurétique de l’anse prudemment si congestion gênante (éviter les dérivés nitrés agressifs vu PA 98/62).',
        keywords: ['angioplastie primaire', '120', 'aspirine', 'p2y12', 'ticagrelor', 'hnf', 'oxygene', 'pas attendre troponine'],
        explanationFr:
          'Chaque minute gagnée jusqu’à l’ouverture de l’artère (« time is muscle ») réduit la taille de l’infarctus.',
        maxPoints: 3,
      },
      {
        id: 'ca-b3',
        section: 'B',
        caseId: 'ca-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Prévention secondaire',
        promptFr:
          'Citez les complications mécaniques et rythmiques à redouter et résumez le traitement de sortie (ordonnance BASIC).',
        expectedAnswerFr:
          'Complications : TV/FV, choc cardiogénique, troubles de conduction, thrombose de VG, rupture septale/paroi libre, insuffisance mitrale ischémique aiguë, péricardite (Dressler). Ordonnance BASIC : B (Bêtabloquant), A (Double Antiagrégation plaquettaire : aspirine + P2Y12 pendant 12 mois), S (Statine forte dose), I (IEC ou ARNI), C (Contrôle des facteurs de risque : sevrage tabagique absolu, équilibre diabète/HTA, réadaptation cardiaque).',
        keywords: ['fv', 'choc cardiogenique', 'rupture', 'basic', 'statine', 'betabloquant', 'iec', 'sevrage tabagique', 'readaptation'],
        explanationFr:
          'L’ordonnance BASIC et la réadaptation cardiaque réduisent fortement le risque de récidive et de mortalité à 1 an.',
        maxPoints: 2,
      },
      {
        id: 'ca-c1',
        section: 'C',
        caseId: 'ca-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Analyse',
        promptFr:
          'Posez le diagnostic précis et identifiez les deux facteurs déclenchants évidents chez cette patiente. Pourquoi la troponine est-elle légèrement élevée mais stable ?',
        expectedAnswerFr:
          'Diagnostic : œdème aigu du poumon (OAP) cardiogénique hypertensif (poussée hypertensive à 184/106) sur cardiomyopathie à FEVG altérée. Facteurs déclenchants : (1) Fibrillation atriale rapide à 142/min (perte de la systole auriculaire + raccourcissement de la diastole) ; (2) Écart de régime hyposodé et oubli du diurétique depuis 3 jours. Troponine modérément élevée et stable à H3 : souffrance myocardique aiguë de type 2 (augmentation des pressions de remplissage et tachycardie sans nécrose occlusive coronaire aiguë).',
        keywords: ['oap', 'hypertensif', 'fibrillation atriale', 'diuretique', 'sel', 'type 2', 'pressions de remplissage'],
        explanationFr:
          'Il faut systématiquement rechercher un facteur déclenchant devant toute décompensation cardiaque aiguë.',
        maxPoints: 2,
      },
      {
        id: 'ca-c2',
        section: 'C',
        caseId: 'ca-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Traitement urgent',
        promptFr:
          'Détaillez votre prise en charge immédiate (position, oxygène/VNI, vasodilatateurs, diurétiques, gestion de la FA rapide) avec les posologies de principe.',
        expectedAnswerFr:
          'Position assise jambes pendantes, scope/SpO2. Support ventilatoire : VNI (CPAP ou BiPAP) immédiate devant détresse respiratoire et hypoxémie sévère (SpO2 85 %) + O2 titré (cible ≥ 94 %). Vasodilatateur IV (dérivés nitrés / trinitrine IVSE titrée) très indiqué car PA élevée à 184/106 mmHg (baisse précharge et postcharge). Diurétique de l’anse IV (furosémide 40–80 mg IV selon traitement antérieur). Contrôle de la fréquence de la FA : digoxine ou amiodarone (PAS de bêtabloquant IV agressif ni inhibiteur calcique bradycardisant en phase d’OAP aigu !), et anticoagulation efficace.',
        keywords: ['position assise', 'vni', 'cpap', 'derives nitres', 'furosemide', 'amiodarone', 'digoxine', 'pas de betabloquant iv', 'anticoagulation'],
        explanationFr:
          'Dans l’OAP hypertensif, la combinaison VNI + dérivés nitrés IV + furosémide IV soulage spectaculairement la patiente.',
        maxPoints: 3,
      },
      {
        id: 'ca-c3',
        section: 'C',
        caseId: 'ca-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Surveillance & prévention',
        promptFr:
          'Précisez les paramètres de surveillance des 24 premières heures et les conseils éducatifs essentiels pour éviter les réhospitalisations.',
        expectedAnswerFr:
          'Surveillance : conscience, FR, SpO2, PA, FC, courbe de diurèse horaire et poids quotidien, disparition des crépitants, créatinine et kaliémie (risque d’hypokaliémie sous furosémide). Éducation thérapeutique : pesée quotidienne (alerte si prise de +2 kg en 2–3 jours), régime peu salé raisonnable, observance stricte du traitement de fond et des diurétiques, reconnaissance des signes d’alerte (orthopnée, œdèmes), vaccination grippe/pneumocoque.',
        keywords: ['diurese', 'poids', '2 kg', 'kaliemie', 'creatinine', 'regime', 'observance', 'signes d\'alerte'],
        explanationFr:
          'La surveillance quotidienne du poids reste l’outil le plus simple et le plus fiable de prévention des décompensations.',
        maxPoints: 2,
      },
    ],
  },

  'maladies-infectieuses': {
    specialtyId: 'maladies-infectieuses',
    titleFr: 'Épreuve universitaire de Maladies Infectieuses & Tropicales',
    academicLevelFr: 'Externat avancé / DCEM 3–4 (Semestre 2)',
    instructionsFr:
      'Épreuve écrite complète notée sur 20 points (Partie A : 6 pts · Cas clinique n° 1 : 7 pts · Cas clinique n° 2 : 7 pts). Précisez l’ordre chronologique des prélèvements, les urgences antibiotiques et la prévention.',
    durationMinutes: 90,
    clinicalCases: [
      {
        id: 'mi-case-1',
        labelFr: 'Cas clinique n° 1',
        titleFr: 'Méningite purulente communautaire avec signes de gravité chez l’adulte jeune',
        patientIdentityFr: 'M. E. A., étudiant de 22 ans en résidence universitaire',
        chiefComplaintFr: 'Céphalées atroces, fièvre élevée, vomissements et somnolence.',
        historyFr:
          'Début brutal il y a 18 heures par une fièvre avec frissons et céphalées en casque résistant au paracétamol. Apparition ensuite de photophobie, vomissements en jet et, depuis 2 heures, d’une confusion avec quelques lésions cutanées rougeâtres sur les cuisses.',
        antecedentsFr: [
          'Aucun antécédent notable',
          'Vaccinations non mises à jour depuis l’enfance',
          'Vie en chambre collective universitaire',
        ],
        functionalSignsFr: [
          'Céphalées diffuses intenses',
          'Photophobie et phonophobie marquées',
          'Vomissements en jet',
          'Confusion récente',
        ],
        clinicalExamFr: [
          'Glasgow 13/15 (Y3 V4 M6), patient prostré',
          'Raideur de nuque franche, signes de Kernig et de Brudzinski positifs',
          'Quatre éléments purpuriques non effaçables à la vitropression sur les jambes (dont 1 mesurant 4 mm)',
          'Pas de déficit moteur focal ni d’asymétrie pupillaire',
        ],
        vitals: [
          { labelFr: 'PA', labelEn: 'BP', value: '88/52', unit: 'mmHg', flag: 'critical' },
          { labelFr: 'FC', labelEn: 'HR', value: '124', unit: 'bpm', flag: 'critical' },
          { labelFr: 'FR', labelEn: 'RR', value: '24', unit: '/min', flag: 'warning' },
          { labelFr: 'SpO2', labelEn: 'SpO2', value: '95', unit: '% AA', flag: 'normal' },
          { labelFr: 'T°', labelEn: 'Temp', value: '39,8', unit: '°C', flag: 'critical' },
        ],
        labs: [
          {
            titleFr: 'Biologie sanguine et ponction lombaire (LCR trouble)',
            rows: [
              { param: 'Leucocytes sanguins / CRP', value: '21 600 /mm³ / 260 mg/L', refRange: '4–10 000 / < 5', flag: 'critical' },
              { param: 'Plaquettes / TP', value: '112 G/L / 68 %', refRange: '150–400 / 70–100 %', flag: 'low' },
              { param: 'Lactate artériel', value: '3,4 mmol/L', refRange: '< 2,0', flag: 'critical' },
              { param: 'LCR éléments', value: '2 800 /mm³ (94 % PNN altérés)', refRange: '< 5', flag: 'critical' },
              { param: 'Protéinorachie', value: '3,2 g/L', refRange: '0,15–0,45', flag: 'critical' },
              { param: 'Glycorachie / Glycémie', value: '0,18 g/L / 1,10 g/L (rapport 0,16)', refRange: '> 0,5', flag: 'critical' },
              { param: 'Examen direct Gram', value: 'Diplocoques à Gram négatif intra- et extracellulaires', refRange: 'Négatif', flag: 'critical' },
            ],
          },
        ],
        imagingFr: [
          'Pas d’imagerie cérébrale préalable (aucun signe de focalisation ni GCS ≤ 11 ni convulsions).',
        ],
        totalPoints: 7,
      },
      {
        id: 'mi-case-2',
        labelFr: 'Cas clinique n° 2',
        titleFr: 'Paludisme grave à Plasmodium falciparum au retour de zone endémique',
        patientIdentityFr: 'M. L. O., homme de 35 ans, ingénieur',
        chiefComplaintFr: 'Fièvre, ictère, urines foncées et troubles de conscience.',
        historyFr:
          'Rentré d’un séjour professionnel de 3 semaines en Afrique subsaharienne il y a 9 jours sans chimioprophylaxie antipaludique, il a présenté il y a 4 jours une fièvre intermittente traitée par paracétamol seul. Il est amené aux urgences pour agitation suivie d’une somnolence profonde.',
        antecedentsFr: [
          'Aucun antécédent pathologique chronique',
          'Absence de prophylaxie antipaludique et absence de moustiquaire imprégnée',
        ],
        functionalSignsFr: [
          'Fièvre élevée avec sueurs profuses',
          'Céphalées diffuses et courbatures',
          'Vomissements répétés empêchant toute prise orale',
          'Urines « porto / coca-cola »',
        ],
        clinicalExamFr: [
          'Conscience altérée : Glasgow 10/15 (Y2 V3 M5), pas de raideur de nuque franche',
          'Subictère conjonctival franc',
          'Splénomégalie modérée palpable',
          'Extrémités chaudes, TRC 3 s',
        ],
        vitals: [
          { labelFr: 'PA', labelEn: 'BP', value: '102/64', unit: 'mmHg', flag: 'normal' },
          { labelFr: 'FC', labelEn: 'HR', value: '118', unit: 'bpm', flag: 'warning' },
          { labelFr: 'FR', labelEn: 'RR', value: '26', unit: '/min', flag: 'warning' },
          { labelFr: 'SpO2', labelEn: 'SpO2', value: '93', unit: '% AA', flag: 'warning' },
          { labelFr: 'T°', labelEn: 'Temp', value: '39,5', unit: '°C', flag: 'critical' },
          { labelFr: 'Glycémie cap.', labelEn: 'BG', value: '0,44', unit: 'g/L', flag: 'critical' },
        ],
        labs: [
          {
            titleFr: 'Bilan parasitaire et biologique d’urgence',
            rows: [
              { param: 'Goutte épaisse / Frottis', value: 'P. falciparum, parasitémie 8,5 %', refRange: 'Négatif', flag: 'critical' },
              { param: 'Hémoglobine / Plaquettes', value: '6,6 g/dL / 42 G/L', refRange: '13–17 / 150–400', flag: 'critical' },
              { param: 'Bilirubine totale', value: '78 µmol/L', refRange: '< 17', flag: 'critical' },
              { param: 'Créatinine', value: '28 mg/L (248 µmol/L)', refRange: '7–13', flag: 'critical' },
              { param: 'Lactate artériel', value: '4,6 mmol/L', refRange: '< 2,0', flag: 'critical' },
              { param: 'pH / HCO3⁻', value: '7,29 / 14 mmol/L', refRange: 'Normaux', flag: 'critical' },
            ],
          },
        ],
        imagingFr: [
          'Hémocultures prélevées systématiquement à la recherche d’une co-infection bactérienne.',
        ],
        totalPoints: 7,
      },
    ],
    questions: [
      {
        id: 'mi-a1',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Fondamental',
        promptFr:
          'Comparez les profils du LCR (aspect, cellularité, protéinorachie, glycorachie) dans les méningites bactériennes purulentes, virales et tuberculeuses.',
        expectedAnswerFr:
          'Bactérienne purulente : trouble/purulent, > 500–1 000 éléments à majorité PNN (> 80 %), hyperprotéinorachie importante (> 1 g/L), hypoglycorachie franche (rapport LCR/sang < 0,4). Virale : clair, cellularité modérée lymphocytaire, protéinorachie normale ou modérée (< 1 g/L), glycorachie normale (> 0,5). Tuberculeuse : clair/eau de roche, prédominance lymphocytaire (panachée au début), hyperprotéinorachie (> 1 g/L), hypoglycorachie fréquente.',
        keywords: ['trouble', 'pnn', 'hypoglycorachie', 'hyperproteinorachie', 'clair', 'lymphocytaire', 'virale', 'tuberculeuse'],
        explanationFr:
          'La comparaison glycorachie / glycémie simultanée est indispensable pour éviter de sous-estimer une hypoglycorachie.',
        maxPoints: 2,
      },
      {
        id: 'mi-a2',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Intermédiaire',
        promptFr:
          'Énoncez les principaux critères de gravité du paludisme à Plasmodium falciparum (critères OMS / SPILF) et expliquez la physiopathologie du neuropaludisme.',
        expectedAnswerFr:
          'Critères de gravité : troubles de conscience/GCS < 11, convulsions répétées, prostration, détresse respiratoire/OAP, choc/hypotension, hémorragie spontanée, ictère (bili > 50 µmol/L), hémoglobinurie macroscopique, acidose métabolique (pH < 7,35, bicarb < 15), hyperlactatémie (> 2–5 mmol/L), hypoglycémie (< 0,4 g/L), anémie grave (Hb < 5 ou 7 g/dL), IRA (créat > 265 µmol/L), hyperparasitémie (> 4 %). Physiopathologie : cytoadhérence et séquestration des hématies parasitées dans les capillaires cérébraux + inflammation/dysfonction microcirculatoire et hypoxie.',
        keywords: ['gcs', 'convulsions', 'hypoglycemie', 'acidose', 'lactate', 'hyperparasitemie', 'anemie', 'sequestration', 'cytoadherence'],
        explanationFr:
          'Un seul critère de gravité suffit à définir un paludisme grave et impose une hospitalisation en réanimation avec traitement IV.',
        maxPoints: 2,
      },
      {
        id: 'mi-a3',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Avancé',
        promptFr:
          'Expliquez les indications d’une imagerie cérébrale AVANT la ponction lombaire et les risques de retarder l’antibiothérapie dans les méningites bactériennes.',
        expectedAnswerFr:
          'Indications TDM/IRM avant PL : signes de localisation neurologique, crises épileptiques récentes, troubles sévères de la conscience (GCS ≤ 11), signes d’engagement cérébral, immunodépression sévère connue (ou œdème papillaire au fond d’œil). Risques de retarder l’ATB : surmortalité et séquelles neurologiques graves majeures ; donc si indication de scanner ou purpura fulminans, réaliser les hémocultures puis administrer IMMEDIATEMENT l’antibiothérapie IV (et dexaméthasone) AVANT le scanner et la PL.',
        keywords: ['focalisation', 'gcs 11', 'convulsion', 'immunodepression', 'engagement', 'hemocultures', 'antibiotique avant scanner', 'mortalite'],
        explanationFr:
          'La règle absolue est : « ne jamais retarder l’antibiothérapie à cause d’un scanner ou d’une ponction lombaire ».',
        maxPoints: 2,
      },
      {
        id: 'mi-b1',
        section: 'B',
        caseId: 'mi-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Diagnostic',
        promptFr:
          'Posez le diagnostic complet (agent causal + forme grave) et identifiez tous les signes d’alerte justifiant une prise en charge en réanimation.',
        expectedAnswerFr:
          'Méningite purulente communautaire à Neisseria meningitidis (méningocoque — diplocoque Gram négatif) compliquée de PURPURA FULMINANS débutant et de choc septique (PA 88/52, FC 124, lactate 3,4 mmol/L, purpura non effaçable avec élément > 3 mm). C’est une urgence vitale absolue relevant de la réanimation.',
        keywords: ['neisseria meningitidis', 'meningocoque', 'purpura fulminans', 'choc septique', 'vitropression', 'reanimation'],
        explanationFr:
          'Tout purpura fébrile comportant au moins un élément nécrotique ou ecchymotique ≥ 3 mm impose une antibiothérapie IV immédiate même avant la PL.',
        maxPoints: 2,
      },
      {
        id: 'mi-b2',
        section: 'B',
        caseId: 'mi-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Antibiothérapie',
        promptFr:
          'Détaillez l’antibiothérapie probabiliste IV (molécule, dose méningée), la place de la dexaméthasone et la réanimation associée.',
        expectedAnswerFr:
          'Antibiothérapie IV immédiate à posologie méningée : C3G (ceftriaxone 100 mg/kg/j ou céfotaxime 300 mg/kg/j IV). Dexaméthasone IV (0,15 mg/kg toutes les 6 h) à discuter/maintenir seulement selon confirmation (en particulier indiquée avant la 1re dose pour le pneumocoque, souvent arrêtée si méningocoque confirmé chez l’adulte mais non délétère). Réanimation : remplissage cristalloïdes, noradrénaline si PAM < 65 mmHg, correction électrolytique, surveillance rapprochée de la CIVD et de la conscience.',
        keywords: ['ceftriaxone', 'cefotaxime', '100 mg/kg', '300 mg/kg', 'dexamethasone', 'cristalloides', 'noradrenaline'],
        explanationFr:
          'Dans le doute diagnostique initial, la C3G à dose méningée couvre les principaux germes communautaires.',
        maxPoints: 2.5,
      },
      {
        id: 'mi-b3',
        section: 'B',
        caseId: 'mi-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Santé publique',
        promptFr:
          'Quelles mesures d’hygiène, de déclaration et de prophylaxie des sujets contacts en résidence universitaire imposez-vous immédiatement ?',
        expectedAnswerFr:
          'Isolement respiratoire « gouttelettes » (masque chirurgical) pendant les 24 premières heures d’antibiothérapie efficace. Déclaration obligatoire urgente aux autorités sanitaires (ARS). Chimioprophylaxie des sujets contacts proches (≤ 10 jours) : rifampicine 2 jours (ou ceftriaxone/ciprofloxacine en dose unique si contre-indication/grossesse). Vaccination ciblée des sujets contacts si sérogroupe évitable (A, C, W, Y ou B).',
        keywords: ['gouttelettes', '24 heures', 'declaration obligatoire', 'rifampicine', 'ciprofloxacine', 'vaccination', 'contacts'],
        explanationFr:
          'La rapidité de la prophylaxie autour d’un cas de méningocoque empêche la survenue de cas secondaires en collectivité.',
        maxPoints: 2.5,
      },
      {
        id: 'mi-c1',
        section: 'C',
        caseId: 'mi-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Critères de gravité',
        promptFr:
          'Listez TOUS les critères de gravité présents chez ce patient (au moins 6) et justifiez la gravité immédiate.',
        expectedAnswerFr:
          'Paludisme grave à Plasmodium falciparum cumulant 7 critères majeurs : (1) Troubles neurologiques / coma (GCS 10 < 11) ; (2) Hypoglycémie sévère (0,44 g/L — risque de coma et séquelles irréversibles !) ; (3) Hyperparasitémie (8,5 % > 4 %) ; (4) Anémie grave (Hb 6,6 g/dL < 7 g/dL) ; (5) Ictère (bilirubine 78 µmol/L > 50) + hémoglobinurie ; (6) Acidose métabolique sévère (pH 7,29, HCO3⁻ 14) ; (7) Hyperlactatémie (4,6 mmol/L) ; (8) Atteinte rénale sévère (créat 248 µmol/L).',
        keywords: ['gcs', 'hypoglycemie', '8,5', 'anemie', 'ictere', 'acidose', 'lactate', 'renale'],
        explanationFr:
          'Toute fièvre au retour d’une zone tropicale est un paludisme jusqu’à preuve du contraire.',
        maxPoints: 2,
      },
      {
        id: 'mi-c2',
        section: 'C',
        caseId: 'mi-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Traitement spécifique',
        promptFr:
          'Quel est le traitement antipaludique de première intention (molécule, voie, schéma et relais oral) ? Précisez la correction immédiate des urgences vitales.',
        expectedAnswerFr:
          'Première intention : ARTÉSUNATE IV (2,4 mg/kg à H0, H12, H24 puis 1 fois/jour pendant au moins 24 h / 3 doses minimum), nettement supérieur à la quinine IV (moins de mortalité et d’hypoglycémies). Relais oral complet par une combinaison thérapeutique à base d’artémisinine (ACT, ex. artéméther-luméfantrine ou dihydroartémisinine-pipéraquine) dès que possible. Urgences immédiates : resucrage IV urgent (G10 % / G30 %) pour hypoglycémie ! Transfusion de culots globulaires car Hb 6,6 g/dL + acidose/choc. Oxygène titré, surveillance diurèse/créatinine, intubation si GCS ≤ 8.',
        keywords: ['artesunate iv', '2,4 mg/kg', 'h0', 'h12', 'h24', 'act', 'relais oral', 'resucrage', 'g30', 'transfusion'],
        explanationFr:
          'L’artésunate IV a réduit de plus de 30 % la mortalité du paludisme grave par rapport à la quinine.',
        maxPoints: 3,
      },
      {
        id: 'mi-c3',
        section: 'C',
        caseId: 'mi-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Surveillance post-traitement',
        promptFr:
          'Quelle complication retardée spécifique survient après traitement par artésunate IV et quel suivi biologique organisez-vous jusqu’à J28 ?',
        expectedAnswerFr:
          'Complication spécifique tardive : hémolyse retardée post-artésunate (PADH) pouvant survenir entre J7 et J21 (liée à la destruction splénique retardée des hématies « déparasitées »). Suivi obligatoire : frottis/parasitémie à J3, J7 et J28 pour vérifier l’éradication parasitaire, et hémogramme/haptoglobine/LDH hebdomadaires (J7, J14, J21, J28) pour dépister une anémie hémolytique retardée et transfuser si besoin.',
        keywords: ['hemolyse retardee', 'padh', 'j7', 'j14', 'j21', 'j28', 'frottis', 'hemogramme'],
        explanationFr:
          'Le dépistage de l’hémolyse retardée post-artésunate évite une anémie sévère méconnue après la sortie hospitalière.',
        maxPoints: 2,
      },
    ],
  },

  anatomopathologie: {
    specialtyId: 'anatomopathologie',
    titleFr: 'Épreuve universitaire d’Anatomie et Cytologie Pathologiques',
    academicLevelFr: 'Externat avancé / DCEM 3–4 (Semestre 2)',
    instructionsFr:
      'Épreuve écrite complète notée sur 20 points (Partie A : 6 pts · Cas clinique n° 1 : 7 pts · Cas clinique n° 2 : 7 pts). Intégrez rigoureusement l’analyse macroscopique, histologique, immunohistochimique et les classifications pronostiques.',
    durationMinutes: 90,
    clinicalCases: [
      {
        id: 'ap-case-1',
        labelFr: 'Cas clinique n° 1',
        titleFr: 'Carcinome mammaire infiltrant — corrélation anatomo-clinique et biomarqueurs',
        patientIdentityFr: 'Mme V. H., femme de 52 ans, ménopausée',
        chiefComplaintFr: 'Découverte d’un nodule dur irrégulier du quadrant supéro-externe du sein gauche.',
        historyFr:
          'À l’autopalpation, la patiente a noté un nodule indolore fixé aux plans profonds ayant grossi progressivement en 4 mois, avec légère rétraction cutanée en regard et écoulement mamelonnaire sérosanglant récent.',
        antecedentsFr: [
          'Mère décédée d’un cancer de l’ovaire à 56 ans',
          'Nulliparité',
          'Pas de traitement hormonal substitutif',
        ],
        functionalSignsFr: [
          'Nodule indolore de 2,8 cm du quadrant supéro-externe gauche',
          'Rétraction cutanée discrète (aspect en peau d’orange localisé)',
          'Adénopathie axillaire gauche homolatérale dure, mobile',
        ],
        clinicalExamFr: [
          'Tumeur mal limitée, pierreuse, mesurée cliniquement à 28 mm',
          'Sein controlatéral normal',
          'Pas d’hépatomégalie ni de douleur osseuse',
        ],
        vitals: [
          { labelFr: 'PA', labelEn: 'BP', value: '124/78', unit: 'mmHg', flag: 'normal' },
          { labelFr: 'FC', labelEn: 'HR', value: '76', unit: 'bpm', flag: 'normal' },
          { labelFr: 'T°', labelEn: 'Temp', value: '36,7', unit: '°C', flag: 'normal' },
        ],
        labs: [
          {
            titleFr: 'Résultat anatomopathologique sur microbiopsie échoguidée',
            rows: [
              { param: 'Type histologique', value: 'Carcinome infiltrant de type non spécifique (ex-canalaire)', refRange: '—', flag: 'critical' },
              { param: 'Grade SBR modifié (Elston-Ellis)', value: 'Diff. 3 + Pléo. 3 + Mit. 2 = Score 8 (Grade III)', refRange: '3–9', flag: 'critical' },
              { param: 'Récepteurs hormonaux (RE / RP)', value: 'RE : 0 % · RP : 0 %', refRange: 'Positif ≥ 1 %', flag: 'warning' },
              { param: 'Statut HER2 (IHC / FISH)', value: 'Score 3+ (marquage membranaire complet fort > 10 %)', refRange: '0 / 1+', flag: 'critical' },
              { param: 'Index de prolifération Ki-67', value: '45 %', refRange: '< 14–20 %', flag: 'high' },
            ],
          },
        ],
        imagingFr: [
          'Mammographie/échographie : masse spiculée ACR 5 de 26 mm avec microcalcifications polymorphes et ganglion axillaire suspect (cortical épaissi).',
        ],
        totalPoints: 7,
      },
      {
        id: 'ap-case-2',
        labelFr: 'Cas clinique n° 2',
        titleFr: 'Adénopathie cervicale chronique avec granulomatose nécrosante vs lymphome',
        patientIdentityFr: 'M. A. S., homme de 38 ans, non-fumeur',
        chiefComplaintFr: 'Masse latéro-cervicale gauche indolore évoluant depuis 3 mois.',
        historyFr:
          'Apparition progressive de plusieurs adénopathies cervicales fermes, initialement isolées puis confluentes, accompagnées d’une fièvre vespérale modérée, d’un prurit nocturne et d’une perte de poids de 4 kg.',
        antecedentsFr: [
          'Aucun antécédent notable',
          'Pas de contage tuberculeux familial documenté',
        ],
        functionalSignsFr: [
          'Tuméfaction cervicale gauche indolore',
          'Prurit persistant, sueurs nocturnes abondantes',
          'Amaigrissement involontaire de 4 kg en 3 mois',
        ],
        clinicalExamFr: [
          'Polyadénopathie sus-claviculaire et jugulo-carotidienne gauche ferme, mobile, indolore (plus grande = 3,5 cm)',
          'Rate discrètement palpable, foie normal',
          'Absence de lésion ORL macroscopique visible',
        ],
        vitals: [
          { labelFr: 'PA', labelEn: 'BP', value: '118/72', unit: 'mmHg', flag: 'normal' },
          { labelFr: 'FC', labelEn: 'HR', value: '88', unit: 'bpm', flag: 'normal' },
          { labelFr: 'T°', labelEn: 'Temp', value: '38,0', unit: '°C', flag: 'warning' },
        ],
        labs: [
          {
            titleFr: 'Examen anatomopathologique après biopsie-exérèse ganglionnaire entière',
            rows: [
              { param: 'Architecture ganglionnaire', value: 'Effacée par bandes de fibrose collagène délimitant des nodules', refRange: 'Normal', flag: 'critical' },
              { param: 'Cellules tumorales', value: 'Cellules géantes binucléées en « yeux de hibou » (Reed-Sternberg) et lacunaires', refRange: 'Absentes', flag: 'critical' },
              { param: 'Immunohistochimie (IHC)', value: 'CD30 (+), CD15 (+), PAX5 (+ faible), CD20 (−), CD45 (−)', refRange: '—', flag: 'critical' },
              { param: 'VS / LDH', value: '68 mm à H1 / 380 UI/L', refRange: '< 20 / < 250', flag: 'high' },
            ],
          },
        ],
        imagingFr: [
          'TEP-TDM programmée pour bilan d’extension (classification d’Ann Arbor).',
        ],
        totalPoints: 7,
      },
    ],
    questions: [
      {
        id: 'ap-a1',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Fondamental',
        promptFr:
          'Comparez l’inflammation aiguë et l’inflammation chronique granulomateuse. Décrivez la composition d’un granulome épithélioïde et gigantocellulaire et donnez trois étiologies majeures.',
        expectedAnswerFr:
          'Inflammation aiguë : réponse vasculo-exsudative rapide (œdème, congestion, diapédèse de PNN). Inflammation chronique granulomateuse : réponse cellulaire prolongée (lymphocytes, macrophages activés). Granulome épithélioïde et gigantocellulaire : amas centré par des histiocytes transformés en cellules épithélioïdes + cellules géantes multinucléées (Langhans en fer à cheval), entouré d’une couronne lymphocytaire T, avec ou sans nécrose centrale. Étiologies : tuberculose (nécrose caséeuse), sarcoïdose (sans nécrose caséeuse), maladie de Crohn / lèpre / réaction à corps étranger.',
        keywords: ['pnn', 'epithelioide', 'langhans', 'couronne lymphocytaire', 'tuberculose', 'caseum', 'sarcoidose', 'crohn'],
        explanationFr:
          'La présence ou l’absence de nécrose caséeuse est la clé morphologique fondamentale du diagnostic étiologique.',
        maxPoints: 2,
      },
      {
        id: 'ap-a2',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Intermédiaire',
        promptFr:
          'Comparez les caractéristiques morphologiques et biologiques d’une tumeur bénigne versus une tumeur maligne. Expliquez le rôle du grade histopronostique vs le stade TNM.',
        expectedAnswerFr:
          'Bénigne : bien limitée, encapsulée, croissance lente refoulant les tissus sans les envahir, différenciée, sans métastases, mitoses rares normales. Maligne : mal limitée, infiltrante, croissance rapide, atypies cytonucléaires, mitoses nombreuses/anormales, nécrose, potentiel métastatique. Le GRADE histologique évalue l’agressivité intrinsèque de la cellule tumorale (différenciation, atypies, mitoses) ; le STADE TNM évalue l’extension anatomique (T taille/envahissement, N ganglions, M métastases à distance).',
        keywords: ['encapsulee', 'infiltrante', 'atypies', 'mitoses', 'metastase', 'grade', 'differenciation', 'tnm', 'extension'],
        explanationFr:
          'Ne jamais confondre grade (morphologie tumorale) et stade (extension anatomique).',
        maxPoints: 2,
      },
      {
        id: 'ap-a3',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Avancé',
        promptFr:
          'Décrivez les principes techniques et les trois grands objectifs médicaux de l’immunohistochimie (IHC) en pathologie tumorale.',
        expectedAnswerFr:
          'Principe : détection in situ d’antigènes tissulaires à l’aide d’anticorps spécifiques couplés à un système de révélation colorimétrique (peroxydase/DAB) sur coupes fixées en formol et incluses en paraffine. 3 objectifs : (1) Diagnostique (typifier une tumeur indifférenciée : cytokératines = carcinome, CD45 = lymphome, S100/SOX10 = mélanome) ; (2) Pronostique (Ki-67, p53) ; (3) Théranostique / prédictif de réponse (RE/RP, HER2, PD-L1, statut MMR).',
        keywords: ['anticorps', 'antigene', 'in situ', 'paraffine', 'diagnostique', 'pronostique', 'theranostique', 'her2', 'cytokeratine'],
        explanationFr:
          'L’IHC est devenue indissociable de la médecine de précision et du choix des thérapies ciblées.',
        maxPoints: 2,
      },
      {
        id: 'ap-b1',
        section: 'B',
        caseId: 'ap-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Interprétation',
        promptFr:
          'Interprétez le grade SBR (Elston-Ellis) et le phénotype moléculaire de ce carcinome mammaire. Quel est le risque pronostique intrinsèque ?',
        expectedAnswerFr:
          'Carcinome mammaire infiltrant de type non spécifique, haut grade histopronostique SBR III (score 8 = peu différencié, pléomorphisme sévère, activité mitotique intermédiaire), index Ki-67 élevé (45 %). Phénotype moléculaire : HER2-enrichi (RE−, RP−, HER2 3+ surexprimé). C’est une tumeur intrinsèquement agressive à fort risque de récidive précoce, MAIS hautement sensible aux thérapies ciblées anti-HER2.',
        keywords: ['sbr iii', 'peu differencie', 'ki-67', 'her2-enrichi', 're-', 'agressif', 'sensible', 'anti-her2'],
        explanationFr:
          'La surexpression HER2 était autrefois un facteur de très mauvais pronostic ; les anticorps anti-HER2 l’ont transformée en cible thérapeutique majeure.',
        maxPoints: 2.5,
      },
      {
        id: 'ap-b2',
        section: 'B',
        caseId: 'ap-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Pré-analytique & marge',
        promptFr:
          'Expliquez les exigences pré-analytiques indispensables sur la pièce/biopsie pour garantir la fiabilité de RE/RP/HER2, et les éléments à analyser sur la pièce opératoire définitive.',
        expectedAnswerFr:
          'Pré-analytique : temps d’ischémie froide < 1 heure, fixation immédiate en formol tamponné 10 % pendant 6 à 72 heures (ni sous-fixation ni sur-fixation). Sur pièce opératoire : taille tumorale exacte (pT), marges d’exérèse chirurgicales (R0 si marges saines), emboles vasculaires/lymphatiques, composante in situ associée, invasion périneurale, statut ganglionnaire (pN : ganglion sentinelle/curage avec macrométastase/micrométastase).',
        keywords: ['ischemie froide', 'formol tamponne', '6', '72', 'marges', 'emboles', 'ganglion sentinelle', 'pt', 'pn'],
        explanationFr:
          'Une mauvaise fixation fausse durablement le statut HER2 et les récepteurs hormonaux, compromettant tout le traitement.',
        maxPoints: 2.5,
      },
      {
        id: 'ap-b3',
        section: 'B',
        caseId: 'ap-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Impact thérapeutique',
        promptFr:
          'Quelles conséquences directes a ce profil anatomopathologique sur le traitement adjuvant/néoadjuvant et le conseil génétique ?',
        expectedAnswerFr:
          'Thérapie ciblée anti-HER2 indispensable (trastuzumab ± pertuzumab) associée à une chimiothérapie (souvent en situation néoadjuvante vu la taille > 2 cm et N+ suspect). Pas d’hormonothérapie (RE− et RP−). Consultation d’oncogénétique impérative pour recherche BRCA1/BRCA2 (antécédent maternel de cancer de l’ovaire à 56 ans).',
        keywords: ['trastuzumab', 'pertuzumab', 'chimiotherapie', 'neoadjuvante', 'pas d\'hormonotherapie', 'oncogenetique', 'brca'],
        explanationFr:
          'La réunion de concertation pluridisciplinaire (RCP) décide du traitement sur la base exacte du compte rendu anatomopathologique.',
        maxPoints: 2,
      },
      {
        id: 'ap-c1',
        section: 'C',
        caseId: 'ap-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Diagnostic',
        promptFr:
          'Posez le diagnostic précis (type et sous-type histologique) et justifiez-le par la morphologie et l’immunohistochimie.',
        expectedAnswerFr:
          'Lymphome de Hodgkin classique, sous-type scléronodulaire (bandes de fibrose collagène découpant des nodules + cellules lacunaires). Diagnostic confirmé par la présence de cellules de Reed-Sternberg (binucléées en « yeux de hibou ») exprimant CD30+, CD15+, PAX5+ faible, et négatives pour CD20 et CD45 (profil typique du Hodgkin classique).',
        keywords: ['hodgkin classique', 'scleronodulaire', 'reed-sternberg', 'yeux de hibou', 'cd30', 'cd15', 'cd20', 'cd45', 'pax5'],
        explanationFr:
          'L’exérèse ganglionnaire entière (et non une simple cytoponction) est obligatoire pour analyser l’architecture et classer un lymphome.',
        maxPoints: 2.5,
      },
      {
        id: 'ap-c2',
        section: 'C',
        caseId: 'ap-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Diagnostics différentiels',
        promptFr:
          'Quel diagnostic infectieux et quels autres lymphomes fallait-il impérativement écarter ? Expliquez comment l’IHC les distingue.',
        expectedAnswerFr:
          'Infectieux : adénite tuberculeuse (absence de granulome caséeux et de BAAR). Autres lymphomes : (1) Lymphome anaplasique à grandes cellules (CD30+ mais CD15− et marqueurs T/ALK présents) ; (2) Lymphome B à grandes cellules médiastinal/ganglionnaire (CD20+ fort diffus, CD45+, CD15−) ; (3) Lymphome de Hodgkin à prédominance lymphocytaire nodulaire (CD20+, CD45+, CD30−, CD15−).',
        keywords: ['tuberculose', 'anaplasique', 'alk', 'cd20', 'lbcl', 'predominance lymphocytaire'],
        explanationFr:
          'CD30 seul ne suffit pas à affirmer un Hodgkin ; c’est le panel complet (CD30/CD15/PAX5/CD20/CD45) qui tranche.',
        maxPoints: 2.5,
      },
      {
        id: 'ap-c3',
        section: 'C',
        caseId: 'ap-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Pronostic',
        promptFr:
          'Que signifie la présence des symptômes généraux chez ce patient dans la classification d’Ann Arbor et quel est le pronostic global ?',
        expectedAnswerFr:
          'Fièvre, sueurs nocturnes et amaigrissement > 10 % constituent les signes B (sous-stade B dans Ann Arbor, ex. II B ou III B selon TEP-TDM ; le prurit isolé n’est pas un signe B). Le pronostic global du lymphome de Hodgkin classique reste très favorable (taux de guérison élevé > 80–90 % grâce aux protocoles ABVD / BEACOPP adaptés au stade et à la TEP précoce).',
        keywords: ['signes b', 'ann arbor', 'prurit', 'tep', 'abvd', 'guerison', 'favorable'],
        explanationFr:
          'Le prurit est un signe classique mais ne compte pas parmi les trois critères officiels définissant le stade B.',
        maxPoints: 2,
      },
    ],
  },

  'uro-nephrologie': {
    specialtyId: 'uro-nephrologie',
    titleFr: 'Épreuve universitaire d’Uro-Néphrologie — Syndromes glomérulaires et IRA',
    academicLevelFr: 'Externat avancé / DCEM 3–4 (Semestre 2)',
    instructionsFr:
      'Épreuve écrite complète notée sur 20 points (Partie A : 6 pts · Cas clinique n° 1 : 7 pts · Cas clinique n° 2 : 7 pts). Analysez les bilans rénaux, urinaires et hydro-électrolytiques avec rigueur.',
    durationMinutes: 90,
    clinicalCases: [
      {
        id: 'un-case-1',
        labelFr: 'Cas clinique n° 1',
        titleFr: 'Syndrome néphrotique pur de l’adulte jeune avec complication thrombotique',
        patientIdentityFr: 'M. T. K., homme de 26 ans',
        chiefComplaintFr: 'Œdèmes diffus des paupières et des jambes avec douleur lombaire gauche.',
        historyFr:
          'Depuis 3 semaines, le patient constate un gonflement matinal des paupières puis des membres inférieurs, une prise de poids de 8 kg et des urines très mousseuses. Depuis 24 heures, il décrit une douleur aiguë du flanc gauche associée à une hématurie macroscopique.',
        antecedentsFr: [
          'Terrain atopique (rhinite allergique)',
          'Aucun antécédent néphrologique ni diabète',
          'Aucune prise d’AINS récente',
        ],
        functionalSignsFr: [
          'Œdèmes blancs mous indolores prenant le godet',
          'Urines mousseuses puis rosées depuis 24 h',
          'Douleur vive du flanc gauche sans fièvre',
        ],
        clinicalExamFr: [
          'Prise de poids +8 kg, œdèmes déclives majeurs, épanchement pleural minime bilatéral',
          'Sensibilité modérée du flanc gauche',
          'Absence de purpura cutané, pas d’arthralgies',
        ],
        vitals: [
          { labelFr: 'PA', labelEn: 'BP', value: '122/76', unit: 'mmHg', flag: 'normal' },
          { labelFr: 'FC', labelEn: 'HR', value: '96', unit: 'bpm', flag: 'normal' },
          { labelFr: 'FR', labelEn: 'RR', value: '18', unit: '/min', flag: 'normal' },
          { labelFr: 'SpO2', labelEn: 'SpO2', value: '96', unit: '% AA', flag: 'normal' },
          { labelFr: 'T°', labelEn: 'Temp', value: '37,1', unit: '°C', flag: 'normal' },
        ],
        labs: [
          {
            titleFr: 'Bilan néphrologique',
            rows: [
              { param: 'Protéinurie des 24 h', value: '9,4 g/24 h', refRange: '< 0,15 g/24 h', flag: 'critical' },
              { param: 'Albuminémie / Protidémie', value: '18 g/L / 46 g/L', refRange: '35–50 / 60–80', flag: 'critical' },
              { param: 'Créatinine / DFG', value: '10 mg/L / 102 mL/min', refRange: '7–13 / > 90', flag: 'normal' },
              { param: 'Cholestérol total / LDL', value: '3,8 g/L / 2,7 g/L', refRange: '< 2,0 / < 1,3', flag: 'high' },
              { param: 'ECBU initial (avant 24 h)', value: 'Pas d’hématurie ni cylindres hématiques', refRange: 'Normal', flag: 'normal' },
              { param: 'D-dimères', value: '4 200 ng/mL', refRange: '< 500', flag: 'critical' },
            ],
          },
        ],
        imagingFr: [
          'Écho-Doppler veineux rénal : suspicion de thrombus dans la veine rénale gauche avec rein gauche augmenté de volume.',
        ],
        totalPoints: 7,
      },
      {
        id: 'un-case-2',
        labelFr: 'Cas clinique n° 2',
        titleFr: 'Insuffisance rénale aiguë obstructive fébrile vs néphrite — globe et dilatation bilatérale',
        patientIdentityFr: 'M. P. R., homme de 72 ans',
        chiefComplaintFr: 'Anurie depuis 24 heures, dyspnée modérée et malaise.',
        historyFr:
          'Patient suivi pour adénome de la prostate négligé et lombalgies chroniques traitées depuis 10 jours par ibuprofène. Il signale une diminution progressive du jet urinaire puis un arrêt complet des urines depuis hier matin, accompagné de nausées et de faiblesse musculaire généralisée.',
        antecedentsFr: [
          'Hypertrophie bénigne de la prostate évoluée',
          'HTA sous valsartan 160 mg/j',
          'Automédication par AINS depuis 10 jours',
        ],
        functionalSignsFr: [
          'Anurie depuis 24 heures',
          'Douleur sus-pubienne sourde et pesanteur pelvienne',
          'Nausées, paresthésies péribuccales, asthénie musculaire',
        ],
        clinicalExamFr: [
          'Masse hypogastrique rénitente à convexité supérieure mate à la percussion (globe vésical)',
          'Râles crépitants discrets aux bases',
          'Toucher rectal : prostate volumineuse lisse souple homogène',
        ],
        vitals: [
          { labelFr: 'PA', labelEn: 'BP', value: '164/92', unit: 'mmHg', flag: 'warning' },
          { labelFr: 'FC', labelEn: 'HR', value: '56', unit: 'bpm', flag: 'warning' },
          { labelFr: 'FR', labelEn: 'RR', value: '24', unit: '/min', flag: 'warning' },
          { labelFr: 'SpO2', labelEn: 'SpO2', value: '93', unit: '% AA', flag: 'warning' },
          { labelFr: 'T°', labelEn: 'Temp', value: '37,2', unit: '°C', flag: 'normal' },
        ],
        labs: [
          {
            titleFr: 'Bilan biologique et ECG en urgence',
            rows: [
              { param: 'Créatinine (base 11 mg/L)', value: '68 mg/L (601 µmol/L)', refRange: '7–13', flag: 'critical' },
              { param: 'Urée sanguine', value: '2,45 g/L', refRange: '0,15–0,45', flag: 'critical' },
              { param: 'Kaliémie', value: '6,8 mmol/L', refRange: '3,5–5,0', flag: 'critical' },
              { param: 'HCO3⁻ / pH', value: '14 mmol/L / 7,28', refRange: '22–26 / 7,35–7,45', flag: 'critical' },
              { param: 'ECG 12 dérivations', value: 'Ondes T amples pointues, élargissement QRS à 130 ms', refRange: 'Normal', flag: 'critical' },
            ],
          },
        ],
        imagingFr: [
          'Échographie vésico-rénale : globe vésical de 1 100 mL et urétéro-hydronéphrose bilatérale symétrique.',
        ],
        totalPoints: 7,
      },
    ],
    questions: [
      {
        id: 'un-a1',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Fondamental',
        promptFr:
          'Définissez le syndrome néphrotique (pur vs impur) et expliquez le mécanisme physiopathologique des œdèmes et de la thrombophilie.',
        expectedAnswerFr:
          'Définition : protéinurie massive > 3 g/24 h (ou > 50 mg/kg/j chez l’enfant) + hypoalbuminémie < 30 g/L (et hypoprotidémie < 60 g/L). Pur : absence d’hématurie, d’HTA et d’insuffisance rénale organique. Impur : présence d’au moins un de ces trois éléments. Œdèmes : baisse de la pression oncotique plasmatique et activation du SRAA / rétention hydrosodée primaire (canal ENaC). Thrombophilie : fuite urinaire d’antithrombine III, protéine C/S, et synthèse hépatique accrue de fibrinogène/facteurs procoagulants.',
        keywords: ['3 g', '30 g/l', 'pur', 'impur', 'hematurie', 'hta', 'pression oncotique', 'enac', 'antithrombine'],
        explanationFr:
          'La distinction pur vs impur guide immédiatement l’enquête histologique et l’indication de ponction-biopsie rénale.',
        maxPoints: 2,
      },
      {
        id: 'un-a2',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Intermédiaire',
        promptFr:
          'Comparez l’insuffisance rénale aiguë (IRA) fonctionnelle, organique (NTA) et obstructive sur le plan physiopathologique, échographique et des indices urinaires.',
        expectedAnswerFr:
          'Fonctionnelle (pré-rénale) : hypoperfusion rénale sans lésion parenchymateuse ; reins normaux sans dilatation ; Na/K urinaire < 1, urée/créat plasmatique élevé, FE Na < 1 %. Organique (nécrose tubulaire aiguë) : lésion tubulaire ischémique/toxique ; pas de dilatation ; Na/K > 1, FE Na > 1–2 %, cylindres granuleux. Obstructive (post-rénale) : obstacle sur les voies excrétrices ; dilatation des cavités pyélocalicielles (échographie systématique !).',
        keywords: ['hypoperfusion', 'nta', 'obstructive', 'dilatation', 'echographie', 'na/k', 'fe na'],
        explanationFr:
          'L’échographie rénale doit être systématique devant toute IRA pour ne jamais méconnaître un obstacle curable.',
        maxPoints: 2,
      },
      {
        id: 'un-a3',
        section: 'A',
        kind: 'theory',
        difficultyLabelFr: 'Avancé',
        promptFr:
          'Énoncez les 5 indications absolues d’épuration extrarénale (hémodialyse) en urgence devant une insuffisance rénale aiguë (moyen mnémotechnique AEIOU).',
        expectedAnswerFr:
          'Indications urgentes (AEIOU) : A (Acidose métabolique sévère réfractaire, pH < 7,15–7,20) ; E (Électrolytes : hyperkaliémie menaçante avec signes ECG réfractaire au traitement médical) ; I (Intoxication dialysable : lithium, méthanol, éthylène glycol, salicylés) ; O (Overload : surcharge hydrosodée / OAP réfractaire aux diurétiques) ; U (Urémie symptomatique grave : encéphalopathie urémique, péricardite urémique, hémorragie).',
        keywords: ['acidose', 'hyperkaliemie', 'intoxication', 'oap', 'surcharge', 'pericardite', 'encephalopathie'],
        explanationFr:
          'Le chiffre de créatinine seul ne constitue pas une indication absolue de dialyse : ce sont les complications vitales qui dictent l’urgence.',
        maxPoints: 2,
      },
      {
        id: 'un-b1',
        section: 'B',
        caseId: 'un-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Diagnostic',
        promptFr:
          'Posez le diagnostic syndromique et identifiez la complication aiguë qui vient de survenir. Quelle glomérulonéphrite primitive suspectez-vous en priorité chez cet adulte ?',
        expectedAnswerFr:
          'Syndrome néphrotique initialement PUR (protéinurie 9,4 g/24 h, albuminémie 18 g/L, pas d’HTA, DFG normal, pas d’hématurie initiale) compliqué brutalement d’une THROMBOSE DE LA VEINE RÉNALE GAUCHE (douleur flanc gauche + hématurie macroscopique récente + D-dimères élevés + Doppler évocateur). Chez l’adulte jeune : lésions glomérulaires minimes (LGM) possible vu atopie, mais aussi glomérulonéphrite extramembraneuse (GEM — la plus thrombogène !) ou HSF → la PBR est indispensable.',
        keywords: ['syndrome nephrotique', 'pur', 'thrombose', 'veine renale', 'gem', 'lgm', 'hsf', 'pbr'],
        explanationFr:
          'Contrairement à l’enfant, la ponction-biopsie rénale (PBR) est systématique chez l’adulte présentant un syndrome néphrotique.',
        maxPoints: 2.5,
      },
      {
        id: 'un-b2',
        section: 'B',
        caseId: 'un-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Confirmation & bilan',
        promptFr:
          'Quels examens complémentaires de confirmation vasculaire, étiologique et avant PBR réalisez-vous ?',
        expectedAnswerFr:
          'Confirmation vasculaire : angio-TDM abdominale (ou angioscanner thoraco-abdominal pour éliminer une embolie pulmonaire associée). Bilan étiologique : sérologies VIH, VHB, VHC, anticorps anti-PLA2R (si GEM), bilan auto-immun (AAN, complément C3/C4), électrophorèse des protéines sériques, glycémie/HbA1c. PBR après contrôle du bilan d’hémostase (et fenêtre d’anticoagulation organisée).',
        keywords: ['angioscanner', 'embolie pulmonaire', 'vih', 'vhb', 'pla2r', 'aan', 'complement', 'pbr'],
        explanationFr:
          'L’anticoagulation complique le timing de la PBR mais ne doit jamais être retardée en cas de thrombose aiguë confirmée.',
        maxPoints: 2,
      },
      {
        id: 'un-b3',
        section: 'B',
        caseId: 'un-case-1',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 1 — Traitement',
        promptFr:
          'Détaillez votre traitement anticoagulant, symptomatique et antiprotéinurique (et le principe du traitement de fond selon l’histologie).',
        expectedAnswerFr:
          'Anticoagulation curative urgente : HNF IVSE (car hypoalbuminémie sévère + risque de procédure PBR) puis relais AVK/anticoagulant prolongé tant que l’albuminémie reste < 20–25 g/L. Symptomatique : restriction hydrosodée modérée (régime pauvre en sel), diurétique de l’anse prudemment si œdèmes invalidants (éviter hypovolémie qui favorise la thrombose !), blocage du SRAA (IEC/ARA2 antiprotéinurique une fois l’état volémique stable), statine si dyslipidémie prolongée. Traitement étiologique après résultat de la PBR (corticothérapie pour LGM, immunosuppresseurs/rituximab si GEM).',
        keywords: ['anticoagulation', 'hnf', 'sel', 'diuretique', 'hypovolemie', 'iec', 'corticotherapie', 'rituximab'],
        explanationFr:
          'Une déplétion diurétique trop rapide augmente l’hémoconcentration et aggrave le risque thrombotique.',
        maxPoints: 2.5,
      },
      {
        id: 'un-c1',
        section: 'C',
        caseId: 'un-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Analyse physiopathologique',
        promptFr:
          'Décrivez les trois mécanismes aggravants qui convergent dans cette IRA grave et analysez l’urgence ECG.',
        expectedAnswerFr:
          '1) Obstacle mécanique bas (globe vésical aigu de 1 100 mL sur hypertrophie bénigne de la prostate) responsable de l’urétéro-hydronéphrose bilatérale ; 2) Facteurs néphrotoxiques/fonctionnels aggravants majeurs : association AINS (vasoconstriction artériole afférente) + ARA2/valsartan (vasodilatation artériole efférente) qui effondre la pression de filtration glomérulaire. Urgence vitale immédiate : hyperkaliémie sévère à 6,8 mmol/L AVEC signes de toxicité myocardique à l’ECG (QRS élargi à 130 ms = risque imminent de FV/asystolie !).',
        keywords: ['obstructive', 'globe', 'hbp', 'ains', 'ara2', 'afferente', 'efferente', 'hyperkaliemie', 'qrs elargi'],
        explanationFr:
          'L’élargissement du QRS est une urgence absolue exigeant une injection IV de calcium dans la seconde.',
        maxPoints: 2,
      },
      {
        id: 'un-c2',
        section: 'C',
        caseId: 'un-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Urgences immédiates',
        promptFr:
          'Hiérarchisez minute par minute votre prise en charge (hyperkaliémie, levée d’obstacle et ses précautions, arrêt des médicaments, place de la dialyse).',
        expectedAnswerFr:
          '1) Cardioprotection immédiate : gluconate ou chlorure de calcium IV lent sous scope continu (protège le myocarde en 1–3 min). 2) Transfert intracellulaire : insuline + sérum glucosé IV (± salbutamol nébulisé) et bicarbonate IV discutable (acidose pH 7,28 + surcharge à surveiller). 3) Levée d’obstacle urgente : sondage urinaire vésical à demeure (ou cathéter sus-pubien si échec) avec vidange fractionnée/clampage progressif pour éviter l’hémorragie a vacuo. 4) Arrêt immédiat de l’ibuprofène (AINS) et du valsartan. 5) Prévoir hémodialyse en urgence si persistance de l’hyperkaliémie/acidose malgré traitement et sondage.',
        keywords: ['calcium iv', 'insuline', 'glucose', 'salbutamol', 'sondage', 'fractionnee', 'a vacuo', 'arret ains', 'arret valsartan', 'hemodialyse'],
        explanationFr:
          'Le calcium IV ne baisse pas la kaliémie : il achète du temps pendant que l’insuline et le sondage/la dialyse agissent.',
        maxPoints: 3,
      },
      {
        id: 'un-c3',
        section: 'C',
        caseId: 'un-case-2',
        kind: 'reasoning',
        difficultyLabelFr: 'Cas 2 — Suite de la levée d’obstacle',
        promptFr:
          'Quelle complication classique doit être activement surveillée dans les 24–48 heures suivant la levée d’obstacle et comment la prévenir ?',
        expectedAnswerFr:
          'Syndrome de levée d’obstacle (SLO) : polyurie osmotique et tubulaire massive (> 4–10 L/24 h) pouvant entraîner une déshydratation aiguë, une hypokaliémie, une hyponatrémie/hypernatrémie et une IRA secondaire paradoxale. Prévention : surveillance stricte de la diurèse horaire, du poids et du ionogramme sanguin/urinaire toutes les 4–6 h, avec compensation hydro-électrolytique IV adaptée aux pertes (souvent volume à volume au début puis réduction progressive).',
        keywords: ['syndrome de levee d\'obstacle', 'polyurie', 'deshydratation', 'hypokaliemie', 'ionogramme', 'compensation'],
        explanationFr:
          'Une fois le globe levé, ne pas surveiller la diurèse expose rapidement à un choc hypovolémique.',
        maxPoints: 2,
      },
    ],
  },
};
