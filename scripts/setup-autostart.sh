#!/usr/bin/env bash
set -euo pipefail

# 🦞 VORTEXA CLAW — VPS Auto-Start & Auto-Restart Installer (PM2 / systemd)
APP_NAME="vortexa-claw"
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NODE_BIN="$(command -v node)"

if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
  RST="\033[0m"; GREEN="\033[38;5;48;1m"; CYAN="\033[38;5;51;1m"; AMBER="\033[38;5;214m"; CRIMSON="\033[38;5;196;1m"
else
  RST=""; GREEN=""; CYAN=""; AMBER=""; CRIMSON=""
fi

printf "\n  🦞 ${CYAN}VORTEXA CLAW • VPS Auto-Start Setup${RST}\n"

if command -v pm2 >/dev/null 2>&1; then
  printf "  ⚡ ${CYAN}Mengaktifkan PM2 auto-start & auto-restart...${RST}\n"
  cd "$APP_DIR"
  pm2 start ecosystem.config.cjs || pm2 restart "$APP_NAME"
  pm2 save
  printf "  ${AMBER}Jika belum aktif saat reboot, jalankan perintah startup dari output berikut:${RST}\n"
  pm2 startup || true
  printf "\n  ✅ ${GREEN}PM2 aktif 24/7! Cek status: pm2 status | Cek log: pm2 logs ${APP_NAME}${RST}\n\n"
  exit 0
fi

if command -v systemctl >/dev/null 2>&1 && [ "$(id -u)" -eq 0 ]; then
  SERVICE_FILE="/etc/systemd/system/${APP_NAME}.service"
  printf "  🛠️  ${CYAN}Membuat systemd service di ${SERVICE_FILE}...${RST}\n"
  cat > "$SERVICE_FILE" << EOF
[Unit]
Description=VORTEXA CLAW Autonomous Telegram AI Agent
After=network-online.target
Wants=network-online.target
StartLimitIntervalSec=0

[Service]
Type=simple
WorkingDirectory=${APP_DIR}
ExecStart=${NODE_BIN} ${APP_DIR}/index.js
Restart=always
RestartSec=5
StandardOutput=append:${APP_DIR}/logs/systemd-out.log
StandardError=append:${APP_DIR}/logs/systemd-error.log

[Install]
WantedBy=multi-user.target
EOF
  systemctl daemon-reload
  systemctl enable --now "$APP_NAME"
  printf "\n  ✅ ${GREEN}systemd aktif! Auto-start saat reboot & auto-restart aktif.${RST}\n"
  printf "  📊 ${CYAN}Status: systemctl status ${APP_NAME}${RST}\n\n"
  exit 0
fi

printf "  ⚠️  ${AMBER}PM2 tidak ditemukan dan bukan root untuk systemd.${RST}\n"
printf "  💡 Install PM2 dengan: ${CYAN}npm i -g pm2${RST} lalu jalankan ulang ${CYAN}bash scripts/setup-autostart.sh${RST}\n\n"
exit 1
