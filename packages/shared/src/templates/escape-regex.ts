/** Escape user-supplied alias text before embedding into RegExp (ReDoS-safe). */
export function escapeRegexSpecialChars(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
