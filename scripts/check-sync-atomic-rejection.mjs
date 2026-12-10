import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync('www/record-sync-processor.js', 'utf8');
new vm.Script(source, { filename: 'www/record-sync-processor.js' });

assert.match(source, /const blockedAtomicRecords=new Map\(\)/,
  'The processor must remember records touched by an earlier rejected atomic save.');
assert.match(source, /const versionCommands=allVersionCommands\.filter\(command=>\{/,
  'Later versions must be filtered against records held by an earlier rejected save.');
assert.match(source, /const version=String\(command\.local_version\|\|0\)/,
  'Commands from the same local save must be grouped into one atomic batch.');

const underflowStart = source.indexOf("const isStockUnderflow=remote.conflict_reason==='insufficient_stock_after_concurrent_sales'");
assert.notEqual(underflowStart, -1, 'The specific insufficient-stock server rejection must be recognised.');
const firstConflictPush = source.indexOf('\n              conflicts.push(conflict);', underflowStart);
const underflowEnd = source.indexOf('\n            conflicts.push(conflict);', firstConflictPush + 1);
assert.notEqual(underflowEnd, -1, 'The stock-underflow branch must finish before the generic conflict path.');
const underflow = source.slice(underflowStart, underflowEnd);

assert.match(underflow, /conflict\.atomic_batch_records=versionCommands\.map/,\n  'The held conflict must retain the sale references included in the rejected save.');\nassert.match(underflow, /conflict\.atomic_batch_operation_ids=versionCommands\.flatMap/,
  'The conflict must retain the operation IDs for the complete rolled-back batch.');
assert.match(underflow, /blockedAtomicRecords\.set\(recordKey\(command\),conflict\)/,
  'Later changes to records from the rejected save must remain held.');
assert.match(underflow, /state:'conflict'/,
  'Every operation in the rolled-back batch must be held, not just the product operation.');
assert.match(underflow, /continue;/,
  'A stock-underflow rejection must not stop unrelated later batches from syncing.');
assert.doesNotMatch(underflow, /break;/,
  'The stock-underflow path must not terminate the whole upload loop.');

assert.match(source, /Held sale reference\\(s\\):/,\n  'The conflict panel must identify affected sale references.');\nassert.match(source, /The sale and every change from that same save are held together/,
  'The UI must explain that sale and stock operations stay paired.');
assert.match(source, /The entire local save was rejected atomically because cloud stock was insufficient/,
  'The durable queue error must explain why the full batch is paused.');

console.log('Atomic stock-rejection regression checks passed.');
