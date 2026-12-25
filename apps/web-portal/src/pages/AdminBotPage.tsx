import {
  suggestExcelShortName,
  type AllowedCommandSender,
  type AllowedUser,
  type AuditLog,
  type BotCommandName,
  type BotCommandRequest,
  type BotRuntimeSettings,
  type BroadcastJob,
  type MonitoredGroup,
  type QuickReplyTemplate,
  type SystemStatus,
  type UserRole,
  type ZaloContactsCatalog,
  type ZaloGroupsCatalog,
} from '@a1agent/shared';
import { useCallback, useEffect, useState } from 'react';

import { SettingsBroadcastTab } from '../components/settings/SettingsBroadcastTab.js';
import { SettingsGroupsTab } from '../components/settings/SettingsGroupsTab.js';
import { SettingsSendersTab } from '../components/settings/SettingsSendersTab.js';
import { SettingsSystemTab } from '../components/settings/SettingsSystemTab.js';
import { SettingsUsersTab } from '../components/settings/SettingsUsersTab.js';
import { useCooldown } from '../components/settings/useCooldown.js';
import { TemplateManager } from '../components/TemplateManager.js';
import { todayIsoInHcm } from '../lib/dates.js';
import { type PortalUser } from '../services/authService.js';
import { createBroadcastJob, subscribeBroadcastJobs } from '../services/cr04Service.js';
import {
  listAllowedCommandSenders,
  listAllowedUsers,
  listAuditLogsByDate,
  PORTAL_COMMAND_COOLDOWN_SEC,
  removeAllowedCommandSender,
  removeAllowedUser,
  saveAllowedCommandSender,
  saveAllowedUser,
  saveBotRuntimeSettings,
  subscribeBotCommands,
  subscribeBotRuntimeSettings,
  subscribeZaloContactsCatalog,
  subscribeZaloGroupsCatalog,
  triggerBotCommand,
} from '../services/settingsService.js';
import {
  listMonitoredGroups,
  subscribeSystemStatus,
  upsertMonitoredGroup,
} from '../services/shipmentService.js';

export type SettingsTabKey = 'groups' | 'users' | 'senders' | 'templates' | 'system' | 'broadcast';

interface AdminBotPageProps {
  user: PortalUser;
  onBack: () => void;
  initialTab?: SettingsTabKey;
}

const TABS: Array<{ key: SettingsTabKey; label: string }> = [
  { key: 'groups', label: '1. Nhóm Zalo & Lịch báo cáo' },
  { key: 'users', label: '2. Nhân sự Web Portal' },
  { key: 'senders', label: '3. Người gõ lệnh Zalo' },
  { key: 'templates', label: '4. Mẫu tin báo hàng' },
  { key: 'system', label: '5. Hệ thống & An toàn dữ liệu' },
  { key: 'broadcast', label: '6. Thông báo đối tác' },
];

const DEFAULT_SETTINGS: BotRuntimeSettings = {
  defaultReportGroupId: null,
  defaultReportGroupName: null,
  autoReportEnabled: true,
  reportSchedules: ['18:00', '22:00'],
};

