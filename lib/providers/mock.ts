/**
 * Mock providers for Demo mode. They NEVER contact anyone.
 * They only return a fake message id so the timeline can show the flow.
 */
import { newId, shortName } from "../ids";
import type { AiProvider, EmailProvider, SmsProvider, VoiceProvider } from "./types";

const ROLE_GREETING: Record<string, string> = {
  attorney: "Hi",
  court_staff: "Hello",
  treatment_provider: "Hi",
  other: "Hello",
  self: "Hi",
};

export const mockVoice: VoiceProvider = {
  name: "mock-voice",
  async placeCall() {
    return { providerMessageId: newId("mockcall"), simulated: true, status: "simulated" };
  },
};

export const mockSms: SmsProvider = {
  name: "mock-sms",
  async sendSms() {
    return { providerMessageId: newId("mocksms"), simulated: true, status: "simulated" };
  },
};

export const mockEmail: EmailProvider = {
  name: "mock-email",
  async sendEmail() {
    return { providerMessageId: newId("mockemail"), simulated: true, status: "simulated" };
  },
};

/** Canned, rule-based text. The OpenAI adapter replaces this in Live mode. */
export const mockAi: AiProvider = {
  name: "mock-ai",

  async draftMessage({ caseTitle, party, channel, visibleItems }) {
    const greet = `${ROLE_GREETING[party.role] ?? "Hello"} ${shortName(party.name)},`;
    const open = visibleItems
      .filter((i) => i.partyId === party.id && (i.kind === "pending_decision" || i.kind === "need"))
      .map((i) => i.text);

    if (channel === "call") {
      const goals = [
        "Say this is an AI assistant calling on behalf of the case owner.",
        `Ask for an update on: ${caseTitle}.`,
        ...open.slice(0, 2).map((t) => `Follow up on: ${t}`),
        "If they can't talk now, ask for a good time to call back.",
      ].slice(0, 5);
      return { body: goals.join("\n") };
    }

    const lines = [
      greet,
      "",
      `I'm following up on "${caseTitle}".`,
      open.length ? `Open on your side: ${open.join(" ")}` : "Could you share where things stand on your side?",
      "",
      "Thank you.",
    ];
    const body = channel === "sms" ? lines.filter(Boolean).slice(0, 3).join(" ") : lines.join("\n");
    return { subject: channel === "email" ? `Update on: ${caseTitle}` : undefined, body };
  },

  async summarizeInbound({ text, partyName }) {
    // Only clear words count as confirmation. Silence or "sounds fine" never does.
    const explicitConfirmation = /\b(i|we)\s+(confirm|approve|agree to)\b/i.test(text);
    return {
      summary: `${partyName}: ${text.length > 120 ? text.slice(0, 117) + "..." : text}`,
      suggestions: [],
      explicitConfirmation,
    };
  },

  async draftNextStep({ disagreements, pending }) {
    if (disagreements.length) {
      return `Ask each side, separately, what it would take to settle "${disagreements[0]}". Don't share one party's private details with another unless they've said you can.`;
    }
    if (pending.length) {
      return `Follow up on the pending decision: ${pending[0]}`;
    }
    return "Send the draft plan to each authorized decider and ask for an explicit yes or no.";
  },
};
