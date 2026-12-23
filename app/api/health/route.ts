import { getEnvStatus } from "@/lib/env";

export const dynamic = "force-dynamic";

/** Safe status: mode and channel states only. No variable names or values. */
export function GET() {
  const s = getEnvStatus();
  return Response.json({ ok: true, mode: s.mode, liveSending: s.liveSendingEnabled, channels: s.channels, ai: s.ai });
}
