/**
 * Sprint 4 documented backup entry — production uses compiled CLI:
 *   node apps/bot-worker/dist/ops/backup-firestore-cli.js
 *
 * Crontab (02:00 Asia/Ho_Chi_Minh):
 *   0 2 * * * cd "$HOME/a1agent" && /usr/bin/node apps/bot-worker/dist/ops/backup-firestore-cli.js >> logs/backup.log 2>&1
 *
 * Implementation: apps/bot-worker/src/ops/backup-firestore.ts (+ backup-firestore-cli.ts)
 */
export {};
