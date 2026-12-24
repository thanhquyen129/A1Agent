import { type ShipmentRecord } from '@a1agent/shared';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ShipmentsTable } from './ShipmentsTable.js';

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
});
