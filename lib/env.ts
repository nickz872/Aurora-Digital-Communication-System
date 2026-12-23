/**
 * lib/env.ts — Digital Case Manager startup validation (server-only).
 *
 * - Reports MISSING VARIABLE NAMES ONLY. It never logs, returns or throws
 *   a secret value.
 * - Defaults to Demo mode. Live mode needs APP_MODE=live AND the core
 *   live variables. Each channel (calls, SMS, email) goes live only when
 *   its own variables are present AND LIVE_SENDING_ENABLED=true.
 *   Anything missing falls back to the mock provider for that channel.
 * - No dependencies. Import only from server code (route handlers,
 *   server actions, instrumentation.ts). Browser code should read
 *   NEXT_PUBLIC_* variables directly by their literal names.
 */

export type AppMode = "demo" | "live";
export type Channel = "voice" | "sms" | "email";
export type ChannelMode = "mock" | "live";

export interface EnvStatus {
  mode: AppMode;
  /** Why the app is in Demo mode, if it is. Plain text, no values. */
  demoReason: string | null;
  liveSendingEnabled: boolean;
  pilotRecipientSet: boolean;
  channels: Record<Channel, ChannelMode>;
  ai: "mock" | "openai";
  stripePaymentLink: boolean;
  supabaseSecretKey: boolean;
  /** Names of missing variables, grouped. Never values. */
  missing: Record<string, string[]>;
  /** Names that look wrong (e.g. a secret given a NEXT_PUBLIC_ name). */
  warnings: string[];
}

if (typeof (globalThis as { window?: unknown }).window !== "undefined") {
  throw new Error("lib/env.ts is server-only. Do not import it in browser code.");
}

/** True when the variable is set to something non-blank. */
function has(name: string): boolean {
  const v = process.env[name];
  return typeof v === "string" && v.trim().length > 0;
}

function missingFrom(names: string[]): string[] {
  return names.filter((n) => !has(n));
}

/** Supabase accepts the current publishable key or the legacy anon key. */
function supabasePublicKeyName(): string | null {
  if (has("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY")) return "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY";
  if (has("NEXT_PUBLIC_SUPABASE_ANON_KEY")) return "NEXT_PUBLIC_SUPABASE_ANON_KEY";
  return null;
}

const CORE_LIVE = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_APP_URL", "ADMIN_EMAIL"];
const VOICE = ["VAPI_PRIVATE_KEY", "VAPI_ASSISTANT_ID", "VAPI_PHONE_NUMBER_ID", "VAPI_WEBHOOK_SECRET"];
const SMS_BASE = ["TWILIO_ACCOUNT_SID", "TWILIO_API_KEY_SID", "TWILIO_API_KEY_SECRET", "TWILIO_AUTH_TOKEN"];
const EMAIL = ["RESEND_API_KEY", "RESEND_FROM_ADDRESS"];

/** Server secrets that must never carry the NEXT_PUBLIC_ prefix. */
const MUST_STAY_SERVER = [
  "SUPABASE_SECRET_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "OPENAI_API_KEY",
  "VAPI_PRIVATE_KEY",
  "VAPI_WEBHOOK_SECRET",
  "TWILIO_API_KEY_SECRET",
  "TWILIO_AUTH_TOKEN",
  "RESEND_API_KEY",
  "RESEND_WEBHOOK_SECRET",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
];

let cached: EnvStatus | null = null;

