import type { ShipmentRecord } from '@a1agent/shared';

export interface DownloadedFile {
  filename: string;
  blob: Blob;
  mimeType: string;
}

export interface ExcelDownloadGroup {
  groupId: string;
  groupName: string;
  shipments: ShipmentRecord[];
}

async function loadExcelApi() {
  // Dedicated entry — keeps exceljs out of the Login/Dashboard initial chunk.
  const mod = await import('@a1agent/shared/excel');
  return {
    exportGroupWorkbook: mod.exportGroupWorkbook,
    exportConsolidatedWorkbook: mod.exportConsolidatedWorkbook,
    workbookBufferToBlob: mod.workbookBufferToBlob,
  };
}

/**
 * Mode 1 — tách theo group:
 * - 1 group → 1 file .xlsx
 * - ≥2 groups → 1 file .zip (jszip, lazy-loaded)
 */
export async function downloadSplitByGroup(params: {
  groups: ExcelDownloadGroup[];
  dateLabel: string;
  filenameDateIso: string;
}): Promise<DownloadedFile[]> {
  const { exportGroupWorkbook, workbookBufferToBlob } = await loadExcelApi();
  const files: Array<{ filename: string; buffer: ArrayBuffer }> = [];

  for (const g of params.groups) {
    if (g.shipments.length === 0) continue;
    const exported = await exportGroupWorkbook(g.shipments, {
      groupName: g.groupName,
      dateLabel: params.dateLabel,
      filenameDateIso: params.filenameDateIso,
      sheetName: g.groupName.slice(0, 31),
    });
    files.push({ filename: exported.filename, buffer: exported.buffer });
  }

  if (files.length === 0) {
    return [];
  }

  if (files.length === 1) {
    const only = files[0]!;
    return [
      {
        filename: only.filename,
        blob: workbookBufferToBlob(only.buffer),
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      },
    ];
  }

  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  for (const f of files) {
    zip.file(f.filename, f.buffer);
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  return [
    {
      filename: `LSS_GROUPS_${params.filenameDateIso}.zip`,
      blob: zipBlob,
      mimeType: 'application/zip',
    },
  ];
}

/** Mode 2 — gộp nhiều sheet (TONG_HOP + từng group). */
export async function downloadConsolidated(params: {
  groups: ExcelDownloadGroup[];
  dateLabel: string;
  filenameDateIso: string;
}): Promise<DownloadedFile | null> {
  const { exportConsolidatedWorkbook, workbookBufferToBlob } = await loadExcelApi();
  if (params.groups.length === 0) return null;
  const exported = await exportConsolidatedWorkbook({
    dateLabel: params.dateLabel,
    filenameDateIso: params.filenameDateIso,
    groups: params.groups,
  });
  return {
    filename: exported.filename,
    blob: workbookBufferToBlob(exported.buffer),
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  };
}
