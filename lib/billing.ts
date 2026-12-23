/**
 * Monetization seam. The first case is free (the owner pays API costs).
 * Later cases can use a Stripe Payment Link set in
 * NEXT_PUBLIC_STRIPE_PAYMENT_LINK_URL. Blank = no upgrade button.
 */
export const FREE_CASES = 1;

export function upgradeUrl(caseId: string): string | null {
  const base = (process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_URL ?? "").trim();
  if (!base.startsWith("https://")) return null;
  const ref = caseId.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 200);
  const url = new URL(base);
  url.searchParams.set("client_reference_id", ref);
  return url.toString();
}

export function needsUpgrade(caseCount: number): boolean {
  return caseCount > FREE_CASES;
}
