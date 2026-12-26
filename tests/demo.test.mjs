// Run with Node 24 or later using node --test tests/demo.test.mjs
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
registerHooks({
  resolve(name, context, next) {
    if (name === 'next/cache' || name === 'next/navigation') {
      return { shortCircuit: true, url: 'data:text/javascript,export function revalidatePath(){} export function redirect(){}' };
    }
    if (name.startsWith('@/') || name.startsWith('.')) {
      const base = name.startsWith('@/') ? new URL(name.slice(2), root) : new URL(name, context.parentURL);
      for (const suffix of ['.ts', '/index.ts']) {
        if (existsSync(new URL(base.href + suffix))) return next(base.href + suffix, context);
      }
    }
    return next(name, context);
  }
});

// Fictional configuration only. No provider credentials or live transports are used.
Object.assign(process.env, { APP_MODE: 'live', LIVE_SENDING_ENABLED: 'true', PILOT_RECIPIENT: 'demo@example.test' });
for (const name of ['NEXT_PUBLIC_APP_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'ADMIN_EMAIL', 'RESEND_API_KEY', 'RESEND_FROM_ADDRESS', 'OPENAI_API_KEY', 'VAPI_PRIVATE_KEY',
  'VAPI_ASSISTANT_ID', 'VAPI_PHONE_NUMBER_ID', 'VAPI_WEBHOOK_SECRET', 'TWILIO_ACCOUNT_SID', 'TWILIO_API_KEY_SID',
  'TWILIO_API_KEY_SECRET', 'TWILIO_AUTH_TOKEN', 'TWILIO_PHONE_NUMBER']) process.env[name] = 'fictional';

const { DEMO_CASE_ID: caseId } = await import('@/lib/demo/data');
const { getStore } = await import('@/lib/store');
const { fingerprint, checkOutbound, visibleItemsFor } = await import('@/lib/rules');
const { canSendLive } = await import('@/lib/env');
const { isAdmin } = await import('@/lib/auth');
const { mockEmail } = await import('@/lib/providers/mock');
const { GET } = await import('@/app/api/health/route');
const { approveAndSend, draftOutbound, saveDraft, cancelDraft } = await import('@/app/actions');
const store = getStore();
const current = () => store.get(caseId);
const partyId = 'p-attorney';
function form(values) {
  const data = new FormData();
  for (const [key, value] of Object.entries({ caseId, ...values })) data.set(key, value);
  return data;
}
async function draft(channel = 'email') {
  await draftOutbound(form({ partyId, channel }));
  return (await current()).outbound.at(-1);
}
const approve = a => approveAndSend(form({ actionId: a.id, version: fingerprint(a), confirm: 'yes' }));
beforeEach(() => store.reset());

test('fully configured environment still reports simulated capabilities and keeps admin locked', async () => {
  assert.deepEqual(await GET().json(), {
    ok: true, mode: 'demo', liveSending: false, ai: 'mock',
    channels: { voice: 'mock', sms: 'mock', email: 'mock' },
  });
  assert.equal(canSendLive('email', 'demo@example.test'), false);
  assert.equal((await isAdmin()).allowed, false);
});
test('a foreign consent cannot authorize an item and a matching consent works', async () => {
  const a = await draft();
  const s = await current();
  a.includedItemIds = ['i1'];
  s.consents.push({ caseId: 'other', itemId: 'i1', fromPartyId: 'p-self', toPartyId: partyId });
  assert.ok(checkOutbound(s, a).length);
  assert.ok(!visibleItemsFor(s, partyId).some(i => i.id === 'i1'));
  s.consents.at(-1).caseId = caseId;
  assert.deepEqual(checkOutbound(s, a), []);
  assert.ok(visibleItemsFor(s, partyId).some(i => i.id === 'i1'));
});
test('unknown items and recipients block approval without crashing', async () => {
  for (const patch of [{includedItemIds: ['missing']}, {partyId: 'missing'}]) {
    const a = await draft();
    await store.update(caseId, s => Object.assign(s.outbound.at(-1), patch));
    await approve({ ...a, ...patch });
    assert.equal((await current()).outbound.at(-1).status, 'blocked');
  }
  assert.equal((await current()).approvals.length, 0);
});
test('foreign public items and foreign recipients are excluded', async () => {
  const a = await draft();
  const s = await current();
  s.items.find(i => i.id === 'i2').caseId = 'other';
  assert.ok(checkOutbound(s, {...a, includedItemIds: ['i2']}).length);
  assert.ok(!visibleItemsFor(s, partyId).some(i => i.id === 'i2'));
  s.parties.find(p => p.id === partyId).caseId = 'other';
  assert.ok(checkOutbound(s, a).length);
  assert.deepEqual(visibleItemsFor(s, partyId), []);
});
test('invalid channel creates no draft', async () => {
  await draft('unrecognized');
  assert.equal((await current()).outbound.length, 0);
});
test('no confirmation or missing version cannot approve', async () => {
  const a = await draft();
  await approveAndSend(form({actionId: a.id, version: fingerprint(a)}));
  await approveAndSend(form({actionId: a.id, confirm: 'yes'}));
  assert.equal((await current()).approvals.length, 0);
});
test('approval from an older saved version cannot simulate a changed draft', async () => {
  const a = await draft();
  await saveDraft(form({actionId: a.id, body: 'Changed'}));
  await approve(a);
  assert.equal((await current()).outbound.at(-1).status, 'draft');
  assert.equal((await current()).approvals.length, 0);
});
test('cancelled drafts cannot be used', async () => {
  const a = await draft();
  await cancelDraft(form({actionId: a.id}));
  await approve(a);
  assert.equal((await current()).outbound.at(-1).status, 'cancelled');
});
test('concurrent confirmations and a later replay spend a single approval', async t => {
  const spy = t.mock.method(mockEmail, 'sendEmail');
  const a = await draft();
  await Promise.all([approve(a), approve(a)]);
  await approve(a);
  const s = await current();
  assert.equal(spy.mock.callCount(), 1);
  assert.equal(s.approvals.length, 1);
  assert.ok(s.approvals[0].usedAt);
  assert.equal(s.timeline.filter(e => e.kind === 'outbound_sent').length, 1);
  assert.equal(s.outbound.at(-1).simulated, true);
});
test('a failed mock is blocked without retrying on replay', async t => {
  const spy = t.mock.method(mockEmail, 'sendEmail', async () => { throw new Error('unavailable'); });
  const a = await draft();
  await approve(a);
  await approve(a);
  assert.equal(spy.mock.callCount(), 1);
  assert.equal((await current()).outbound.at(-1).status, 'blocked');
});
for (const channel of ['sms', 'call']) test(channel + ' uses the simulator', async () => {
  await approve(await draft(channel));
  assert.equal((await current()).outbound.at(-1).simulated, true);
});
