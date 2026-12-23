/**
 * Fictional demo data. Every name, number and address here is made up.
 * Phone numbers use the 555-01xx fictional range; emails use example.com.
 */
import type { CaseSnapshot } from "../types";

export const DEMO_CASE_ID = "demo-case";

export function buildDemoSnapshot(): CaseSnapshot {
  const t = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000).toISOString();
  const caseId = DEMO_CASE_ID;

  return {
    case: {
      id: caseId,
      title: "Treatment plan for court review",
      issue: "Agree on one treatment plan that meets my needs and can be submitted for court approval.",
      goal: "A written plan that my attorney, the treatment provider and I have each explicitly confirmed.",
      ownerPartyId: "p-self",
      createdAt: t(60 * 24 * 3),
    },
    parties: [
      {
        id: "p-self",
        caseId,
        name: "You (case owner)",
        organization: "",
        role: "self",
        roleLabel: "Case owner",
        preferredContact: "email",
        contact: {},
        canDecide: true,
        notes: "Only you can confirm on your own behalf. The app never does it for you.",
      },
      {
        id: "p-attorney",
        caseId,
        name: "Jordan Rivera",
        organization: "Rivera Legal Group (fictional)",
        role: "attorney",
        roleLabel: "Attorney",
        preferredContact: "email",
        contact: { email: "jordan.rivera@example.com", phone: "+15555550101" },
        canDecide: true,
        notes: "Must sign off before anything is submitted to the court.",
      },
      {
        id: "p-court",
        caseId,
        name: "Pat Morgan",
        organization: "County Court Clerk's Office (fictional)",
        role: "court_staff",
        roleLabel: "Court staff",
        preferredContact: "call",
        contact: { phone: "+15555550102", email: "pmorgan@example.com" },
        canDecide: false,
        notes: "Shares filing requirements and deadlines. Court approval itself happens in court, outside this app.",
      },
      {
        id: "p-provider",
        caseId,
        name: "Dr. Sam Lee",
        organization: "Harbor Wellness Center (fictional)",
        role: "treatment_provider",
        roleLabel: "Treatment provider",
        preferredContact: "sms",
        contact: { phone: "+15555550103", email: "intake@example.com" },
        canDecide: true,
        notes: "Must accept the plan before it can be submitted.",
      },
    ],
    items: [
      { id: "i1", caseId, partyId: "p-self", kind: "need", topic: "schedule", text: "Sessions must fit around my work hours (after 4 PM on weekdays).", private: true, source: "demo", createdAt: t(4000) },
      { id: "i2", caseId, partyId: "p-court", kind: "need", topic: "filing", text: "Plan must be filed with a provider letter at least 10 days before the next hearing.", private: false, source: "demo", createdAt: t(3000) },
      { id: "i3", caseId, partyId: "p-attorney", kind: "proposal", topic: "program_type", text: "Standard outpatient, 2 sessions per week.", private: false, source: "demo", createdAt: t(2500) },
      { id: "i4", caseId, partyId: "p-provider", kind: "proposal", topic: "program_type", text: "Intensive outpatient, 3 evenings per week for 8 weeks.", private: false, source: "demo", createdAt: t(2000) },
      { id: "i5", caseId, partyId: "p-provider", kind: "need", topic: "intake", text: "Intake assessment and insurance check before the start date.", private: true, source: "demo", createdAt: t(1900) },
      { id: "i6", caseId, partyId: "p-attorney", kind: "pending_decision", topic: "program_type", text: "Will decide whether intensive outpatient is acceptable after seeing the provider's reasons.", private: false, source: "demo", createdAt: t(1500) },
      { id: "i7", caseId, partyId: "p-court", kind: "confirmation", topic: "filing", text: "Confirmed by phone: a provider letter on letterhead is accepted.", private: false, source: "demo", createdAt: t(1200) },
    ],
    consents: [],
    outbound: [],
    approvals: [],
    timeline: [
      { id: "e1", caseId, kind: "case_opened", summary: "Case opened in Demo mode with fictional parties.", at: t(60 * 24 * 3) },
      { id: "e2", caseId, partyId: "p-court", kind: "inbound_received", channel: "call", summary: "Callback from Pat Morgan (simulated)", detail: "A provider letter on letterhead is accepted. File at least 10 days before the next hearing.", at: t(1200), explicitConfirmation: false },
    ],
    agreement: {
      id: "a1",
      caseId,
      title: "Draft treatment plan v1",
      terms: [
        "Intensive outpatient, 3 evenings per week for 8 weeks, sessions after 4 PM.",
        "Harbor Wellness Center completes intake before the start date.",
        "Provider letter on letterhead filed at least 10 days before the next hearing.",
      ],
      requiredDeciderIds: ["p-self", "p-attorney", "p-provider"],
      confirmations: [],
    },
  };
}

/** Canned replies used by "Simulate a reply". First reply proposes, second confirms. */
export const DEMO_REPLIES: Record<string, { text: string; explicit: boolean; suggestions: { kind: "need" | "proposal" | "confirmation" | "pending_decision"; topic: string; text: string }[] }[]> = {
  "p-attorney": [
    {
      text: "Thanks. I can accept intensive outpatient if the provider's letter explains why it's needed. Please send me the letter draft first.",
      explicit: false,
      suggestions: [
        { kind: "proposal", topic: "program_type", text: "Accepts intensive outpatient if the provider letter explains why." },
        { kind: "need", topic: "filing", text: "Wants to review the provider letter draft before filing." },
      ],
    },
    {
      text: "I have reviewed Draft treatment plan v1 and I confirm it. You can prepare it for filing.",
      explicit: true,
      suggestions: [{ kind: "confirmation", topic: "agreement", text: "Explicitly confirmed Draft treatment plan v1." }],
    },
  ],
  "p-provider": [
    {
      text: "We can offer evening groups Mon/Wed/Thu at 5:30 PM. Intake is available next Tuesday.",
      explicit: false,
      suggestions: [
        { kind: "proposal", topic: "schedule", text: "Evening groups Mon/Wed/Thu at 5:30 PM." },
        { kind: "proposal", topic: "intake", text: "Intake available next Tuesday." },
      ],
    },
    {
      text: "Yes, I confirm Draft treatment plan v1. We will send the letter on letterhead.",
      explicit: true,
      suggestions: [{ kind: "confirmation", topic: "agreement", text: "Explicitly confirmed Draft treatment plan v1." }],
    },
  ],
  "p-court": [
    {
      text: "The next hearing date is on the docket. Please make sure the filing includes the case number on every page.",
      explicit: false,
      suggestions: [{ kind: "need", topic: "filing", text: "Case number on every page of the filing." }],
    },
    {
      text: "Noted. The clerk's office can't approve plans; the judge decides at the hearing.",
      explicit: false,
      suggestions: [],
    },
  ],
};
