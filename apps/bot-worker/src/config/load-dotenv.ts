import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Minimal KEY=VALUE loader (no dotenv dependency).
 * Does not override keys already present in process.env.
 */
function parseEnvFile(contents: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key) out[key] = value;
  }
  return out;
}

/**
 * Prefer `.env.production` when present, else `.env`. Applies into process.env
 * without clobbering already-set variables (PM2 / shell win).
 */
export function loadDotEnvFiles(cwd = process.cwd()): string | undefined {
  const candidates = [resolve(cwd, '.env.production'), resolve(cwd, '.env')];
  for (const path of candidates) {
    if (!existsSync(path)) continue;
    const parsed = parseEnvFile(readFileSync(path, 'utf8'));
    for (const [k, v] of Object.entries(parsed)) {
      if (process.env[k] === undefined) {
        process.env[k] = v;
      }
    }
    return path;
  }
  return undefined;
}
