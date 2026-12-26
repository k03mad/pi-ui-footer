import assert from 'node:assert/strict';
import {test} from 'node:test';

import type {ExtensionAPI} from '@earendil-works/pi-coding-agent';

import {readGitChanges} from '../../app/lib/git.ts';

test('summarizes untracked, binary and text changes including before the initial commit', async t => {
  const replies = [
    '',
    '? a\n? b',
    '1 modified\n? c',
    '1\t2\ta\n3\t0\tb',
    '# branch.oid (initial)\n1 added',
    'empty',
    '-\t-\timage',
  ];

  const exec = t.mock.fn((..._args: unknown[]) =>
    Promise.resolve({stdout: replies.shift(), code: 0}),
  );

  const pi = {exec} as unknown as ExtensionAPI;

  for (const expected of ['', '?2', '+4 -2 ?1', '*']) {
    assert.equal(await readGitChanges(pi, '/work', t.signal), expected);
  }

  assert.ok(JSON.stringify(exec.mock.calls.at(-1)?.arguments).includes('empty'));
  await assert.rejects(readGitChanges(pi, '', AbortSignal.abort()), {name: 'AbortError'});
});

test('never reports partial git stats', async t => {
  for (const res of [{code: 1}, {code: 0, killed: true}, {code: 0, truncated: true}]) {
    await assert.rejects(
      readGitChanges({exec: () => Promise.resolve(res)} as unknown as ExtensionAPI, '', t.signal),
      /unavailable/u,
    );
  }
});
