import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { createApp } from '../server.mjs';
import { openStore } from '../lib/store.mjs';

test('app Google login gives a one-time code tied to the app secret', async t => {
  const origin = 'http://localhost:3000';
  const server = createApp({ config: { APP_ORIGIN: origin, OTP_SECRET: 'a'.repeat(64), GOOGLE_CLIENT_ID: 'x', GOOGLE_CLIENT_SECRET: 'y' },
    store: openStore(':memory:'), delivery: { googleProfile: async () => ({ sub: '1', email: 'a@gmail.com', given_name: 'A', family_name: 'B' }) } });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;
  const verifier = 'secret'.repeat(8);
  const start = await fetch(base + '/api/google/app?challenge=' + createHash('sha256').update(verifier).digest('hex'), { redirect: 'manual' });
  const state = new URL(start.headers.get('location')).searchParams.get('state');
  const done = await fetch(base + '/api/auth/callback/google?code=c&state=' + state,
    { redirect: 'manual', headers: { cookie: start.headers.getSetCookie()[0].split(';')[0] } });
  const link = new URL(done.headers.get('location'));
  assert.equal(link.protocol, 'zahidxtech:');
  const exchange = secret => fetch(base + '/api/google/exchange', { method: 'POST', headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ code: link.searchParams.get('code'), verifier: secret }) });
  const ok = await exchange(verifier);
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get('set-cookie'), /session=/);
  assert.equal((await exchange(verifier)).status, 410);
});
