const ROUTE_ALIASES: Record<string, string> = {
  HN: 'HAN',
  'HÀ NỘI': 'HAN',
  HANOI: 'HAN',
  ĐN: 'DAD',
  DN: 'DAD',
  DANANG: 'DAD',
  'ĐÀ NẴNG': 'DAD',
  'DA NANG': 'DAD',
  SGN: 'SGN',
  SG: 'SGN',
  HCM: 'SGN',
  'HỒ CHÍ MINH': 'SGN',
  'HO CHI MINH': 'SGN',
  PQC: 'PQC',
  'PHÚ QUỐC': 'PQC',
  'PHU QUOC': 'PQC',
};

function normalizeAirportCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, ' ');
  return ROUTE_ALIASES[cleaned] ?? cleaned.replace(/[^A-Z0-9]/g, '');
}

/**
 * Normalize route text to IATA-IATA form, e.g. "han - sgn" / "HN-ĐN" -> "HAN-SGN" / "HAN-DAD".
 */
export function normalizeRoute(raw: string | null | undefined): string {
  if (!raw) {
    return '';
  }
  const match = raw.match(/([A-Za-zÀ-ỹ0-9]+)\s*[-–—]\s*([A-Za-zÀ-ỹ0-9]+)/);
  if (!match?.[1] || !match[2]) {
    return raw.trim().toUpperCase();
  }
  return `${normalizeAirportCode(match[1])}-${normalizeAirportCode(match[2])}`;
}
