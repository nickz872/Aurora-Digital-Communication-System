"use server";

/**
 * Server actions. Every write goes through the ground rules in lib/rules.ts.
 * In this skeleton every send uses a mock provider; nothing leaves the app.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { DEMO_REPLIES } from "@/lib/demo/data";
import { canSendLive, getEnvStatus } from "@/lib/env";
import { newId, nowIso } from "@/lib/ids";
import { getProviders } from "@/lib/providers";
import { approvalIsValid, callGoals, checkOutbound, fingerprint, recipientFor, visibleItemsFor } from "@/lib/rules";
import { getStore } from "@/lib/store";
import type { ContactMethod, ItemKind, TimelineEvent } from "@/lib/types";

const OWNER = "case-owner";

function str(form: FormData, key: string): string {
  const v = form.get(key);
  return typeof v === "string" ? v : "";
}

function refresh(caseId: string, partyId?: string) {
  revalidatePath(`/cases/${caseId}`);
  revalidatePath(`/cases/${caseId}/timeline`);
  if (partyId) revalidatePath(`/cases/${caseId}/parties/${partyId}`);
}

function event(caseId: string, e: Omit<TimelineEvent, "id" | "caseId" | "at">): TimelineEvent {
  return { id: newId("evt"), caseId, at: nowIso(), ...e };
}

/** Draft an outbound message with the (mock) AI. Saves a draft only. */
export async function draftOutbound(form: FormData) {
  const caseId = str(form, "caseId");
  const partyId = str(form, "partyId");
  const channel = str(form, "channel") as ContactMethod;
  const store = getStore();
  const snap = await store.get(caseId);
  const party = snap?.parties.find((p) => p.id === partyId);
  if (!snap || !party) return;

  const draft = await getProviders().ai.draftMessage({
    caseTitle: snap.case.title,
    party,
    channel,
    visibleItems: visibleItemsFor(snap, partyId),
  });

  await store.update(caseId, (s) => {
    const id = newId("out");
    s.outbound.push({ id, caseId, partyId, channel, subject: draft.subject, body: draft.body, includedItemIds: [], status: "draft", createdAt: nowIso() });
    s.timeline.push(event(caseId, { partyId, kind: "outbound_drafted", channel, summary: `Draft ${channel} to ${party.name} created. Not sent.` }));
  });
  refresh(caseId, partyId);
}

/** Save edits to a draft. Any edit changes the fingerprint, so an old approval can't be reused. */
export async function saveDraft(form: FormData) {
  const caseId = str(form, "caseId");
  const actionId = str(form, "actionId");
  const included = form.getAll("include").filter((v): v is string => typeof v === "string");
  let partyId = "";
  await getStore().update(caseId, (s) => {
    const a = s.outbound.find((x) => x.id === actionId);
    if (!a || a.status !== "draft") return;
    partyId = a.partyId;
    a.subject = a.channel === "email" ? str(form, "subject") : undefined;
    a.body = str(form, "body");
    a.includedItemIds = included;
  });
  refresh(caseId, partyId);
}

/**
 * The owner approves ONE action and it is sent ONCE.
 * Approval is bound to the exact content; it is marked used after the send.
 * If anything is wrong, it is blocked and nothing is sent.
 */
