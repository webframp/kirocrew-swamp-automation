# Swamp Automation — KiroCrew App

Brings [swamp](https://swamp-club.com) into KiroCrew as a first-class citizen.
Agents prefer swamp for all automation, a Deno backend connects to swamp serve
over WebSocket, and a synthwave-themed dashboard visualizes your models,
workflows, data, and serve status in real time.

For screenshots, detailed API docs, and standalone usage (no KiroCrew required),
see [swamp-automation](https://github.com/webframp/swamp-automation).

## What It Does

- **Swamp agent** with shell access that works through the swamp CLI using
  observation-first patterns
- **Thin behavioral skill** that triggers on automation keywords and routes
  agents to use swamp (references the upstream skill — no duplication)
- **Dashboard view** showing live counts and lists: models, workflows, runs,
  data artifacts, extensions, serve status
- **Ecosystem view** (experimental) — a pixel-art swamp world where models
  are gators, workflows are vines, data is fireflies, runs are turtles, and
  scheduled workflows are frogs on lily pads. Zoomable, pannable, draggable,
  with interactive tooltips and method execution.
- **Deno backend** that speaks the swamp serve WebSocket protocol directly
  via `@swamp-club/swamp-lib` — no subprocess shelling

## Install

```bash
kirocrew app install /path/to/kirocrew-swamp-automation
kirocrew app enable swamp-automation
```

On enable, `setup.sh` runs and:
1. Installs Deno (if not present)
2. Installs the swamp CLI from GitHub releases (if not present)
3. Adds `~/.kiro/skills` to KiroCrew's `skills.extra_paths` config
4. Runs `swamp repo init --tool kiro` to install the upstream skill

All steps are idempotent.

## Configuration

Click the gear icon (⚙) in the dashboard header to open settings.

| Field | Default | Description |
|-------|---------|-------------|
| Serve URL | `ws://127.0.0.1:9090` | WebSocket URL of your swamp serve instance |
| Server Token | auto-resolved | Token in `name.secret` format for authentication |

**Defaults work out of the box** when:
- `swamp serve` is running locally, or
- An SSH reverse tunnel forwards port 9090 from a remote serve instance, or
- `SWAMP_SERVE_URL` is set in the gateway's environment

The token auto-resolves from `~/.config/swamp/servers.json` (written by
`swamp auth server-login`). Only configure it manually if the credential
store doesn't have it.

Configuration precedence (highest wins):
1. App config (set via the settings panel)
2. Environment variables (`SWAMP_SERVE_URL`, `SWAMP_SERVER_TOKEN`)
3. Swamp credential store
4. Built-in defaults

## Structure

```
swamp-automation/
├── app.json                        Manifest
├── agents/
│   └── swamp.json                  Agent (execute_bash + swamp expertise)
├── skills/
│   └── swamp-automation/
│       └── SKILL.md                Behavioral wiring (thin, no content duplication)
├── backend/
│   ├── deno.json                   Deno config + @swamp-club/swamp-lib import
│   ├── server.ts                   HTTP server (routes for dashboard)
│   ├── swamp_client.ts             WebSocket client for swamp serve protocol
│   ├── start.sh                    Launcher (adds deno to PATH)
│   └── server_test.ts             Unit tests
├── ui/
│   ├── index.mjs                   Main app (dashboard + view toggle + settings)
│   ├── ecosystem.mjs               Ecosystem pixel-art renderer
│   └── icon.svg                    Sidebar icon (SC mark from swamp-club.com)
├── setup.sh                        Install script (deno, swamp, skill wiring)
├── LICENSE                         MIT
└── README.md
```

## Design Decisions

**No MCP server.** The agent runs swamp commands directly via `execute_bash`.
The swamp CLI is the interface.

**No skill duplication.** The upstream swamp skill ships with the swamp CLI
binary and is maintained by the swamp team. This app installs it via
`swamp repo init --tool kiro` and points KiroCrew's skill scanner at it via
`skills.extra_paths`. Zero maintenance burden.

**Backend uses libswamp, not subprocess.** The Deno backend imports
`@swamp-club/swamp-lib` from JSR and speaks the swamp serve WebSocket
protocol natively. No shelling out to `swamp` from the backend.

**Ecosystem is experimental.** The pixel-art world is fun to watch and
reasonably informative, but it's not a production monitoring tool. File
issues at [GitHub](https://github.com/webframp/kirocrew-swamp-automation/issues)
for ideas.

## Theme

Colors from [swamp-club.com](https://swamp-club.com):

| Role | Color |
|------|-------|
| Background | `#000000` |
| Primary (neon green) | `#39ff14` |
| Cyan (workflows/runs) | `#22d3ee` |
| Fuchsia (workflows) | `#d946ef` |
| Pink (active flow) | `#ec4899` |
| Yellow (data) | `#fde047` |
| Orange (extensions) | `#fb923c` |

Fonts: Orbitron (headings), Chakra Petch (HUD labels), JetBrains Mono (data).

## Requirements

- KiroCrew 0.1.2+
- Linux or macOS
- Network access to a `swamp serve` instance (local or remote)

## Development

```bash
# Enable dev mode (live UI reload)
kirocrew app dev swamp-automation

# Edit UI — changes appear on hard refresh
$EDITOR ui/index.mjs
$EDITOR ui/ecosystem.mjs

# Backend changes require disable/enable cycle
kirocrew app disable swamp-automation
kirocrew app enable swamp-automation

# Run backend tests
cd backend && deno test
```

## License

MIT
