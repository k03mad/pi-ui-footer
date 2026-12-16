import type {Theme, ThemeColor} from '@earendil-works/pi-coding-agent';

export const usageColor = (percent: number): ThemeColor => {
  if (percent < 70) {
    return 'success';
  }

  return percent < 90 ? 'warning' : 'error';
};

export const separator = (theme: Theme): string => theme.fg('dim', ' • ');

export type UsageDisplay = (theme: Theme, now: number) => string;
