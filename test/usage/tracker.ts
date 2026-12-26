import assert from 'node:assert/strict';
import {test} from 'node:test';
import {setImmediate} from 'node:timers/promises';

import type {ExtensionContext} from '@earendil-works/pi-coding-agent';

import {defaults} from '../../app/lib/config.ts';
import {createUsage} from '../../app/usage/tracker.ts';
import {codex, deepseek, registry, responses, theme} from '../helpers.ts';

test('caches by model, keeps stale data on refresh errors and respects offline mode', async t => {
  const env = {...process.env};
  delete env['PI_OFFLINE'];
  t.mock.property(process, 'env', env);
  let now = 0;
  t.mock.method(performance, 'now', () => now);

  const zero = {balance_infos: [{currency: 'USD', total_balance: '0'}]};

  const calls = responses(t, zero, new Response(null, {status: 503}), {
    rate_limit: {primary_window: {used_percent: 51, reset_after_seconds: 300}},
  });

  const usage = createUsage(defaults, t.mock.fn());
  t.after(usage.dispose);
  const ctx = {modelRegistry: registry(), model: deepseek} as ExtensionContext;
  usage.refresh(ctx);
  await setImmediate();
  assert.equal(usage.render(theme), 'ds bal: 0');
  usage.refresh(ctx);
  assert.equal(calls.length, 1);
  now = 31_000;
  usage.refresh(ctx);
  await setImmediate();
  assert.equal(usage.render(theme), 'ds bal: 0');
  usage.refresh({...ctx, model: codex});
  await setImmediate();
  assert.match(usage.render(theme), /51%/u);
  usage.refresh({...ctx, model: {...codex, provider: 'other'}});
  assert.equal(usage.render(theme), '');
  env['PI_OFFLINE'] = 'yes';
  usage.refresh(ctx);
  assert.equal(usage.render(theme), '');
  assert.equal(calls.length, 3);
});

test('marks a timeout stale and ignores a late response after disposal', async t => {
  t.mock.property(process, 'env', {...process.env, PI_OFFLINE: '0'});
  const controller = new AbortController();
  t.mock.method(AbortSignal, 'timeout', () => controller.signal);
  const pending = Promise.withResolvers<Response>();
  t.mock.method(globalThis, 'fetch', () => pending.promise);
  const redraw = t.mock.fn();
  const usage = createUsage(defaults, redraw);
  usage.refresh({modelRegistry: registry(), model: deepseek} as ExtensionContext);
  await setImmediate();
  controller.abort(new DOMException('timeout', 'TimeoutError'));
  assert.equal(redraw.mock.callCount(), 2);
  usage.dispose();
  pending.resolve(Response.json({balance_infos: [{currency: 'USD', total_balance: '0'}]}));
  await setImmediate();
  assert.equal(usage.render(theme), '');
});
