/**
 * Deterministic Firestore document id for shipments.
 * Audit Gate: NEEDS_CHECK-* fallbacks use `${groupId}_${sourceMessageId}` to avoid collisions.
 */
export function buildShipmentDocId(params: {
  groupId: string;
  awbNumber: string;
  flightDate: string;
  sourceMessageId: string;
}): string {
  if (params.awbNumber.startsWith('NEEDS_CHECK-')) {
    return `${params.groupId}_${params.sourceMessageId}`;
  }
  return `${params.groupId}_${params.awbNumber}_${params.flightDate}`;
}
