[cmd-btw](https://github.com/k03mad/pi-cmd-btw/blob/master/README.md) · [cmd-context](https://github.com/k03mad/pi-cmd-context/blob/master/README.md)\
[prompt-code-audit](https://github.com/k03mad/pi-prompt-code-audit/blob/master/README.md) · [prompt-codex-image](https://github.com/k03mad/pi-prompt-codex-image/blob/master/README.md) · [prompt-deps-rollout](https://github.com/k03mad/pi-prompt-deps-rollout/blob/master/README.md)\
[tool-background](https://github.com/k03mad/pi-tool-background/blob/master/README.md) · [tool-reload](https://github.com/k03mad/pi-tool-reload/blob/master/README.md) · [tool-todo](https://github.com/k03mad/pi-tool-todo/blob/master/README.md) · [tool-web](https://github.com/k03mad/pi-tool-web/blob/master/README.md)\
[ui-bell](https://github.com/k03mad/pi-ui-bell/blob/master/README.md) · [ui-clean-copy](https://github.com/k03mad/pi-ui-clean-copy/blob/master/README.md) · [ui-edit](https://github.com/k03mad/pi-ui-edit/blob/master/README.md) · [ui-editor](https://github.com/k03mad/pi-ui-editor/blob/master/README.md) · **`ui-footer`** · [ui-rounded](https://github.com/k03mad/pi-ui-rounded/blob/master/README.md) · [ui-shell](https://github.com/k03mad/pi-ui-shell/blob/master/README.md) · [ui-sidebar](https://github.com/k03mad/pi-ui-sidebar/blob/master/README.md)\
[session-memory](https://github.com/k03mad/pi-session-memory/blob/master/README.md) · [session-name](https://github.com/k03mad/pi-session-name/blob/master/README.md) · [session-temp](https://github.com/k03mad/pi-session-temp/blob/master/README.md)\
[agents-md](https://github.com/k03mad/pi-agents-md/blob/master/README.md) · [config-backup](https://github.com/k03mad/pi-config-backup/blob/master/README.md) · [openai-fast](https://github.com/k03mad/pi-openai-fast/blob/master/README.md)

# [Pi UI Footer](https://pi.dev/packages/@k03mad/pi-ui-footer)

See your Git branch, model, context usage and generation speed in two lines at the bottom of [Pi](https://pi.dev).

![Pi footer showing the checkout branch, Git changes, model, context usage, cache hit rate, generation speed, subscription limits and session cost](https://raw.githubusercontent.com/k03mad/pi-ui-footer/master/screenshot.svg)

## Install

```bash
pi install npm:@k03mad/pi-ui-footer
```

Only one extension can control Pi’s footer at a time. **Provider lookups are on by default** for supported accounts. To keep the footer entirely local, turn off both [provider settings](#configuration) or start Pi with `--offline`.

## Reading the footer

- **Top left:** Git branch, local changes and a link to the session directory. `+124 -32 ?2` means 124 lines added and 32 removed since `HEAD`, plus two untracked files. `*` marks tracked changes with no line counts, such as a rename. The default branch icon `` needs a Nerd Font. Set `branchIcon` to `"⑂"` or `""` to replace or remove it.
- **Top right:** provider when more than one is available, model ID, `fast` when [Pi OpenAI Fast](https://github.com/k03mad/pi-openai-fast/blob/master/README.md) is active, and the thinking level for reasoning models.
- **Bottom left:** context used and window size, cache hit rate (`ch`), output tokens per second (`tps`), then statuses from other extensions.
- **Bottom right:** provider usage or balance and estimated session cost. On subscriptions, the estimate isn’t a separate bill.

When [Pi UI Editor](https://github.com/k03mad/pi-ui-editor) controls the editor and the top line is too long, the branch and changes move to the editor’s bottom border. The directory stays in the footer.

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

- **OpenAI subscription:** `23%/3h12m • 78%/4d7h` means **used** quota and time until reset for each active window, usually five hours and one week. The footer calls `chatgpt.com/backend-api/wham/usage` with Pi’s `openai-codex` OAuth credentials. For `openai` with ChatGPT sign-in it also checks `usage/chatpass/apps` for a matching app on the signed-in Codex account. This requires both sign-ins. The direct OpenAI token is not sent to ChatGPT. API-key sessions don’t trigger a lookup.
- **DeepSeek:** `peak • until 13:00 • ¥123.45` shows when peak pricing ends in your local time and the account balance from `api.deepseek.com/user/balance`. Outside peak hours only the balance appears. The [peak schedule](https://api-docs.deepseek.com/quick_start/pricing/) is Monday–Friday, 01:00–04:00 and 06:00–10:00 UTC. The indicator doesn’t account for Chinese public holidays.

The footer doesn’t send prompts, file paths or session data. Invalid settings disable both lookups until fixed.

## Extension statuses

Extensions can use two reserved keys with `ctx.ui.setStatus(key, text)`:

- `ui-footer:location` replaces the branch and directory.
- `ui-footer:usage` adds a reading before the session cost.

To let the branch move independently, emit `ui-footer:location-parts` on `pi.events` before setting `ui-footer:location`. Pass `{text, branch, directory}` where `text` matches the full status and the other two strings can contain hyperlinks but no colors.

Clear a status by passing `undefined`. These two keys and `openai-fast` are handled separately from `showExtensionStatuses`.
