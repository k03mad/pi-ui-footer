<p align="center">
  <a href="https://github.com/k03mad/pi-cmd-btw">cmd-btw</a> · <a href="https://github.com/k03mad/pi-cmd-context">cmd-context</a><br>
  <a href="https://github.com/k03mad/pi-prompt-code-audit">prompt-code-audit</a> · <a href="https://github.com/k03mad/pi-prompt-codex-image">prompt-codex-image</a> · <a href="https://github.com/k03mad/pi-prompt-deps-rollout">prompt-deps-rollout</a><br>
  <a href="https://github.com/k03mad/pi-tool-background">tool-background</a> · <a href="https://github.com/k03mad/pi-tool-recall">tool-recall</a> · <a href="https://github.com/k03mad/pi-tool-reload">tool-reload</a> · <a href="https://github.com/k03mad/pi-tool-todo">tool-todo</a> · <a href="https://github.com/k03mad/pi-tool-web">tool-web</a><br>
  <a href="https://github.com/k03mad/pi-ui-bell">ui-bell</a> · <a href="https://github.com/k03mad/pi-ui-clean-copy">ui-clean-copy</a> · <a href="https://github.com/k03mad/pi-ui-edit">ui-edit</a> · <strong><code>ui-footer</code></strong> · <a href="https://github.com/k03mad/pi-ui-rounded">ui-rounded</a> · <a href="https://github.com/k03mad/pi-ui-shell">ui-shell</a> · <a href="https://github.com/k03mad/pi-ui-sidebar">ui-sidebar</a> · <a href="https://github.com/k03mad/pi-ui-timer">ui-timer</a><br>
  <a href="https://github.com/k03mad/pi-session-name">session-name</a> · <a href="https://github.com/k03mad/pi-session-temp">session-temp</a><br>
  <a href="https://github.com/k03mad/pi-agents-md">agents-md</a> · <a href="https://github.com/k03mad/pi-config-backup">config-backup</a> · <a href="https://github.com/k03mad/pi-openai-fast">openai-fast</a>
</p>

# Pi UI Footer

See your Git branch, model, context usage and generation speed in two lines at the bottom of [Pi](https://pi.dev).

![Pi footer showing the checkout branch, model, context usage, cache hit rate, generation speed, subscription limits and session cost](./screenshot.svg)

## Install

```bash
pi install npm:@k03mad/pi-ui-footer
```

Only one extension can control Pi’s footer at a time. **Provider lookups are on by default** for supported accounts. To keep the footer entirely local, turn off both [provider settings](#configuration) or start Pi with `--offline`.

## Reading the footer

- **Top left:** Git branch and a link to the session directory. The default branch icon `` needs a Nerd Font. Set `branchIcon` to `"⑂"` or `""` to replace or remove it.
- **Top right:** provider when more than one is available, model ID, `fast` when [Pi OpenAI Fast](https://github.com/k03mad/pi-openai-fast) is active, and the thinking level for reasoning models.
- **Bottom left:** context used and window size, cache hit rate (`ch`), output tokens per second (`tps`), then statuses from other extensions.
- **Bottom right:** provider usage or balance and estimated session cost. A zero cost is hidden. On subscriptions, the estimate isn’t a separate bill.

Cache hit rate and speed refer to the last assistant response on the current session branch. Cost covers the whole session, including other branches, compactions and tool costs reported by Pi.

## Configuration

To override the defaults below, add the options you want to `~/.pi/agent/ext-config.json`:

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

The footer checks only the active model, at most once every 30 seconds per provider and model within a session. If a lookup fails, the last reading appears dimmed. Without a previous reading, nothing is shown.

- **OpenAI subscription:** `23%/3h12m • 78%/4d7h` means **used** quota and time until reset for each active window, usually five hours and one week. The footer calls `chatgpt.com/backend-api/wham/usage` with Pi’s `openai-codex` OAuth credentials. For `openai` with ChatGPT sign-in it also checks `usage/chatpass/apps` for a matching app on the signed-in Codex account. This requires both sign-ins. The direct OpenAI token is not sent to ChatGPT. These endpoints can change. API-key sessions don’t trigger a lookup.
- **DeepSeek:** `peak • until 13:00 • ¥123.45` shows when peak pricing ends in your local time and the account balance from `api.deepseek.com/user/balance`. Outside peak hours only the balance appears. The [peak schedule](https://api-docs.deepseek.com/quick_start/pricing/) is Monday–Friday, 01:00–04:00 and 06:00–10:00 UTC. The indicator doesn’t account for Chinese public holidays.

The footer uses Pi’s model registry, checks the configured and resolved API origins and rejects redirects. It doesn’t send prompts, file paths or session data. Disabled lookups skip credential resolution as well as requests. Invalid settings disable both lookups until fixed.

## Extension statuses

Use `ctx.ui.setStatus(key, text)` as usual. Two reserved keys let extensions add formatted text elsewhere:

- `ui-footer:location` replaces the branch and directory.
- `ui-footer:usage` adds a reading before the session cost.

Clear a status by passing `undefined`. These two keys and `openai-fast` are handled separately from `showExtensionStatuses`.
