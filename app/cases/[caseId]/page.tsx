import Link from "next/link";
import { notFound } from "next/navigation";
import { ownerConfirmAgreement, recordAgreementConfirmation } from "@/app/actions";
import ModeBanner from "@/components/ModeBanner";
import { CHANNEL_LABEL, KIND_LABEL, KIND_ORDER } from "@/components/labels";
import { upgradeUrl } from "@/lib/billing";
import { getProviders } from "@/lib/providers";
import { agreementComplete, deciderStatus, findDisagreements, topicLabel } from "@/lib/rules";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function CasePage({ params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = await params;
  const snap = await getStore().get(caseId);
  if (!snap) notFound();

  const others = snap.parties.filter((p) => p.role !== "self");
  const disagreements = findDisagreements(snap);
  const pending = snap.items.filter((i) => i.kind === "pending_decision");
  const nextStep = await getProviders().ai.draftNextStep({
    caseTitle: snap.case.title,
    disagreements: disagreements.map((d) => topicLabel(d.topic)),
    pending: pending.map((p) => `${snap.parties.find((x) => x.id === p.partyId)?.name}: ${p.text}`),
  });
  const agreement = snap.agreement;
  const complete = agreement ? agreementComplete(agreement, snap.parties) : false;
  const ownerConfirmed = agreement?.confirmations.some((c) => c.partyId === snap.case.ownerPartyId);
  const pay = upgradeUrl(caseId);

  return (
    <>
      <ModeBanner />
      <h1>{snap.case.title}</h1>
      <p className="muted">{snap.case.issue}</p>

      <h2>Suggested next step</h2>
      <div className="card">
        <p>{nextStep}</p>
        <p className="muted">A suggestion only. Nothing is sent until you approve a specific message.</p>
      </div>

      <h2>Disagreements</h2>
      {disagreements.length === 0 ? (
        <p className="muted">No conflicting proposals right now.</p>
      ) : (
        disagreements.map((d) => (
          <div key={d.topic} className="card">
            <h3>{topicLabel(d.topic)}</h3>
            <ul className="plain">
              {d.positions.map((pos) => (
                <li key={pos.party.id}>
                  <strong>{pos.party.name}:</strong> {pos.text}
                </li>
              ))}
            </ul>
          </div>
        ))
      )}

      <h2>Parties</h2>
      {others.map((p) => {
        const items = snap.items.filter((i) => i.partyId === p.id);
        return (
          <Link key={p.id} href={`/cases/${caseId}/parties/${p.id}`} className="card" style={{ display: "block", color: "inherit" }}>
            <div className="spread">
              <div>
                <h3>{p.name}</h3>
                <p className="muted">{p.roleLabel} · {p.organization}</p>
              </div>
              <span className="badge">Prefers {CHANNEL_LABEL[p.preferredContact].toLowerCase()}</span>
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              {KIND_ORDER.map((k) => {
                const n = items.filter((i) => i.kind === k).length;
                return (
                  <span key={k} className={`badge ${k === "pending_decision" && n ? "warn" : k === "confirmation" && n ? "ok" : ""}`}>
                    {KIND_LABEL[k]}: {n}
                  </span>
                );
              })}
            </div>
          </Link>
        );
      })}

      {agreement && (
        <>
          <h2>Agreement</h2>
          <div className="card stack">
            <h3>{agreement.title}</h3>
            <ul>
              {agreement.terms.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <p className="muted">Only the people below can confirm. No reply never counts as a yes.</p>
            <ul className="plain">
              {agreement.requiredDeciderIds.map((id) => {
                const p = snap.parties.find((x) => x.id === id)!;
                const status = deciderStatus(agreement, p);
                const confirmingReply = snap.timeline
                  .filter((e) => e.kind === "inbound_received" && e.partyId === id && e.explicitConfirmation)
                  .at(-1);
                return (
                  <li key={id} className="spread">
                    <span>{p.name}</span>
                    {status === "confirmed" ? (
                      <span className="badge ok">Confirmed</span>
                    ) : p.role === "self" ? (
                      <span className="badge warn">Waiting on you</span>
                    ) : confirmingReply ? (
                      <form action={recordAgreementConfirmation}>
                        <input type="hidden" name="caseId" value={caseId} />
                        <input type="hidden" name="eventId" value={confirmingReply.id} />
                        <button className="secondary" type="submit">Record their yes</button>
                      </form>
                    ) : (
                      <span className="badge">No response, not agreement</span>
                    )}
                  </li>
                );
              })}
            </ul>
            {!ownerConfirmed && (
              <form action={ownerConfirmAgreement} className="stack">
                <input type="hidden" name="caseId" value={caseId} />
                <label className="check">
                  <input type="checkbox" name="confirm" value="yes" required />
                  <span>I have read these terms and I confirm them myself.</span>
                </label>
                <button type="submit">Confirm for myself</button>
              </form>
            )}
            {complete && (
              <p>
                <span className="badge ok">All authorized deciders confirmed</span> The plan is ready for you to submit for court approval. The app doesn&apos;t file anything.
              </p>
            )}
          </div>
        </>
      )}

      {pay && (
        <p className="muted" style={{ marginTop: 20 }}>
          Need another case? <a href={pay}>Upgrade</a>
        </p>
      )}
    </>
  );
}
