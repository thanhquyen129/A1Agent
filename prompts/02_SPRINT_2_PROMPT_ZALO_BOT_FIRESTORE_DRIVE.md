# CURSOR DEV AI PROMPT — SPRINT 02: A1AGENT CORE ENGINE

(Synced from Google Drive `A1/A1Agent/Prompt/02_SPRINT_2_PROMPT_ZALO_BOT_FIRESTORE_DRIVE`)

See Drive document for full authoritative text. Local abbreviated copy replaced by this pointer + key deltas.

## Branch

`feat/sprint-2-zalo-firestore-drive`

## Tasks

- 2.1 Zalo `IMessagingGateway` + AES-256-GCM + QR sync + SendQueue + CB + monitored_groups cache
- 2.2 Google Drive Vault OAuth2
- 2.3 Firestore repository idempotency + edit/cancel transactions + rules/indexes
- 2.4 Sliding context window + pino metrics
- 2.5 Health `127.0.0.1:3099/health` + Telegram + graceful shutdown
- 2.6 Integration tests (>=85% pipeline/db/security)
- §6 CR-01 message_templates realtime sync + seed DEFAULT_LSS_TEMPLATES
- §6 CR-02 gemini quota fields on system_status/zalo_bot + 80% Telegram alert

## Audit Gate note

NEEDS_CHECK-* awb → Firestore docId = `${groupId}_${sourceMessageId}`
