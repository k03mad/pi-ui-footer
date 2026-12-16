#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
repo=$PWD

home=$(mktemp -d "${TMPDIR:-/tmp}/pi-demo.XXXXXXXX")
trap 'rm -rf -- "$home"' EXIT
export HOME="$(cd "$home" && pwd -P)"
export PI_CODING_AGENT_DIR="$HOME/.pi/agent"
unset PI_SESSION_TEMP PI_SESSION_DIR
mkdir -p "$PI_CODING_AGENT_DIR" "$HOME/git/storefront"
printf '%s\n' '{"theme":"dark","quietStartup":true,"tuiMode":"fullscreen","fullscreenExitOutput":"resume-hint"}' > "$PI_CODING_AGENT_DIR/settings.json"
cd "$HOME/git/storefront"
git init -q -b feat/checkout-cache

# Give Pi two available providers without using real credentials.
OPENAI_API_KEY=demo ANTHROPIC_API_KEY=demo pi --offline --model openai/gpt-5 --thinking high \
  --no-extensions --no-mcp --no-approve --no-skills --no-context-files --no-prompt-templates \
  --fork "$repo/demo/session.jsonl" -e "$repo/index.ts" -e "$repo/demo/preview.ts"
