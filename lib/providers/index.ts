import { getEnvStatus } from "../env";
import { mockAi, mockEmail, mockSms, mockVoice } from "./mock";
import type { Providers } from "./types";

/**
 * Picks a provider per channel. This skeleton has no live adapters yet,
 * so every channel uses the mock, even if env says "live".
 * When adapters land in ./live, choose them here when
 * getEnvStatus().channels[channel] === "live".
 */
export function getProviders(): Providers {
  const status = getEnvStatus();
  void status; // used once live adapters exist
  return { voice: mockVoice, sms: mockSms, email: mockEmail, ai: mockAi };
}

export type { Providers } from "./types";
