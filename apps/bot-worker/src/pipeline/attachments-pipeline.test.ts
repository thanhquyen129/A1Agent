import { beforeAll, describe, expect, it, vi } from 'vitest';
import ExcelJS from 'exceljs';
import { loadEnv } from '../config/env.js';
import { createMockGeminiQueue } from '../test-utils/mock-gemini.js';
import { runParsePipeline } from './parse-pipeline.js';

vi.mock('mammoth', () => ({
  default: {
    convertToHtml: async () => ({
      value: '<p>Không có vận đơn chuẩn ở đây</p>',
    }),
  },
}));

beforeAll(() => {
  loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent', GEMINI_API_KEY: 'test' });
});

describe('pipeline attachment routes', () => {
  it('routes excel attachment through preprocessor', async () => {
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet('x');
    sheet.addRow(['AWB', 'Kiện', 'Kg', 'Ngày bay']);
    sheet.addRow(['809-2012 1111', '2', '20', '11/12/2026']);
    const buffer = Buffer.from(await wb.xlsx.writeBuffer());

    const result = await runParsePipeline(
      {
        groupId: 'g1',
        sourceMessageId: 'att_excel',
        rawText: 'file excel',
        attachmentKind: 'excel',
        attachmentBuffer: buffer,
      },
      {
        gemini: createMockGeminiQueue({
          mapExcelColumns: async () => ({
            billName: null,
            route: null,
            flightNumber: null,
            flightTime: null,
            flightDate: 'Ngày bay',
            awbNumber: 'AWB',
            cargoType: null,
            pieces: 'Kiện',
            weightKg: 'Kg',
            securityFeeVnd: null,
            notes: null,
          }),
        }),
      },
    );
    expect(result.parserSource).toBe('excel');
    expect(result.shipments).toHaveLength(1);
  });

  it('routes word attachment to gemini when regex misses', async () => {
    const result = await runParsePipeline(
      {
        groupId: 'g1',
        sourceMessageId: 'att_word',
        rawText: 'docx',
        attachmentKind: 'word',
        attachmentBuffer: Buffer.from('x'),
      },
      {
        gemini: createMockGeminiQueue({
          parseFreeText: async () => ({
            shipments: [
              {
                billName: 'Netpost',
                route: 'HAN-DAD',
                flightNumber: '9G905',
                flightTime: '05:45',
                flightDate: '2026-12-11',
                awbNumber: '809-20123333',
                cargoType: 'HTT',
                pieces: 1,
                weightKg: 10,
                securityFeeVnd: 0,
              },
            ],
          }),
        }),
      },
    );
    expect(result.parserSource).toBe('word');
    expect(result.shipments[0]!.awbNumber).toBe('809-20123333');
  });

  it('routes pdf attachment', async () => {
    const result = await runParsePipeline(
      {
        groupId: 'g1',
        sourceMessageId: 'att_pdf',
        rawText: 'pdf',
        attachmentKind: 'pdf',
        attachmentBuffer: Buffer.from('%PDF-1.4\n% mock pdf'),
        attachmentUrl: 'https://drive.example/a.pdf',
      },
      {
        gemini: createMockGeminiQueue({
          parseVision: async () => ({
            shipments: [
              {
                billName: 'X',
                route: 'HAN-SGN',
                flightNumber: 'VN1',
                flightTime: '10:00',
                flightDate: '2026-12-11',
                awbNumber: '738-11112222',
                cargoType: 'HTT',
                pieces: 1,
                weightKg: 5,
                securityFeeVnd: 0,
              },
            ],
          }),
        }),
      },
    );
    expect(result.parserSource).toBe('gemini_vision');
    expect(result.shipments[0]!.attachmentUrl).toBe('https://drive.example/a.pdf');
  });
});
