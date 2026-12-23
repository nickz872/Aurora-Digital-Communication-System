# Aurora-Digital-Communication-System

## Digital Case Manager (bare skeleton)

Helps one person coordinate several parties toward one agreed solution to a shared issue, for example an attorney, court staff and a treatment provider agreeing on a plan that can go to a court for approval.

This is the **bare skeleton**. It runs out of the box in **Demo mode** with fictional people and mock calls, texts and emails. Nothing is ever sent. No keys are needed.

### Ground rules (built in, see `lib/rules.ts`)

1. Silence is never agreement. A party counts as confirmed only from a reply that says yes in clear words.
2. One party's private information is never shared with another party without recorded permission.
3. The app never accepts terms on the owner's behalf. Only the owner's own tap confirms for them.
4. One human approval authorizes one action, once. Editing a draft voids the approval. No automatic resends.
5. Only parties marked as authorized deciders can confirm the final agreement.
6. Live sending is off. Even when switched on later, it goes only to one pilot recipient (`PILOT_RECIPIENT`).

### Run it

Needs Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. With no `.env.local` the app is in Demo mode.

`npm run build` makes a production build. `npm run typecheck` checks types.

### What's in it

```
app/
  page.tsx                         Your cases
  cases/[caseId]/page.tsx          Case: next step, disagreements, parties, agreement
  cases/[caseId]/parties/[id]/     One party: needs, proposals, confirmations, pending
                                   decisions, replies, drafts, approve-and-send
  cases/[caseId]/timeline/         Everything sent, received and decided
  admin/page.tsx                   Setup status (variable names only), reset demo
  actions.ts                       Server actions (all writes go through lib/rules.ts)
  api/health/route.ts              Safe status JSON
  api/webhooks/{vapi,twilio,resend}  Refuse everything (501) until signature checks are built
lib/
  env.ts                           Startup validation, Demo by default, never prints secrets
  rules.ts                         The ground rules as plain functions
  types.ts                         Data model (maps to Supabase tables later)
  demo/data.ts                     Fictional demo case and canned replies
  providers/                       Voice, SMS, email and AI interfaces + mocks
  providers/live/README.md         Where Vapi, Twilio, Resend and OpenAI adapters go
  store/                           Storage interface: in-memory now, Supabase later
  supabase/server.ts               Supabase client seam (not wired)
  auth.ts                          Admin gating seam (ADMIN_EMAIL)
  billing.ts                       Stripe Payment Link seam (first case free)
instrumentation.ts                 Prints the safe env summary at startup
.env.example                       Every variable, placeholders only
```

Demo data lives in server memory, so it resets when the server restarts or redeploys. Admin > Reset demo data also resets it.

### Secrets

- Real values go only in `.env.local` (on your computer) and in Vercel > Project > Settings > Environment Variables.
- `.gitignore` blocks `.env` and `.env*.local`. Only `.env.example` (placeholders) is committed.
- Variable details and where to find each one: see `docs/CREDENTIALS-PACK.md`.

### Not in the skeleton yet

Supabase tables and sign-in, live Vapi/Twilio/Resend/OpenAI adapters, webhook signature checks, Stripe billing beyond the Payment Link button. Each has a marked seam so the next milestone can add it without reshaping the app.
