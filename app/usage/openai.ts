import {separator, usageColor, type UsageDisplay} from '../lib/format.ts';

import {
  credentials,
  fetchJson,
  type LoadUsage,
  matchesOrigin,
  type Model,
  type Registry,
} from './request.ts';

const api = 'https://api.openai.com';
const chat = 'https://chatgpt.com';
const endpoint = `${chat}/backend-api/wham/usage`;

interface Claims {
  'iss'?: string;
  'aud'?: string;
  'scope'?: string;
  'client_id'?: string;
  'https://api.openai.com/auth'?: {chatgpt_account_id?: string};
}

interface Window {
  used_percent: number;
  reset_after_seconds: number;
}

interface Limits {
  primary_window?: Window;
  secondary_window?: Window;
}

interface Usage {
  rate_limit?: Limits;
  additional_rate_limits?: {limit_name?: string; rate_limit?: Limits}[];
}

const claims = (token: string): Claims | undefined => {
  const payload = token.split('.')[1];

  if (!payload) {
    return;
  }

  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Claims;
  } catch {
    return undefined;
  }
};

const directClient = (token: string): string | undefined => {
  const data = claims(token);

  if (
    data?.iss === 'https://auth.openai.com' &&
    data.aud === `${api}/v1` &&
    data.scope?.split(/\s+/u).includes('chatgpt.tokens.use.direct') &&
    typeof data.client_id === 'string' &&
    /^oaiapp_[a-z\d_-]+$/iu.test(data.client_id)
  ) {
    return data.client_id;
  }

  return undefined;
};

const timeLeft = (ms: number): string => {
  const total = Math.ceil(ms / 60_000);
  const days = Math.floor(total / 1440);
  const hours = Math.floor(total / 60) % 24;
  const minutes = total % 60;

  if (days) {
    return `${days}d${hours ? `${hours}h` : ''}`;
  }

  return hours ? `${hours}h${minutes ? `${minutes}m` : ''}` : `${minutes}m`;
};

const displayLimits = (limits: Limits | undefined): UsageDisplay => {
  const received = Date.now();

  const windows = [limits?.primary_window, limits?.secondary_window].flatMap(item => {
    if (
      !item ||
      !Number.isFinite(item.used_percent) ||
      !Number.isFinite(item.reset_after_seconds)
    ) {
      return [];
    }

    return [{used: item.used_percent, reset: received + item.reset_after_seconds * 1000}];
  });

  if (windows.length === 0) {
    throw new Error('Missing usage windows');
  }

  return (theme, now): string =>
    windows
      .filter(({reset}) => reset > now)
      .map(({used, reset}) =>
        theme.fg(usageColor(used), `${Math.round(used)}%/${timeLeft(reset - now)}`),
      )
      .join(separator(theme));
};

const normalize = (name: string): string =>
  name
    .toLowerCase()
    .match(/[a-z\d]+/gu)
    ?.join('-') ?? '';

const modelLimits = (data: Usage, model: Model): Limits | undefined => {
  const keys = new Set([normalize(model.id), normalize(model.name)]);

  const match = data.additional_rate_limits?.find(
    item => item.limit_name && keys.has(normalize(item.limit_name)),
  );

  return match?.rate_limit ?? data.rate_limit;
};

const codexModel = (registry: Registry, model: Model): Model | undefined => {
  if (!registry.isUsingOAuth(model) || !registry.hasConfiguredAuth(model)) {
    return;
  }

  if (model.provider === 'openai-codex' && matchesOrigin(model.baseUrl, chat)) {
    return model;
  }

  if (model.provider !== 'openai' || !matchesOrigin(model.baseUrl, api)) {
    return;
  }

  return registry
    .getAll()
    .find(
      item =>
        item.provider === 'openai-codex' &&
        matchesOrigin(item.baseUrl, chat) &&
        registry.isUsingOAuth(item) &&
        registry.hasConfiguredAuth(item),
    );
};

export const loadOpenai: LoadUsage = async (registry, model, signal) => {
  const codex = codexModel(registry, model);

  if (!codex) {
    return;
  }

  // Direct sign-in and Codex can belong to different accounts. Never send the direct token to ChatGPT.
  let client: string | undefined;

  if (model.provider === 'openai') {
    const direct = await credentials(registry, model, api, signal);
    client = direct && directClient(direct);

    if (!client) {
      return;
    }
  }

  const token = await credentials(registry, codex, chat, signal);

  if (!token) {
    return;
  }

  const account = claims(token)?.['https://api.openai.com/auth']?.chatgpt_account_id;
  const headers: Record<string, string> = {originator: 'pi'};

  if (typeof account === 'string' && account) {
    headers['chatgpt-account-id'] = account;
  } else if (client) {
    return;
  }

  if (client) {
    const apps = await fetchJson<{items: {id: string}[]}>(
      `${endpoint}/chatpass/apps`,
      token,
      signal,
      headers,
    );

    if (apps.items.filter(app => app.id === client).length !== 1) {
      return;
    }
  }

  const data = await fetchJson<Usage>(endpoint, token, signal, headers);
  return displayLimits(client ? data.rate_limit : modelLimits(data, model));
};
