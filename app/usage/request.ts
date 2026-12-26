import type {ExtensionContext} from '@earendil-works/pi-coding-agent';

import type {UsageDisplay} from '../lib/format.ts';

export type Model = NonNullable<ExtensionContext['model']>;
export type Registry = ExtensionContext['modelRegistry'];

export type LoadUsage = (
  registry: Registry,
  model: Model,
  signal: AbortSignal,
) => Promise<UsageDisplay | undefined>;

export const matchesOrigin = (url: string, origin: string): boolean => {
  const parsed = URL.parse(url);

  return (
    parsed?.protocol === 'https:' &&
    parsed.origin === origin &&
    !parsed.username &&
    !parsed.password
  );
};

export const credentials = async (
  registry: Registry,
  model: Model,
  origin: string,
  signal: AbortSignal,
): Promise<string | undefined> => {
  signal.throwIfAborted();

  if (!matchesOrigin(model.baseUrl, origin) || !registry.hasConfiguredAuth(model)) {
    return;
  }

  const auth = await registry.getApiKeyAndHeaders(model);
  signal.throwIfAborted();

  if (!auth.ok) {
    throw new Error('Authentication failed');
  }

  // A provider can override the model URL during authentication.
  if (auth.baseUrl !== undefined && !matchesOrigin(auth.baseUrl, origin)) {
    return;
  }

  return auth.apiKey;
};

export const fetchJson = async <T>(
  url: string,
  token: string,
  signal: AbortSignal,
  headers: Record<string, string> = {},
): Promise<T> => {
  signal.throwIfAborted();

  const response = await fetch(url, {
    headers: {...headers, Authorization: `Bearer ${token}`},
    redirect: 'error',
    signal,
  });

  if (!response.ok) {
    throw new Error(`Usage request failed: ${response.status}`);
  }

  return (await response.json()) as T;
};
