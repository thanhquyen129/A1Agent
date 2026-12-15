#!/usr/bin/env bash
# A1Agent — Oracle Cloud Always Free Ubuntu bootstrap (AMD Micro / Ampere A1)
# Target: Ubuntu 22.04 / 24.04 LTS · 0đ forever · UFW SSH-only
set -euo pipefail

log() { echo "[setup-ubuntu] $*"; }

if [[ "${EUID}" -ne 0 ]]; then
  echo "Run as root: sudo bash infra/oracle/setup-ubuntu.sh" >&2
  exit 1
fi

ARCH="$(uname -m)"
case "${ARCH}" in
  x86_64|amd64) ARCH_LABEL="x86_64 (AMD Micro / x86 Always Free)" ;;
  aarch64|arm64) ARCH_LABEL="aarch64 (Ampere A1)" ;;
  *)
    echo "Unsupported architecture: ${ARCH}" >&2
    exit 1
    ;;
esac
log "Detected architecture: ${ARCH_LABEL}"

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y curl ca-certificates gnupg ufw fail2ban logrotate unzip git build-essential

# --- Swap 2GB (OOM guard for exceljs / image buffers on 1GB RAM) ---
if [[ ! -f /swapfile ]]; then
  log "Creating 2GB /swapfile"
  fallocate -l 2G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=2048
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
fi
if ! grep -q '^/swapfile ' /etc/fstab; then
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
sysctl -w vm.swappiness=10
if ! grep -q '^vm.swappiness=' /etc/sysctl.conf; then
  echo 'vm.swappiness=10' >> /etc/sysctl.conf
fi

# --- Timezone Asia/Ho_Chi_Minh ---
timedatectl set-timezone Asia/Ho_Chi_Minh
log "Timezone: $(timedatectl show -p Timezone --value)"

# --- Node.js 22 LTS (NodeSource) ---
if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | sed 's/^v//' | cut -d. -f1)" -lt 22 ]]; then
  log "Installing Node.js 22 LTS via NodeSource"
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
log "Node $(node -v) · npm $(npm -v)"

# --- pnpm via Corepack ---
corepack enable
corepack prepare pnpm@9.15.4 --activate
log "pnpm $(pnpm -v)"

# --- PM2 + logrotate module ---
npm install -g pm2
pm2 install pm2-logrotate || true
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 14
pm2 set pm2-logrotate:compress true
pm2 set pm2-logrotate:workerInterval 30
pm2 set pm2-logrotate:rotateInterval '0 0 * * *'
pm2 startup systemd -u "${SUDO_USER:-ubuntu}" --hp "/home/${SUDO_USER:-ubuntu}" || true

# --- UFW: deny inbound except SSH 22 (NEVER open 3000/3099) ---
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp comment 'SSH'
ufw --force enable
ufw status verbose

# --- fail2ban ---
systemctl enable --now fail2ban

# --- App directories ---
APP_USER="${SUDO_USER:-ubuntu}"
APP_HOME="/home/${APP_USER}/a1agent"
mkdir -p "${APP_HOME}/data" "${APP_HOME}/logs" "${APP_HOME}/backups"
chown -R "${APP_USER}:${APP_USER}" "${APP_HOME}"
chmod 700 "${APP_HOME}/data"

# --- Daily Firestore backup 02:15 Asia/Ho_Chi_Minh (CLI safety net; in-process CronScheduler runs 02:00) ---
BACKUP_CRON_LINE="15 2 * * * cd ${APP_HOME} && /usr/bin/node apps/bot-worker/dist/ops/backup-firestore-cli.js >> ${APP_HOME}/logs/backup.log 2>&1"
CRON_TMP="$(mktemp)"
crontab -u "${APP_USER}" -l 2>/dev/null | grep -v 'backup-firestore-cli' >"${CRON_TMP}" || true
echo "${BACKUP_CRON_LINE}" >>"${CRON_TMP}"
crontab -u "${APP_USER}" "${CRON_TMP}"
rm -f "${CRON_TMP}"
log "Installed system cron: Firestore backup CLI at 02:15 (in-process worker backup remains 02:00)"

log "Setup complete."
log "Next: copy .env.production from .env.example (chmod 600), set ZALO_SESSION_PATH=./data/zalo-session.enc"
log "Then: bash infra/oracle/deploy.sh v1.0.0"
log "Health endpoint must remain bound to 127.0.0.1:3099 only."
log "Env file name MUST be .env.production (synced across setup-ubuntu.sh, deploy.sh, ecosystem.config.cjs, bot-worker)."
