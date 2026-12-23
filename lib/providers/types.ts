/**
 * Provider seams. Demo uses the mock implementations; live adapters
 * (Vapi, Twilio, Resend, OpenAI) implement the same interfaces later.
 */
import type { ContactMethod, Party, Suggestion, TrackedItem } from "../types";

export interface SendResult {
  providerMessageId: string;
  /** True when nothing actually left the app (mock provider). */
  simulated: boolean;
  status: "queued" | "sent" | "simulated";
}

export interface VoiceProvider {
  readonly name: string;
  /** Places one approved outbound call. goals: up to 5. */
  placeCall(input: { to: string; goals: string[]; partyName: string }): Promise<SendResult>;
}

export interface SmsProvider {
  readonly name: string;
  sendSms(input: { to: string; body: string }): Promise<SendResult>;
}

export interface EmailProvider {
  readonly name: string;
  sendEmail(input: { to: string; subject: string; body: string }): Promise<SendResult>;
}

export interface DraftContext {
  caseTitle: string;
  party: Party;
  channel: ContactMethod;
  /** Only this party's own items plus items they may see. Never others' private items. */
  visibleItems: TrackedItem[];
}

export interface AiProvider {
  readonly name: string;
  draftMessage(ctx: DraftContext): Promise<{ subject?: string; body: string }>;
  summarizeInbound(input: { text: string; partyName: string }): Promise<{ summary: string; suggestions: Suggestion[]; explicitConfirmation: boolean }>;
  draftNextStep(input: { caseTitle: string; disagreements: string[]; pending: string[] }): Promise<string>;
}

export interface Providers {
  voice: VoiceProvider;
  sms: SmsProvider;
  email: EmailProvider;
  ai: AiProvider;
}