export default function AdminBotPage({ user, onBack, initialTab = 'groups' }: AdminBotPageProps) {
  const [activeTab, setActiveTab] = useState<SettingsTabKey>(initialTab);
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [groupsCatalog, setGroupsCatalog] = useState<ZaloGroupsCatalog | null>(null);
  const [contactsCatalog, setContactsCatalog] = useState<ZaloContactsCatalog | null>(null);
  const [settings, setSettings] = useState<BotRuntimeSettings>(DEFAULT_SETTINGS);
  const [commands, setCommands] = useState<BotCommandRequest>({});
  const [monitoredGroups, setMonitoredGroups] = useState<MonitoredGroup[]>([]);
  const [allowedUsers, setAllowedUsers] = useState<AllowedUser[]>([]);
  const [allowedSenders, setAllowedSenders] = useState<AllowedCommandSender[]>([]);
  const [broadcastJobs, setBroadcastJobs] = useState<BroadcastJob[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [auditDate, setAuditDate] = useState(todayIsoInHcm());
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);

  const { remainingFor, startCooldown } = useCooldown();

  useEffect(() => {
    const unsubs = [
      subscribeSystemStatus(setStatus, setError),
      subscribeZaloGroupsCatalog(setGroupsCatalog, setError),
      subscribeZaloContactsCatalog(setContactsCatalog, setError),
      subscribeBotRuntimeSettings(setSettings, setError),
      subscribeBotCommands(setCommands, setError),
      subscribeBroadcastJobs(setBroadcastJobs, setError),
    ];
    return () => {
      for (const u of unsubs) u();
    };
  }, []);

  const refreshLists = useCallback(async () => {
    try {
      const [g, u, s] = await Promise.all([
        listMonitoredGroups(),
        listAllowedUsers(),
        listAllowedCommandSenders(),
      ]);
      setMonitoredGroups(g);
      setAllowedUsers(u);
      setAllowedSenders(s);
    } catch (err) {
      console.error('[settings-load]', err);
      setError('Không tải được đầy đủ dữ liệu cài đặt.');
    }
  }, []);

  useEffect(() => {
    void refreshLists();
  }, [refreshLists]);

  const loadAudit = useCallback(async (dateIso: string) => {
    setAuditLoading(true);
    try {
      const items = await listAuditLogsByDate(dateIso);
      setAuditLogs(items);
    } catch (err) {
      console.error('[audit-logs]', err);
    } finally {
      setAuditLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'system') {
      void loadAudit(auditDate);
    }
  }, [activeTab, auditDate, loadAudit]);

  const dispatchCommand = async (cmd: BotCommandName) => {
    setError(null);
    startCooldown(cmd, PORTAL_COMMAND_COOLDOWN_SEC[cmd]);
    try {
      await triggerBotCommand(cmd, user.email);
    } catch (err) {
      console.error('[trigger-cmd]', cmd, err);
      setError('Không gửi được yêu cầu tới bot. Vui lòng thử lại.');
    }
  };

  const handleToggleGroup = async (
    group: { groupId: string; name: string },
    enabled: boolean,
    shortName: string,
  ) => {
    const existing = monitoredGroups.find((x) => x.groupId === group.groupId);
    const next: MonitoredGroup = existing
      ? {
          ...existing,
          groupName: group.name,
          active: enabled,
          enabled,
          excelSheetName: existing.excelSheetName || suggestExcelShortName(shortName || group.name),
        }
      : {
          groupId: group.groupId,
          groupName: group.name,
          active: enabled,
          enabled,
          timezone: 'Asia/Ho_Chi_Minh',
          dailyReportEnabled: true,
          excelSheetName: suggestExcelShortName(shortName || group.name),
          cutoffTime: '18:00',
          reportRecipientGroupId: '',
        };
    await upsertMonitoredGroup(next, user.email);
    setMonitoredGroups((prev) => {
      const exists = prev.some((x) => x.groupId === next.groupId);
      return exists ? prev.map((x) => (x.groupId === next.groupId ? next : x)) : [...prev, next];
    });
  };

  const handleSaveGroupShortName = async (group: MonitoredGroup, shortName: string) => {
    const next: MonitoredGroup = { ...group, excelSheetName: shortName };
    await upsertMonitoredGroup(next, user.email);
    setMonitoredGroups((prev) => prev.map((x) => (x.groupId === next.groupId ? next : x)));
  };

  const handleSaveGroupMeta = async (
    group: MonitoredGroup,
    patch: { tags: string[]; operationalNote: string; assignedStaffEmails: string[] },
  ) => {
    const next: MonitoredGroup = {
      ...group,
      tags: patch.tags,
      operationalNote: patch.operationalNote,
      assignedStaffEmails: patch.assignedStaffEmails,
    };
    await upsertMonitoredGroup(next, user.email);
    setMonitoredGroups((prev) => prev.map((x) => (x.groupId === next.groupId ? next : x)));
  };

  const handleSaveSystemSettings = async (patch: {
    dailySendLimit: number;
    defaultDormantHours: number;
    quickReplyTemplates: QuickReplyTemplate[];
  }) => {
    const saved = await saveBotRuntimeSettings(
      {
        defaultReportGroupId: settings.defaultReportGroupId,
        defaultReportGroupName: settings.defaultReportGroupName,
        autoReportEnabled: settings.autoReportEnabled,
        reportSchedules: settings.reportSchedules,
        dailySendLimit: patch.dailySendLimit,
        defaultDormantHours: patch.defaultDormantHours,
        quickReplyTemplates: patch.quickReplyTemplates,
      },
      user.email,
    );
    setSettings(saved);
  };

  const handleSaveUser = async (input: { email: string; role: UserRole; displayName: string }) => {
    const saved = await saveAllowedUser(input, user.email);
    setAllowedUsers((prev) => {
      const exists = prev.some((x) => x.email === saved.email);
      const next = exists
        ? prev.map((x) => (x.email === saved.email ? saved : x))
        : [...prev, saved];
      return next.sort((a, b) => a.email.localeCompare(b.email));
    });
  };

  const handleDeleteUser = async (email: string) => {
    await removeAllowedUser(email, user.email);
    setAllowedUsers((prev) => prev.filter((x) => x.email !== email));
  };

  const handleEnableSender = async (sender: {
    senderId: string;
    displayName: string;
    avatarUrl?: string | null;
  }) => {
    const saved = await saveAllowedCommandSender(sender, user.email);
    setAllowedSenders((prev) => {
      const exists = prev.some((x) => x.senderId === saved.senderId);
      return exists
        ? prev.map((x) => (x.senderId === saved.senderId ? saved : x))
        : [...prev, saved];
    });
  };

  const handleDisableSender = async (senderId: string) => {
    await removeAllowedCommandSender(senderId, user.email);
    setAllowedSenders((prev) => prev.filter((x) => x.senderId !== senderId));
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Trung tâm Cài đặt</h1>
          <p className="text-sm text-slate-600">
            Quản lý nhóm Zalo, lịch gửi bảng kê, nhân sự, mẫu tin và sao lưu dữ liệu (chỉ Quản trị
            viên)
          </p>
        </div>
        <button
          type="button"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          onClick={onBack}
        >
          ← Về bảng kê
        </button>
      </header>

      {error ? (
        <p className="rounded-lg bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-800">
          {error}
        </p>
      ) : null}

      <nav aria-label="Mục cài đặt" className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={activeTab === t.key}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === t.key
                ? 'bg-slate-900 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
            onClick={() => setActiveTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {activeTab === 'groups' ? (
        <SettingsGroupsTab
          botStatus={status}
          catalog={groupsCatalog}
          monitoredGroups={monitoredGroups}
          allowedUsers={allowedUsers}
          defaultDormantHours={settings.defaultDormantHours ?? 48}
          settings={settings}
          syncCommandSlot={commands.syncGroups}
          testReportCommandSlot={commands.sendTestReport}
          syncCooldownSec={remainingFor('syncGroups')}
          testReportCooldownSec={remainingFor('sendTestReport')}
          onSyncGroups={() => dispatchCommand('syncGroups')}
          onSendTestReport={() => dispatchCommand('sendTestReport')}
          onSaveSettings={async (input) => {
            const saved = await saveBotRuntimeSettings(
              {
                ...input,
                dailySendLimit: settings.dailySendLimit,
                defaultDormantHours: settings.defaultDormantHours,
                quickReplyTemplates: settings.quickReplyTemplates,
              },
              user.email,
            );
            setSettings(saved);
          }}
          onToggleGroup={handleToggleGroup}
          onSaveGroupShortName={handleSaveGroupShortName}
          onSaveGroupMeta={handleSaveGroupMeta}
          onOpenQrTab={() => setActiveTab('system')}
        />
      ) : null}

      {activeTab === 'users' ? (
        <SettingsUsersTab
          currentUserEmail={user.email}
          users={allowedUsers}
          onSaveUser={handleSaveUser}
          onDeleteUser={handleDeleteUser}
        />
      ) : null}

      {activeTab === 'senders' ? (
        <SettingsSendersTab
          catalog={contactsCatalog}
          groupsCatalog={groupsCatalog}
          monitoredGroups={monitoredGroups}
          allowedSenders={allowedSenders}
          syncCommandSlot={commands.syncContacts}
          syncCooldownSec={remainingFor('syncContacts')}
          onSyncContacts={() => dispatchCommand('syncContacts')}
          onEnableSender={handleEnableSender}
          onDisableSender={handleDisableSender}
        />
      ) : null}

      {activeTab === 'templates' ? (
        <TemplateManager actorEmail={user.email} canEdit={user.role === 'admin'} />
      ) : null}

      {activeTab === 'system' ? (
        <SettingsSystemTab
          status={status}
          settings={settings}
          backupCommandSlot={commands.runBackupNow}
          telegramCommandSlot={commands.sendTestTelegram}
          backupCooldownSec={remainingFor('runBackupNow')}
          telegramCooldownSec={remainingFor('sendTestTelegram')}
          auditDate={auditDate}
          auditLogs={auditLogs}
          auditLoading={auditLoading}
          onChangeAuditDate={(d) => setAuditDate(d)}
          onReloadAuditLogs={() => void loadAudit(auditDate)}
          onRunBackupNow={() => dispatchCommand('runBackupNow')}
          onSendTestTelegram={() => dispatchCommand('sendTestTelegram')}
          onSaveSystemSettings={handleSaveSystemSettings}
        />
      ) : null}

      {activeTab === 'broadcast' ? (
        <SettingsBroadcastTab
          monitoredGroups={monitoredGroups}
          settings={settings}
          botStatus={status}
          jobs={broadcastJobs}
          onCreateBroadcast={async (input) => {
            await createBroadcastJob(input, user.email);
          }}
        />
      ) : null}
    </div>
  );
}
