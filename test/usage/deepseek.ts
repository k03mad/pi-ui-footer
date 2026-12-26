import assert from 'node:assert/strict';
import {test} from 'node:test';

import {loadDeepseek} from '../../app/usage/deepseek.ts';
import {deepseek, registry, responses, theme} from '../helpers.ts';

const balance = (currency: string, total: string): object => ({currency, total_balance: total});

test('formats positive balances with weekday peak windows and skips missing or unavailable accounts', async t => {
  const calls = responses(
    t,
    {is_available: false},
    {balance_infos: [balance('USD', '0')]},
    {
      balance_infos: [
        balance('USD', '3.126'),
        balance('CNY', '8'),
        balance('CNY', '14'),
        balance('CNY', '40'),
        balance('JPY', '30'),
      ],
    },
  );

  assert.equal(await loadDeepseek(registry(''), deepseek, t.signal), undefined);
  assert.equal(await loadDeepseek(registry(), deepseek, t.signal), undefined);
  const zero = await loadDeepseek(registry(), deepseek, t.signal);
  assert.equal(zero?.(theme, 0), 'ds bal: 0');
  const display = await loadDeepseek(registry(), deepseek, t.signal);
  assert.ok(display);
  const expected = '$3.13 ¥8 ¥14 ¥40 JPY 30';
  assert.equal(display(theme, Date.UTC(2026, 0, 3, 2)), expected);
  assert.equal(display(theme, Date.UTC(2026, 0, 5, 12)), expected);

  for (const hour of [1, 6]) {
    assert.match(display(theme, Date.UTC(2026, 0, 5, hour)), /peak until/u);
  }

  assert.equal(calls.length, 3);
});

test('rejects invalid provider currency or values', async t => {
  responses(
    t,
    ...[balance('bad', '1'), balance('USD', ''), balance('USD', 'NaN')].map(entry => ({
      balance_infos: [entry],
    })),
  );

  for (let i = 0; i < 3; i++) {
    await assert.rejects(loadDeepseek(registry(), deepseek, t.signal), /Invalid balance/u);
  }
});
