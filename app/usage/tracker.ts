import {stripVTControlCharacters} from 'node:util';

import type {ExtensionContext, Theme} from '@earendil-works/pi-coding-agent';

import type {Settings} from '../lib/config.ts';
import type {UsageDisplay} from '../lib/format.ts';

import {loadDeepseek} from './deepseek.ts';
import {loadOpenai} from './openai.ts';
import type {LoadUsage, Model} from './request.ts';

interface Usage {
  refresh: (ctx: ExtensionContext) => void;
  render: (theme: Theme) => string;
  dispose: () => void;
}

interface Snapshot {
  started: number;
  display: UsageDisplay | undefined;
  stale: boolean;
}

const loader = (settings: Settings, model: Model): LoadUsage | undefined => {
  if (/^(?:1|true|yes)$/iu.test(process.env['PI_OFFLINE'] ?? '')) {
    return;
  }

  if (
    settings.showOpenaiUsage &&
    (model.provider === 'openai' || model.provider === 'openai-codex')
  ) {
    return loadOpenai;
  }

  if (settings.showDeepseekBalance && /^deepseek(?:-|$)/u.test(model.provider)) {
    return loadDeepseek;
  }

  return undefined;
};

export const createUsage = (settings: Settings, redraw: () => void): Usage => {
  const cache = new Map<string, Snapshot>();
  let current: Snapshot | undefined;
  let request: AbortController | undefined;
  let timer: NodeJS.Timeout | undefined;

  const select = (snapshot?: Snapshot): void => {
    if (snapshot !== current) {
      request?.abort();
      current = snapshot;
      clearInterval(timer);
      timer = snapshot ? setInterval(redraw, 60_000).unref() : undefined;
      redraw();
    }
  };

  const update = async (ctx: ExtensionContext): Promise<void> => {
    const {model} = ctx;
    const load = model && loader(settings, model);

    if (!model || !load) {
      select();
      return;
    }

    const key = JSON.stringify([model.provider, model.id, model.baseUrl]);
    const previous = cache.get(key);
    const started = performance.now();

    if (previous && started - previous.started < 30_000) {
      select(previous);
      return;
    }

    const snapshot: Snapshot = {
      started,
      display: previous?.display,
      stale: previous?.stale ?? false,
    };

    cache.set(key, snapshot);
    select(snapshot);
    request = new AbortController();
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(15_000)]);

    const timeout = (): void => {
      if (signal.reason?.name === 'TimeoutError') {
        snapshot.stale = true;
        redraw();
      }
    };

    signal.addEventListener('abort', timeout, {once: true});

    try {
      const display = await load(ctx.modelRegistry, model, signal);
      signal.throwIfAborted();
      snapshot.display = display;
      snapshot.stale = false;
    } catch {
      snapshot.stale = true;
    } finally {
      signal.removeEventListener('abort', timeout);
    }

    if (!signal.aborted) {
      redraw();
    }
  };

  const refresh = (ctx: ExtensionContext): void => {
    update(ctx);
  };

  const render = (theme: Theme): string => {
    const text = current?.display?.(theme, Date.now()) ?? '';
    return text && current?.stale ? theme.fg('dim', stripVTControlCharacters(text)) : text;
  };

  const dispose = (): void => {
    clearInterval(timer);
    request?.abort();
    cache.clear();
    current = undefined;
  };

  return {refresh, render, dispose};
};
