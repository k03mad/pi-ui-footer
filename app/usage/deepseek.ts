import type {ThemeColor} from '@earendil-works/pi-coding-agent';

import {separator} from '../lib/format.ts';

import {credentials, fetchJson, type LoadUsage} from './request.ts';

const origin = 'https://api.deepseek.com';

interface Balance {
  balance_infos?: {currency: string; total_balance: string}[];
}

const peakEnd = (now: number): string | undefined => {
  const date = new Date(now);
  const day = date.getUTCDay();
  const hour = date.getUTCHours();

  if (day === 0 || day === 6) {
    return;
  }

  if (hour >= 1 && hour < 4) {
    date.setUTCHours(4, 0, 0, 0);
  } else if (hour >= 6 && hour < 10) {
    date.setUTCHours(10, 0, 0, 0);
  } else {
    return;
  }

  return date.toTimeString().slice(0, 5);
};

const balanceColor = (value: number): ThemeColor => {
  if (value > 30) {
    return 'dim';
  }

  return value > 10 ? 'warning' : 'error';
};

export const loadDeepseek: LoadUsage = async (registry, model, signal) => {
  const key = await credentials(registry, model, origin, signal);

  if (!key) {
    return;
  }

  const data = await fetchJson<Balance>(`${origin}/user/balance`, key, signal);

  if (!data.balance_infos?.length) {
    return;
  }

  const symbols: Record<string, string> = {CNY: '¥', USD: '$', EUR: '€', RUB: '₽', GBP: '£'};

  const balances = data.balance_infos.flatMap(({currency, total_balance: amount}) => {
    const value = Number(amount);

    if (!/^[A-Z]{3}$/u.test(currency) || !amount?.trim() || !Number.isFinite(value)) {
      throw new Error('Invalid balance');
    }

    if (value === 0) {
      return [];
    }

    const symbol = symbols[currency] ?? `${currency} `;
    const rounded = Number(Math.abs(value).toFixed(2));
    const text = `${value < 0 ? '-' : ''}${symbol}${rounded || Math.abs(value)}`;
    const color: ThemeColor = currency === 'CNY' || value < 0 ? balanceColor(value) : 'dim';
    return [{text, color}];
  });

  if (balances.length === 0) {
    return (theme): string => theme.fg('error', 'ds bal: 0');
  }

  return (theme, now): string => {
    const text = balances.map(balance => theme.fg(balance.color, balance.text)).join(' ');
    const end = peakEnd(now);

    return end ? [theme.fg('warning', `peak until ${end}`), text].join(separator(theme)) : text;
  };
};
