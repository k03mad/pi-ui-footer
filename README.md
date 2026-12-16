<p align="center">
  <a href="https://github.com/k03mad/pi-cmd-btw">btw</a> · <a href="https://github.com/k03mad/pi-cmd-context">context</a>
  │ <a href="https://github.com/k03mad/pi-tool-background">background</a> · <a href="https://github.com/k03mad/pi-tool-recall">recall</a> · <a href="https://github.com/k03mad/pi-tool-todo">todo</a> · <a href="https://github.com/k03mad/pi-tool-web">web</a>
  │ <a href="https://github.com/k03mad/pi-ui-bell">bell</a> · <a href="https://github.com/k03mad/pi-ui-clean-copy">copy</a> · <a href="https://github.com/k03mad/pi-ui-edit">edit</a> · <strong><code>footer</code></strong> · <a href="https://github.com/k03mad/pi-ui-timer">timer</a>
  │ <a href="https://github.com/k03mad/pi-session-name">name</a> · <a href="https://github.com/k03mad/pi-session-temp">temp</a>
  │ <a href="https://github.com/k03mad/pi-openai-fast">fast</a>
  │ <a href="https://github.com/k03mad/pi-config-backup">backup</a>
  │ <a href="https://github.com/k03mad/pi-prompt-code-audit">audit</a> · <a href="https://github.com/k03mad/pi-prompt-codex-image">image</a>
</p>

# Pi UI Footer

See your Git branch, model, context usage and generation speed in two lines at the bottom of [Pi](https://pi.dev).

![Pi footer showing the checkout branch, model, context usage, cache hit rate, generation speed, subscription limits and session cost](./screenshot.png)

## Install

```bash
pi install npm:@k03mad/pi-ui-footer
```

The footer replaces Pi’s built-in footer in the interactive terminal. Only one extension can control the footer at a time. **Provider lookups are on by default** for supported accounts. To keep the footer entirely local, turn off both [provider settings](#settings) or start Pi with `--offline`.

## Reading the footer

- **Top left:** Git branch and a link to the session directory. The default branch icon `` needs a Nerd Font. Set `branchIcon` to `"⑂"` or `""` to replace or remove it.
- **Top right:** provider when more than one is available, model ID, `fast` when [Pi OpenAI Fast](https://github.com/k03mad/pi-openai-fast) is active, and the thinking level for reasoning models.
- **Bottom left:** context used and window size, cache hit rate (`ch`), output tokens per second (`tps`), then statuses from other extensions.
- **Bottom right:** provider usage or balance and estimated session cost. A zero cost is hidden. On subscriptions, the estimate isn’t a separate bill.

Cache hits and speed describe the last assistant response on the current branch. Cache hit rate is `cacheRead / (input + cacheRead + cacheWrite)`. Speed uses the time from the first streaming update to the end of the response. The extension records this duration in the session as `streamDurationMs` when speed is enabled. Responses with parallel tool calls use the full duration instead because their output can arrive in one burst. Older messages fall back to timestamps. Cost includes the whole session, including earlier branches, compactions and tool costs reported by Pi.

If the two sides overlap, each gets half the line and long text ends with `…`.

## Settings

Add any of these options to `ext-config.json` in Pi’s agent directory (normally `~/.pi/agent`), then run `/reload`. The defaults are:

```json
{
  "ui-footer": {
    "showDirectory": true,
    "showBranch": true,
    "branchIcon": "",
    "showProvider": true,
    "showModel": true,
    "showThinking": true,
    "showContext": true,
    "showCacheHit": true,
    "showTokensPerSecond": true,
    "showCost": true,
    "showExtensionStatuses": true,
    "showOpenaiUsage": true,
    "showDeepseekBalance": true
  }
}
```

## Provider lookups

The footer checks only the active model on startup, reload, model changes and after the agent settles. Refreshes are at least 30 seconds apart per provider and model within a session. The clock updates locally every minute. If a refresh fails, the last successful reading appears dimmed until the next successful refresh. With no previous reading, nothing is shown.

- **OpenAI subscription:** `23%/3h12m • 46%/4d7h` means **used** quota and time until reset for each active window, usually five hours and one week. The footer calls `chatgpt.com/backend-api/wham/usage` with Pi’s `openai-codex` OAuth credentials. For `openai` with ChatGPT sign-in it also checks `usage/chatpass/apps` for a matching app on the signed-in Codex account. This requires both sign-ins. The direct OpenAI token is not sent to ChatGPT. These endpoints can change. API-key sessions don’t trigger a lookup.
- **DeepSeek:** `peak • until 13:00 • ¥123.45` shows when peak pricing ends in your local time and the account balance from `api.deepseek.com/user/balance`. Outside peak hours only the balance appears. The [peak schedule](https://api-docs.deepseek.com/quick_start/pricing/) is Monday–Friday, 01:00–04:00 and 06:00–10:00 UTC. The indicator doesn’t account for Chinese public holidays.

The footer uses Pi’s model registry, checks the configured and resolved API origins and rejects redirects. It doesn’t send prompts, file paths or session data. Disabled lookups skip credential resolution as well as requests. Invalid settings disable both lookups until fixed.

## Extension statuses

Use `ctx.ui.setStatus(key, text)` as usual. Two reserved keys let extensions add formatted text elsewhere:

- `ui-footer:location` replaces the branch and directory.
- `ui-footer:usage` adds a reading before the session cost.

Clear a status by passing `undefined`. These two keys and `openai-fast` are handled separately from `showExtensionStatuses`.
