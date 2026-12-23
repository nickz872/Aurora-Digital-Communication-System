# Digital Case Manager — Credentials Pack

From: Claude (API Collector & UI Engineer) · For: Nicolas (Orchestrator) · Dec 23, 2026
Files in this folder: `CREDENTIALS-PACK.md` (this), `env.example` (rename to `.env.example`), `env.ts` (put at `lib/env.ts`), `instrumentation.ts` (project root).

Checked against each provider's official docs on Dec 23, 2026. Where a name is **our choice** (not the provider's), it says so. Variable names in your own code can be anything; the provider only cares about the value.

---

## 0. Changes from Gemini's prompt (read first)

1. **Supabase renamed its keys.** The "anon" key is now the **publishable key** (`sb_publishable_…`) and "service_role" is now the **secret key** (`sb_secret_…`). Supabase says the legacy anon/service_role keys are being deprecated in early 2027. So the variable is `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, not `…_ANON_KEY`. `env.ts` still accepts the old `NEXT_PUBLIC_SUPABASE_ANON_KEY` as a fallback.
2. **Vapi's free phone numbers can't make outbound calls.** Vapi's outbound-calling docs say to import a number from Twilio (or Vonage/Telnyx). Since you're using Twilio for SMS, one Twilio number can be imported into Vapi for calls.
3. **Twilio webhook checks use the Auth Token**, not the API key secret. So both are needed: API Key SID + Secret for sending, Auth Token only for verifying incoming webhooks.
4. **Resend can receive email now** (Resend "Receiving", event `email.received`). That gives inbound replies without connecting your iCloud or Gmail inbox. The webhook only carries metadata; the app fetches the body through the Receiving API with the same API key, so the key needs Full access if inbound is used (see email section).
5. Added three safety switches (our choice): `APP_MODE`, `LIVE_SENDING_ENABLED`, `PILOT_RECIPIENT`.

---

## 1. Variable breakdown

Format: **NAME** · what it does · Demo/Live · where to find it · public or server-only · category.

### App mode & safety (our choice, no provider)
- **APP_MODE** · `demo` (default) or `live`. Demo uses fictional data and mock providers · both · you type it · server-only · config
- **LIVE_SENDING_ENABLED** · master switch for real calls/texts/emails; keep `false` until the pilot is approved · Live · you type it · server-only · config
- **PILOT_RECIPIENT** · the one phone (E.164) or email allowed to receive live messages during the pilot · Live · you type it · server-only · config
- **ADMIN_EMAIL** · admin account for gating admin screens; your own address goes in Vercel/.env.local only, never in GitHub · Live · you type it · server-only · config

### App URL (Vercel)
- **NEXT_PUBLIC_APP_URL** · base URL for Supabase auth redirects and provider webhooks (Vapi, Twilio, Resend) · Live · Vercel › Project › Domains (e.g. `https://your-app.vercel.app`); locally `http://localhost:3000` · public · config

### Supabase (confirmed)
- **NEXT_PUBLIC_SUPABASE_URL** · connects the app to your project · Live · Supabase › Project › **Connect** button, or Settings › Data API · public · ID
- **NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY** · browser/client access, limited by Row Level Security · Live · Supabase › Settings › **API Keys** › Publishable key (`sb_publishable_…`) · public · ID (low-privilege key, safe in browser)
- **SUPABASE_SECRET_KEY** · *conditional*: only for a reviewed server route that must bypass RLS (e.g. writing verified inbound webhooks) · Live · Settings › API Keys › Secret keys (`sb_secret_…`) · **server-only** · secret key

### OpenAI (confirmed)
- **OPENAI_API_KEY** · drafts emails, SMS, call plans (up to 5 goals) and summarizes replies · Live (Demo uses canned text) · platform.openai.com › API keys › Create new secret key (shown once) · **server-only** · secret key
- **OPENAI_MODEL** · *our choice, optional*: which model to use; blank = app default · Live · you type it · server-only · config

No Anthropic, Gemini or Manus keys: those AIs help by copy-paste only.

