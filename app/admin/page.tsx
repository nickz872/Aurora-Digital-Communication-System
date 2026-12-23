import { resetDemo } from "@/app/actions";
import { isAdmin } from "@/lib/auth";
import { FREE_CASES } from "@/lib/billing";
import { getEnvStatus } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const gate = await isAdmin();
  if (!gate.allowed) {
    return (
      <>
        <h1>Admin</h1>
        <p className="muted">{gate.reason}</p>
      </>
    );
  }
  const s = getEnvStatus();
  return (
    <>
      <h1>Admin</h1>
      <p className="muted">{gate.reason}</p>

      <h2>Setup status</h2>
      <div className="card stack">
        <p>Mode: <strong>{s.mode === "demo" ? "Demo" : "Live"}</strong>{s.demoReason ? ` (${s.demoReason})` : ""}</p>
        <p>Live sending: <strong>{s.liveSendingEnabled ? "On, pilot recipient only" : "Off"}</strong></p>
        <p>Calls: {s.channels.voice} · Texts: {s.channels.sms} · Email: {s.channels.email} · AI: {s.ai}</p>
        <p className="muted">This skeleton has no live adapters yet, so every channel uses the mock even when set to live.</p>
      </div>

      <h2>Missing settings</h2>
      <div className="card">
        {Object.keys(s.missing).length === 0 ? (
          <p>Nothing missing.</p>
        ) : (
          <ul className="plain">
            {Object.entries(s.missing).map(([group, names]) => (
              <li key={group}>
                <strong>{group}</strong>
                <p className="muted">{names.join(", ")}</p>
              </li>
            ))}
          </ul>
        )}
        <p className="muted">Names only. Values are never shown.</p>
      </div>

      {s.warnings.length > 0 && (
        <>
          <h2>Warnings</h2>
          <div className="card">
            <ul>{s.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
          </div>
        </>
      )}

      <h2>Billing</h2>
      <div className="card">
        <p>Free cases: {FREE_CASES}. Upgrade link: {s.stripePaymentLink ? "set" : "not set (button hidden)"}.</p>
      </div>

      {s.mode === "demo" && (
        <form action={resetDemo} style={{ marginTop: 16 }}>
          <button className="danger" type="submit">Reset demo data</button>
        </form>
      )}
    </>
  );
}
