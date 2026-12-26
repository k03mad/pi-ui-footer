import assert from 'node:assert/strict';
import {homedir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';

import {stripTerminalSequences, visibleWidth} from '@earendil-works/pi-tui';

import {defaults} from '../../app/lib/config.ts';
import {renderHeader, renderFooter, type Header} from '../../app/lib/render.ts';
import {theme, codex} from '../helpers.ts';

test('honors reserved location and usage statuses, moves overflowing branches and fits narrow terminals', t => {
  const status = new Map([
    ['openai-fast', 'fast'],
    ['ui-footer:usage', 'usage'],
    ['extra', 'custom\nstatus'],
  ]);

  let cwd = homedir();

  const header = {
    ctx: {model: codex, sessionManager: {getCwd: () => cwd}},
    theme,
    settings: {...defaults, branchIcon: ''},
    changes: '+5',
    data: {
      getGitBranch: () => 'main',
      getAvailableProviderCount: () => 2,
      getExtensionStatuses: () => status,
    },
  } as unknown as Header;

  const full = stripTerminalSequences(renderHeader(120, header));
  assert.match(full, /main \+5 ~/u);
  assert.match(full, /fast.*thinking off/u);
  cwd = path.join(homedir(), 'folder');
  assert.match(stripTerminalSequences(renderHeader(100, header)), /~\/folder/u);
  cwd = '/outside';
  const place = t.mock.fn(() => true);
  assert.doesNotMatch(renderHeader(20, header, place), /main/u);
  assert.equal(place.mock.callCount(), 1);
  status.set('ui-footer:location', 'custom');
  assert.match(renderHeader(80, header), /^custom/u);
  header.location = {text: 'custom', branch: 'topic', directory: 'dir'};
  assert.match(renderHeader(80, header), /^topic dir/u);

  for (const value of [20, 80, 95]) {
    const footer = {
      ...header,
      metrics: {
        context: {percent: value, contextWindow: value === 20 ? 1_500_000 : 32_000, tokens: 10},
        cacheHit: value,
        speed: 12.34,
        cost: 0.1234,
      },
      usage: 'quota',
    };

    const lines = renderFooter(180, footer);
    assert.match(lines[1] ?? '', /12.3tps.*custom status.*quota.*usage.*\$0.123/u);
    assert.ok(renderFooter(28, footer).every(line => visibleWidth(line) <= 28));
  }

  assert.match(
    renderFooter(180, {...header, metrics: {context: undefined, cost: 0}, usage: ''})[1] ?? '',
    /\?\/32k/u,
  );

  status.clear();

  const bare = {
    ...header,
    ctx: {sessionManager: {getCwd: () => ''}} as Header['ctx'],
    settings: {...defaults, showBranch: false, showModel: false},
    metrics: {context: undefined, cost: 0},
    usage: '',
  };

  assert.deepEqual(renderFooter(40, bare), ['', '?/0']);
});