### Vapi (voice calls)
- **VAPI_PRIVATE_KEY** · *name is our choice* (Vapi's own examples call it `VAPI_API_KEY`) · lets the server place approved outbound calls · Live · Vapi Dashboard › **API Keys** › Private API Keys · **server-only** · secret key. Do not use the Public key here.
- **VAPI_ASSISTANT_ID** · the saved assistant (AI identifies itself as acting for you, handles keypad menus, asks for callbacks) · Live · Vapi Dashboard › Assistants › open it › copy its ID · server-only · ID
- **VAPI_PHONE_NUMBER_ID** · the number Vapi calls from (must be an imported Twilio number, see §0) · Live · Vapi Dashboard › Phone Numbers › open the number › copy its ID · server-only · ID
- **VAPI_WEBHOOK_SECRET** · *our choice*: a long random value you make up; Vapi sends it as `Authorization: Bearer …` on call-status callbacks, and the app rejects callbacks without it · Live · you create it, then save the same value in Vapi Dashboard › Integrations › Server Configuration › **Add Custom Credential** › Bearer Token · **server-only** · webhook secret
- No extra model key unless Vapi's assistant setup asks for one.

### Twilio (SMS)
- **TWILIO_ACCOUNT_SID** · identifies the account (starts `AC`) · Live · Twilio Console home › Account Info · server-only · ID
- **TWILIO_API_KEY_SID** · scoped key for sending (starts `SK`) · Live · Console › Settings › Account settings › **API keys & auth tokens** › Create API key (choose **Standard**) · server-only · ID
- **TWILIO_API_KEY_SECRET** · the secret for that key · Live · shown **once** right after creating the key · **server-only** · secret key
- **TWILIO_PHONE_NUMBER** *or* **TWILIO_MESSAGING_SERVICE_SID** · the sender (fill one). Number in E.164 like `+15555550100`, or a Messaging Service (starts `MG`). Texts can't go from your personal iPhone number · Live · Console › Phone Numbers › Active numbers, or Messaging › Services · server-only · verified sender
- **TWILIO_AUTH_TOKEN** · used only to verify the `X-Twilio-Signature` header on incoming SMS and delivery-status webhooks, so the timeline can trust "delivered" vs "replied" · Live · Console home › Account Info › Auth Token · **server-only** · webhook secret. (Twilio also offers separate webhook "shared keys" for production; optional later.)
- US note: sending business texts to US numbers usually needs A2P 10DLC registration in Twilio before messages deliver reliably. That's a Twilio step you'd do in the Console; I haven't done anything there.

### Resend (email)
- **RESEND_API_KEY** · sends approved emails (starts `re_`) · Live · resend.com › **API Keys** › Create · **server-only** · secret key. Pick **Sending access** limited to your domain if email is outbound only; pick **Full access** if you turn on inbound (the app must read received emails).
- **RESEND_FROM_ADDRESS** · the exact sender you choose, on a domain verified in Resend › **Domains**; the app never swaps in another sender · Live · you type it after verifying the domain · server-only · verified sender
- **RESEND_WEBHOOK_SECRET** · only if webhooks are on; verifies the `svix-id`, `svix-timestamp`, `svix-signature` headers (SDK: `resend.webhooks.verify()`) · Live · Resend › **Webhooks** › open the webhook › Signing secret · **server-only** · webhook secret
- **RESEND_INBOUND_ADDRESS** · *our choice, optional*: where parties reply. Resend › Emails › **Receiving** gives a free `…@<id>.resend.app` address, or add an MX record to receive on your domain · Live · server-only · config
- Inbound from your existing iCloud/Gmail would be a separate authorized mailbox connection (OAuth). Not needed if replies go to the Resend inbound address.

### Stripe (monetization-ready)
- **NEXT_PUBLIC_STRIPE_PAYMENT_LINK_URL** · upgrade button for later paid cases; blank = hidden (first case free) · Live · Stripe Dashboard › **Payment Links** › Copy link (`https://buy.stripe.com/…`) · public · config. The app can add `?client_reference_id=<case or user id>` (letters, digits, dashes, underscores, up to 200 chars; never anything private) so payments can be matched later.
- Later only, if backend billing is wired: **STRIPE_SECRET_KEY** (server-only secret key, Developers › API keys) and **STRIPE_WEBHOOK_SECRET** (server-only webhook secret, Developers › Webhooks, listening for `checkout.session.completed`). Commented out in `.env.example`.

### Not needed in the app
GitHub and Vercel API keys. GitHub only holds code; Vercel only holds the env values.

---

## 2. `.env.example` (GitHub-safe)

Full file is `env.example` in this folder; rename it to `.env.example` in the repo root. Summary of names:

```
APP_MODE=demo
LIVE_SENDING_ENABLED=false
PILOT_RECIPIENT=
ADMIN_EMAIL=admin@example.com
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx
SUPABASE_SECRET_KEY=
OPENAI_API_KEY=
OPENAI_MODEL=
VAPI_PRIVATE_KEY=
VAPI_ASSISTANT_ID=
VAPI_PHONE_NUMBER_ID=
VAPI_WEBHOOK_SECRET=
TWILIO_ACCOUNT_SID=
TWILIO_API_KEY_SID=
TWILIO_API_KEY_SECRET=
TWILIO_PHONE_NUMBER=
TWILIO_MESSAGING_SERVICE_SID=
TWILIO_AUTH_TOKEN=
RESEND_API_KEY=
RESEND_FROM_ADDRESS=
RESEND_WEBHOOK_SECRET=
RESEND_INBOUND_ADDRESS=
NEXT_PUBLIC_STRIPE_PAYMENT_LINK_URL=
# STRIPE_SECRET_KEY=
# STRIPE_WEBHOOK_SECRET=
```

`.gitignore` must contain (Next.js adds most of this by default; check it's there):

```
.env*.local
.env
!.env.example
```

---

## 3. iPhone setup checklist (you enter every secret yourself)

Rule for every step: copy the value from the provider's page and paste it straight into **Vercel › Project › Settings › Environment Variables**. Never paste a secret into a chat with any AI. Tap **Sensitive** on secret values where Vercel offers it.

**A. GitHub (safety check first)**
- [ ] In the repo on github.com, open `.gitignore` and confirm the three lines above are there.
- [ ] Open `.env.example` and confirm every value is blank or a placeholder.
- [ ] Search the repo for `sb_secret_`, `sk-`, `re_`, `whsec_`. Nothing should show up.

**B. Vercel**
- [ ] Project › Settings › Environment Variables. Add each variable below with **Production** (and **Preview** if you test previews).
- [ ] Start with only: `APP_MODE=demo`, `LIVE_SENDING_ENABLED=false`. Redeploy. The app should open in Demo mode.
- [ ] Copy your production URL into `NEXT_PUBLIC_APP_URL`.
- [ ] After any env change, redeploy (Deployments › ⋯ › Redeploy). Env changes don't reach a running deployment.

**C. Supabase**
- [ ] Project › **Connect** › copy Project URL → `NEXT_PUBLIC_SUPABASE_URL`.
- [ ] Settings › **API Keys** › copy Publishable key → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- [ ] Only if ChatGPT's reviewed code needs it: Secret key → `SUPABASE_SECRET_KEY` (no NEXT_PUBLIC_).
- [ ] Authentication › URL Configuration: Site URL = your Vercel URL; add `https://your-app.vercel.app/**` to Redirect URLs.

**D. OpenAI**
- [ ] platform.openai.com › API keys › Create new secret key → `OPENAI_API_KEY` (copy right away; it's shown once).
- [ ] Optional: set a monthly budget limit under Settings › Limits.

**E. Stripe (can wait)**
- [ ] Dashboard › Payment Links › create or open the link › Copy → `NEXT_PUBLIC_STRIPE_PAYMENT_LINK_URL`. Use a test-mode link until you're ready.

**F. Resend (email)**
- [ ] Domains › Add domain › add the DNS records it shows at your domain host › wait for Verified.
- [ ] API Keys › Create (Sending access for outbound only; Full access if inbound is on) → `RESEND_API_KEY`.
- [ ] Type your chosen sender → `RESEND_FROM_ADDRESS`.
- [ ] If inbound: Emails › Receiving › get the receiving address → `RESEND_INBOUND_ADDRESS`.
- [ ] If webhooks: Webhooks › Add endpoint `https://your-app.vercel.app/api/webhooks/resend` (path is ChatGPT's to confirm) › copy Signing secret → `RESEND_WEBHOOK_SECRET`.

**G. Twilio (SMS)**
- [ ] Console home › Account Info › Account SID → `TWILIO_ACCOUNT_SID`; Auth Token → `TWILIO_AUTH_TOKEN`.
- [ ] Settings › Account settings › API keys & auth tokens › Create API key (Standard) › SID → `TWILIO_API_KEY_SID`, Secret → `TWILIO_API_KEY_SECRET` (shown once).
- [ ] Phone Numbers › Active numbers › your number → `TWILIO_PHONE_NUMBER` (or a Messaging Service SID instead).
- [ ] On that number, set "A message comes in" webhook to `https://your-app.vercel.app/api/webhooks/twilio/sms` (path is ChatGPT's to confirm).
- [ ] Check whether Twilio asks for A2P 10DLC registration for US texting.

**H. Vapi (calls)**
- [ ] Dashboard › API Keys › Private API Keys › copy → `VAPI_PRIVATE_KEY`.
- [ ] Phone Numbers › Import your Twilio number (free Vapi numbers can't call out) › copy its ID → `VAPI_PHONE_NUMBER_ID`.
- [ ] Assistants › create/open the assistant › copy its ID → `VAPI_ASSISTANT_ID`. Leave call recording off.
- [ ] Make a long random value (for example with a password manager's generator) → `VAPI_WEBHOOK_SECRET`. Save the same value in Integrations › Server Configuration › Add Custom Credential › Bearer Token, and set the Server URL to `https://your-app.vercel.app/api/webhooks/vapi` (path is ChatGPT's to confirm).

**I. Turn on the pilot (only after you approve it)**
- [ ] `APP_MODE=live`, `PILOT_RECIPIENT=<one test phone or email you own>`, `LIVE_SENDING_ENABLED=true`. Redeploy.
- [ ] Check Vercel › Deployments › latest › Logs for the `[env]` lines. They list missing names only.

---

## 4. Safe startup validation (`lib/env.ts` + `instrumentation.ts`)

What it does:
- Defaults to **Demo**. Live needs `APP_MODE=live` **and** the core vars (Supabase URL + publishable key, app URL, admin email).
- Each channel (voice, SMS, email) is live only if its own vars are present **and** `LIVE_SENDING_ENABLED=true` **and** `PILOT_RECIPIENT` is set. Otherwise that channel uses the mock provider.
- Prints **variable names only**, never values. Warns if a secret was given a `NEXT_PUBLIC_` name (which would leak it to browsers) and tells you to rotate it.
- `canSendLive(channel, recipient)` returns true only for the pilot recipient. Callers still need one unused human approval per action, and must never auto-resend.
- No dependencies. Type-checked with `tsc --strict`. Tested: with nothing set it reports Demo and lists the missing names; with a fake `NEXT_PUBLIC_OPENAI_API_KEY` it warns without printing the value.

Example startup output with nothing set:

```
[env] Mode: DEMO (APP_MODE is not set to live.)
[env] Channels: voice=mock, sms=mock, email=mock, ai=mock
[env] Live sending: OFF
[env] Missing for core: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_APP_URL, ADMIN_EMAIL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
[env] Missing for voice: VAPI_PRIVATE_KEY, VAPI_ASSISTANT_ID, VAPI_PHONE_NUMBER_ID, VAPI_WEBHOOK_SECRET
[env] Missing for sms: TWILIO_ACCOUNT_SID, TWILIO_API_KEY_SID, TWILIO_API_KEY_SECRET, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER or TWILIO_MESSAGING_SERVICE_SID
[env] Missing for email: RESEND_API_KEY, RESEND_FROM_ADDRESS
[env] Missing for ai: OPENAI_API_KEY
```

Note for ChatGPT: browser code must read `NEXT_PUBLIC_*` variables by their literal names (`process.env.NEXT_PUBLIC_SUPABASE_URL`), because Next.js only inlines literal references. `lib/env.ts` is server-only and throws if imported in the browser.

Full code: `env.ts` and `instrumentation.ts` in this folder.

---

## Sources (official docs, read Dec 23, 2026)
- Supabase API keys: https://supabase.com/docs/guides/api/api-keys
- Vapi API keys: https://docs.vapi.ai/security-and-privacy/api-keys
- Vapi server authentication: https://docs.vapi.ai/server-url/server-authentication
- Vapi outbound calling: https://docs.vapi.ai/calls/outbound-calling
- Twilio webhook security: https://www.twilio.com/docs/usage/webhooks/webhooks-security
- Twilio API keys in Console: https://www.twilio.com/docs/iam/api-keys/keys-in-console
- Resend webhook verification: https://resend.com/docs/webhooks/verify-webhooks-requests
- Resend receiving: https://resend.com/docs/dashboard/inbound/introduction
- Resend email.received event: https://resend.com/docs/webhooks/emails/received
- Stripe Payment Link URL parameters: https://docs.stripe.com/payment-links/url-parameters
