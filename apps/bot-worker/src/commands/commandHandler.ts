import {
  compareShipmentsByFlightDateThenSentDesc,
  toFlightDateInVn,
  type MonitoredGroup,
} from '@a1agent/shared';
import { exportConsolidatedWorkbook, exportGroupWorkbook } from '@a1agent/shared/excel';
import { createLogger } from '../ops/logger.js';
import { type IShipmentRepository, type ShipmentDoc } from '../db/types.js';
import { type MonitoredGroupsCache } from '../db/monitored-groups-cache.js';
import { type AllowedCommandSendersCache } from '../db/allowed-command-senders-cache.js';
import { type IMessagingGateway } from '../zalo/types.js';
import { type SendEnqueueOptions, type SendQueue } from '../zalo/send-queue.js';
import { isCommandLike, parseCommand, type ParsedCommand } from './commandParser.js';

const log = createLogger('command-handler');

interface BotStatusSnapshot {
  uptimeSec: number;
  messagesProcessed: number;
  gatewayStatus: string;
  geminiCallsToday: number;
}

interface CommandHandlerDeps {
  repo: IShipmentRepository;
  groups: MonitoredGroupsCache;
  senders: AllowedCommandSendersCache;
  gateway: IMessagingGateway;
  sendQueue: SendQueue;
  getStatus: () => BotStatusSnapshot;
  /** Optional internal report recipient when group has no reportRecipientGroupId. */
  defaultReportGroupId?: string | undefined;
  /** CR-03: dynamic lookup for default report group ID from Firestore bot_settings. */
  getDefaultReportGroupId?: () => string | undefined;
}

function isoToVi(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m?.[1] || !m[2] || !m[3]) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function summarize(docs: ShipmentDoc[]): {
  awb: number;
  pieces: number;
  kg: number;
  fee: number;
  warn: number;
} {
  let awb = 0;
  let pieces = 0;
  let kg = 0;
  let fee = 0;
  let warn = 0;
  for (const d of docs) {
    if (d.status === 'CANCELLED') continue;
    awb += 1;
    pieces += d.pieces;
    kg += d.weightKg;
    fee += d.securityFeeVnd;
    if (d.status === 'NEEDS_CHECK' || d.status === 'UPDATED') warn += 1;
  }
  return { awb, pieces, kg, fee, warn };
}

function matchGroup(groups: MonitoredGroup[], hint: string | undefined): MonitoredGroup[] {
  if (!hint) return groups;
  const h = hint.toLowerCase();
  const hit = groups.filter(
    (g) =>
      g.groupName.toLowerCase().includes(h) ||
      g.excelSheetName.toLowerCase().includes(h) ||
      g.groupId.toLowerCase() === h,
  );
  return hit.length > 0 ? hit : groups;
}

function recipientFor(group: MonitoredGroup, fallback?: string): string {
  return group.reportRecipientGroupId || fallback || group.groupId;
}

export class CommandHandler {
  constructor(private readonly deps: CommandHandlerDeps) {}

  async handleInbound(params: {
    senderId: string;
    text: string;
    replyGroupId: string;
    now?: Date;
  }): Promise<boolean> {
    if (!isCommandLike(params.text)) {
      return false;
    }
    if (!this.deps.senders.isAllowed(params.senderId)) {
      log.warn({ senderId: params.senderId }, 'command_rejected_not_whitelisted');
      await this.enqueueText(
        params.replyGroupId,
        'Bạn chưa được cấp quyền chạy lệnh xuất bảng kê. Vui lòng liên hệ quản trị viên A1 Logistics Platform.',
      );
      return true;
    }
    const cmd = parseCommand(params.text, params.now ?? new Date());
    await this.execute(cmd, params.replyGroupId);
    return true;
  }

