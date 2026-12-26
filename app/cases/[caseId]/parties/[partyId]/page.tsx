import Link from "next/link";
import { notFound } from "next/navigation";
import {
  addItem,
  approveAndSend,
  cancelDraft,
  copyToNewDraft,
  draftOutbound,
  grantConsent,
  recordSuggestion,
  saveDraft,
  simulateReply,
} from "@/app/actions";
import { CHANNEL_LABEL, KIND_LABEL, KIND_ORDER, when } from "@/components/labels";
import { getEnvStatus } from "@/lib/env";
import { shortName } from "@/lib/ids";
import { canShare, checkOutbound, fingerprint, MAX_CALL_GOALS } from "@/lib/rules";
import { getStore } from "@/lib/store";
import type { ContactMethod } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PartyPage({ params }: { params: Promise<{ caseId: string; partyId: string }> }) {
  const { caseId, partyId } = await params;
  const snap = await getStore().get(caseId);
  const party = snap?.parties.find((p) => p.id === partyId);
  if (!snap || !party || party.role === "self") notFound();

  const demo = !getEnvStatus().liveRequested;
  const items = snap.items.filter((i) => i.partyId === partyId);
  const othersItems = snap.items.filter((i) => i.partyId !== partyId);
  const otherParties = snap.parties.filter((p) => p.id !== partyId);
  const drafts = snap.outbound.filter((a) => a.partyId === partyId && a.status === "draft");
  const history = snap.outbound.filter((a) => a.partyId === partyId && a.status !== "draft");
  const inbound = snap.timeline.filter((e) => e.partyId === partyId && e.kind === "inbound_received" && e.suggestions);
  const channels: ContactMethod[] = (["email", "sms", "call"] as ContactMethod[]).filter((c) =>
    c === "email" ? party.contact.email : party.contact.phone,
  );

  return (
    <>
      <p><Link href={`/cases/${caseId}`}>‹ Case</Link></p>
      <h1>{party.name}</h1>
      <p className="muted">{party.roleLabel} · {party.organization}</p>
      <div className="card">
        <div className="row">
          <span className="badge">Prefers {CHANNEL_LABEL[party.preferredContact].toLowerCase()}</span>
          <span className={`badge ${party.canDecide ? "ok" : ""}`}>{party.canDecide ? "Can confirm the agreement" : "Can't confirm the agreement"}</span>
        </div>
        {party.notes && <p className="muted" style={{ marginTop: 8 }}>{party.notes}</p>}
      </div>

      <h2>What we know</h2>
      {KIND_ORDER.map((k) => {
        const list = items.filter((i) => i.kind === k);
        return (
          <div key={k} className="card">
            <h3>{KIND_LABEL[k]}</h3>
            {list.length === 0 ? (
              <p className="muted">{k === "confirmation" ? "Nothing confirmed. Silence doesn't count." : "Nothing yet."}</p>
            ) : (
              <ul className="plain">
                {list.map((i) => (
                  <li key={i.id}>
                    <p>{i.text}</p>
                    <div className="row">
                      <span className="badge">{i.topic.replace(/_/g, " ")}</span>
                      {i.private && <span className="badge warn">Private to {shortName(party.name)}</span>}
                    </div>
                    {i.private && (
                      <details style={{ marginTop: 6 }}>
                        <summary className="muted">Record permission to share</summary>
                        <form action={grantConsent} className="stack">
                          <input type="hidden" name="caseId" value={caseId} />
                          <input type="hidden" name="itemId" value={i.id} />
                          <label>Share with</label>
                          <select name="toPartyId">
                            {otherParties.filter((p) => p.role !== "self").map((p) => (
                              <option key={p.id} value={p.id}>{p.name}</option>
                            ))}
                          </select>
                          <label>How did {shortName(party.name)} give permission?</label>
                          <input type="text" name="note" placeholder="e.g. Said yes by email on Dec 23" required />
                          <button className="secondary" type="submit">Record permission</button>
                        </form>
                      </details>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}

      <details className="card">
        <summary>Add something by hand</summary>
        <form action={addItem} className="stack">
          <input type="hidden" name="caseId" value={caseId} />
          <input type="hidden" name="partyId" value={partyId} />
          <label>Type</label>
          <select name="kind">
            <option value="need">Need</option>
            <option value="proposal">Proposal</option>
            <option value="pending_decision">Decision pending</option>
          </select>
          <label>Topic</label>
          <input type="text" name="topic" placeholder="e.g. schedule" />
          <label>What they said</label>
          <input type="text" name="text" required />
          <label className="check"><input type="checkbox" name="private" value="yes" /> <span>Private to {party.name}</span></label>
          <button className="secondary" type="submit">Add</button>
          <p className="muted">Confirmations can&apos;t be added by hand. They come only from a reply that says yes in clear words.</p>
        </form>
      </details>

      <h2>Replies</h2>
      {demo && (
        <form action={simulateReply}>
          <input type="hidden" name="caseId" value={caseId} />
          <input type="hidden" name="partyId" value={partyId} />
          <button className="secondary" type="submit">Simulate a reply (Demo)</button>
        </form>
      )}
      {inbound.length === 0 && <p className="muted">No replies yet.</p>}
      {[...inbound].reverse().map((e) => (
        <div key={e.id} className="card">
          <div className="spread">
            <span className="muted">{when(e.at)}</span>
            {e.explicitConfirmation ? <span className="badge ok">Explicit yes</span> : <span className="badge">Not a confirmation</span>}
          </div>
          <pre className="body">{e.detail}</pre>
          {(e.suggestions ?? []).map((s, idx) => {
            const done = e.recordedSuggestionIdx?.includes(idx);
            const blocked = s.kind === "confirmation" && !e.explicitConfirmation;
            return (
              <form key={idx} action={recordSuggestion} className="spread" style={{ marginTop: 6 }}>
                <input type="hidden" name="caseId" value={caseId} />
                <input type="hidden" name="eventId" value={e.id} />
                <input type="hidden" name="idx" value={idx} />
                <span><strong>{KIND_LABEL[s.kind]}:</strong> {s.text}</span>
                {done ? <span className="badge ok">Recorded</span> : blocked ? <span className="badge">Needs clear yes</span> : <button className="secondary" type="submit">Record</button>}
              </form>
            );
          })}
        </div>
      ))}

      <h2>Contact {shortName(party.name)}</h2>
      <p className="muted">Draft first. Each send needs your approval, and one approval sends one message once.</p>
      <div className="row">
        {channels.map((c) => (
          <form key={c} action={draftOutbound}>
            <input type="hidden" name="caseId" value={caseId} />
            <input type="hidden" name="partyId" value={partyId} />
            <input type="hidden" name="channel" value={c} />
            <button className={c === party.preferredContact ? "" : "secondary"} type="submit">
              Draft {CHANNEL_LABEL[c].toLowerCase()}{c === party.preferredContact ? " (preferred)" : ""}
            </button>
          </form>
        ))}
      </div>

      {drafts.map((a) => {
        const problems = checkOutbound(snap, a);
        return (
          <div key={a.id} className="card stack">
            <div className="spread">
              <h3>Draft {CHANNEL_LABEL[a.channel].toLowerCase()}</h3>
              <span className="badge warn">Not sent</span>
            </div>
            <form action={saveDraft} className="stack">
              <input type="hidden" name="caseId" value={caseId} />
              <input type="hidden" name="actionId" value={a.id} />
              {a.channel === "email" && (
                <>
                  <label>Subject</label>
                  <input type="text" name="subject" defaultValue={a.subject} />
                </>
              )}
              <label>{a.channel === "call" ? `Call plan (one goal per line, up to ${MAX_CALL_GOALS})` : "Message"}</label>
              <textarea name="body" defaultValue={a.body} />
              {othersItems.length > 0 && (
                <details>
                  <summary className="muted">Include info from other parties</summary>
                  {othersItems.map((i) => {
                    const owner = snap.parties.find((p) => p.id === i.partyId);
                    const ok = canShare(i, partyId, snap.consents);
                    return (
                      <label key={i.id} className="check">
                        <input type="checkbox" name="include" value={i.id} defaultChecked={a.includedItemIds.includes(i.id)} />
                        <span>
                          {owner?.name}: {i.text} {!ok && <span className="badge bad">Private, no permission</span>}
                        </span>
                      </label>
                    );
                  })}
                </details>
              )}
              <button className="secondary" type="submit">Save changes</button>
            </form>
            {problems.length > 0 && (
              <ul>
                {problems.map((p) => (
                  <li key={p} style={{ color: "var(--bad)" }}>{p}</li>
                ))}
              </ul>
            )}
            <form action={approveAndSend} className="stack">
              <input type="hidden" name="version" value={fingerprint(a)} />
              <input type="hidden" name="caseId" value={caseId} />
              <input type="hidden" name="actionId" value={a.id} />
              <label className="check">
                <input type="checkbox" name="confirm" value="yes" required />
                <span>I approve simulating this one {CHANNEL_LABEL[a.channel].toLowerCase()} to {party.name}, once.</span>
              </label>
              <button type="submit">Approve and simulate send</button>
              <p className="muted">Only the saved version is simulated. Save any edits before approving. Nothing is sent.</p>
            </form>
            <form action={cancelDraft}>
              <input type="hidden" name="caseId" value={caseId} />
              <input type="hidden" name="actionId" value={a.id} />
              <button className="danger" type="submit">Cancel draft</button>
            </form>
          </div>
        );
      })}

      {history.length > 0 && (
        <>
          <h2>Sent and blocked</h2>
          {[...history].reverse().map((a) => (
            <div key={a.id} className="card">
              <div className="spread">
                <span>{CHANNEL_LABEL[a.channel]} · {when(a.sentAt ?? a.createdAt)}</span>
                <span className={`badge ${a.status === "sent" ? "ok" : a.status === "blocked" ? "bad" : ""}`}>
                  {a.status === "simulating" ? "Simulating" : a.status === "sent" ? (a.simulated ? "Simulated" : "Sent") : a.status === "blocked" ? "Blocked" : "Cancelled"}
                </span>
              </div>
              <pre className="body">{a.body}</pre>
              {a.blockedReason && <p style={{ color: "var(--bad)" }}>{a.blockedReason}</p>}
              <form action={copyToNewDraft}>
                <input type="hidden" name="caseId" value={caseId} />
                <input type="hidden" name="actionId" value={a.id} />
                <button className="secondary" type="submit">Copy to a new draft</button>
              </form>
            </div>
          ))}
        </>
      )}
    </>
  );
}
