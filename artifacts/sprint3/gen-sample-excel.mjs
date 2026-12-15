import { writeFileSync } from 'node:fs';
import { exportGroupWorkbook } from '../../packages/shared/dist/excel/excelExporter.js';

const rows = [
  {
    groupId: 'g1',
    flightDate: '2026-12-11',
    billName: 'Netpost',
    route: 'HAN-DAD',
    flightNumber: '9G905',
    flightTime: '05:45',
    awbNumber: '809-20125081',
    cargoType: 'HTT',
    pieces: 9,
    weightKg: 106,
    securityFeeVnd: 200000,
    status: 'OK',
    checkReasons: [],
    parserSource: 'regex',
    rawText: 'Báo hàng ngày 11/12/2026 — Netpost',
    sourceMessageId: 'm1',
    revisionHistory: [],
  },
  {
    groupId: 'g1',
    flightDate: '2026-12-11',
    billName: 'Netpost',
    route: 'SGN-HAN',
    flightNumber: 'VN218',
    flightTime: '07:10',
    awbNumber: '809-20125082',
    cargoType: 'VUL',
    pieces: 2,
    weightKg: 10.5,
    securityFeeVnd: 200000,
    status: 'NEEDS_CHECK',
    checkReasons: ['Đọc từ ảnh — cần đối chiếu'],
    parserSource: 'gemini_vision',
    rawText: 'Ảnh mờ',
    attachmentUrl: 'https://drive.google.com/file/d/demo',
    sourceMessageId: 'm2',
    revisionHistory: [],
  },
  {
    groupId: 'g1',
    flightDate: '2026-12-11',
    billName: 'Netpost',
    route: 'HAN-DAD',
    flightNumber: '9G905',
    flightTime: '05:45',
    awbNumber: '809-20125083',
    cargoType: 'HTT',
    pieces: 5,
    weightKg: 50,
    securityFeeVnd: 0,
    status: 'CANCELLED',
    checkReasons: ['Hủy đơn'],
    parserSource: 'regex',
    rawText: 'hủy bill 5083',
    sourceMessageId: 'm3',
    revisionHistory: [],
  },
];

const result = await exportGroupWorkbook(rows, {
  groupName: 'Netpost',
  dateLabel: '11/12/2026',
  filenameDateIso: '2026-12-11',
});
writeFileSync(
  new URL('./LSS_Netpost_11-12-2026.xlsx', import.meta.url),
  Buffer.from(result.buffer),
);
console.log('Wrote', result.filename, result.buffer.byteLength, 'bytes');
