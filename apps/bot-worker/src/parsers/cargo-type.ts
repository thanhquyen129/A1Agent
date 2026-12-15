import { type CargoType } from '@a1agent/shared';

export function parseCargoType(raw: string | null | undefined): CargoType {
  if (!raw) {
    return 'UNKNOWN';
  }
  const upper = raw.trim().toUpperCase();
  if (upper.includes('VUL') || /pin|ắc quy|ac quy|lithium/i.test(raw)) {
    return 'VUL';
  }
  if (upper.includes('PER') || /tươi sống|perishable/i.test(raw)) {
    return 'PER';
  }
  if (upper.includes('HTT') || /hàng thường|hang thuong/i.test(raw)) {
    return 'HTT';
  }
  if (upper.includes('GEN')) {
    return 'GEN';
  }
  if (/^(HTT|VUL|PER|GEN|OTHER)$/.test(upper)) {
    return upper as CargoType;
  }
  return 'OTHER';
}
