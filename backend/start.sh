#!/usr/bin/env bash
# Launcher for the swamp-automation Deno backend.
# KiroCrew sets PORT in the env; we pass it through to server.ts.
set -euo pipefail
cd "$(dirname "$0")"

# Ensure deno is on PATH
export PATH="${HOME}/.deno/bin:${HOME}/.local/bin:${PATH}"

exec deno run --allow-net --allow-env --allow-read server.ts
