import {
  DownloadRecord,
  FavoriteRecord,
  MockExamRecord,
  StoredSubmission,
  ViewedCaseRecord,
} from '../types.ts';

const KEYS = {
  submissions: 'drbalo_guest_submissions_v1',
  favorites: 'drbalo_guest_favorites_v1',
  downloads: 'drbalo_guest_downloads_v1',
  viewed: 'drbalo_guest_viewed_v1',
  mockExams: 'drbalo_guest_mockexams_v1',
  drafts: 'drbalo_draft_answers_v1',
  lang: 'drbalo_lang_v1',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export const localStore = {
  getLang: (): 'fr' | 'en' => (readJson<string>(KEYS.lang, 'fr') === 'en' ? 'en' : 'fr'),
  setLang: (lang: 'fr' | 'en') => writeJson(KEYS.lang, lang),

  getSubmissions: (): StoredSubmission[] => readJson<StoredSubmission[]>(KEYS.submissions, []),
  setSubmissions: (items: StoredSubmission[]) => writeJson(KEYS.submissions, items),

  getFavorites: (): FavoriteRecord[] => readJson<FavoriteRecord[]>(KEYS.favorites, []),
  setFavorites: (items: FavoriteRecord[]) => writeJson(KEYS.favorites, items),

  getDownloads: (): DownloadRecord[] => readJson<DownloadRecord[]>(KEYS.downloads, []),
  setDownloads: (items: DownloadRecord[]) => writeJson(KEYS.downloads, items),

  getViewed: (): ViewedCaseRecord[] => readJson<ViewedCaseRecord[]>(KEYS.viewed, []),
  setViewed: (items: ViewedCaseRecord[]) => writeJson(KEYS.viewed, items),

  getMockExams: (): MockExamRecord[] => readJson<MockExamRecord[]>(KEYS.mockExams, []),
  setMockExams: (items: MockExamRecord[]) => writeJson(KEYS.mockExams, items),

  getDraftAnswers: (caseId: string): Record<string, string> => {
    const all = readJson<Record<string, Record<string, string>>>(KEYS.drafts, {});
    return all[caseId] || {};
  },
  saveDraftAnswers: (caseId: string, answers: Record<string, string>) => {
    const all = readJson<Record<string, Record<string, string>>>(KEYS.drafts, {});
    all[caseId] = answers;
    writeJson(KEYS.drafts, all);
  },
  clearDraftAnswers: (caseId: string) => {
    const all = readJson<Record<string, Record<string, string>>>(KEYS.drafts, {});
    delete all[caseId];
    writeJson(KEYS.drafts, all);
  },
  clearGuestData: () => {
    Object.values(KEYS).forEach((k) => {
      if (k !== KEYS.lang) localStorage.removeItem(k);
    });
  },
};
