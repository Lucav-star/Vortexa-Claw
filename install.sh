#!/usr/bin/env bash
set -euo pipefail

# 🦞 VORTEXA CLAW — Colored OpenClaw-Style GitHub Interactive Installer
REPO_URL="${VORTEXA_REPO_URL:-https://github.com/vortexa-claw/vortexa-claw.git}"
INSTALL_DIR="${VORTEXA_INSTALL_DIR:-$HOME/vortexa-claw}"

# ANSI Palette (Crimson / Blood Orange / Amber / Emerald / Cyan / Violet — respects NO_COLOR)
if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
  RST="\033[0m"
  BOLD="\033[1m"
  DIM="\033[2m"
  CRIMSON="\033[38;5;196;1m"
  ORANGE="\033[38;5;208;1m"
  AMBER="\033[38;5;214m"
  GREEN="\033[38;5;48;1m"
  CYAN="\033[38;5;51;1m"
  VIOLET="\033[38;5;141;1m"
  GRAY="\033[38;5;244m"
  WHITE="\033[38;5;255;1m"
  BG_ORANGE="\033[48;5;202;38;5;255;1m"
  BG_GREEN="\033[48;5;28;38;5;255;1m"
else
  RST=""; BOLD=""; DIM=""; CRIMSON=""; ORANGE=""; AMBER=""; GREEN=""; CYAN=""; VIOLET=""; GRAY=""; WHITE=""; BG_ORANGE=""; BG_GREEN=""
fi

step()  { printf "\n  ${BG_ORANGE} %s %s ${RST} ${WHITE}%s${RST}\n" "$1" "$2" "$3"; }
ok()    { printf "    ✅ ${GREEN}%s${RST}\n" "$1"; }
info()  { printf "    ◐ ${CYAN}%s${RST}\n" "$1"; }
warn()  { printf "    ⚠️  ${AMBER}%s${RST}\n" "$1"; }
fail()  { printf "    ❌ ${CRIMSON}%s${RST}\n" "$1" >&2; }

print_banner() {
  printf "\n"
  printf "${CRIMSON}  ██╗   ██╗ ██████╗ ██████╗ ████████╗███████╗██╗  ██╗ █████╗ ${RST}\n"
  printf "${CRIMSON}  ██║   ██║██╔═══██╗██╔══██╗╚══██╔══╝██╔════╝╚██╗██╔╝██╔══██╗${RST}\n"
  printf "${ORANGE}  ██║   ██║██║   ██║██████╔╝   ██║   █████╗   ╚███╔╝ ███████║${RST}\n"
  printf "${ORANGE}  ╚██╗ ██╔╝██║   ██║██╔══██╗   ██║   ██╔══╝   ██╔██╗ ██╔══██║${RST}\n"
  printf "${AMBER}   ╚████╔╝ ╚██████╔╝██║  ██║   ██║   ███████╗██╔╝ ██╗██║  ██║${RST}\n"
  printf "${AMBER}    ╚═══╝   ╚═════╝ ╚═╝  ╚═╝   ╚═╝   ╚══════╝╚═╝  ╚═╝╚═╝  ╚═╝${RST}\n"
  printf "  🦞 ${CRIMSON}✦ VORTEXA CLAW${RST} ${GRAY}•${RST} ${WHITE}Autonomous Telegram AI Agent Installer${RST} ${BG_ORANGE} OPENCLAW-STYLE ${RST}\n"
  printf "  ${GRAY}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${RST}\n"
}

print_banner

# 1. Check Node.js & npm
step "🔍" "1/6" "Checking runtime requirements"
if ! command -v node >/dev/null 2>&1; then
  fail "Node.js is not installed. Install Node.js >= 18 first."
  exit 1
fi
if ! command -v npm >/dev/null 2>&1; then
  fail "npm is not installed. Install npm first."
  exit 1
fi

NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]")"
if [ "$NODE_MAJOR" -lt 18 ]; then
  fail "Node.js 18+ required. Current: $(node -v)"
  exit 1
fi
ok "Node.js $(node -v) & npm $(npm -v) detected."

# 2. Download repository if not already inside project
step "🌐" "2/6" "Preparing repository"
if [ -f "./package.json" ] && grep -q '"name": "vortexa-claw"' "./package.json"; then
  INSTALL_DIR="$(pwd)"
  ok "Using local repository at ${INSTALL_DIR}"
else
  if ! command -v git >/dev/null 2>&1; then
    fail "git is required to clone the repository."
    exit 1
  fi
  if [ -d "$INSTALL_DIR/.git" ]; then
    info "Updating existing repository..."
    git -C "$INSTALL_DIR" pull --ff-only
    ok "Repository updated."
  else
    info "Cloning repository to ${INSTALL_DIR}..."
    git clone "$REPO_URL" "$INSTALL_DIR"
    ok "Repository cloned."
  fi
fi

cd "$INSTALL_DIR"

# 3. Install dependencies
step "📦" "3/6" "Installing dependencies"
info "Running npm install --no-audit --no-fund..."
npm install --no-audit --no-fund
ok "Dependencies installed."

# 4. Initialize directories
step "📁" "4/6" "Initializing JSON storage & workspace"
mkdir -p data/skills logs workspace
ok "Directories ready: data/ • logs/ • workspace/"

# 5. Interactive configuration (generates config.js)
step "⚙️" "5/6" "Launching interactive configuration"
node setup.js

# 6. Start with PM2 if available, otherwise guide user
step "🚀" "6/6" "Finalizing launch"
if command -v pm2 >/dev/null 2>&1; then
  pm2 start ecosystem.config.cjs || pm2 restart vortexa-claw
  pm2 save || true
  pm2 startup >/dev/null 2>&1 || true
  ok "VORTEXA CLAW started via PM2."
  printf "\n  ${GREEN}╭──────────────────────────────────────────────────────────╮${RST}\n"
  printf "  ${GREEN}│${RST} 🦞 ${BG_GREEN} SYSTEM READY ${RST}  ${WHITE}VORTEXA CLAW is online via PM2${RST}          ${GREEN}│${RST}\n"
  printf "  ${GREEN}│${RST} 📊 ${GRAY}Logs:${RST} ${CYAN}pm2 logs vortexa-claw${RST}                            ${GREEN}│${RST}\n"
  printf "  ${GREEN}╰──────────────────────────────────────────────────────────╯${RST}\n\n"
else
  ok "Setup complete!"
  printf "\n  ${GREEN}╭──────────────────────────────────────────────────────────╮${RST}\n"
  printf "  ${GREEN}│${RST} 🦞 ${BG_GREEN} SYSTEM READY ${RST}  ${WHITE}Run:${RST} ${CYAN}npm start${RST}                          ${GREEN}│${RST}\n"
  printf "  ${GREEN}│${RST} 💡 ${GRAY}24/7 mode:${RST} ${VIOLET}npm i -g pm2${RST}                              ${GREEN}│${RST}\n"
  printf "  ${GREEN}╰──────────────────────────────────────────────────────────╯${RST}\n\n"
fi