export function getEnvStatus(): EnvStatus {
  if (cached) return cached;

  const missing: Record<string, string[]> = {};
  const warnings: string[] = [];

  // Secrets accidentally exposed to the browser.
  for (const name of MUST_STAY_SERVER) {
    if (has(`NEXT_PUBLIC_${name}`)) {
      warnings.push(`NEXT_PUBLIC_${name} is set. Rename it to ${name} (server-only) and rotate that key.`);
    }
  }

  const requested = (process.env.APP_MODE ?? "demo").trim().toLowerCase();
  if (requested !== "demo" && requested !== "live") {
    warnings.push("APP_MODE should be 'demo' or 'live'. Using demo.");
  }

  // Core live requirements.
  const core = missingFrom(CORE_LIVE);
  if (!supabasePublicKeyName()) core.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  if (core.length) missing.core = core;

  let mode: AppMode = "demo";
  let demoReason: string | null = null;
  if (requested !== "live") {
    demoReason = "APP_MODE is not set to live.";
  } else if (core.length) {
    demoReason = "APP_MODE=live but core variables are missing.";
  } else {
    mode = "live";
  }

  const liveSendingEnabled = (process.env.LIVE_SENDING_ENABLED ?? "").trim().toLowerCase() === "true";
  const pilotRecipientSet = has("PILOT_RECIPIENT");
  if (mode === "live" && liveSendingEnabled && !pilotRecipientSet) {
    warnings.push("LIVE_SENDING_ENABLED=true but PILOT_RECIPIENT is blank. Live sending stays off until a pilot recipient is set.");
  }
  const sendingAllowed = mode === "live" && liveSendingEnabled && pilotRecipientSet;

  // Per channel.
  const voiceMissing = missingFrom(VOICE);
  const smsMissing = missingFrom(SMS_BASE);
  if (!has("TWILIO_PHONE_NUMBER") && !has("TWILIO_MESSAGING_SERVICE_SID")) {
    smsMissing.push("TWILIO_PHONE_NUMBER or TWILIO_MESSAGING_SERVICE_SID");
  }
  const emailMissing = missingFrom(EMAIL);
  if (voiceMissing.length) missing.voice = voiceMissing;
  if (smsMissing.length) missing.sms = smsMissing;
  if (emailMissing.length) missing.email = emailMissing;

  const channels: Record<Channel, ChannelMode> = {
    voice: sendingAllowed && !voiceMissing.length ? "live" : "mock",
    sms: sendingAllowed && !smsMissing.length ? "live" : "mock",
    email: sendingAllowed && !emailMissing.length ? "live" : "mock",
  };

  const ai = mode === "live" && has("OPENAI_API_KEY") ? "openai" : "mock";
  if (!has("OPENAI_API_KEY")) missing.ai = ["OPENAI_API_KEY"];

  cached = {
    mode,
    demoReason,
    liveSendingEnabled: sendingAllowed,
    pilotRecipientSet,
    channels,
    ai,
    stripePaymentLink: has("NEXT_PUBLIC_STRIPE_PAYMENT_LINK_URL"),
    supabaseSecretKey: has("SUPABASE_SECRET_KEY"),
    missing,
    warnings,
  };
  return cached;
}

/** One safe startup line per item. Contains names only, never values. */
export function logEnvStatus(): void {
  const s = getEnvStatus();
  const lines: string[] = [];
  lines.push(`[env] Mode: ${s.mode.toUpperCase()}${s.demoReason ? ` (${s.demoReason})` : ""}`);
  lines.push(`[env] Channels: voice=${s.channels.voice}, sms=${s.channels.sms}, email=${s.channels.email}, ai=${s.ai}`);
  lines.push(`[env] Live sending: ${s.liveSendingEnabled ? "ON (pilot recipient only)" : "OFF"}`);
  for (const [group, names] of Object.entries(s.missing)) {
    lines.push(`[env] Missing for ${group}: ${names.join(", ")}`);
  }
  for (const w of s.warnings) lines.push(`[env] Warning: ${w}`);
  console.info(lines.join("\n"));
}

/**
 * Guard for every real send: true only when the channel is live and the
 * recipient is the approved pilot recipient. The caller must still check
 * one unused human approval for this exact action, mark it used after the
 * send, and never resend automatically.
 */
export function canSendLive(channel: Channel, recipient: string): boolean {
  const s = getEnvStatus();
  if (s.channels[channel] !== "live") return false;
  const pilot = (process.env.PILOT_RECIPIENT ?? "").trim().toLowerCase();
  return pilot.length > 0 && recipient.trim().toLowerCase() === pilot;
}