export async function approveAndSend(form: FormData) {
  const caseId = str(form, "caseId");
  const actionId = str(form, "actionId");
  if (str(form, "confirm") !== "yes") return; // owner must tick the box themselves

  const store = getStore();
  const snap = await store.get(caseId);
  const action = snap?.outbound.find((a) => a.id === actionId);
  if (!snap || !action || action.status !== "draft") return;
  const party = snap.parties.find((p) => p.id === action.partyId)!;

  const problems = checkOutbound(snap, action);
  if (problems.length) {
    await store.update(caseId, (s) => {
      const a = s.outbound.find((x) => x.id === actionId)!;
      a.status = "blocked";
      a.blockedReason = problems.join(" ");
      s.timeline.push(event(caseId, { partyId: a.partyId, kind: "outbound_blocked", channel: a.channel, summary: `Blocked ${a.channel} to ${party.name}. Nothing was sent.`, detail: a.blockedReason }));
    });
    refresh(caseId, action.partyId);
    return;
  }

  // 1. Record a single-use approval for this exact content.
  const approval = { id: newId("apr"), actionId, fingerprint: fingerprint(action), approvedBy: OWNER, approvedAt: nowIso() };
  if (!approvalIsValid(approval, action)) return;

  // 2. Send once. Live only if env + pilot recipient allow it; otherwise mock.
  const to = recipientFor(party, action.channel)!;
  const providers = getProviders();
  const live = canSendLive(action.channel === "call" ? "voice" : action.channel, to);
  void live; // the skeleton has no live adapters, so getProviders() returns mocks either way
  const result =
    action.channel === "call"
      ? await providers.voice.placeCall({ to, goals: callGoals(action.body), partyName: party.name })
      : action.channel === "sms"
        ? await providers.sms.sendSms({ to, body: action.body })
        : await providers.email.sendEmail({ to, subject: action.subject ?? "", body: action.body });

  // 3. Mark the approval used and the action sent. No automatic resend.
  await store.update(caseId, (s) => {
    const a = s.outbound.find((x) => x.id === actionId)!;
    s.approvals.push({ ...approval, usedAt: nowIso() });
    a.status = "sent";
    a.approvalId = approval.id;
    a.sentAt = nowIso();
    a.providerMessageId = result.providerMessageId;
    a.simulated = result.simulated;
    s.timeline.push(event(caseId, { partyId: a.partyId, kind: "approval_granted", channel: a.channel, summary: `You approved one ${a.channel} to ${party.name}.` }));
    s.timeline.push(
      event(caseId, {
        partyId: a.partyId,
        kind: "outbound_sent",
        channel: a.channel,
        summary: result.simulated ? `${labelFor(a.channel)} to ${party.name} simulated (Demo, nothing sent).` : `${labelFor(a.channel)} to ${party.name} sent.`,
        detail: a.body,
      }),
    );
  });
  refresh(caseId, action.partyId);
}

export async function cancelDraft(form: FormData) {
  const caseId = str(form, "caseId");
  const actionId = str(form, "actionId");
  let partyId = "";
  await getStore().update(caseId, (s) => {
    const a = s.outbound.find((x) => x.id === actionId);
    if (!a || a.status !== "draft") return;
    partyId = a.partyId;
    a.status = "cancelled";
    s.timeline.push(event(caseId, { partyId: a.partyId, kind: "outbound_cancelled", channel: a.channel, summary: "Draft cancelled. Nothing was sent." }));
  });
  refresh(caseId, partyId);
}

/** Copy a sent/blocked message into a NEW draft. It needs its own approval. */
export async function copyToNewDraft(form: FormData) {
  const caseId = str(form, "caseId");
  const actionId = str(form, "actionId");
  let partyId = "";
  await getStore().update(caseId, (s) => {
    const a = s.outbound.find((x) => x.id === actionId);
    if (!a) return;
    partyId = a.partyId;
    s.outbound.push({ ...a, id: newId("out"), status: "draft", createdAt: nowIso(), approvalId: undefined, sentAt: undefined, providerMessageId: undefined, simulated: undefined, blockedReason: undefined });
  });
  refresh(caseId, partyId);
}

/** Demo only: pretend the party replied. The AI suggests items; the owner decides what to record. */
export async function simulateReply(form: FormData) {
  const caseId = str(form, "caseId");
  const partyId = str(form, "partyId");
  if (getEnvStatus().mode !== "demo") return;
  const store = getStore();
  const snap = await store.get(caseId);
  const party = snap?.parties.find((p) => p.id === partyId);
  const replies = DEMO_REPLIES[partyId];
  if (!snap || !party || !replies) return;

  const already = snap.timeline.filter((e) => e.kind === "inbound_received" && e.partyId === partyId && e.suggestions).length;
  const reply = replies[Math.min(already, replies.length - 1)];
  const ai = await getProviders().ai.summarizeInbound({ text: reply.text, partyName: party.name });

  await store.update(caseId, (s) => {
    s.timeline.push(
      event(caseId, {
        partyId,
        kind: "inbound_received",
        channel: party.preferredContact,
        summary: `Reply from ${party.name} (simulated)`,
        detail: reply.text,
        suggestions: reply.suggestions,
        recordedSuggestionIdx: [],
        explicitConfirmation: ai.explicitConfirmation && reply.explicit,
      }),
    );
  });
  refresh(caseId, partyId);
}

