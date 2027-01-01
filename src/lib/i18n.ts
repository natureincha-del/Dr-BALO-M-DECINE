import { CourseStatus, DifficultyLevel, Language } from '../types.ts';

export const STATUS_LABELS: Record<Language, Record<CourseStatus, string>> = {
  fr: {
    terminee: 'Cours terminé',
    en_cours: 'Cours en cours',
    non_commencee: 'Non commencée',
  },
  en: {
    terminee: 'Completed',
    en_cours: 'In progress',
    non_commencee: 'Not started',
  },
};

export const PART_STATUS_LABELS: Record<Language, Record<CourseStatus, string>> = {
  fr: {
    terminee: 'Terminée',
    en_cours: 'En cours',
    non_commencee: 'Non commencée',
  },
  en: {
    terminee: 'Completed',
    en_cours: 'In progress',
    non_commencee: 'Not started',
  },
};

export const DIFFICULTY_LABELS: Record<Language, Record<DifficultyLevel, string>> = {
  fr: {
    debutant: 'Débutant',
    intermediaire: 'Intermédiaire',
    avance: 'Avancé',
  },
  en: {
    debutant: 'Beginner',
    intermediaire: 'Intermediate',
    avance: 'Advanced',
  },
};

export const UI_TEXT = {
  fr: {
    brandName: 'DR BALO MÉDECINE',
    slogan: 'Le diagnostic avant tout.',
    nav: {
      home: 'Accueil',
      cases: 'Cas cliniques',
      specialties: 'Spécialités',
      training: 'Entraînement',
      university: 'Mon Université',
      esmeralda: 'Esmeralda IA',
      dashboard: 'Mon parcours',
      evolution: 'Évolution',
      videos: 'Vidéothèque',
      resources: 'Bibliothèque PDF',
      favorites: 'Mes favoris',
      downloads: 'Mes téléchargements',
      account: 'Mon compte',
      settings: 'Paramètres',
      faq: 'Aide & FAQ',
      about: 'À propos',
      admin: 'Administration',
      login: 'Connexion',
      logout: 'Déconnexion',
    },
    hero: {
      kicker: 'Plateforme d’apprentissage médical',
      tagline: 'Apprendre. Raisonner. Diagnostiquer.',
      subtitle: 'Une plateforme moderne de cas cliniques ouverts pour maîtriser votre cursus médical et exceller aux examens universitaires.',
      ctaPrimary: 'Commencer maintenant',
      ctaSecondary: 'Voir les 8 spécialités',
      sidePhrase: 'Devenez le médecin que vous rêvez d’être !',
    },
    home: {
      ourSpecialties: 'Nos Spécialités',
      dashboardCardTitle: 'Votre tableau de bord',
      dashboardCardSubtitle: 'Suivez vos progrès et identifiez vos points à améliorer.',
      overallSuccess: 'Réussite globale',
      casesSolved: 'Cas résolus',
      casesViewed: 'Cas vus',
      average: 'Moyenne',
      seeJourney: 'Voir mon parcours',
      emptyProgress: 'Commencez votre premier cas clinique pour suivre vos vraies statistiques.',
      whyChooseTitle: 'Pourquoi choisir Dr BALO ?',
      whyItems: [
        'Cas cliniques réalistes et progressifs (réponses ouvertes)',
        'Corrections pédagogiques détaillées avec vidéos',
        'Téléchargement des énoncés et corrections en PDF (FR)',
        'Suivi personnalisé et synchronisé (inscription facultative)',
      ],
      quickAccess: 'Accès rapide',
      quickTraining: 'Entraînement par spécialité',
      quickMockExam: 'Examen blanc',
      quickPdf: 'Bibliothèque PDF',
      quickVideos: 'Vidéothèque',
      footerTagline: 'La pratique clinique au cœur de votre apprentissage',
      footerCta: 'Ensemble vers l’excellence !',
    },
    guestNotice:
      'Mode visiteur : vous pouvez apprendre et résoudre des cas librement sans inscription. Votre progression est sauvegardée localement sur cet appareil uniquement et ne sera pas synchronisée entre plusieurs appareils.',
    pdfFrenchOnlyNotice:
      'Tous les documents PDF générés sont exclusivement rédigés en français, quelle que soit la langue de l’interface.',
  },
  en: {
    brandName: 'DR BALO MÉDECINE',
    slogan: 'Diagnosis first.',
    nav: {
      home: 'Home',
      cases: 'Clinical Cases',
      specialties: 'Specialties',
      training: 'Training',
      university: 'My University',
      esmeralda: 'Esmeralda AI',
      dashboard: 'My Journey',
      evolution: 'Evolution',
      videos: 'Video Library',
      resources: 'PDF Library',
      favorites: 'Favorites',
      downloads: 'Downloads',
      account: 'Account',
      settings: 'Settings',
      faq: 'Help & FAQ',
      about: 'About',
      admin: 'Admin',
      login: 'Sign in',
      logout: 'Sign out',
    },
    hero: {
      kicker: 'Medical Learning Platform',
      tagline: 'Learn. Reason. Diagnose.',
      subtitle: 'A modern open-ended clinical case platform built to master clinical reasoning and excel in medical exams.',
      ctaPrimary: 'Start now',
      ctaSecondary: 'Explore all 8 specialties',
      sidePhrase: 'Become the physician you aspire to be!',
    },
    home: {
      ourSpecialties: 'Our Specialties',
      dashboardCardTitle: 'Your dashboard',
      dashboardCardSubtitle: 'Track your real progress and identify topics to review.',
      overallSuccess: 'Overall score',
      casesSolved: 'Cases solved',
      casesViewed: 'Cases viewed',
      average: 'Average',
      seeJourney: 'View my journey',
      emptyProgress: 'Start your first clinical case to generate your real learning metrics.',
      whyChooseTitle: 'Why choose Dr BALO?',
      whyItems: [
        'Realistic, progressive open-ended clinical cases',
        'Detailed pedagogical corrections with videos',
        'Printable A4 PDF handouts & full corrections (FR)',
        'Personal synced tracking (optional sign-in)',
      ],
      quickAccess: 'Quick access',
      quickTraining: 'Practice by specialty',
      quickMockExam: 'Mock exam',
      quickPdf: 'PDF Library',
      quickVideos: 'Video Library',
      footerTagline: 'Clinical practice at the heart of your training',
      footerCta: 'Together toward excellence!',
    },
    guestNotice:
      'Guest mode: you can browse and solve clinical cases freely without signing up. Your progress is stored only on this device and will not sync across devices.',
    pdfFrenchOnlyNotice:
      'All generated PDF documents are exclusively written in French, regardless of the selected interface language.',
  },
};
