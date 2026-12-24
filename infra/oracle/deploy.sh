#!/usr/bin/env bash
# A1Agent — tagged release deploy with health poll + automatic rollback
# Usage: bash infra/oracle/deploy.sh v1.0.0
set -euo pipefail

TAG="${1:-}"
if [[ -z "${TAG}" ]]; then
  echo "Usage: bash infra/oracle/deploy.sh <git-tag>" >&2
  exit 1
fi

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "${ROOT}"

ECOSYSTEM="${ROOT}/infra/oracle/ecosystem.config.cjs"
HEALTH_URL="http://127.0.0.1:3099/health"
PREV_REF="$(git rev-parse HEAD)"
PREV_TAG="$(git describe --tags --exact-match 2>/dev/null || true)"

log() { echo "[deploy $(date -Iseconds)] $*"; }

# Load production env (prefer .env.production — same name as setup-ubuntu / bot-worker / PM2)
load_deploy_env() {
  local candidate
  for candidate in "${ROOT}/.env.production" "${ROOT}/.env"; do
    if [[ -f "${candidate}" ]]; then
      set -a
      # shellcheck disable=SC1090
      source "${candidate}"
      set +a
      log "Loaded env from ${candidate}"
      return 0
    fi
  done
  log "WARN: no .env.production or .env found — Telegram alerts may be skipped"
  return 1
}

alert_telegram() {
  local msg="$1"
  if [[ -n "${TELEGRAM_BOT_TOKEN:-}" && -n "${TELEGRAM_ALERT_CHAT_ID:-}" ]]; then
    curl -fsS -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
      -H 'content-type: application/json' \
      -d "$(printf '{"chat_id":"%s","text":%s}' "${TELEGRAM_ALERT_CHAT_ID}" "$(python3 -c 'import json,sys; print(json.dumps(sys.argv[1]))' "${msg}")")" \
      >/dev/null || log "WARN: telegram alert failed"
  else
    log "TELEGRAM not configured — alert skipped: ${msg}"
  fi
}

load_deploy_env || true

health_ok() {
  local body
  body="$(curl -fsS --max-time 3 "${HEALTH_URL}" 2>/dev/null || true)"
  [[ -n "${body}" ]] || return 1
  echo "${body}" | grep -Eq '"status"[[:space:]]*:[[:space:]]*"(UP|healthy)"'
}

rollback() {
  log "ROLLBACK to ${PREV_REF} (prev tag: ${PREV_TAG:-none})"
  git checkout --force "${PREV_REF}"
  npm_config_production=false pnpm install --frozen-lockfile
  pnpm build
  pm2 reload "${ECOSYSTEM}" --update-env || pm2 start "${ECOSYSTEM}" --env production
  alert_telegram "P0 A1Agent deploy FAILED for ${TAG} — rolled back to ${PREV_REF}"
}

log "Working directory integrity check"
if [[ -n "$(git status --porcelain)" ]]; then
  echo "Dirty working tree — refuse deploy. Commit/stash first." >&2
  exit 1
fi

log "Fetching tags and checking out ${TAG}"
git fetch --tags --force
git checkout "tags/${TAG}"

log "Install + build"
npm_config_production=false pnpm install --frozen-lockfile
pnpm build

mkdir -p "${ROOT}/logs" "${ROOT}/data"
chmod 700 "${ROOT}/data" 2>/dev/null || true

log "PM2 graceful reload"
if pm2 describe a1agent-worker >/dev/null 2>&1; then
  pm2 reload "${ECOSYSTEM}" --update-env
else
  pm2 start "${ECOSYSTEM}" --env production
fi
pm2 save || true

log "Health poll ${HEALTH_URL} (30s window)"
OK=0
for _ in $(seq 1 10); do
  if health_ok; then
    OK=1
    break
  fi
  sleep 3
done

if [[ "${OK}" -eq 1 ]]; then
  log "Deploy SUCCESS ${TAG}"
  alert_telegram "A1Agent deploy OK — ${TAG} healthy on 127.0.0.1:3099"
  exit 0
fi

log "Health check FAILED after 30s — starting rollback"
rollback
exit 1
