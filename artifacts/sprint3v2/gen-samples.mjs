import { writeFileSync } from 'node:fs';
import {
  exportConsolidatedWorkbook,
  exportGroupWorkbook,
} from '../../packages/shared/dist/excel/excelExporter.js';

const base = {
  flightDate: '2026-12-11',
  billName: 'Netpost',
  route: 'HAN-DAD',
  flightNumber: '9G905',
  flightTime: '05:45',
  cargoType: 'HTT',
  pieces: 9,
  weightKg: 106,
  securityFeeVnd: 200000,
  checkReasons: [],
  parserSource: 'regex',
  revisionHistory: [],
};

const netpost = [
  {
    ...base,
    groupId: 'g1',
    awbNumber: '809-20125081',
    status: 'OK',
    rawText: 'Báo hàng ngày 11/12/2026',
    sourceMessageId: 'm1',
    attachmentUrl: 'https://drive.google.com/file/d/demo-ok',
  },
  {
    ...base,
    groupId: 'g1',
    awbNumber: '809-20125082',
    status: 'NEEDS_CHECK',
    pieces: 2,
    weightKg: 10.5,
    checkReasons: ['Đọc từ ảnh — cần đối chiếu'],
    rawText: 'Ảnh mờ',
    sourceMessageId: 'm2',
    attachmentUrl: 'https://drive.google.com/file/d/demo-nc',
  },
  {
    ...base,
    groupId: 'g1',
    awbNumber: '809-20125083',
    status: 'UPDATED',
    pieces: 3,
    weightKg: 20,
    securityFeeVnd: 0,
    checkReasons: ['Tin nhắn đã sửa'],
    rawText: 'Sửa kiện',
    sourceMessageId: 'm3',
  },
  {
    ...base,
    groupId: 'g1',
    awbNumber: '809-20125084',
    status: 'CANCELLED',
    pieces: 5,
    weightKg: 50,
    securityFeeVnd: 0,
    checkReasons: ['Hủy theo yêu cầu'],
    rawText: 'hủy bill',
    sourceMessageId: 'm4',
  },
];

const kho = [
  {
    ...base,
    groupId: 'g2',
    billName: 'Kho Noi Bai',
    awbNumber: '738-44551122',
    status: 'OK',
    pieces: 12,
    weightKg: 180,
    rawText: 'kho',
    sourceMessageId: 'k1',
  },
];

const split = await exportGroupWorkbook(netpost, {
  groupName: 'Netpost',
  dateLabel: '11/12/2026',
  filenameDateIso: '2026-12-11',
});
writeFileSync(new URL('./LSS_Netpost_11-12-2026.xlsx', import.meta.url), Buffer.from(split.buffer));
console.log('split', split.filename, split.buffer.byteLength);

const consolidated = await exportConsolidatedWorkbook({
  dateLabel: '11/12/2026',
  filenameDateIso: '2026-12-11',
  groups: [
    { groupId: 'g1', groupName: 'Netpost', shipments: netpost },
    { groupId: 'g2', groupName: 'Kho Noi Bai', shipments: kho },
  ],
});
writeFileSync(
  new URL('./LSS_TONG_HOP_11-12-2026.xlsx', import.meta.url),
  Buffer.from(consolidated.buffer),
);
console.log('consolidated', consolidated.filename, consolidated.buffer.byteLength);
console.log('sheets', consolidated.workbook.worksheets.map((w) => w.name).join(','));
