# Live provider adapters (not wired yet)

Each adapter implements an interface from `../types.ts`:

| File to add      | Interface       | Env vars (see `.env.example`)                         |
|------------------|-----------------|-------------------------------------------------------|
| `vapi.ts`        | `VoiceProvider` | `VAPI_PRIVATE_KEY`, `VAPI_ASSISTANT_ID`, `VAPI_PHONE_NUMBER_ID` |
| `twilio.ts`      | `SmsProvider`   | `TWILIO_ACCOUNT_SID`, `TWILIO_API_KEY_SID`, `TWILIO_API_KEY_SECRET`, `TWILIO_PHONE_NUMBER` or `TWILIO_MESSAGING_SERVICE_SID` |
| `resend.ts`      | `EmailProvider` | `RESEND_API_KEY`, `RESEND_FROM_ADDRESS`              |
| `openai.ts`      | `AiProvider`    | `OPENAI_API_KEY`, `OPENAI_MODEL`                      |

Then register them in `../index.ts`. Every live send must go through
`canSendLive()` in `lib/env.ts` and a single-use approval (see `lib/rules.ts`).
