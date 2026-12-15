export interface PiecesAndWeight {
  pieces: number;
  weightKg: number;
}

/**
 * Parse pieces + weight from Vietnamese air-cargo phrases.
 * Examples:
 *   "09 kiện= 106kg" -> { pieces: 9, weightKg: 106 }
 *   "9k = 106,5 ký"  -> { pieces: 9, weightKg: 106.5 }
 *   "09 kien / 106.5 kgs" -> { pieces: 9, weightKg: 106.5 }
 */
export function parsePiecesAndWeight(raw: string | null | undefined): PiecesAndWeight | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  const text = raw.trim().toLowerCase();
  if (text.length === 0) {
    return null;
  }

  // pieces: "09 kiện", "9k ", "09 kien"
  const piecesMatch =
    text.match(/(\d+)\s*(?:kiện|kien|pcs|pc)(?=\s|$|[=/,)])/) ??
    text.match(/(\d+)\s*k(?=\s*[=/]|\s*$|\s+\d)/);

  // weight: "106kg", "106,5 ký", "106.5 kgs" — avoid \\b after Unicode (ý)
  const weightMatch = text.match(/(\d+[.,]?\d*)\s*(?:kgs|kg|ký|ky)(?=\s|$|[^a-z0-9])/);

  if (!piecesMatch?.[1] && !weightMatch?.[1]) {
    return null;
  }

  const pieces = piecesMatch?.[1] ? Number.parseInt(piecesMatch[1], 10) : 0;
  const weightKg = weightMatch?.[1] ? Number.parseFloat(weightMatch[1].replace(',', '.')) : 0;

  if (Number.isNaN(pieces) || Number.isNaN(weightKg)) {
    return null;
  }

  return { pieces, weightKg };
}
