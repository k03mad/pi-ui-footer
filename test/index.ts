import assert from 'node:assert/strict';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {setImmediate} from 'node:timers/promises';

import type {ExtensionAPI} from '@earendil-works/pi-coding-agent';

import footer from '../app/index.ts';
import {defaults, readSettings} from '../app/lib/config.ts';

import {codex, deepseek, registry, responses, theme} from './helpers.ts';

test('validates display options and isolates malformed settings before enabling requests', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'footer-'));
  t.after(() => rm(root, {recursive: true, force: true}));
  t.mock.property(process, 'env', {...process.env, PI_CODING_AGENT_DIR: root});
  const file = path.join(root, 'ext-config.json');
  assert.deepEqual(await readSettings(), defaults);

  for (const value of [false, 1, [], {branchIcon: '\n'}, {showCost: 1}]) {
    await writeFile(file, JSON.stringify({'ui-footer': value}));
    await assert.rejects(readSettings(), TypeError);
  }

  await writeFile(file, JSON.stringify({'ui-footer': {branchIcon: 'git', showBranch: false}}));
  assert.deepEqual(await readSettings(), {...defaults, branchIcon: 'git', showBranch: false});
  await writeFile(file, '{}');
  assert.deepEqual(await readSettings(), defaults);
  await rm(file);
  await mkdir(file);
  await assert.rejects(readSettings(), {code: 'EISDIR'});
});

test('blocks provider requests on invalid or disabled settings even with available credentials', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'footer-'));
  t.after(() => rm(root, {recursive: true, force: true}));
  const env = {...process.env};
  delete env['PI_OFFLINE'];
  t.mock.property(process, 'env', {...env, PI_CODING_AGENT_DIR: root});
  const calls = responses(t, {balance_infos: []}, {rate_limit: {}});
  const on = t.mock.fn();
  footer({on, events: {on: () => t.mock.fn()}} as unknown as ExtensionAPI);

  const disabled = JSON.stringify({
    'ui-footer': {showDeepseekBalance: false, showOpenaiUsage: false},
  });

  for (const raw of ['{', disabled, '{}']) {
    await writeFile(path.join(root, 'ext-config.json'), raw);
    const notify = t.mock.fn();
    const setFooter = t.mock.fn();

    const ctx = {
      mode: 'tui',
      hasUI: true,
      model: deepseek,
      modelRegistry: registry(),
      ui: {notify, setFooter},
      isProjectTrusted: (): boolean => false,
    };

    const emit = (key: string): unknown =>
      on.mock.calls.find(c => c.arguments[0] === key)?.arguments[1]({}, ctx);

    await emit('session_start');
    assert.equal(notify.mock.callCount(), raw === '{' ? 1 : 0);
    const create = setFooter.mock.calls[0]?.arguments[0];
    const view = create({requestRender: t.mock.fn()}, theme, {onBranchChange: () => t.mock.fn()});

    try {
      await setImmediate();
      assert.equal(calls.length, raw === '{}' ? 1 : 0);
      ctx.model = codex;
      emit('model_select');
      await setImmediate();
      assert.equal(calls.length, raw === '{}' ? 2 : 0);
    } finally {
      view.dispose();
    }
  }
});

test('handles branch changes, pairs editor and footer rendering, records stream duration and disposes listeners', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'footer-'));
  t.after(() => rm(root, {recursive: true, force: true}));
  t.mock.property(process, 'env', {...process.env, PI_CODING_AGENT_DIR: root, PI_OFFLINE: '1'});
  await writeFile(path.join(root, 'ext-config.json'), '{');
  const on = t.mock.fn();
  const events = t.mock.fn((..._args: unknown[]) => t.mock.fn());
  const exec = t.mock.fn(() => Promise.resolve({code: 0, stdout: '? file'}));
  footer({on, exec, events: {on: events}} as unknown as ExtensionAPI);
  const setFooter = t.mock.fn();
  const notify = t.mock.fn();

  const ctx = {
    hasUI: true,
    mode: 'tui',
    ui: {theme, setFooter, notify},
    isProjectTrusted: (): boolean => true,
    getContextUsage: (): null => null,
    sessionManager: {
      getCwd: (): string => root,
      getLeafId: (): null => null,
      getEntries: (): unknown[] => [],
      getBranch: (): unknown[] => [],
    },
  };

  const event = (name: string, ...args: unknown[]): unknown =>
    on.mock.calls.find(c => c.arguments[0] === name)?.arguments[1](...args);

  await event('session_start', {}, {});
  await event('session_start', {}, ctx);
  assert.equal(notify.mock.callCount(), 1);
  let branch = 'main';
  const onBranchChange = t.mock.fn((..._args: unknown[]) => t.mock.fn());

  const data = {
    getGitBranch: (): string => branch,
    getExtensionStatuses: (): Map<string, string> => new Map(),
    onBranchChange,
  };

  const create = setFooter.mock.calls[0]?.arguments[0];
  const view = create({requestRender: t.mock.fn()}, theme, data);

  try {
    await setImmediate();
    const listener = events.mock.calls.map(c => c.arguments[1] as (event: object) => void);
    listener[0]?.({});
    listener[1]?.({width: 100, place: t.mock.fn()});
    assert.match(view.render(100)[0], /main \?1/u);
    view.invalidate();
    branch = '';
    const change = onBranchChange.mock.calls[0]?.arguments[0] as () => void;
    change();
    event('model_select', {}, ctx);
    event('agent_settled', {}, ctx);
    let now = 1;
    t.mock.method(performance, 'now', () => now);
    event('message_start');
    event('message_update');
    now = 30;

    assert.deepEqual(event('message_end', {message: {role: 'assistant'}}), {
      message: {role: 'assistant', streamDurationMs: 29},
    });

    assert.equal(event('message_end', {message: {role: 'user'}}), undefined);
    event('message_update');
    assert.equal(event('message_end', {message: {role: 'assistant'}}), undefined);

    data.getGitBranch = (): never => {
      throw new Error('disposed');
    };

    assert.deepEqual(view.render(80), []);
    event('session_shutdown', {}, ctx);
    assert.deepEqual(setFooter.mock.calls.at(-1)?.arguments, [undefined]);
    const failed = t.mock.fn(() => Promise.reject(new Error('git unavailable')));
    exec.mock.mockImplementationOnce(failed);
    const retry = create({requestRender: t.mock.fn()}, theme, {...data, getGitBranch: () => 'new'});
    await setImmediate();
    assert.match(retry.render(100)[0], /new/u);
    retry.dispose();
    assert.equal(failed.mock.callCount(), 1);
  } finally {
    view.dispose();
  }
});
