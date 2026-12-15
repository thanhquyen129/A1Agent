import { writeFileSync } from 'node:fs';
import ExcelJS from 'exceljs';
import { loadEnv, resetEnvCacheForTests } from '../../apps/bot-worker/dist/config/env.js';
import { runParsePipeline } from '../../apps/bot-worker/dist/pipeline/parse-pipeline.js';
import {
  createMockGeminiQueue,
  createAlways429Client,
} from '../../apps/bot-worker/dist/test-utils/mock-gemini.js';
import { createGeminiQueue } from '../../apps/bot-worker/dist/ai/gemini-queue.js';
import {
  SAMPLE_01,
  SAMPLE_04,
  SAMPLE_11,
} from '../../apps/bot-worker/dist/test-utils/fixtures.js';

resetEnvCacheForTests();
loadEnv({
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  GEMINI_API_KEY: 'test',
  GEMINI_MAX_RETRIES: '2',
});

const s01 = await runParsePipeline(
  {
    groupId: 'g1',
    sourceMessageId: 's01',
    rawText: SAMPLE_01,
    messageTimestamp: '2026-12-11T10:00:00+07:00',
  },
  { gemini: createMockGeminiQueue() },
);
writeFileSync(
  'artifacts/sprint1v2/samples/sample01-pipeline.json',
  JSON.stringify(s01, null, 2),
);

const s04 = await runParsePipeline(
  {
    groupId: 'g1',
    sourceMessageId: 's04',
    rawText: SAMPLE_04,
    messageTimestamp: '2026-12-11T23:30:00+07:00',
  },
  { gemini: createMockGeminiQueue() },
);
writeFileSync(
  'artifacts/sprint1v2/samples/sample04-overnight.json',
  JSON.stringify(s04, null, 2),
);

const s11 = await runParsePipeline(
  {
    groupId: 'g1',
    sourceMessageId: 's11',
    rawText: SAMPLE_11,
    messageTimestamp: '2026-12-11T10:00:00+07:00',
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
            awbNumber: '809-2012 6677',
            cargoType: 'VUL',
            pieces: 6,
            weightKg: 74,
            securityFeeVnd: 250000,
          },
        ],
      }),
    }),
  },
);
writeFileSync(
  'artifacts/sprint1v2/samples/sample11-gemini.json',
  JSON.stringify(s11, null, 2),
);

const wb = new ExcelJS.Workbook();
const sh = wb.addWorksheet('A');
sh.addRow(['AWB', 'Kiện', 'Kg', 'Ngày bay']);
for (let i = 0; i < 5; i += 1) {
  sh.addRow([`809-2012${1000 + i}`, '1', '10', '11/12/2026']);
}
const buf = Buffer.from(await wb.xlsx.writeBuffer());
const s21 = await runParsePipeline(
  {
    groupId: 'g1',
    sourceMessageId: 's21',
    rawText: 'excel',
    attachmentKind: 'excel',
    attachmentBuffer: buf,
    messageTimestamp: '2026-12-11T08:00:00+07:00',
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
writeFileSync(
  'artifacts/sprint1v2/samples/sample21-excel.json',
  JSON.stringify(s21, null, 2),
);

const s25 = await runParsePipeline(
  { groupId: 'g1', sourceMessageId: 's25', rawText: SAMPLE_11 },
  { gemini: createGeminiQueue(createAlways429Client()) },
);
writeFileSync(
  'artifacts/sprint1v2/samples/sample25-429.json',
  JSON.stringify(s25, null, 2),
);

console.log(
  JSON.stringify({
    s01: s01.parserSource,
    s04FlightDate: s04.shipments[0]?.flightDate,
    s11: s11.parserSource,
    s21Count: s21.shipments.length,
    s25Reason: s25.shipments[0]?.checkReasons,
  }),
);
