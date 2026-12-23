import type { ContactMethod, ItemKind } from "@/lib/types";

export const CHANNEL_LABEL: Record<ContactMethod, string> = { call: "Call", sms: "Text", email: "Email" };
export const KIND_LABEL: Record<ItemKind, string> = {
  need: "Needs",
  proposal: "Proposed",
  confirmation: "Confirmed",
  pending_decision: "Decision pending",
};
export const KIND_ORDER: ItemKind[] = ["need", "proposal", "confirmation", "pending_decision"];

export function when(iso: string): string {
  return new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
