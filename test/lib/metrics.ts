import assert from 'node:assert/strict';
import {test} from 'node:test';

import {type ExtensionContext, SessionManager} from '@earendil-works/pi-coding-agent';

import {createMetricsReader} from '../../app/lib/metrics.ts';
import {codex} from '../helpers.ts';

test('sums session cost, measures the latest response on the current branch and invalidates by leaf and model', t => {
  t.mock.timers.enable({apis: ['Date'], now: 1000});
  const sessionManager = SessionManager.inMemory();

  const usage = {
    input: 5,
    cacheRead: 90,
    cacheWrite: 5,
    output: 100,
    totalTokens: 200,
    cost: {input: 0, output: 1, cacheRead: 0, cacheWrite: 0, total: 1},
  };

  const tool = {
    role: 'toolResult' as const,
    toolName: 'test',
    content: [],
    isError: false,
    timestamp: 0,
  };

  sessionManager.appendMessage({...tool, toolCallId: 'a', usage});
  sessionManager.appendMessage({...tool, toolCallId: 'b'});
  sessionManager.appendUsage('session-name', codex.provider, codex.id, usage);
  const fork = sessionManager.appendMessage({role: 'user', content: 'next', timestamp: 0});
  sessionManager.appendCompaction('earlier work', fork, 200, undefined, false, usage);
  const reader = createMetricsReader();

  const ctx = {
    getContextUsage: (): undefined => undefined,
    sessionManager,
  } as unknown as ExtensionContext;

  const empty = reader(ctx);
  assert.equal(empty.cost, 3);
  assert.equal(reader(ctx), empty);
  assert.notEqual(reader({...ctx, model: codex}), empty);

  const message = {
    role: 'assistant' as const,
    api: 'openai-responses' as const,
    provider: codex.provider,
    model: codex.id,
    content: [],
    usage,
    stopReason: 'stop' as const,
    timestamp: 0,
    streamDurationMs: 500,
  };

  const current = sessionManager.appendMessage(message);
  sessionManager.branchWithSummary(fork, 'other branch', undefined, false, usage);

  const other = {
    ...message,
    streamDurationMs: 2000,
    usage: {...usage, cacheRead: 0, totalTokens: 110, cost: {...usage.cost, output: 2, total: 2}},
  };

  sessionManager.appendMessage(other);
  sessionManager.branch(current);

  assert.deepEqual(reader(ctx), {cost: 7, context: undefined, cacheHit: 90, speed: 200});

  sessionManager.appendMessage({
    ...message,
    content: ['a', 'b'].map(id => ({type: 'toolCall' as const, id, name: 'test', arguments: {}})),
    durationMs: 2000,
    stopReason: 'toolUse',
  });

  assert.equal(reader(ctx).speed, 50);

  const {streamDurationMs: _, ...untimed} = message;
  sessionManager.appendMessage(untimed);

  assert.equal(reader(ctx).speed, 100);

  sessionManager.appendMessage({
    ...message,
    stopReason: 'error',
    usage: {...usage, input: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 100},
  });

  assert.equal(reader(ctx).cacheHit, undefined);
  assert.equal(reader(ctx).speed, undefined);
});
