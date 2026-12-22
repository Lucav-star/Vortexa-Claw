#!/usr/bin/env bash
set -euo pipefail

# 🦞 VORTEXA CLAW — Colored OpenClaw-Style Uninstaller
INSTALL_DIR="${VORTEXA_INSTALL_DIR:-$(pwd)}"

if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
  RST="\033[0m"
  BOLD="\033[1m"
  CRIMSON="\033[38;5;196;1m"
  ORANGE="\033[38;5;208;1m"
  AMBER="\033[38;5;214m"
  GREEN="\033[38;5;48;1m"
  CYAN="\033[38;5;51;1m"
  GRAY="\033[38;5;244m"
  WHITE="\033[38;5;255;1m"
  BG_CRIMSON="\033[48;5;160;38;5;255;1m"
else
  RST=""; BOLD=""; CRIMSON=""; ORANGE=""; AMBER=""; GREEN=""; CYAN=""; GRAY=""; WHITE=""; BG_CRIMSON=""
fi

printf "\n  ${CRIMSON}╭──────────────────────────────────────────────────────────╮${RST}\n"
printf "  ${CRIMSON}│${RST} 🦞 ${BG_CRIMSON} UNINSTALLER ${RST} ${WHITE}VORTEXA CLAW Cleanup Wizard${RST}              ${CRIMSON}│${RST}\n"
printf "  ${CRIMSON}╰──────────────────────────────────────────────────────────╯${RST}\n\n"

if command -v pm2 >/dev/null 2>&1; then
  printf "  🛑 ${ORANGE}Stopping PM2 process (if running)...${RST}\n"
  pm2 stop vortexa-claw >/dev/null 2>&1 || true
  pm2 delete vortexa-claw >/dev/null 2>&1 || true
  pm2 save >/dev/null 2>&1 || true
  printf "    ✅ ${GREEN}PM2 process removed.${RST}\n"
fi

printf "  🧹 ${AMBER}Remove data/, logs/, and config.js? [y/N]: ${RST}"
read -r REMOVE_DATA
if [[ "${REMOVE_DATA,,}" == "y" || "${REMOVE_DATA,,}" == "yes" ]]; then
  rm -rf "$INSTALL_DIR/data" "$INSTALL_DIR/logs" "$INSTALL_DIR/config.js"
  printf "    ✅ ${GREEN}Local data, logs, and config.js removed.${RST}\n"
fi

printf "  🗑️  ${CRIMSON}Remove entire directory (%s)? [y/N]: ${RST}" "$INSTALL_DIR"
read -r REMOVE_ALL
if [[ "${REMOVE_ALL,,}" == "y" || "${REMOVE_ALL,,}" == "yes" ]]; then
  cd "$HOME"
  rm -rf "$INSTALL_DIR"
  printf "    ✅ ${GREEN}VORTEXA CLAW directory removed.${RST}\n\n"
else
  printf "    ✅ ${GREEN}Uninstall complete.${RST} ${GRAY}Source retained at${RST} ${CYAN}%s${RST}\n\n" "$INSTALL_DIR"
fi
