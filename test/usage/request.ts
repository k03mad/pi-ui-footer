import assert from 'node:assert/strict';
import {test} from 'node:test';

import {credentials, fetchJson, matchesOrigin} from '../../app/usage/request.ts';
import {deepseek, registry, responses} from '../helpers.ts';

test('requires both the initial and authenticated endpoint to be HTTPS on the expected origin', async t => {
  const origin = 'https://api.deepseek.com';

  for (const value of [
    'invalid',
    'http://api.deepseek.com',
    'https://user@api.deepseek.com',
    'https://:pass@api.deepseek.com',
    `${origin}.other`,
  ]) {
    assert.ok(!matchesOrigin(value, origin));
  }

  assert.equal(await credentials(registry(), deepseek, 'https://other', t.signal), undefined);

  for (const auth of [{ok: false}, {ok: true, apiKey: 'key', baseUrl: 'https://other'}]) {
    const reg = registry('', '', {getApiKeyAndHeaders: () => auth});
    const pending = credentials(reg, deepseek, origin, t.signal);

    if (auth.ok) {
      assert.equal(await pending, undefined);
    } else {
      await assert.rejects(pending, /Authentication/u);
    }
  }

  const calls = responses(t, new Response(null, {status: 500}));
  await assert.rejects(fetchJson(origin, 'key', t.signal), /500/u);
  assert.equal(calls[0]?.redirect, 'error');
  await assert.rejects(fetchJson(origin, 'key', AbortSignal.abort()), {name: 'AbortError'});
  assert.equal(calls.length, 1);
});
