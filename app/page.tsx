import Link from "next/link";
import ModeBanner from "@/components/ModeBanner";
import { agreementComplete, findDisagreements } from "@/lib/rules";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Home() {
  const store = getStore();
  const ids = await store.listCaseIds();
  const cases = (await Promise.all(ids.map((id) => store.get(id)))).filter((c) => c !== null);

  return (
    <>
      <ModeBanner />
      <h1>Your cases</h1>
      <p className="muted">The first case is free.</p>
      {cases.map((snap) => {
        const pending = snap.items.filter((i) => i.kind === "pending_decision").length;
        const disagreements = findDisagreements(snap).length;
        const done = snap.agreement ? agreementComplete(snap.agreement, snap.parties) : false;
        return (
          <Link key={snap.case.id} href={`/cases/${snap.case.id}`} className="card" style={{ display: "block", color: "inherit" }}>
            <h3>{snap.case.title}</h3>
            <p className="muted">{snap.case.issue}</p>
            <div className="row" style={{ marginTop: 8 }}>
              <span className="badge">{snap.parties.length - 1} parties</span>
              <span className={`badge ${disagreements ? "warn" : ""}`}>{disagreements} disagreement{disagreements === 1 ? "" : "s"}</span>
              <span className={`badge ${pending ? "warn" : ""}`}>{pending} pending</span>
              <span className={`badge ${done ? "ok" : ""}`}>{done ? "All deciders confirmed" : "Not yet agreed"}</span>
            </div>
          </Link>
        );
      })}
    </>
  );
}
