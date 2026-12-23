// instrumentation.ts (project root, next to package.json)
// Next.js runs register() once when the server starts. This prints the
// safe env summary (names only) to the terminal and to Vercel logs.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { logEnvStatus } = await import("./lib/env");
    logEnvStatus();
  }
}
