import { type ShipmentRecord } from '@a1agent/shared';
import { type PipelineDeps } from '../pipeline/parse-pipeline.js';

export function createMemoryStore(seed: ShipmentRecord[] = []): {
  records: ShipmentRecord[];
  deps: Pick<PipelineDeps, 'findByAwb' | 'findByMessageId' | 'findByAwbSuffix'>;
  save(record: ShipmentRecord): void;
} {
  const records = [...seed];
  return {
    records,
    save(record: ShipmentRecord) {
      const idx = records.findIndex(
        (r) =>
          r.groupId === record.groupId &&
          r.flightDate === record.flightDate &&
          r.awbNumber === record.awbNumber,
      );
      if (idx >= 0) {
        records[idx] = record;
      } else {
        records.push(record);
      }
    },
    deps: {
      findByAwb: ({ groupId, flightDate, awbNumber }) =>
        records.find(
          (r) =>
            r.groupId === groupId &&
            (flightDate === '' || r.flightDate === flightDate) &&
            r.awbNumber === awbNumber,
        ),
      findByMessageId: (sourceMessageId) =>
        records.find((r) => r.sourceMessageId === sourceMessageId),
      findByAwbSuffix: ({ groupId, suffix }) =>
        records.find(
          (r) => r.groupId === groupId && r.awbNumber.replace(/\D/g, '').endsWith(suffix),
        ),
    },
  };
}
