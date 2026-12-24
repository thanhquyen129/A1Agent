import { type ShipmentRecord } from '@a1agent/shared';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RawMessageModal } from './RawMessageModal.js';
import { ShipmentsTable } from './ShipmentsTable.js';
import { SettingsGroupsTab } from './settings/SettingsGroupsTab.js';

function makeRow(partial: Partial<ShipmentRecord>): ShipmentRecord {
  return {
    id: 'row-1',
    groupId: 'g-test-ai',
    flightDate: '2026-12-24',
    billName: 'Netpost',
    route: 'HAN-DAD',
    flightNumber: '9G905',
    flightTime: '05:45',
    awbNumber: '809-20125851',
    cargoType: 'HTT',
    pieces: 15,
    weightKg: 135,
    securityFeeVnd: 0,
    status: 'OK',
    checkReasons: [],
    parserSource: 'regex',
    rawText: 'raw message',
    sourceMessageId: 'msg-1',
    revisionHistory: [],
    ...partial,
  };
}

describe('ShipmentsTable non-tech Vietnamese display', () => {
  afterEach(() => {
    cleanup();
  });

  it('hides raw Gemini JSON errors, translates & deduplicates UPPER_SNAKE_CASE reasons, and normalizes NEEDS_CHECK-* AWB', () => {
    const rows: ShipmentRecord[] = [
      makeRow({
        id: 'r-err',
        awbNumber: 'NEEDS_CHECK-8633979435124',
        billName: '',
        pieces: 0,
        weightKg: 0,
        status: 'NEEDS_CHECK',
        checkReasons: [
          '{"error":{"code":404,"message":"This model models/gemini-2.5-flash is no longer available","status":"NOT_FOUND"}}',
        ],
      }),
      makeRow({
        id: 'r-dup',
        awbNumber: '809-20125851',
        status: 'UPDATED',
        checkReasons: [
          'IMPLICIT_OVERWRITE_NEW_MESSAGE',
          'IMPLICIT_OVERWRITE_NEW_MESSAGE',
          'UNKNOWN_INTERNAL_FLAG',
        ],
      }),
    ];

    render(
      <ShipmentsTable
        rows={rows}
        groupNameFor={() => 'Test AI'}
        onEdit={vi.fn()}
        onViewRaw={vi.fn()}
        onConfirmOk={vi.fn()}
      />,
    );

    expect(screen.getByText('Chưa nhận diện được AWB')).toBeTruthy();
    expect(screen.getByText('Mã tạm #435124')).toBeTruthy();
    expect(screen.queryByText(/NEEDS_CHECK-8633979435124/)).toBeNull();

    expect(
      screen.getByText('AI chưa tự đọc được tin này — bấm Xem tin gốc để đối chiếu'),
    ).toBeTruthy();
    expect(screen.queryByText(/gemini-2\.5-flash/)).toBeNull();
    expect(screen.queryByText(/NOT_FOUND/)).toBeNull();

    expect(
      screen.getByText('Đã cập nhật theo tin nhắn mới · Cần đối chiếu lại với tin nhắn gốc'),
    ).toBeTruthy();
    expect(screen.queryByText(/IMPLICIT_OVERWRITE_NEW_MESSAGE/)).toBeNull();
    expect(screen.queryByText(/UNKNOWN_INTERNAL_FLAG/)).toBeNull();
  });

  it('displays same-day & cross-day sent time under Ngày bay and full timestamps in RawMessageModal', () => {
    const sameDay = makeRow({
      id: 'r-same',
      flightDate: '2026-12-24',
      sourceMessageSentAt: '2026-12-24T10:42:05.000Z',
      updatedAt: '2026-12-24T10:45:12.000Z',
    });
    const crossDay = makeRow({
      id: 'r-cross',
      awbNumber: '809-20125999',
      flightDate: '2026-12-24',
      createdAt: '2026-12-23T15:15:00.000Z',
    });

    render(
      <ShipmentsTable
        rows={[sameDay, crossDay]}
        groupNameFor={() => 'Test AI'}
        onEdit={vi.fn()}
        onViewRaw={vi.fn()}
      />,
    );
    expect(screen.getByText('Báo 17:42')).toBeTruthy();
    expect(screen.getByText('Báo 23/12 22:15')).toBeTruthy();

    cleanup();
    render(<RawMessageModal shipment={sameDay} onClose={vi.fn()} />);
    expect(screen.getByText('Thời gian gửi tin: 24/12/2026 17:42:05')).toBeTruthy();
    expect(screen.getByText('Cập nhật gần nhất: 24/12/2026 17:45:12')).toBeTruthy();
  });

  it('hides raw Firestore FAILED_PRECONDITION URL in SettingsGroupsTab error banner', () => {
    render(
      <SettingsGroupsTab
        botStatus={null}
        catalog={null}
        monitoredGroups={[]}
        settings={{
          defaultReportGroupId: 'g1',
          defaultReportGroupName: 'TEST',
          autoReportEnabled: true,
          reportSchedules: ['18:00'],
          updatedAt: null,
          updatedBy: null,
        }}
        testReportCommandSlot={{
          requestedAt: '2026-12-24T11:00:00Z',
          requestedBy: 'admin@lss.vn',
          lastHandledAt: '2026-12-24T11:00:01Z',
          lastResult: 'ERROR',
          lastError:
            '9 FAILED_PRECONDITION: The query requires an index. https://console.firebase.google.com/v1/r/project/lssagent/firestore/indexes?create_composite=abc',
        }}
        syncCooldownSec={0}
        testReportCooldownSec={0}
        onSyncGroups={vi.fn(async () => undefined)}
        onSendTestReport={vi.fn(async () => undefined)}
        onSaveSettings={vi.fn(async () => undefined)}
        onToggleGroup={vi.fn(async () => undefined)}
        onSaveGroupShortName={vi.fn(async () => undefined)}
        onOpenQrTab={vi.fn()}
      />,
    );
    expect(screen.getByText(/đang cập nhật chỉ mục/i)).toBeTruthy();
    expect(screen.queryByText(/console\.firebase\.google\.com/)).toBeNull();
    expect(screen.queryByText(/FAILED_PRECONDITION/)).toBeNull();
  });
});