  async execute(cmd: ParsedCommand, replyGroupId: string): Promise<void> {
    if (cmd.kind === 'unknown') {
      await this.enqueueText(
        replyGroupId,
        'Không nhận diện được lệnh. Thử: "xuất hôm nay", "#tongket", "#kiemtra [AWB]", "#xuatbanle [Khách]", "#danhsachnhom", "#trangthai".',
      );
      return;
    }
    if (cmd.kind === 'bot_status') {
      const s = this.deps.getStatus();
      await this.enqueueText(
        replyGroupId,
        `[LSS LOGISTICS] Trạng thái bot: ${s.gatewayStatus} | Uptime ${s.uptimeSec}s | Tin đã xử lý: ${s.messagesProcessed} | Lượt AI hôm nay: ${s.geminiCallsToday}`,
      );
      return;
    }
    if (cmd.kind === 'list_groups') {
      const groups = this.deps.groups.listActive();
      if (groups.length === 0) {
        await this.enqueueText(replyGroupId, 'Hiện chưa có nhóm Zalo nào đang được theo dõi.');
        return;
      }
      const lines = groups.map((g) => `• ${g.groupName} (${g.groupId})`);
      await this.enqueueText(
        replyGroupId,
        `[LSS LOGISTICS] Nhóm đang theo dõi (${groups.length}):\n${lines.join('\n')}`,
      );
      return;
    }
    if (cmd.kind === 'lookup_awb') {
      const q = cmd.awbQuery.replace(/\s+/g, '');
      const today = toFlightDateInVn(new Date());
      const fromIso = (() => {
        const [y, m, d] = today.split('-').map((x) => Number.parseInt(x, 10));
        const dt = new Date(Date.UTC(y!, (m ?? 1) - 1, d ?? 1));
        dt.setUTCDate(dt.getUTCDate() - 30);
        return dt.toISOString().slice(0, 10);
      })();
      const docs = await this.deps.repo.listByFlightDateRange({
        fromIso,
        toIso: today,
        limit: 500,
      });
      const hit = docs.filter(
        (d) => d.awbNumber.includes(q) || d.awbNumber.replace(/-/g, '').includes(q),
      );
      if (hit.length === 0) {
        await this.enqueueText(replyGroupId, `Không tìm thấy vận đơn khớp «${cmd.awbQuery}».`);
        return;
      }
      const lines = hit.slice(0, 5).map((d) => {
        const fee = d.securityFeeVnd.toLocaleString('vi-VN');
        return `• ${d.awbNumber} | ${d.flightDate} | ${d.pieces} kiện / ${d.weightKg}kg | ${d.status} | phí ${fee}đ`;
      });
      await this.enqueueText(
        replyGroupId,
        `[LSS LOGISTICS] Kết quả #kiemtra (${hit.length}):\n${lines.join('\n')}`,
      );
      return;
    }
    if (cmd.kind === 'summary_day') {
      const groups = this.deps.groups.listActive();
      const lines: string[] = [];
      let totalPieces = 0;
      let totalKg = 0;
      for (const g of groups) {
        const docs = await this.deps.repo.listByFlightDateRange({
          fromIso: cmd.dateIso,
          toIso: cmd.dateIso,
          groupId: g.groupId,
          limit: 500,
        });
        const sum = summarize(docs);
        totalPieces += sum.pieces;
        totalKg += sum.kg;
        lines.push(`• ${g.groupName}: ${sum.awb} AWB / ${sum.pieces} kiện / ${sum.kg} kg`);
      }
      await this.enqueueText(
        replyGroupId,
        `[LSS LOGISTICS] #tongket ${isoToVi(cmd.dateIso)}: ${totalPieces} kiện | ${totalKg.toLocaleString('vi-VN')} kg\n${lines.join('\n') || '• Không có phát sinh.'}`,
      );
      return;
    }

    const groups = matchGroup(this.deps.groups.listActive(), cmd.groupHint);
    if (cmd.kind === 'export_day') {
      await this.exportPeriod({
        fromIso: cmd.dateIso,
        toIso: cmd.dateIso,
        label: isoToVi(cmd.dateIso),
        groups,
        replyGroupId,
      });
      return;
    }
    await this.exportPeriod({
      fromIso: cmd.fromIso,
      toIso: cmd.toIso,
      label: `${cmd.label} (${isoToVi(cmd.fromIso)} → ${isoToVi(cmd.toIso)})`,
      groups,
      replyGroupId,
    });
  }

  private resolveDefaultReportGroupId(): string | undefined {
    return this.deps.getDefaultReportGroupId?.() ?? this.deps.defaultReportGroupId;
  }

  async runDailyCron(now: Date = new Date()): Promise<void> {
    const dateIso = toFlightDateInVn(now);
    const groups = this.deps.groups.listActive().filter((g) => g.dailyReportEnabled);
    const replyFallback = this.resolveDefaultReportGroupId();
    await this.exportPeriod({
      fromIso: dateIso,
      toIso: dateIso,
      label: isoToVi(dateIso),
      groups,
      replyGroupId: replyFallback ?? groups[0]?.groupId ?? '',
      perGroupRecipient: true,
      priority: 'scheduled_report',
    });
  }

  /** CR-03: send today's report into the chosen default report group via SendQueue. */
  async sendTestReport(targetGroupId: string, now: Date = new Date()): Promise<void> {
    const dateIso = toFlightDateInVn(now);
    const groups = this.deps.groups.listActive();
    await this.exportPeriod({
      fromIso: dateIso,
      toIso: dateIso,
      label: isoToVi(dateIso),
      groups,
      replyGroupId: targetGroupId,
      perGroupRecipient: false,
    });
  }

