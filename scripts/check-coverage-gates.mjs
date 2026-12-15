import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

function loadSummary(path) {
  if (!existsSync(path)) {
    throw new Error(`Missing coverage summary: ${path}`);
  }
  return JSON.parse(readFileSync(path, 'utf8'));
}

function pct(fileSummary, metric) {
  return fileSummary[metric].pct;
}

function aggregate(summary, pathIncludes) {
  const files = Object.entries(summary).filter(
    ([k]) => k !== 'total' && pathIncludes.some((p) => k.replace(/\\/g, '/').includes(p)),
  );
  if (files.length === 0) {
    return null;
  }
  const acc = {
    statements: { total: 0, covered: 0 },
    branches: { total: 0, covered: 0 },
    functions: { total: 0, covered: 0 },
    lines: { total: 0, covered: 0 },
  };
  for (const [, s] of files) {
    for (const m of Object.keys(acc)) {
      acc[m].total += s[m].total;
      acc[m].covered += s[m].covered;
    }
  }
  const out = {};
  for (const m of Object.keys(acc)) {
    out[m] = acc[m].total === 0 ? 100 : (acc[m].covered / acc[m].total) * 100;
  }
  return out;
}

function assertGate(label, metrics, minStmt, minBranch) {
  if (!metrics) {
    throw new Error(`No coverage files matched for ${label}`);
  }
  const ok =
    metrics.statements >= minStmt &&
    metrics.branches >= minBranch &&
    metrics.functions >= minStmt &&
    metrics.lines >= minStmt;
  console.log(
    `${label}: stmts=${metrics.statements.toFixed(2)} branches=${metrics.branches.toFixed(2)} funcs=${metrics.functions.toFixed(2)} lines=${metrics.lines.toFixed(2)} (need stmts/funcs/lines>=${minStmt}, branches>=${minBranch})`,
  );
  if (!ok) {
    throw new Error(`Coverage gate FAILED for ${label}`);
  }
}

const shared = loadSummary(resolve('packages/shared/coverage/coverage-summary.json'));
assertGate(
  'packages/shared',
  {
    statements: pct(shared.total, 'statements'),
    branches: pct(shared.total, 'branches'),
    functions: pct(shared.total, 'functions'),
    lines: pct(shared.total, 'lines'),
  },
  90,
  90,
);
assertGate('excel/', aggregate(shared, ['/src/excel/']), 85, 85);

const bot = loadSummary(resolve('apps/bot-worker/coverage/coverage-summary.json'));
assertGate('parsers/', aggregate(bot, ['/src/parsers/']), 90, 90);
assertGate('pipeline/', aggregate(bot, ['/src/pipeline/']), 85, 85);
assertGate('ai/', aggregate(bot, ['/src/ai/']), 85, 85);
assertGate('db/', aggregate(bot, ['/src/db/']), 85, 85);
assertGate('security/', aggregate(bot, ['/src/security/']), 85, 85);
assertGate('storage/', aggregate(bot, ['/src/storage/']), 85, 85);
assertGate('zalo/', aggregate(bot, ['/src/zalo/']), 85, 85);
assertGate('ops/', aggregate(bot, ['/src/ops/']), 85, 85);
assertGate('commands/', aggregate(bot, ['/src/commands/']), 85, 85);
assertGate('scheduler/', aggregate(bot, ['/src/scheduler/']), 85, 85);

console.log('All coverage gates PASS');
