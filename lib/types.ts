/**
 * Core data model for the Digital Case Manager.
 * Kept plain (no ORM) so the same shapes can map to Supabase tables later.
 */

export type ContactMethod = "call" | "sms" | "email";

export type PartyRole = "self" | "attorney" | "court_staff" | "treatment_provider" | "other";

export interface Party {
  id: string;
  caseId: string;
  name: string;
  organization: string;
  role: PartyRole;
  roleLabel: string;
  /** How this party prefers to be contacted. Outbound defaults to this. */
  preferredContact: ContactMethod;
  contact: { phone?: string; email?: string };
  /** Authorized to confirm the final agreement. Only these people can. */
  canDecide: boolean;
  notes?: string;
}

/**
 * What we track for each party:
 * - need: something they require
 * - proposal: something they suggested
 * - confirmation: something they explicitly confirmed (never inferred)
 * - pending_decision: a decision still waiting on them
 */
export type ItemKind = "need" | "proposal" | "confirmation" | "pending_decision";

export interface TrackedItem {
  id: string;
  caseId: string;
  partyId: string;
  kind: ItemKind;
  /** Short key used to line up items across parties, e.g. "program_type". */
  topic: string;
  text: string;
  /** Private to the party it came from. Never shared with another party without consent. */
  private: boolean;
  source: "demo" | "inbound" | "manual";
  sourceEventId?: string;
  createdAt: string;
}

/** Permission from one party to share one of their items with one other party. */
export interface ConsentGrant {
  id: string;
  caseId: string;
  itemId: string;
  fromPartyId: string;
  toPartyId: string;
  grantedAt: string;
  note: string;
}

export type OutboundStatus = "draft" | "simulating" | "sent" | "blocked" | "cancelled";

export interface OutboundAction {
  id: string;
  caseId: string;
  partyId: string;
  channel: ContactMethod;
  subject?: string;
  /** Email/SMS text, or for a call: the call plan, one goal per line (max 5). */
  body: string;
  /** Tracked items from OTHER parties that this message would reveal. */
  includedItemIds: string[];
  status: OutboundStatus;
  createdAt: string;
  approvalId?: string;
  sentAt?: string;
  providerMessageId?: string;
  simulated?: boolean;
  blockedReason?: string;
}

/** One human approval authorizes exactly one action, once. */
export interface Approval {
  id: string;
  actionId: string;
  /** Hash of the exact action content. Any edit invalidates the approval. */
  fingerprint: string;
  approvedBy: string;
  approvedAt: string;
  usedAt?: string;
}

export interface Suggestion {
  kind: ItemKind;
  topic: string;
  text: string;
}

export type TimelineKind =
  | "case_opened"
  | "outbound_drafted"
  | "approval_granted"
  | "outbound_sent"
  | "outbound_blocked"
  | "outbound_cancelled"
  | "inbound_received"
  | "item_recorded"
  | "consent_granted"
  | "agreement_confirmed";

export interface TimelineEvent {
  id: string;
  caseId: string;
  partyId?: string;
  kind: TimelineKind;
  channel?: ContactMethod;
  summary: string;
  detail?: string;
  at: string;
  /** For inbound: items the AI suggests recording. Nothing is recorded until the owner does it. */
  suggestions?: Suggestion[];
  recordedSuggestionIdx?: number[];
  /** For inbound: true only when the reply states agreement in clear words. */
  explicitConfirmation?: boolean;
}

export interface AgreementConfirmation {
  partyId: string;
  at: string;
  method: "explicit_reply" | "owner_self";
  sourceEventId?: string;
}

export interface Agreement {
  id: string;
  caseId: string;
  title: string;
  terms: string[];
  /** Party ids whose explicit confirmation is required. */
  requiredDeciderIds: string[];
  confirmations: AgreementConfirmation[];
}

export interface Case {
  id: string;
  title: string;
  issue: string;
  goal: string;
  ownerPartyId: string;
  createdAt: string;
}

export interface CaseSnapshot {
  case: Case;
  parties: Party[];
  items: TrackedItem[];
  consents: ConsentGrant[];
  outbound: OutboundAction[];
  approvals: Approval[];
  timeline: TimelineEvent[];
  agreement: Agreement | null;
}
