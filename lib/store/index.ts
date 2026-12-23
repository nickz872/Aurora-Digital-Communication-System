import { memoryStore } from "./memory";
import type { CaseStore } from "./types";

/** The skeleton always uses the in-memory demo store. Swap to supabaseStore in a later milestone. */
export function getStore(): CaseStore {
  return memoryStore;
}
