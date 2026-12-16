import type {ContextUsage, ExtensionContext, SessionEntry} from '@earendil-works/pi-coding-agent';

export interface Metrics {
  context: ContextUsage | undefined;
  cost: number;
  cacheHit?: number;
  speed?: number;
}

const entryCost = (entry: SessionEntry): number => {
  if (entry.type === 'message') {
    const {message} = entry;

    if (message.role === 'assistant' || message.role === 'toolResult') {
      return message.usage?.cost.total ?? 0;
    }
  }

  return 'usage' in entry ? (entry.usage?.cost.total ?? 0) : 0;
};

const measure = (ctx: ExtensionContext): Metrics => {
  const {sessionManager} = ctx;
  const cost = sessionManager.getEntries().reduce((sum, entry) => sum + entryCost(entry), 0);
  const metrics: Metrics = {cost, context: ctx.getContextUsage()};

  const last = sessionManager
    .getBranch()
    .findLast(entry => entry.type === 'message' && entry.message.role === 'assistant');

  if (last?.type !== 'message' || last.message.role !== 'assistant') {
    return metrics;
  }

  const {message} = last;
  const {usage} = message;
  const prompt = usage.input + usage.cacheRead + usage.cacheWrite;

  if (prompt > 0) {
    metrics.cacheHit = (100 * usage.cacheRead) / prompt;
  }

  // Parallel tool calls can arrive in one burst after generation has finished.
  const burst = message.content.filter(part => part.type === 'toolCall').length > 1;

  const streamMs =
    'streamDurationMs' in message && typeof message.streamDurationMs === 'number'
      ? message.streamDurationMs
      : undefined;

  const ms =
    (burst ? message.durationMs : streamMs) ?? Date.parse(last.timestamp) - message.timestamp;

  const speed = (usage.output * 1000) / ms;

  if (
    Number.isFinite(speed) &&
    speed > 0 &&
    ['stop', 'length', 'toolUse'].includes(message.stopReason)
  ) {
    metrics.speed = speed;
  }

  return metrics;
};

export const createMetricsReader = (): ((ctx: ExtensionContext) => Metrics) => {
  let cache: {leaf: string | null; model: ExtensionContext['model']; metrics: Metrics} | undefined;

  return (ctx): Metrics => {
    const {sessionManager, model} = ctx;
    const leaf = sessionManager.getLeafId();

    if (!cache || cache.leaf !== leaf || cache.model !== model) {
      cache = {leaf, model, metrics: measure(ctx)};
    }

    return cache.metrics;
  };
};
