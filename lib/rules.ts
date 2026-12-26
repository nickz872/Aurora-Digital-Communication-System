/**
 * The ground rules, as plain functions. Every screen and server action
 * goes through these. Keep them dependency-free so they are easy to test.
 *
 * 1. Silence is never agreement.
 * 2. No sharing one party's private information with another without consent.
 * 3. The app never accepts terms on the owner's behalf.
 * 4. One human approval authorizes one action, once. No automatic resends.
 * 5. Only authorized deciders can confirm the final agreement.
 */
import { sha256 } from "./ids";
import type { Agreement, Approval, CaseSnapshot, ConsentGrant, OutboundAction, Party, TrackedItem } from "./types";

export const MAX_CALL_GOALS = 5;

// ---------- 2. Cross-party privacy ----------------------------------

export function hasConsent(consents: ConsentGrant[], item: TrackedItem, toPartyId: string): boolean {
  return consents.some((c) => c.caseId === item.caseId && c.itemId === item.id && c.fromPartyId === item.partyId && c.toPartyId === toPartyId);
}

/** Can `item` be shown to `toPartyId`? Their own items and non-private items: yes. Others' private items: only with consent. */
export function canShare(item: TrackedItem, toPartyId: string, consents: ConsentGrant[]): boolean {
  if (item.partyId === toPartyId) return true;
  if (!item.private) return true;
  return hasConsent(consents, item, toPartyId);
}

/** Items a party is allowed to see. Use this to build AI draft context. */
export function visibleItemsFor(snap: CaseSnapshot, partyId: string): TrackedItem[] {
  if (!snap.parties.some((p) => p.caseId === snap.case.id && p.id === partyId)) return [];
  return snap.items.filter((i) => i.caseId === snap.case.id && canShare(i, partyId, snap.consents));
}

/** Returns blocking problems for an outbound action. Empty array = OK to approve. */
export function checkOutbound(snap: CaseSnapshot, action: OutboundAction): string[] {
  const problems: string[] = [];
  if (action.caseId !== snap.case.id) return ["Wrong case."];
  if (!["email", "sms", "call"].includes(action.channel)) return ["Unsupported channel."];
  const party = snap.parties.find((p) => p.id === action.partyId && p.caseId === snap.case.id);
  if (!party) return ["Unknown recipient."];
  if (party.role === "self") problems.push("Messages to yourself aren't sent through the app.");

  for (const itemId of action.includedItemIds) {
    const item = snap.items.find((i) => i.id === itemId);
    if (!item || item.caseId !== snap.case.id) {
      problems.push("An included item is unavailable in this case.");
      continue;
    }
    if (!canShare(item, party.id, snap.consents)) {
      const owner = snap.parties.find((p) => p.id === item.partyId);
      problems.push(`Includes private info from ${owner?.name ?? "another party"} without their permission to share it with ${party.name}.`);
    }
  }

  const to = recipientFor(party, action.channel);
  if (!to?.trim()) problems.push(`${party.name} has no ${action.channel === "email" ? "email address" : "phone number"} on file.`);

  if (action.channel === "call") {
    const goals = callGoals(action.body);
    if (goals.length === 0) problems.push("A call plan needs at least one goal.");
    if (goals.length > MAX_CALL_GOALS) problems.push(`A call plan can have at most ${MAX_CALL_GOALS} goals.`);
  }
  if (!action.body.trim()) problems.push("The message is empty.");
  return problems;
}

export function recipientFor(party: Party, channel: OutboundAction["channel"]): string | undefined {
  return channel === "email" ? party.contact.email : party.contact.phone;
}

export function callGoals(body: string): string[] {
  return body.split("\n").map((l) => l.trim()).filter(Boolean);
}

// ---------- 4. One approval, one action ------------------------------

export function fingerprint(action: Pick<OutboundAction, "caseId" | "id" | "partyId" | "channel" | "subject" | "body" | "includedItemIds">): string {
  return sha256(
    JSON.stringify([action.caseId, action.id, action.partyId, action.channel, action.subject ?? "", action.body, [...action.includedItemIds].sort()]),
  );
}

/** An approval is usable only once, only for the exact content it was given for. */
export function approvalIsValid(approval: Approval | undefined, action: OutboundAction): boolean {
  if (!approval) return false;
  if (approval.usedAt) return false;
  if (approval.actionId !== action.id) return false;
  return approval.fingerprint === fingerprint(action);
}

// ---------- 1, 3, 5. Status and agreement -----------------------------

export type DeciderStatus = "confirmed" | "no_response" | "not_authorized";

/**
 * A decider counts as confirmed only with an explicit confirmation record.
 * No reply, a vague reply, or time passing all mean "no response", never "agreed".
 */
export function deciderStatus(agreement: Agreement, party: Party): DeciderStatus {
  if (!party.canDecide) return "not_authorized";
  return agreement.confirmations.some((c) => c.partyId === party.id) ? "confirmed" : "no_response";
}

export function agreementComplete(agreement: Agreement, parties: Party[]): boolean {
  return agreement.requiredDeciderIds.every((id) => {
    const p = parties.find((x) => x.id === id);
    return !!p && deciderStatus(agreement, p) === "confirmed";
  });
}

/** Two or more parties proposing different things on the same topic, with no confirmation settling it. */
export function findDisagreements(snap: CaseSnapshot): { topic: string; positions: { party: Party; text: string }[] }[] {
  const byTopic = new Map<string, TrackedItem[]>();
  for (const item of snap.items) {
    if (item.kind !== "proposal") continue;
    byTopic.set(item.topic, [...(byTopic.get(item.topic) ?? []), item]);
  }
  const out: { topic: string; positions: { party: Party; text: string }[] }[] = [];
  for (const [topic, proposals] of byTopic) {
    // Latest proposal per party.
    const latest = new Map<string, TrackedItem>();
    for (const p of proposals) {
      const prev = latest.get(p.partyId);
      if (!prev || prev.createdAt < p.createdAt) latest.set(p.partyId, p);
    }
    if (latest.size < 2) continue;
    const texts = new Set([...latest.values()].map((p) => p.text.trim().toLowerCase()));
    if (texts.size < 2) continue;
    out.push({
      topic,
      positions: [...latest.values()].map((p) => ({ party: snap.parties.find((x) => x.id === p.partyId)!, text: p.text })),
    });
  }
  return out;
}

export function topicLabel(topic: string): string {
  return topic.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}
