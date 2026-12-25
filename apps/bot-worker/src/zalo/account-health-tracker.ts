import { toFlightDateInVn, type BotHealth, type BotHealthState } from '@a1agent/shared';
import { createLogger } from '../ops/logger.js';
import { emitTelegramAlert } from '../ops/telegram-alert.js';

const log = createLogger('account-health');

const DEFAULT_DAILY_SEND_LIMIT = 150;
const NEAR_LIMIT_RATIO = 0.8;
const LAST_MSG_THROTTLE_MS = 5 * 60 * 1000;

export type OutboundPriority = 'scheduled_report' | 'normal';

export interface DailyQuotaGuard {
  canSend(opts?: { priority?: OutboundPriority }): { allowed: boolean; reason?: string };
  recordSuccess(): Promise<void>;
  recordFailure(): Promise<void>;
}

interface AccountHealthTrackerDeps {
  getDailySendLimit?: () => number;
  allowScheduledReportOverLimit?: () => boolean;
  onHealthChange?: (health: BotHealth) => Promise<void> | void;
  onUpdateGroupLastMessageAt?: (groupId: string, sentAtIso: string) => Promise<void> | void;
  lastMessageThrottleMs?: number;
  now?: () => Date;
  initialHealth?: Partial<BotHealth> | undefined;
}

/**
 * CR-04: Tracks Zalo account health, daily outbound anti-ban quota (resets 00:00 Asia/Ho_Chi_Minh),
 * throttled group `lastMessageAt` heartbeats (max 1 write / 5 min / group), and Telegram alerts.
 */
export class AccountHealthTracker implements DailyQuotaGuard {
  private quotaDateKey: string;
  private dailySentCount = 0;
  private sendSuccessToday = 0;
  private sendFailedToday = 0;
  private disconnectsToday = 0;
  private lastInboundAt: string | null = null;
  private lastOutboundAt: string | null = null;
  private connected = false;
  private nearLimitAlertedDate: string | null = null;
  private overLimitAlertedDate: string | null = null;
  private readonly lastGroupWriteMs = new Map<string, number>();

  constructor(private readonly deps: AccountHealthTrackerDeps = {}) {
    const today = this.todayKey();
    this.quotaDateKey = today;
    const init = deps.initialHealth;
    if (init && init.quotaDateKey === today) {
      this.dailySentCount = init.dailySentCount ?? 0;
      this.sendSuccessToday = init.sendSuccessToday ?? 0;
      this.sendFailedToday = init.sendFailedToday ?? 0;
      this.disconnectsToday = init.disconnectsToday ?? 0;
      this.lastInboundAt = init.lastInboundAt ?? null;
      this.lastOutboundAt = init.lastOutboundAt ?? null;
    }
  }

  private now(): Date {
    return (this.deps.now ?? (() => new Date()))();
  }

  private todayKey(): string {
    return toFlightDateInVn(this.now());
  }

  private limit(): number {
    const raw = this.deps.getDailySendLimit?.() ?? DEFAULT_DAILY_SEND_LIMIT;
    return Math.min(300, Math.max(20, Math.floor(raw)));
  }

  private rolloverIfNeeded(): void {
    const today = this.todayKey();
    if (today !== this.quotaDateKey) {
      this.quotaDateKey = today;
      this.dailySentCount = 0;
      this.sendSuccessToday = 0;
      this.sendFailedToday = 0;
      this.disconnectsToday = 0;
      this.nearLimitAlertedDate = null;
      this.overLimitAlertedDate = null;
      log.info({ quotaDateKey: today }, 'daily_outbound_quota_reset');
    }
  }

  private computeState(): BotHealthState {
    if (!this.connected) return 'DISCONNECTED';
    const max = this.limit();
    if (this.dailySentCount >= max) return 'OVER_LIMIT';
    if (this.dailySentCount >= Math.ceil(max * NEAR_LIMIT_RATIO)) return 'NEAR_LIMIT';
    return 'HEALTHY';
  }