/** The owner records one suggested item from an inbound reply. */
export async function recordSuggestion(form: FormData) {
  const caseId = str(form, "caseId");
  const eventId = str(form, "eventId");
  const idx = Number(str(form, "idx"));
  const isPrivate = str(form, "private") === "yes";
  let partyId = "";
  await getStore().update(caseId, (s) => {
    const e = s.timeline.find((x) => x.id === eventId);
    const sug = e?.suggestions?.[idx];
    if (!e || !sug || !e.partyId || e.recordedSuggestionIdx?.includes(idx)) return;
    partyId = e.partyId;
    // A "confirmation" can only come from a reply that states it in clear words.
    if (sug.kind === "confirmation" && !e.explicitConfirmation) return;
    s.items.push({ id: newId("itm"), caseId, partyId: e.partyId, kind: sug.kind, topic: sug.topic, text: sug.text, private: isPrivate, source: "inbound", sourceEventId: e.id, createdAt: nowIso() });
    e.recordedSuggestionIdx = [...(e.recordedSuggestionIdx ?? []), idx];
    s.timeline.push(event(caseId, { partyId: e.partyId, kind: "item_recorded", summary: `Recorded ${sug.kind.replace("_", " ")}: ${sug.text}` }));
  });
  refresh(caseId, partyId);
}

/** Owner adds an item by hand (e.g. from a phone call they made themselves). */
export async function addItem(form: FormData) {
  const caseId = str(form, "caseId");
  const partyId = str(form, "partyId");
  const kind = str(form, "kind") as ItemKind;
  const text = str(form, "text").trim();
  const topic = str(form, "topic").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_") || "general";
  if (!text || kind === "confirmation") return; // confirmations come only from an explicit reply or the owner's own agreement step
  await getStore().update(caseId, (s) => {
    s.items.push({ id: newId("itm"), caseId, partyId, kind, topic, text, private: str(form, "private") === "yes", source: "manual", createdAt: nowIso() });
    s.timeline.push(event(caseId, { partyId, kind: "item_recorded", summary: `Recorded ${kind.replace("_", " ")}: ${text}` }));
  });
  refresh(caseId, partyId);
}

/** Record that a party gave permission to share one of their items with one other party. */
export async function grantConsent(form: FormData) {
  const caseId = str(form, "caseId");
  const itemId = str(form, "itemId");
  const toPartyId = str(form, "toPartyId");
  const note = str(form, "note").trim();
  if (!note) return; // must say how/when permission was given
  let partyId = "";
  await getStore().update(caseId, (s) => {
    const item = s.items.find((i) => i.id === itemId);
    const to = s.parties.find((p) => p.id === toPartyId);
    if (!item || !to || item.partyId === toPartyId) return;
    partyId = item.partyId;
    s.consents.push({ id: newId("cns"), caseId, itemId, fromPartyId: item.partyId, toPartyId, grantedAt: nowIso(), note });
    s.timeline.push(event(caseId, { partyId: item.partyId, kind: "consent_granted", summary: `Permission recorded to share one item with ${to.name}.`, detail: note }));
  });
  refresh(caseId, partyId);
}

/** Record a decider's confirmation, only from a reply that explicitly confirms. */
export async function recordAgreementConfirmation(form: FormData) {
  const caseId = str(form, "caseId");
  const eventId = str(form, "eventId");
  await getStore().update(caseId, (s) => {
    const e = s.timeline.find((x) => x.id === eventId);
    const party = s.parties.find((p) => p.id === e?.partyId);
    if (!s.agreement || !e || !party || !e.explicitConfirmation) return;
    if (!party.canDecide || !s.agreement.requiredDeciderIds.includes(party.id)) return;
    if (s.agreement.confirmations.some((c) => c.partyId === party.id)) return;
    s.agreement.confirmations.push({ partyId: party.id, at: nowIso(), method: "explicit_reply", sourceEventId: e.id });
    s.timeline.push(event(caseId, { partyId: party.id, kind: "agreement_confirmed", summary: `${party.name} explicitly confirmed "${s.agreement.title}".` }));
  });
  refresh(caseId);
}

/** The owner confirms for themselves. Only a direct action by the owner does this. */
export async function ownerConfirmAgreement(form: FormData) {
  const caseId = str(form, "caseId");
  if (str(form, "confirm") !== "yes") return;
  await getStore().update(caseId, (s) => {
    if (!s.agreement) return;
    const owner = s.case.ownerPartyId;
    if (s.agreement.confirmations.some((c) => c.partyId === owner)) return;
    s.agreement.confirmations.push({ partyId: owner, at: nowIso(), method: "owner_self" });
    s.timeline.push(event(caseId, { partyId: owner, kind: "agreement_confirmed", summary: `You confirmed "${s.agreement.title}" yourself.` }));
  });
  refresh(caseId);
}

export async function resetDemo() {
  if (getEnvStatus().mode !== "demo") return;
  await getStore().reset();
  revalidatePath("/", "layout");
  redirect("/");
}

function labelFor(c: ContactMethod): string {
  return c === "call" ? "Call" : c === "sms" ? "Text" : "Email";
}
