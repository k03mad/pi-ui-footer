import type {ExtensionAPI} from '@earendil-works/pi-coding-agent';

import {defaults, readSettings} from './lib/config.ts';
import {readGitChanges} from './lib/git.ts';
import {createMetricsReader} from './lib/metrics.ts';
import {type Header, type LocationParts, renderFooter, renderHeader} from './lib/render.ts';
import {createUsage} from './usage/tracker.ts';

interface BorderSlot {
  width: number;
  place: (text: string) => boolean;
}

export default function uiFooter(pi: ExtensionAPI): void {
  let location: LocationParts | undefined;
  let usage: ReturnType<typeof createUsage> | undefined;
  let refreshChanges: (() => void) | undefined;
  let streamStarted: number | undefined;
  let measureSpeed = false;

  const dispose = (): void => {
    usage?.dispose();
    usage = undefined;
    refreshChanges = undefined;
    streamStarted = undefined;
    measureSpeed = false;
  };

  pi.events.on('ui-footer:location-parts', value => {
    location = value as LocationParts | undefined;
  });

  pi.on('session_start', async (_event, ctx) => {
    dispose();

    if (!ctx.hasUI || ctx.mode !== 'tui') {
      return;
    }

    const settings = await readSettings().catch(() => {
      ctx.ui.notify(
        'Invalid ui-footer settings in ext-config.json. Provider requests are disabled.',
        'warning',
      );

      return {...defaults, showOpenaiUsage: false, showDeepseekBalance: false};
    });

    ctx.ui.setFooter((tui, _theme, data) => {
      const redraw = (): void => tui.requestRender();
      let changes = '';
      let request: AbortController | undefined;
      let timer: NodeJS.Timeout | undefined;

      const updateChanges = async (): Promise<void> => {
        request?.abort();

        if (!data.getGitBranch()) {
          return;
        }

        request = new AbortController();
        const {signal} = request;
        const next = await readGitChanges(pi, ctx.cwd, signal).catch(() => '');

        if (!signal.aborted && next !== changes) {
          changes = next;
          redraw();
        }
      };

      if (settings.showBranch && ctx.isProjectTrusted() && data.getGitBranch()) {
        refreshChanges = updateChanges;
        timer = setInterval(refreshChanges, 60_000).unref();
        refreshChanges();
      }

      const unsubscribe = data.onBranchChange(() => {
        changes = '';
        refreshChanges?.();
        redraw();
      });

      const header = (): Header => ({ctx, data, theme: ctx.ui.theme, settings, changes, location});
      let prepared: {width: number; line: string} | undefined;

      // Pi renders the editor before the footer. Consume the paired line only once.
      const unsubscribeBorder = pi.events.on('ui-editor:bottom-border', event => {
        const {width, place} = event as BorderSlot;
        prepared = {width, line: renderHeader(width, header(), place)};
      });

      let metrics = createMetricsReader();
      const provider = createUsage(settings, redraw);
      usage = provider;
      measureSpeed = settings.showTokensPerSecond;
      provider.refresh(ctx);

      return {
        dispose(): void {
          unsubscribe();
          unsubscribeBorder();
          clearInterval(timer);
          request?.abort();

          if (usage === provider) {
            dispose();
          }
        },
        invalidate(): void {
          metrics = createMetricsReader();
        },
        render(width): string[] {
          try {
            const first = prepared?.width === width ? prepared.line : undefined;
            prepared = undefined;

            return renderFooter(
              width,
              {...header(), metrics: metrics(ctx), usage: provider.render(ctx.ui.theme)},
              first,
            );
          } catch {
            ctx.ui.setFooter(undefined);
            return [];
          }
        },
      };
    });
  });

  pi.on('message_start', () => {
    streamStarted = undefined;
  });

  pi.on('message_update', () => {
    if (measureSpeed) {
      streamStarted ??= performance.now();
    }
  });

  pi.on('message_end', ({message}) => {
    if (message.role !== 'assistant' || streamStarted === undefined) {
      return;
    }

    const streamDurationMs = Math.round(performance.now() - streamStarted);
    streamStarted = undefined;

    return streamDurationMs > 0 ? {message: {...message, streamDurationMs}} : undefined;
  });

  pi.on('model_select', (_event, ctx) => usage?.refresh(ctx));

  pi.on('agent_settled', (_event, ctx) => {
    usage?.refresh(ctx);
    refreshChanges?.();
  });

  pi.on('session_shutdown', (_event, ctx) => {
    if (usage) {
      dispose();
      ctx.ui.setFooter(undefined);
    }
  });
}
