import { notFound } from "next/navigation";
import { CHANNEL_LABEL, when } from "@/components/labels";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function TimelinePage({ params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = await params;
  const snap = await getStore().get(caseId);
  if (!snap) notFound();
  const events = [...snap.timeline].sort((a, b) => (a.at < b.at ? 1 : -1));

  return (
    <>
      <h1>Timeline</h1>
      <p className="muted">Everything sent, received and decided, newest first. Sent, delivered and replied are kept apart.</p>
      {events.map((e) => {
        const party = snap.parties.find((p) => p.id === e.partyId);
        const cls = e.kind === "inbound_received" ? "inbound" : e.kind === "outbound_blocked" ? "blocked" : e.kind === "outbound_sent" ? "sent" : "";
        return (
          <div key={e.id} className={`timeline-item ${cls}`}>
            <div className="row">
              <span className="muted">{when(e.at)}</span>
              {e.channel && <span className="badge">{CHANNEL_LABEL[e.channel]}</span>}
              {party && party.role !== "self" && <span className="badge">{party.name}</span>}
            </div>
            <p>{e.summary}</p>
            {e.detail && <pre className="body">{e.detail}</pre>}
          </div>
        );
      })}
    </>
  );
}
