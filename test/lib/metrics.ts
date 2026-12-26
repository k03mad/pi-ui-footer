import assert from 'node:assert/strict';
import {test} from 'node:test';

import type {ExtensionContext} from '@earendil-works/pi-coding-agent';

import {createMetricsReader} from '../../app/lib/metrics.ts';
import {codex} from '../helpers.ts';

test('sums session cost, measures the latest response on the current branch and invalidates by leaf and model', () => {
  const usage = {input: 5, cacheRead: 90, cacheWrite: 5, output: 100, cost: {total: 1}};

  const entries: object[] = [
    {type: 'message', message: {role: 'toolResult', usage}},
    {type: 'message', message: {role: 'toolResult'}},
    {type: 'custom', usage},
    {type: 'usage', usage: null},
    {type: 'message', message: {role: 'user'}},
  ];

  const reader = createMetricsReader();

  const ctx = {
    getContextUsage: (): undefined => undefined,
    sessionManager: {
      getEntries: () => entries,
      getBranch: () => entries,
      getLeafId: () => String(entries.length),
    },
  } as unknown as ExtensionContext;

  const empty = reader(ctx);
  assert.equal(empty.cost, 2);
  assert.equal(reader(ctx), empty);
  assert.notEqual(reader({...ctx, model: codex}), empty);

  const message = {
    role: 'assistant',
    content: [],
    usage,
    stopReason: 'stop',
    timestamp: 0,
    streamDurationMs: 500,
  };

  entries.push({type: 'message', message});
  assert.deepEqual(reader(ctx), {cost: 3, context: undefined, cacheHit: 90, speed: 200});

  entries.push({
    type: 'message',
    message: {...message, content: [{type: 'toolCall'}, {type: 'toolCall'}], durationMs: 2000},
  });

  assert.equal(reader(ctx).speed, 50);

  entries.push({
    type: 'message',
    timestamp: new Date(1000).toISOString(),
    message: {...message, streamDurationMs: undefined},
  });

  assert.equal(reader(ctx).speed, 100);

  entries.push({
    type: 'message',
    message: {
      ...message,
      stopReason: 'error',
      usage: {...usage, input: 0, cacheRead: 0, cacheWrite: 0},
    },
  });

  assert.equal(reader(ctx).cacheHit, undefined);
  assert.equal(reader(ctx).speed, undefined);
});
