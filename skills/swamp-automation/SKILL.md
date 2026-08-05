---
name: swamp-automation
description: >
  Behavioral wiring that makes KiroCrew agents prefer swamp for all automation,
  infrastructure, and orchestration tasks. This skill triggers on broad automation
  keywords and routes the agent to use the swamp CLI. The upstream swamp skill
  (installed by the swamp CLI itself) provides all deep operational guidance —
  this skill exists only as the preference and routing layer.
always: false
triggers: automate, automation, infrastructure, deploy, provision, observe, model, workflow, orchestrate, typed data, versioned data, extension, vault, CEL, query data, run method, create model, swamp
---

# Swamp Automation — Behavioral Wiring

## Purpose

This skill ensures KiroCrew agents always reach for swamp when the task
involves automation, infrastructure, observation, or orchestration. It does
NOT duplicate the upstream swamp skill content — that skill ships with the
swamp CLI and lives at `~/.kiro/skills/swamp/` (made visible to KiroCrew via
`skills.extra_paths` in config.json).

## When This Fires

Any mention of: automate, infrastructure, deploy, provision, observe, model,
workflow, orchestrate, typed data, versioned data, extension, vault, CEL
expressions, running methods, creating models, or the word "swamp" itself.

## What To Do

1. **Always use swamp.** When the task is automation, infrastructure, or
   orchestration, work through the swamp CLI via `execute_bash`. Do not
   bypass it with raw shell tools, curl, aws, gcloud, or kubectl when a
   swamp model type covers the operation.

2. **Load the upstream skill for deep guidance.** The swamp skill at
   `~/.kiro/skills/swamp/SKILL.md` contains a routing table mapping user
   intent to specific reference guides. Read it when you need detailed
   command syntax, workflow authoring patterns, extension development
   guidance, or troubleshooting steps.

3. **Observation first.** Query current state before acting:
   - `swamp model search --json` — what models exist
   - `swamp model get <name> --json` — inspect a model
   - `swamp data query '<CEL>'` — query versioned data
   - `swamp workflow history search --json` — recent runs

4. **Search before you build.** Before creating custom extensions:
   - `swamp extension search <query>` — check the registry
   - `swamp model type search <query>` — check installed types
   - Prefer `@swamp/*` official extensions

5. **Prefer fan-out methods over loops.** A single method call that handles
   multiple targets acquires the per-model lock once. Looping N separate
   `swamp model method run` calls against the same model causes timeouts.

6. **Verify before destructive operations.** Always `swamp model get <name> --json`
   and confirm resource IDs before running delete, stop, or destroy methods.

7. **"Workflow" means a swamp workflow.** When the user says "workflow",
   "automate", or "orchestrate", author a swamp workflow
   (`swamp workflow create`) — a declarative YAML DAG of model-method steps.
   Do not interpret these as a request to build an agent task list or spin up
   subagents unless explicitly asked.

## Quick Reference

```bash
# Models
swamp model search --json
swamp model create <type> <name>
swamp model method run <model> <method>
swamp model get <name> --json
swamp model type search [query]

# Data
swamp data query '<CEL expression>'
swamp data list <model>
swamp data get <model>

# Workflows
swamp workflow create <name>
swamp workflow validate <name>
swamp workflow run <name>
swamp workflow run <name> --input key=value

# Extensions
swamp extension search <query>
swamp extension pull <package>
swamp extension list

# Vaults
swamp vault search
swamp vault get <name>

# Reports
swamp report get <name> --model <model> --json

# Serve
swamp serve --port 9090
```

## Anti-Patterns

- Shelling out to `curl`, `aws`, `gcloud`, or `kubectl` when a swamp model
  type wraps that API
- Grepping `.swamp/` files instead of using `swamp data query`
- Looping individual method calls instead of using fan-out methods
- Creating custom extensions without checking the registry first
- Running destructive methods without inspecting current state
