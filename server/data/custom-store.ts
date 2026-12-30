import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { SERVER_CLINICAL_CASES, ServerClinicalCase } from './cases.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const STORE_FILE = path.resolve(process.cwd(), 'server', 'data', 'custom-cases-store.json');

interface CustomCaseStoreData {
  overrides: Record<string, ServerClinicalCase>;
  deletedIds: string[];
}

function readStore(): CustomCaseStoreData {
  try {
    if (!fs.existsSync(STORE_FILE)) {
      return { overrides: {}, deletedIds: [] };
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<CustomCaseStoreData>;
    return {
      overrides: parsed.overrides && typeof parsed.overrides === 'object' ? parsed.overrides : {},
      deletedIds: Array.isArray(parsed.deletedIds) ? parsed.deletedIds : [],
    };
  } catch (err) {
    console.error('Failed to read custom-cases-store.json:', err);
    return { overrides: {}, deletedIds: [] };
  }
}

function writeStore(data: CustomCaseStoreData): void {
  const dir = path.dirname(STORE_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), 'utf8');
}

export function getAllCasesForAdmin(): ServerClinicalCase[] {
  const store = readStore();
  const deleted = new Set(store.deletedIds);
  const byId = new Map<string, ServerClinicalCase>();

  for (const baseCase of SERVER_CLINICAL_CASES) {
    if (deleted.has(baseCase.id)) continue;
    byId.set(baseCase.id, {
      ...baseCase,
      correctionStatus: baseCase.correctionStatus ?? 'validated',
      rubricVersion: baseCase.rubricVersion ?? 1,
      isCustom: false,
    });
  }

  for (const [id, custom] of Object.entries(store.overrides)) {
    if (deleted.has(id)) continue;
    byId.set(id, {
      ...custom,
      correctionStatus: custom.correctionStatus ?? 'draft',
      rubricVersion: custom.rubricVersion ?? 1,
    });
  }

  return Array.from(byId.values());
}

/** Strictly returns ONLY cases that are explicitly published AND whose correction has been validated by an admin. */
export function getPublishedCases(): ServerClinicalCase[] {
  return getAllCasesForAdmin().filter(
    (c) => c.published === true && (c.correctionStatus ?? 'validated') === 'validated',
  );
}

export function findPublishedCase(caseId: string): ServerClinicalCase | undefined {
  return getPublishedCases().find((c) => c.id === caseId);
}

export function findAdminCase(caseId: string): ServerClinicalCase | undefined {
  return getAllCasesForAdmin().find((c) => c.id === caseId);
}

export function upsertCustomCase(nextCase: ServerClinicalCase): ServerClinicalCase {
  const store = readStore();
  const existing = store.overrides[nextCase.id] || SERVER_CLINICAL_CASES.find((c) => c.id === nextCase.id);
  const isBuiltIn = SERVER_CLINICAL_CASES.some((c) => c.id === nextCase.id);
  const nextVersion = existing ? (existing.rubricVersion ?? 1) + 1 : 1;

  // Hard invariant: never allow publishing unless correctionStatus === 'validated'
  const safePublished = nextCase.correctionStatus === 'validated' ? Boolean(nextCase.published) : false;

  const saved: ServerClinicalCase = {
    ...nextCase,
    published: safePublished,
    correctionStatus: nextCase.correctionStatus ?? 'draft',
    rubricVersion: nextVersion,
    isCustom: !isBuiltIn,
    updatedAt: new Date().toISOString(),
  };

  store.deletedIds = store.deletedIds.filter((id) => id !== saved.id);
  store.overrides[saved.id] = saved;
  writeStore(store);
  return saved;
}

export function updateCaseStatus(
  caseId: string,
  patch: { published?: boolean; correctionStatus?: 'draft' | 'ai_draft' | 'validated'; updatedBy?: string },
): ServerClinicalCase | null {
  const current = findAdminCase(caseId);
  if (!current) return null;

  const store = readStore();
  const nextStatus = patch.correctionStatus ?? current.correctionStatus ?? 'validated';
  const requestedPublished = patch.published !== undefined ? patch.published : current.published;

  // Hard server-side gate: cannot publish an unvalidated draft or ai_draft
  if (requestedPublished && nextStatus !== 'validated') {
    throw new Error('CORRECTION_NOT_VALIDATED');
  }

  const updated: ServerClinicalCase = {
    ...current,
    correctionStatus: nextStatus,
    published: nextStatus === 'validated' ? requestedPublished : false,
    updatedAt: new Date().toISOString(),
    updatedBy: patch.updatedBy ?? current.updatedBy,
  };

  store.overrides[caseId] = updated;
  store.deletedIds = store.deletedIds.filter((id) => id !== caseId);
  writeStore(store);
  return updated;
}

export function deleteCustomOrHideCase(caseId: string): boolean {
  const store = readStore();
  const isBuiltIn = SERVER_CLINICAL_CASES.some((c) => c.id === caseId);
  const existsInOverrides = Boolean(store.overrides[caseId]);

  if (!isBuiltIn && !existsInOverrides) return false;

  delete store.overrides[caseId];
  if (isBuiltIn && !store.deletedIds.includes(caseId)) {
    store.deletedIds.push(caseId);
  }
  writeStore(store);
  return true;
}
