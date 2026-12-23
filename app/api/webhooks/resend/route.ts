/**
 * Inbound resend webhook: placeholder.
 * A later milestone verifies the request signature first (see CREDENTIALS-PACK.md),
 * then records the event on the timeline. Until then every request is refused,
 * so nothing unverified can change case data.
 */
export function POST() {
  return Response.json({ error: "Not wired in the skeleton." }, { status: 501 });
}