  private async exportPeriod(params: {
    fromIso: string;
    toIso: string;
    label: string;
    groups: MonitoredGroup[];
    replyGroupId: string;
    perGroupRecipient?: boolean;
    priority?: SendEnqueueOptions['priority'];
  }): Promise<void> {
    const sendOpts: SendEnqueueOptions = params.priority ? { priority: params.priority } : {};
    if (params.groups.length === 0) {
      await this.enqueueText(
        params.replyGroupId,
        'Không có nhóm Zalo nào đang được theo dõi.',
        sendOpts,
      );
      return;
    }

    const consolidatedGroups: Array<{
      groupId: string;
      groupName: string;
      shipments: ShipmentDoc[];
    }> = [];
    const lines: string[] = [];

    for (const g of params.groups) {
      const rawDocs = await this.deps.repo.listByFlightDateRange({
        fromIso: params.fromIso,
        toIso: params.toIso,
        groupId: g.groupId,
        limit: 500,
      });
      const docs = [...rawDocs].sort(compareShipmentsByFlightDateThenSentDesc);
      if (docs.length === 0) {
        lines.push(`• ${g.groupName}: không phát sinh vận đơn.`);
        continue;
      }
      consolidatedGroups.push({ groupId: g.groupId, groupName: g.groupName, shipments: docs });
      const sum = summarize(docs);
      const warnPart = sum.warn > 0 ? ` (Có ${sum.warn} dòng tô vàng cần kiểm tra)` : '';
      const msg = `[LSS LOGISTICS] Bảng kê ngày ${params.label} - Group ${g.groupName}: ${sum.awb} vận đơn | ${sum.pieces} kiện | ${sum.kg.toLocaleString('vi-VN')} kg | Phí an ninh: ${sum.fee.toLocaleString('vi-VN')}đ${warnPart}.`;
      lines.push(`• ${g.groupName}: ${sum.awb} AWB / ${sum.pieces} kiện / ${sum.kg} kg`);

      const exported = await exportGroupWorkbook(docs, {
        groupName: g.groupName,
        dateLabel: params.label,
        filenameDateIso: params.toIso,
        sheetName: g.excelSheetName || undefined,
      });
      const target = params.perGroupRecipient
        ? recipientFor(g, this.resolveDefaultReportGroupId())
        : params.replyGroupId;
      await this.enqueueText(target, msg, sendOpts);
      await this.enqueueFile(target, exported.filename, Buffer.from(exported.buffer), sendOpts);
    }

    if (consolidatedGroups.length > 1 && !params.perGroupRecipient) {
      const multi = await exportConsolidatedWorkbook({
        dateLabel: params.label,
        filenameDateIso: params.toIso,
        groups: consolidatedGroups,
      });
      await this.enqueueFile(
        params.replyGroupId,
        multi.filename,
        Buffer.from(multi.buffer),
        sendOpts,
      );
    }

    if (params.perGroupRecipient && params.replyGroupId) {
      const overview =
        lines.length > 0
          ? `[LSS LOGISTICS] Tổng kết bảng kê ${params.label}:\n${lines.join('\n')}`
          : `[LSS LOGISTICS] Tổng kết bảng kê ${params.label}: không có phát sinh.`;
      await this.enqueueText(params.replyGroupId, overview, sendOpts);
    }

    if (consolidatedGroups.length === 0 && !params.perGroupRecipient) {
      await this.enqueueText(
        params.replyGroupId,
        `Không có vận đơn trong khoảng ${params.label}.`,
        sendOpts,
      );
    }
  }

  private async enqueueText(
    groupId: string,
    text: string,
    options: SendEnqueueOptions = {},
  ): Promise<void> {
    if (!groupId) return;
    await this.deps.sendQueue.enqueue(() => this.deps.gateway.sendMessage(groupId, text), options);
  }

  private async enqueueFile(
    groupId: string,
    filename: string,
    data: Buffer,
    options: SendEnqueueOptions = {},
  ): Promise<void> {
    if (!groupId) return;
    const sendFile = this.deps.gateway.sendFile;
    if (!sendFile) {
      log.warn({ groupId, filename }, 'gateway_sendFile_unavailable_text_fallback');
      await this.enqueueText(
        groupId,
        `File Excel sẵn sàng: ${filename} (${data.byteLength} bytes).`,
        options,
      );
      return;
    }
    await this.deps.sendQueue.enqueue(
      () => sendFile.call(this.deps.gateway, groupId, filename, data),
      options,
    );
  }
}
