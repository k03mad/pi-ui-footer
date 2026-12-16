import {readFile} from 'node:fs/promises';
import path from 'node:path';

import {getAgentDir} from '@earendil-works/pi-coding-agent';

export const defaults = {
  showDirectory: true,
  showBranch: true,
  branchIcon: '\uF126',
  showProvider: true,
  showModel: true,
  showThinking: true,
  showContext: true,
  showCacheHit: true,
  showTokensPerSecond: true,
  showCost: true,
  showExtensionStatuses: true,
  showOpenaiUsage: true,
  showDeepseekBalance: true,
};

export type Settings = typeof defaults;

const record = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError('Expected a settings object');
  }

  return value as Record<string, unknown>;
};

export const readSettings = async (): Promise<Settings> => {
  let raw: string;

  try {
    raw = await readFile(path.join(getAgentDir(), 'ext-config.json'), 'utf8');
  } catch (err) {
    if (err instanceof Error && 'code' in err && err.code === 'ENOENT') {
      return defaults;
    }

    throw err;
  }

  const section = record(JSON.parse(raw))['ui-footer'];

  if (section === undefined) {
    return defaults;
  }

  const options = record(section);
  const settings = {...defaults};

  for (const key of Object.keys(defaults) as (keyof Settings)[]) {
    const value = options[key];

    if (value === undefined) {
      continue;
    }

    if (key === 'branchIcon' && typeof value === 'string' && !/\p{Cc}/u.test(value)) {
      settings.branchIcon = value;
    } else if (key !== 'branchIcon' && typeof value === 'boolean') {
      settings[key] = value;
    } else {
      throw new TypeError(`Invalid ui-footer.${key}`);
    }
  }

  return settings;
};
