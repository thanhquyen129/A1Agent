import {
  normalizeAwb,
  normalizeRoute,
  parseDateVN,
  parsePiecesAndWeight,
  parseVndAmount,
} from '../normalizers/index.js';
import { type ParseResult } from '../schemas/parse-result.js';
import { type ShipmentRecord } from '../schemas/shipment.js';
import { type MessageTemplate } from '../schemas/template.js';
import { escapeRegexSpecialChars } from './escape-regex.js';

function fieldByAliases(block: string, aliases: string[]): string | null {
  for (const alias of aliases) {
    const escaped = escapeRegexSpecialChars(alias.trim());
    if (!escaped) {
      continue;
    }
    const re = new RegExp(`${escaped}\\s*:?\\s*(.+)$`, 'imu');
    const m = block.match(re);
    if (m?.[1]) {
      return m[1].trim();
    }
  }
  return null;
}

function parseCargoLoose(raw: string | null): ShipmentRecord['cargoType'] {
  if (!raw) {
    return 'UNKNOWN';
  }
  const u = raw.toUpperCase();
  if (u.includes('VUL')) return 'VUL';
  if (u.includes('PER')) return 'PER';
  if (u.includes('HTT')) return 'HTT';
  if (u.includes('GEN')) return 'GEN';
  return 'OTHER';
}

function extractFee(block: string, keywords: string[]): number {
  const paren = block.match(/\(([^)]+)\)/g) ?? [];
  for (const p of paren) {
    const hit =
      keywords.length === 0 ||
      keywords.some((k) => p.toLowerCase().includes(k.toLowerCase())) ||
      /\d/.test(p);
    if (!hit) continue;
    const amount = p.match(/(\d+[.,]?\d*\s*(?:k|tr)|[\d.,]+)/i);
    if (amount?.[1]) {
      return parseVndAmount(amount[1]);
    }
  }
  return 0;
}

/**
 * Pure preview parse for Web Portal (no Node APIs). Used by ops to validate templates.
 */
export function previewTemplateParse(template: MessageTemplate, sampleText: string): ParseResult {
  const text = sampleText.trim();
  const blocks = text
    .split(/\n{2,}|\n[-–—]{3,}\n/)
    .map((b) => b.trim())
    .filter((b) => b.length > 0);
  const chunks = blocks.length > 0 ? blocks : [text];
  const aliases = template.fieldAliases;

  const shipments: ShipmentRecord[] = [];
  for (const block of chunks) {
    const awbRaw = fieldByAliases(block, aliases.awbNumber);
    if (!awbRaw) {
      continue;
    }
    const awbNumber = normalizeAwb(awbRaw);
    if (!awbNumber) {
      continue;
    }

    const flightDate =
      parseDateVN(fieldByAliases(block, aliases.flightDate) ?? block) ?? '1970-01-01';
    const billName = fieldByAliases(block, aliases.billName) ?? template.defaults.billName ?? '';
    const route = normalizeRoute(
      fieldByAliases(block, aliases.route) ?? template.defaults.route ?? '',
    );
    const flightNumber = fieldByAliases(block, aliases.flightNumber) ?? '';
    const flightTime = (fieldByAliases(block, aliases.flightTime) ?? '').replace(/h/gi, ':');
    const cargoRaw = fieldByAliases(block, aliases.cargoType) ?? template.defaults.cargoType ?? '';
    const cargoType = parseCargoLoose(cargoRaw);

    let pieces = 0;
    let weightKg = 0;
    const combined = fieldByAliases(block, aliases.piecesAndWeight);
    const combinedPw = combined ? parsePiecesAndWeight(combined) : null;
    if (combinedPw) {
      pieces = combinedPw.pieces;
      weightKg = combinedPw.weightKg;
    } else {
      const pOnly = fieldByAliases(block, aliases.piecesOnly);
      const wOnly = fieldByAliases(block, aliases.weightOnly);
      if (pOnly) {
        pieces = Number.parseInt(pOnly.replace(/\D/g, ''), 10) || 0;
      }
      if (wOnly) {
        const fromPw = parsePiecesAndWeight(`0 kiện= ${wOnly}`);
        const parsedWeight = Number.parseFloat(wOnly.replace(',', '.').replace(/[^\d.]/g, ''));
        weightKg = fromPw?.weightKg ?? (Number.isNaN(parsedWeight) ? 0 : parsedWeight);
      }
    }

    const securityFeeVnd = extractFee(block, aliases.securityFeeKeywords);
    const note = fieldByAliases(block, aliases.note);

    const record: ShipmentRecord = {
      groupId: 'preview',
      flightDate,
      billName,
      route,
      flightNumber,
      flightTime,
      awbNumber,
      cargoType,
      pieces,
      weightKg,
      securityFeeVnd,
      status: 'OK',
      checkReasons: [],
      parserSource: 'template',
      rawText: block,
      sourceMessageId: 'preview',
      revisionHistory: [],
      matchedTemplateId: template.id,
    };
    if (note) {
      record.notes = note;
    }
    shipments.push(record);
  }

  return {
    intent: shipments.length > 0 ? 'CREATE_SHIPMENT' : 'NEEDS_CHECK',
    shipments,
    parserSource: 'template',
    rawText: text,
    warnings: shipments.length === 0 ? ['TEMPLATE_PREVIEW_NO_AWB'] : [],
    confidence: shipments.length > 0 ? 0.9 : 0.1,
  };
}
