import {execFile} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
import path from 'node:path';
import {promisify} from 'node:util';

const exec = promisify(execFile);

export default [
  {
    marker: '+124 -32 ?2',
    model: 'openai/gpt-6.3-astra',
    status: ['gpt-6.3-astra', 'medium', 'fast', '4d7h'],
    project: 'git/storefront',
    branch: 'feat/checkout-cache',
    env: {OPENAI_API_KEY: 'demo', ANTHROPIC_API_KEY: 'demo'},
    async setup({cwd, home}: {cwd: string; home: string}): Promise<string[]> {
      const options = {cwd, env: {HOME: home, PATH: process.env['PATH']}};
      const file = path.join(cwd, 'checkout.ts');
      await writeFile(file, 'previous\n'.repeat(32));
      await exec('git', ['add', 'checkout.ts'], options);

      await exec(
        'git',
        ['-c', 'user.name=Demo', '-c', 'user.email=demo@example.com', 'commit', '-qm', 'init'],
        options,
      );

      await writeFile(file, 'updated\n'.repeat(124));
      await writeFile(path.join(cwd, 'cache.ts'), '');
      await writeFile(path.join(cwd, 'cache.test.ts'), '');

      // enable Git counters only for the temporary demo repository
      return ['--approve', '--fork', path.join(import.meta.dirname, 'session.jsonl')];
    },
  },
];
