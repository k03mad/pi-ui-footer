import assert from 'node:assert/strict';
import {test} from 'node:test';

import {loadOpenai} from '../../app/usage/openai.ts';
import {model, codex, theme, registry, responses} from '../helpers.ts';

const direct = model('openai', 'https://api.openai.com/v1');

const token = (data: object): string =>
  `test.${Buffer.from(JSON.stringify(data)).toString('base64url')}.fixture`;

const client = {
  iss: 'https://auth.openai.com',
  aud: 'https://api.openai.com/v1',
  scope: 'chatgpt.tokens.use.direct',
  client_id: 'oaiapp_fixture',
};

const account = token({'https://api.openai.com/auth': {chatgpt_account_id: 'fixture'}});

const windowFor = (used: number, seconds: number): object => ({
  used_percent: used,
  reset_after_seconds: seconds,
});

const limits = {primary_window: windowFor(91, 90_000), secondary_window: windowFor(72.4, 3660)};

test('prefers named limits, rounds remaining time and stops displaying expired windows', async t => {
  t.mock.timers.enable({apis: ['Date'], now: 0});

  responses(
    t,
    {additional_rate_limits: [{}, {limit_name: 'Test v2', rate_limit: limits}]},
    {rate_limit: {primary_window: {}, secondary_window: {used_percent: 1}}},
    {rate_limit: {primary_window: windowFor(5, 60)}},
  );

  const read = await loadOpenai(registry(), codex, t.signal);
  assert.ok(read);
  assert.equal(read(theme, 0), '91%/1d1h • 72%/1h1m');
  assert.equal(read(theme, 60_000), '91%/1d • 72%/1h');
  assert.equal(read(theme, 90_000_000), '');
  await assert.rejects(loadOpenai(registry('test.invalid'), codex, t.signal), /Missing usage/u);
  const standard = await loadOpenai(registry(), {...codex, name: '!'}, t.signal);
  assert.equal(standard?.(theme, 0), '5%/1m');
});

test('never sends direct credentials to the usage service and requires an unambiguous linked app', async t => {
  const app = {id: client.client_id};
  const other = {id: 'oaiapp_other'};

  const calls = responses(
    t,
    {items: [other]},
    {items: [app, app]},
    {items: [other, app]},
    {rate_limit: limits},
    {items: [app]},
    {rate_limit: limits},
  );

  const reg = registry(account, token(client));
  assert.equal(await loadOpenai(reg, direct, t.signal), undefined);
  assert.equal(calls.length, 1);
  assert.match(calls[0]?.url ?? '', /\/usage\/chatpass\/apps$/u);
  assert.equal(await loadOpenai(reg, direct, t.signal), undefined);
  assert.equal(calls.length, 2);
  assert.ok(await loadOpenai(reg, direct, t.signal));
  assert.equal(calls.length, 4);
  assert.ok(await loadOpenai(reg, direct, t.signal));
  assert.equal(calls.length, 6);

  for (const request of calls) {
    assert.equal(request.headers.get('authorization'), `Bearer ${account}`);
    assert.equal(request.headers.get('chatgpt-account-id'), 'fixture');
    assert.equal(new URL(request.url).origin, 'https://chatgpt.com');
  }
});

test('ignores unsupported profiles, provider overrides and missing client claims without requests', async t => {
  const calls = responses(t);

  for (const reg of [
    registry(''),
    registry('test', token(client)),
    registry('test', '', {isUsingOAuth: () => false}),
    registry('test', '', {hasConfiguredAuth: () => false}),
    registry('test', '', {getAll: () => []}),
  ]) {
    assert.equal(await loadOpenai(reg, direct, t.signal), undefined);
  }

  for (const claims of [
    {},
    {...client, aud: 'other'},
    {...client, scope: ''},
    {...client, client_id: 0},
    {...client, client_id: 'other'},
  ]) {
    assert.equal(await loadOpenai(registry(account, token(claims)), direct, t.signal), undefined);
  }

  assert.equal(await loadOpenai(registry(''), codex, t.signal), undefined);

  assert.equal(
    await loadOpenai(registry(), {...codex, baseUrl: 'https://example.org'}, t.signal),
    undefined,
  );

  assert.equal(calls.length, 0);
});
