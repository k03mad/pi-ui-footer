import type {ExtensionAPI} from '@earendil-works/pi-coding-agent';

import {separator, usageColor} from '../app/lib/format.ts';

export default (pi: ExtensionAPI): void => {
  pi.on('session_start', (_event, ctx) => {
    const {theme} = ctx.ui;
    ctx.ui.setStatus('openai-fast', 'fast');

    ctx.ui.setStatus(
      'ui-footer:usage',
      [theme.fg(usageColor(23), '23%/3h12m'), theme.fg(usageColor(78), '78%/4d7h')].join(
        separator(theme),
      ),
    );
  });
};
