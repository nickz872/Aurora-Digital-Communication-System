import { getEnvStatus } from "./env";

/**
 * Admin gating seam. In Demo mode the admin page is open (fictional data only).
 * In Live mode it stays locked until sign-in (Supabase Auth) is wired and
 * the signed-in email matches ADMIN_EMAIL.
 */
export async function getSignedInEmail(): Promise<string | null> {
  return null; // Supabase Auth goes here in a later milestone.
}

export async function isAdmin(): Promise<{ allowed: boolean; reason: string }> {
  const { mode } = getEnvStatus();
  if (mode === "demo") return { allowed: true, reason: "Demo mode: admin view is open because all data is fictional." };
  const email = await getSignedInEmail();
  const admin = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  if (email && admin && email.toLowerCase() === admin) return { allowed: true, reason: "Signed in as admin." };
  return { allowed: false, reason: "Live mode: sign-in isn't wired yet, so the admin view is locked." };
}
