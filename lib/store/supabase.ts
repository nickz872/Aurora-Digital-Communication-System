import type { CaseStore } from "./types";

/**
 * Supabase-backed store: placeholder for a later milestone.
 * Plan: one table per type in lib/types.ts, Row Level Security so the
 * owner sees only their own cases, and lib/supabase/server.ts for the client.
 */
function notWired(): never {
  throw new Error("Supabase store is not wired in the skeleton. The app uses the in-memory demo store.");
}

export const supabaseStore: CaseStore = {
  listCaseIds: async () => notWired(),
  get: async () => notWired(),
  update: async () => notWired(),
  reset: async () => notWired(),
};
