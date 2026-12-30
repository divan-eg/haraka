/* Every rule declares its layer. A rule without one is a rule whose blind spot
   nobody has written down, and the two layers exist precisely because each is
   blind to what the other sees. */
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LAYER, BOUNDARY } from '../src/gates/layers.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const run = (args) => {
  const r = spawnSync('node', args, { cwd: ROOT, encoding: 'utf8' });
  return `${r.stdout}${r.stderr}`;
};

/* The union of the harness runs that print a rule name: prove breaks every
   rule on purpose, build runs the whole gate set on a real script, and the
   audio tests exercise the band rules that need a mix to measure. A rule that
   none of them emits is a line in a table. */
const out = run(['bin/haraka.mjs', 'prove'])
  + run(['bin/haraka.mjs', 'build', 'examples/demo/script.json'])
  + run(['test/audio-ducking.mjs'])
  + run(['test/audio-stub.mjs']);
const seen = [...new Set([...out.matchAll(/^ {2}(?:[a-z-]+ )?([a-z][a-z0-9-]*\/[a-z0-9-]+|[a-z][a-z0-9-]+) {2,}/gm)].map((m) => m[1]))];
/* The DOM audit prints bare rule names (direction, line-height), the rest are
   namespaced. Both are rules; only the namespaced ones are matched against the
   table's columns, so the undeclared check stays on those. */
const rules = seen.filter((r) => r.includes('/'));

const undeclared = rules.filter((r) => !LAYER[r]);
const bad = Object.entries(LAYER).filter(([, l]) => l !== 'dom' && l !== 'file');

if (bad.length) {
  console.error('✗ layers must be "dom" or "file":', bad.map(([k]) => k).join(', '));
  process.exit(1);
}
if (undeclared.length) {
  console.error('✗ rules with no declared layer:');
  for (const r of undeclared) console.error(`  ${r}`);
  console.error('\nDeclare it in src/gates/layers.mjs. If it is not obvious which layer it belongs to, that is the finding.');
  process.exit(1);
}
/* The other direction. A rule nobody emits is a line in a table, not a check:
   it can never fail a render, so it protects nothing while reading like it
   does. prove is where a rule is shown to fire, so this compares the declared
   table against prove's cases.

   Twenty rules have no case yet. That is a debt, and a debt written down is a
   debt that can be paid: the list lives in test/unproven-rules.json, the suite
   fails if a rule is missing and not on it, and fails again if a rule on it
   starts being proven, so the list can only shrink. */
import { readFileSync, existsSync } from 'node:fs';
const baselinePath = join(ROOT, 'test/unproven-rules.json');
const baseline = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, 'utf8')).missing : [];
const silent = Object.keys(LAYER).filter((r) => !seen.includes(r));
const regressions = silent.filter((r) => !baseline.includes(r));
const paid = baseline.filter((r) => seen.includes(r));
if (regressions.length) {
  console.error('✗ rules declared with a layer but never emitted by prove:');
  for (const r of regressions) console.error(`  ${r} (${LAYER[r]})`);
  console.error('\nEither give it a case in test/prove-gates.mjs or add it to test/unproven-rules.json.');
  process.exit(1);
}
if (paid.length) {
  console.error('✗ these rules now have a case; delete them from test/unproven-rules.json so the list only shrinks:');
  for (const r of paid) console.error(`  ${r}`);
  process.exit(1);
}
console.log(`✓ ${Object.keys(LAYER).length - silent.length} of ${Object.keys(LAYER).length} rules have a prove case; ${silent.length} on the recorded debt list`);
const dom = Object.values(LAYER).filter((l) => l === 'dom').length;
const file = Object.values(LAYER).filter((l) => l === 'file').length;
console.log(`✓ ${Object.keys(LAYER).length} rules declared: ${dom} DOM, ${file} file`);
console.log(`  dom: ${BOUNDARY.dom}`);
console.log(`  file: ${BOUNDARY.file}`);
