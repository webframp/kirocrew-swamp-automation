#!/usr/bin/env bash
set -euo pipefail

# swamp-automation KiroCrew app — setup script
# Runs on install and enable. Idempotent.
#
# 1. Installs Deno if not present
# 2. Installs swamp CLI if not present
# 3. Configures KiroCrew skills.extra_paths to find the upstream swamp skill
# 4. Initializes a swamp repo if none exists

SWAMP_BIN="${HOME}/.local/bin/swamp"
DENO_BIN="${HOME}/.deno/bin/deno"
KIROCREW_CONFIG="${HOME}/.kiro/crew/config.json"
SWAMP_SKILLS_DIR="${HOME}/.kiro/skills"
SWAMP_WORKSPACE="${HOME}/swamp-workspace"

log() { echo "[swamp-automation] $*"; }

# ── 0. Install Deno ──────────────────────────────────────────────────────────

install_deno() {
  if command -v deno &>/dev/null; then
    log "Deno already available: $(deno --version 2>/dev/null | head -1)"
    return 0
  fi

  if [[ -x "$DENO_BIN" ]]; then
    log "Deno binary exists at $DENO_BIN but not on PATH"
    export PATH="${HOME}/.deno/bin:${PATH}"
    return 0
  fi

  log "Installing Deno..."
  curl -fsSL https://deno.land/install.sh | sh -s -- --yes 2>/dev/null
  export PATH="${HOME}/.deno/bin:${PATH}"
  log "Installed Deno: $(deno --version 2>/dev/null | head -1)"
}

# ── 1. Install swamp CLI ──────────────────────────────────────────────────────

install_swamp() {
  if command -v swamp &>/dev/null; then
    log "swamp CLI already available: $(swamp version 2>/dev/null || echo 'unknown')"
    return 0
  fi

  if [[ -x "$SWAMP_BIN" ]]; then
    log "swamp binary exists at $SWAMP_BIN but not on PATH"
    export PATH="${HOME}/.local/bin:${PATH}"
    return 0
  fi

  log "Installing swamp CLI..."
  mkdir -p "${HOME}/.local/bin"

  local arch
  arch="$(uname -m)"
  case "$arch" in
    x86_64|amd64) arch="x86_64" ;;
    aarch64|arm64) arch="aarch64" ;;
    *) log "ERROR: unsupported architecture: $arch"; return 1 ;;
  esac

  local os
  os="$(uname -s | tr '[:upper:]' '[:lower:]')"
  case "$os" in
    linux) os="linux" ;;
    darwin) os="darwin" ;;
    *) log "ERROR: unsupported OS: $os"; return 1 ;;
  esac

  local url="https://github.com/swamp-club/swamp/releases/latest/download/swamp-${os}-${arch}"
  log "Downloading from: $url"

  if command -v curl &>/dev/null; then
    curl -fsSL "$url" -o "$SWAMP_BIN"
  elif command -v wget &>/dev/null; then
    wget -q "$url" -O "$SWAMP_BIN"
  else
    log "ERROR: neither curl nor wget available"
    return 1
  fi

  chmod +x "$SWAMP_BIN"
  export PATH="${HOME}/.local/bin:${PATH}"
  log "Installed swamp: $(swamp version 2>/dev/null || echo 'binary placed')"
}

# ── 2. Configure KiroCrew skills.extra_paths ──────────────────────────────────

configure_extra_paths() {
  if [[ ! -f "$KIROCREW_CONFIG" ]]; then
    log "WARN: KiroCrew config not found at $KIROCREW_CONFIG — skipping extra_paths"
    return 0
  fi

  # Check if extra_paths already contains our skills dir
  if python3 - "$KIROCREW_CONFIG" "$SWAMP_SKILLS_DIR" <<'PYEOF'
import json, sys
config_path, skills_dir = sys.argv[1], sys.argv[2]
with open(config_path) as f:
    cfg = json.load(f)
paths = cfg.get('skills', {}).get('extra_paths', [])
sys.exit(0 if skills_dir in paths else 1)
PYEOF
  then
    log "skills.extra_paths already includes $SWAMP_SKILLS_DIR"
    return 0
  fi

  log "Adding $SWAMP_SKILLS_DIR to skills.extra_paths..."
  python3 - "$KIROCREW_CONFIG" "$SWAMP_SKILLS_DIR" <<'PYEOF'
import json, sys
config_path, skills_dir = sys.argv[1], sys.argv[2]
with open(config_path, 'r') as f:
    cfg = json.load(f)
if 'skills' not in cfg:
    cfg['skills'] = {}
if 'extra_paths' not in cfg['skills']:
    cfg['skills']['extra_paths'] = []
if skills_dir not in cfg['skills']['extra_paths']:
    cfg['skills']['extra_paths'].append(skills_dir)
with open(config_path, 'w') as f:
    json.dump(cfg, f, indent=2)
    f.write('\n')
PYEOF
  log "Done — KiroCrew will now scan $SWAMP_SKILLS_DIR for skills"
}

# ── 3. Ensure swamp skill exists at the expected location ─────────────────────

ensure_swamp_skill() {
  local skill_md="${SWAMP_SKILLS_DIR}/swamp/SKILL.md"
  if [[ -f "$skill_md" ]]; then
    log "Upstream swamp skill found at $skill_md"
    return 0
  fi

  # Skill not yet installed — run swamp repo init with --tool kiro to place it
  # We need a swamp repo context for this to work
  if [[ -d "$SWAMP_WORKSPACE/.swamp" ]]; then
    log "Syncing swamp skill from existing repo at $SWAMP_WORKSPACE..."
    (cd "$SWAMP_WORKSPACE" && swamp repo upgrade --tool kiro 2>/dev/null) || true
  else
    log "Initializing swamp workspace at $SWAMP_WORKSPACE..."
    mkdir -p "$SWAMP_WORKSPACE"
    (cd "$SWAMP_WORKSPACE" && swamp repo init --tool kiro 2>/dev/null) || true
  fi

  if [[ -f "$skill_md" ]]; then
    log "Swamp skill now available at $skill_md"
  else
    log "WARN: Could not install swamp skill automatically."
    log "  Run 'swamp repo init --tool kiro' in any directory to install it."
  fi
}

# ── Main ──────────────────────────────────────────────────────────────────────

main() {
  log "Setting up swamp-automation app..."
  install_deno
  install_swamp
  configure_extra_paths
  ensure_swamp_skill
  log "Setup complete."
}

main "$@"
