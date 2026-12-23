/**
 * Supabase client seam (not wired). When this milestone comes:
 *   npm install @supabase/supabase-js @supabase/ssr
 * and create the server client here with NEXT_PUBLIC_SUPABASE_URL and
 * NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Use SUPABASE_SECRET_KEY only in a
 * reviewed server route (e.g. verified webhooks), never in browser code.
 */
export function getSupabaseServerClient(): never {
  throw new Error("Supabase is not wired in the skeleton.");
}
