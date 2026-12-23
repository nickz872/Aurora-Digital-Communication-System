import type { CaseSnapshot } from "../types";

/**
 * Storage seam. Demo uses an in-memory store; a Supabase-backed store
 * implements the same interface later (see ./supabase.ts).
 */
export interface CaseStore {
  listCaseIds(): Promise<string[]>;
  get(caseId: string): Promise<CaseSnapshot | null>;
  /** Apply a change and persist it. The mutator must not do I/O. */
  update(caseId: string, mutate: (snap: CaseSnapshot) => void): Promise<CaseSnapshot>;
  reset(): Promise<void>;
}
