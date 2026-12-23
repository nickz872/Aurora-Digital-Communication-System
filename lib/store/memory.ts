import { buildDemoSnapshot, DEMO_CASE_ID } from "../demo/data";
import type { CaseSnapshot } from "../types";
import type { CaseStore } from "./types";

/**
 * In-memory store for Demo mode. Data lives in the server process, so it
 * resets on restart or redeploy (and can differ between Vercel instances).
 * That's fine for a demo; Supabase replaces it for real data.
 */
const g = globalThis as unknown as { __dcmStore?: Map<string, CaseSnapshot> };

function db(): Map<string, CaseSnapshot> {
  if (!g.__dcmStore) {
    g.__dcmStore = new Map([[DEMO_CASE_ID, buildDemoSnapshot()]]);
  }
  return g.__dcmStore;
}

export const memoryStore: CaseStore = {
  async listCaseIds() {
    return [...db().keys()];
  },
  async get(caseId) {
    const snap = db().get(caseId);
    return snap ? structuredClone(snap) : null;
  },
  async update(caseId, mutate) {
    const current = db().get(caseId);
    if (!current) throw new Error("Case not found");
    const next = structuredClone(current);
    mutate(next);
    db().set(caseId, next);
    return structuredClone(next);
  },
  async reset() {
    g.__dcmStore = new Map([[DEMO_CASE_ID, buildDemoSnapshot()]]);
  },
};