  getHealth(): BotHealth {
    this.rolloverIfNeeded();
    return {
      state: this.computeState(),
      dailySentCount: this.dailySentCount,
      dailySendLimit: this.limit(),
      quotaDateKey: this.quotaDateKey,
      sendSuccessToday: this.sendSuccessToday,
      sendFailedToday: this.sendFailedToday,
      disconnectsToday: this.disconnectsToday,
      lastInboundAt: this.lastInboundAt,
      lastOutboundAt: this.lastOutboundAt,
    };
  }

  canSend(opts?: { priority?: OutboundPriority }): { allowed: boolean; reason?: string } {
    this.rolloverIfNeeded();
    const max = this.limit();
    if (this.dailySentCount < max) {
      return { allowed: true };
    }
    const allowScheduled = this.deps.allowScheduledReportOverLimit?.() ?? true;
    if (opts?.priority === 'scheduled_report' && allowScheduled) {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: 'ZALO_DAILY_QUOTA_EXCEEDED',
    };
  }

  async setConnected(connected: boolean): Promise<void> {
    this.rolloverIfNeeded();
    const wasConnected = this.connected;
    this.connected = connected;
    if (wasConnected && !connected) {
      this.disconnectsToday += 1;
    }
    await this.notifyHealth();
  }

  async recordDisconnect(): Promise<void> {
    this.rolloverIfNeeded();
    this.connected = false;
    this.disconnectsToday += 1;
    await this.notifyHealth();
  }

  async recordSuccess(): Promise<void> {
    this.rolloverIfNeeded();
    this.dailySentCount += 1;
    this.sendSuccessToday += 1;
    this.lastOutboundAt = this.now().toISOString();
    const health = this.getHealth();
    await this.notifyHealth();

    if (health.state === 'OVER_LIMIT' && this.overLimitAlertedDate !== this.quotaDateKey) {
      this.overLimitAlertedDate = this.quotaDateKey;
      await emitTelegramAlert(
        `A1Agent: Bot Zalo đã chạm giới hạn gửi an toàn hôm nay (${health.dailySentCount}/${health.dailySendLimit} tin). Tạm chặn Broadcast và Nhắn nhanh tới 00:00 ngày mai.`,
      );
    } else if (health.state === 'NEAR_LIMIT' && this.nearLimitAlertedDate !== this.quotaDateKey) {
      this.nearLimitAlertedDate = this.quotaDateKey;
      await emitTelegramAlert(
        `A1Agent: Bot Zalo sắp chạm giới hạn gửi ngày (${health.dailySentCount}/${health.dailySendLimit} tin).`,
      );
    }
  }

  async recordFailure(): Promise<void> {
    this.rolloverIfNeeded();
    this.sendFailedToday += 1;
    await this.notifyHealth();
  }

  async syncNow(): Promise<void> {
    this.rolloverIfNeeded();
    await this.notifyHealth();
  }

  async recordInbound(groupId: string, sentAtIso?: string): Promise<void> {
    this.rolloverIfNeeded();
    const nowDate = this.now();
    const ts = sentAtIso || nowDate.toISOString();
    this.lastInboundAt = ts;

    const throttleMs = this.deps.lastMessageThrottleMs ?? LAST_MSG_THROTTLE_MS;
    const nowMs = nowDate.getTime();
    const prevWriteMs = this.lastGroupWriteMs.get(groupId) ?? 0;
    if (this.deps.onUpdateGroupLastMessageAt && nowMs - prevWriteMs >= throttleMs) {
      this.lastGroupWriteMs.set(groupId, nowMs);
      try {
        await this.deps.onUpdateGroupLastMessageAt(groupId, ts);
      } catch (err) {
        log.warn({ err, groupId }, 'group_last_message_at_update_failed');
      }
    }
    await this.notifyHealth();
  }

  private async notifyHealth(): Promise<void> {
    try {
      await this.deps.onHealthChange?.(this.getHealth());
    } catch (err) {
      log.warn({ err }, 'health_sync_failed');
    }
  }
}
