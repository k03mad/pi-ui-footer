import assert from 'node:assert/strict';
import type {TestContext} from 'node:test';

import type {Theme} from '@earendil-works/pi-coding-agent';

import type {Model, Registry} from '../app/usage/request.ts';

export const theme = {
  fg: (_: string, s: string) => s,
  getThinkingBorderColor:
    () =>
    (s: string): string =>
      s,
} as unknown as Theme;

export const model = (provider: string, baseUrl: string): Model =>
  ({
    provider,
    baseUrl,
    id: 'test-v2',
    name: 'Test V2',
    reasoning: true,
    contextWindow: 32_000,
  }) as Model;

export const codex = model('openai-codex', 'https://chatgpt.com/backend-api');
export const deepseek = model('deepseek', 'https://api.deepseek.com/v1');

export const registry = (key = 'test', direct = '', extra: object = {}): Registry =>
  ({
    getAll: () => [deepseek, codex],
    isUsingOAuth: () => true,
    hasConfiguredAuth: () => true,
    getApiKeyAndHeaders: ({provider}: Model) =>
      Promise.resolve({ok: true, apiKey: provider === 'openai' ? direct : key}),
    ...extra,
  }) as unknown as Registry;

export const responses = (t: TestContext, ...bodies: unknown[]): Request[] => {
  const calls: Request[] = [];

  t.mock.method(globalThis, 'fetch', (url: string, options: RequestInit) => {
    calls.push(new Request(url, options));
    assert.ok(bodies.length, 'Unexpected request');
    const data = bodies.shift();
    return Promise.resolve(data instanceof Response ? data : Response.json(data));
  });

  return calls;
};
