import { getEnvStatus } from "@/lib/env";

export default function ModeBanner() {
  const s = getEnvStatus();
  if (s.mode === "demo") {
    return (
      <div className="banner" role="status">
        <strong>Demo mode.</strong> Fictional people and data. Calls, texts and emails are simulated and never sent.
      </div>
    );
  }
  return (
    <div className="banner" role="status">
      <strong>Live mode.</strong> Live sending is {s.liveSendingEnabled ? "ON for the one pilot recipient only" : "OFF"}.
    </div>
  );
}
