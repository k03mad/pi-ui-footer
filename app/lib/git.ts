import type {ExtensionAPI} from '@earendil-works/pi-coding-agent';

const options = ['--no-optional-locks', '-c', 'core.fsmonitor=false'];

export const readGitChanges = async (
  pi: ExtensionAPI,
  cwd: string,
  signal: AbortSignal,
): Promise<string> => {
  const git = async (...args: string[]): Promise<string> => {
    signal.throwIfAborted();

    const result = await pi.exec('git', [...options, ...args], {
      cwd,
      signal,
      timeout: 5000,
      maxBuffer: 1024 * 1024,
    });

    if (result.code !== 0 || result.killed || result.truncated) {
      throw new Error('Git changes unavailable');
    }

    return result.stdout.trimEnd();
  };

  const status = await git('status', '--porcelain=v2', '--branch', '--no-ahead-behind', '-uall');
  const untracked = status.match(/^\? /gmu)?.length ?? 0;
  const parts: string[] = [];

  if (/^[12u] /mu.test(status)) {
    // compare against the empty tree before the first commit
    const base = status.startsWith('# branch.oid (initial)')
      ? await git('hash-object', '-t', 'tree', '--stdin')
      : 'HEAD';

    const stats = await git('diff', '--numstat', '--no-ext-diff', '--no-textconv', base, '--');
    let added = 0;
    let removed = 0;

    for (const [, insertions, deletions] of stats.matchAll(/^(\d+)\t(\d+)\t/gmu)) {
      added += Number(insertions);
      removed += Number(deletions);
    }

    if (added) {
      parts.push(`+${added}`);
    }

    if (removed) {
      parts.push(`-${removed}`);
    }

    if (!added && !removed) {
      parts.push('*');
    }
  }

  if (untracked) {
    parts.push(`?${untracked}`);
  }

  return parts.join(' ');
};
