import {homedir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

import type {
  ExtensionContext,
  ReadonlyFooterDataProvider,
  Theme,
  ThemeColor,
} from '@earendil-works/pi-coding-agent';
import {
  hyperlink,
  replaceControlCharacters,
  truncateToWidth,
  visibleWidth,
} from '@earendil-works/pi-tui';

import type {Settings} from './config.ts';
import {separator, usageColor} from './format.ts';
import type {Metrics} from './metrics.ts';

const locationKey = 'ui-footer:location';
const usageKey = 'ui-footer:usage';
const fastKey = 'openai-fast';
const reserved = new Set([locationKey, usageKey, fastKey]);

interface Location {
  branch: string;
  directory: string;
}

export interface LocationParts extends Location {
  text: string;
}

export interface Header {
  ctx: ExtensionContext;
  data: ReadonlyFooterDataProvider;
  theme: Theme;
  settings: Settings;
  changes: string;
  location: LocationParts | undefined;
}

interface Footer extends Header {
  metrics: Metrics;
  usage: string;
}

const statusText = (text = ''): string => text.replaceAll(/[\r\n\t]+/gu, ' ').trim();

const directoryLabel = (cwd: string): string => {
  const relative = path.relative(homedir(), cwd);

  if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    return cwd;
  }

  return relative ? `~${path.sep}${relative}` : '~';
};

const locationText = (header: Header): Location => {
  const {ctx, data, theme, settings, changes, location} = header;
  const override = data.getExtensionStatuses().get(locationKey);

  if (override && location?.text === override) {
    return {
      branch: statusText(location.branch),
      directory: theme.fg('dim', statusText(location.directory)),
    };
  }

  const text = statusText(override);

  if (text) {
    return {branch: '', directory: text};
  }

  const name = settings.showBranch && data.getGitBranch();
  const icon = settings.branchIcon ? `${settings.branchIcon} ` : '';
  const branch = name ? icon + replaceControlCharacters(name) : '';
  const cwd = ctx.sessionManager.getCwd();
  const label = settings.showDirectory && cwd ? replaceControlCharacters(directoryLabel(cwd)) : '';

  return {
    branch: branch && changes ? `${branch} ${changes}` : branch,
    directory: label ? theme.fg('dim', hyperlink(label, pathToFileURL(cwd).href)) : '',
  };
};

const modelText = ({ctx, data, theme, settings}: Header): string => {
  const {model, thinkingLevel = 'off'} = ctx;
  const parts: string[] = [];

  if (model && settings.showProvider && data.getAvailableProviderCount() > 1) {
    parts.push(theme.fg('dim', replaceControlCharacters(model.provider)));
  }

  if (settings.showModel) {
    parts.push(theme.fg('dim', replaceControlCharacters(model?.id ?? 'no-model')));
  }

  const color = theme.getThinkingBorderColor(thinkingLevel);

  if (
    (model?.provider === 'openai' || model?.provider === 'openai-codex') &&
    data.getExtensionStatuses().has(fastKey)
  ) {
    parts.push(color('fast'));
  }

  if (settings.showThinking && model?.reasoning) {
    const prefix = thinkingLevel === 'off' ? theme.fg('dim', 'thinking ') : '';
    parts.push(prefix + color(thinkingLevel));
  }

  return parts.join(separator(theme));
};

const tokens = (count: number): string => {
  if (count < 1000) {
    return String(count);
  }

  const scale = count < 1_000_000 ? 1000 : 1_000_000;
  const value = count / scale;
  return `${value < 10 ? value.toFixed(1) : Math.round(value)}${scale === 1000 ? 'k' : 'M'}`;
};

const cacheColor = (rate: number): ThemeColor => {
  if (rate >= 90) {
    return 'dim';
  }

  return rate >= 70 ? 'warning' : 'error';
};

const statsText = ({ctx, data, theme, settings, metrics}: Footer): string => {
  const {cacheHit, context, speed} = metrics;
  const parts: string[] = [];

  if (settings.showContext) {
    const size = tokens(context?.contextWindow ?? ctx.model?.contextWindow ?? 0);
    const percent = context?.percent;
    const text = typeof percent === 'number' ? `${percent.toFixed(1)}%` : '?';
    const color = typeof percent === 'number' ? usageColor(percent) : 'dim';
    parts.push(theme.fg(color, `${text}/${size}`));
  }

  if (settings.showCacheHit && cacheHit !== undefined) {
    parts.push(theme.fg(cacheColor(cacheHit), `${cacheHit.toFixed(1)}%ch`));
  }

  if (settings.showTokensPerSecond && speed !== undefined) {
    parts.push(theme.fg('dim', `${Number(speed.toFixed(1))}tps`));
  }

  if (settings.showExtensionStatuses) {
    for (const [key, text] of data.getExtensionStatuses()) {
      if (!reserved.has(key)) {
        parts.push(statusText(text));
      }
    }
  }

  return parts.filter(Boolean).join(separator(theme));
};

const usageText = ({data, theme, settings, metrics, usage}: Footer): string => {
  const parts = [usage, statusText(data.getExtensionStatuses().get(usageKey))];

  if (settings.showCost && metrics.cost > 0) {
    parts.push(theme.fg('dim', `$${metrics.cost.toFixed(3)}`));
  }

  return parts.filter(Boolean).join(separator(theme));
};

const gap = 2;

const align = (width: number, left: string, right: string, theme: Theme): string => {
  const available = left && right ? Math.max(0, width - gap) : width;
  const shorter = Math.min(visibleWidth(left), visibleWidth(right));
  const limit = Math.max(Math.floor(available / 2), available - shorter);
  const ellipsis = theme.fg('dim', '…');
  const start = truncateToWidth(left, limit, ellipsis);
  const end = truncateToWidth(right, limit, ellipsis);

  if (!end) {
    return start;
  }

  return start + ' '.repeat(Math.max(0, width - visibleWidth(start) - visibleWidth(end))) + end;
};

export const renderHeader = (
  width: number,
  header: Header,
  place?: (text: string) => boolean,
): string => {
  const {branch, directory} = locationText(header);
  const right = modelText(header);
  const color = header.theme.getThinkingBorderColor(header.ctx.thinkingLevel ?? 'off');
  const left = [branch && color(branch), directory].filter(Boolean).join(' ');
  const overflow = visibleWidth(left) + (right ? gap + visibleWidth(right) : 0) > width;

  const moved = branch && overflow && place?.(branch);
  return align(width, moved ? directory : left, right, header.theme);
};

export const renderFooter = (width: number, footer: Footer, first?: string): string[] => [
  first ?? renderHeader(width, footer),
  align(width, statsText(footer), usageText(footer), footer.theme),
];
