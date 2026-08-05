# Swamp Automation — KiroCrew App

A KiroCrew app that makes swamp a first-class citizen in your crew. Agents
prefer swamp for all automation, infrastructure, and orchestration tasks, and
a synthwave-themed dashboard visualizes your models, workflows, data, and
serve status.

## What It Does

1. **Installs swamp CLI** on the host if not already present.
2. **Wires the upstream swamp skill** into KiroCrew's skill scanner via
   `skills.extra_paths` — no content duplication, always in sync with
   the CLI.
3. **Ships a swamp agent** with shell access that works through the swamp
   CLI using observation-first patterns.
4. **Provides a dashboard** showing live state: models, workflows, recent
   runs, data snapshots, serve status, and installed extensions.

## Install

```bash
kirocrew app install /path/to/kirocrew-swamp-automation
kirocrew app enable swamp-automation
```

Or via the REST API:

```bash
curl -X POST http://localhost:5476/api/apps/install \
  -H 'Content-Type: application/json' \
  -d '{"source": "/path/to/kirocrew-swamp-automation"}'

curl -X POST http://localhost:5476/api/apps/swamp-automation/enable
```

## What Happens on Enable

The `setup.sh` script runs and:

- Downloads the swamp binary from GitHub releases (if `swamp` is not on PATH)
- Adds `~/.kiro/skills` to `config.json` → `skills.extra_paths`
- Runs `swamp repo init --tool kiro` to install the upstream skill files

All steps are idempotent.

## Structure

```
swamp-automation/
├── app.json                        ← Manifest
├── agents/
│   └── swamp.json                  ← Agent with execute_bash + swamp expertise
├── skills/
│   └── swamp-automation/
│       └── SKILL.md                ← Thin behavioral wiring (not the full skill)
├── ui/
│   └── index.mjs                   ← Synthwave dashboard (no build step)
├── setup.sh                        ← Installs swamp CLI + configures skill paths
└── README.md
```

## Design Decisions

**No MCP server.** The agent runs swamp commands directly via `execute_bash`.
The swamp CLI is the interface — wrapping it in an MCP layer adds indirection
without value.

**No skill duplication.** The upstream swamp skill (maintained by the swamp
team, shipped with the CLI binary) provides all deep operational guidance.
This app only wires KiroCrew to find and prefer it.

**No build step for UI.** The dashboard is a single ESM module that uses
React and the app-sdk from the host's import map. Edit `ui/index.mjs`
directly and refresh.

## Theme

The dashboard uses the swamp-club.com color palette:

| Role | Color |
|------|-------|
| Background | `#080808` |
| Neon green (primary) | `#39ff14` |
| Cyan (accent) | `#00ffff` |
| Magenta (workflows) | `#ff00ff` |
| Amber (data) | `#fbbf24` |
| Orange (secondary) | `#fb923c` |

Fonts: Chakra Petch (HUD), JetBrains Mono (code/data).

## Requirements

- KiroCrew 0.1.2+
- Linux or macOS
- `curl` or `wget` (for swamp install)
- `python3` (for config.json manipulation in setup.sh)

## Development

```bash
# Enable dev mode for live UI reload
kirocrew app dev swamp-automation

# Iterate on the dashboard
$EDITOR ui/index.mjs
# Changes appear on refresh — no build needed
```

## License

MIT
