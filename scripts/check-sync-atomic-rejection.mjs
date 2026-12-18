import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync('www/record-sync-processor.js', 'utf8');
new vm.Script(source, { filename: 'www/record-sync-processor.js' });

assert.match(source, /async function rebaseLegacyProductConflicts\(a,c,q\)/,
  'Previously queued product conflicts must be repaired before the upload processor runs.');
assert.match(source, /if\(conflict\.reason==='product_base_snapshot_missing'\)/,
  'Existing missing-baseline conflicts must be handled, not only newly detected ones.');
assert.match(source, /sameProductStockState\(first\.record_data,current\.data\)/,
  'Legacy missing-baseline recovery must refuse to rewrite stock or variant quantities.');
assert.match(source, /acceptedRemoteChangeId:acceptedChangeId/,
  'A recovered operation must advance its accepted cloud cursor to prevent the same conflict returning.');
assert.match(source, /function sameProductStockState\(left,right\)/,
  'Metadata-only automatic recovery must verify that total and variant stock are unchanged.');
assert.match(source, /remote\.conflict_reason==='product_base_snapshot_missing'/,
  'Missing product baselines must be recognised for safe automatic recovery.');
assert.match(source, /sameProductStockState\(match\.payload\.record,remote\.record_data\)/,
  'Automatic recovery must be limited to product edits that do not change stock or variants.');
assert.match(source, /base_record_data:baseline/,
  'The current cloud row must become the new base before retrying the queued local metadata edit.');
assert.match(source, /if\(autoRebased\)scheduleAutomaticSync\(\)/,
  'A safely rebased edit must retry automatically without asking the user to resolve it.');
assert.match(source, /if\(hasPending\(state,table,rid\)\)continue;/,
  'Bootstrap must preserve pending local intent without manufacturing a manual conflict.');
assert.match(source, /mergeCloudRow\(d,table,row\);\s*continue;/,
  'Bootstrap must refresh a differing record from cloud when there is no pending local journal entry.');
assert.match(source, /if\(remoteDeleteConflict\|\|\(pending&&!same\)\)\{/,
  'A normal cloud refresh with no pending local edit must be applied, not recorded as a conflict.');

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

assert.match(underflow, /conflict\.atomic_batch_records=versionCommands\.map/,
  'The held conflict must retain the sale references included in the rejected save.');
assert.match(underflow, /conflict\.atomic_batch_operation_ids=versionCommands\.flatMap/,
  'The conflict must retain the operation IDs for the complete rolled-back batch.');
assert.match(underflow, /blockedAtomicRecords\.set\(recordKey\(command\),conflict\)/,
  'Later changes to records from the rejected save must remain held.');
assert.match(underflow, /state:'conflict'/,
  'Every operation in the rolled-back batch must be held, not just the product operation.');
assert.match(underflow, /continue;/,
  'A stock-underflow rejection must not stop unrelated later batches from syncing.');
assert.doesNotMatch(underflow, /break;/,
  'The stock-underflow path must not terminate the whole upload loop.');

assert.match(source, /const checkoutSaleId=idText\(options\.checkoutSaleId\|\|''\)/,
  'Checkout uploads must bypass background pull phases after preflight.');
assert.match(source, /const isCheckoutBatch=!!checkoutSaleId&&versionCommands\.some/,
  'The checkout batch must include the sale or its sale-linked stock effects.');
assert.match(source, /checkoutRejected=remote\?\.conflict_reason==='insufficient_stock_after_concurrent_sales'/,
  'A final stock rejection must be returned to checkout without a manual conflict.');
assert.match(source, /if\(checkoutSaleId\)\{\s*return \{bootstrap:bootstrapResult,pull,finalPull:null/,
  'Checkout commit mode must not pull and mutate local records before its caller can roll back.');

assert.ok(source.includes('Held sale reference(s):'),
  'The conflict panel must identify affected sale references.');
assert.match(source, /The sale and every change from that same save are held together/,
  'The UI must explain that sale and stock operations stay paired.');
assert.match(source, /The entire local save was rejected atomically because cloud stock was insufficient/,
  'The durable queue error must explain why the full batch is paused.');

// A restore is one local save with hundreds of records; the cloud takes at most 100 per call.
assert.match(source, /for\(const \[version,allVersionCommands\] of sendGroups\)/,
  'Big local saves (a restore) must be sent in parts of at most 100, not refused forever.');
assert.match(source, /saleKey\(command\)\]\.filter\(Boolean\)/,
  'A sale and its linked stock changes must stay in the same part.');

// Uploads marked "conflict" with no open choice must go back to the upload list
// (they were skipped forever and Home stayed on "Syncing…"). Held sales stay held.
{
  const start = source.indexOf('  function releaseOrphanConflictOps(q){');
  assert.notEqual(start, -1, 'releaseOrphanConflictOps must exist.');
  const end = source.indexOf('\n  }\n', start) + 4;
  const make = new Function('idText', source.slice(start, end) + '\nreturn releaseOrphanConflictOps;');
  const release = make(v => String(v ?? ''));
  const state = {
    conflicts: [
      { table_name: 'products', record_id: 'p1' },
      { table_name: 'sales', record_id: 's9', atomic_batch_operation_ids: ['held'] }
    ],
    operations: [
      { operation_id: 'open', table_name: 'products', record_id: 'p1', state: 'conflict' },
      { operation_id: 'held', table_name: 'products', record_id: 'p7', state: 'conflict' },
      { operation_id: 'orphan', table_name: 'expenses', record_id: 'e1', state: 'conflict' },
      { operation_id: 'fine', table_name: 'expenses', record_id: 'e2', state: 'pending' }
    ]
  };
  const q = { getState: () => JSON.parse(JSON.stringify(state)),
    markOperation: (id, patch) => Object.assign(state.operations.find(o => o.operation_id === id), patch) };
  assert.equal(release(q), 1, 'Exactly the orphaned upload must be released.');
  const by = id => state.operations.find(o => o.operation_id === id).state;
  assert.equal(by('orphan'), 'pending');
  assert.equal(by('open'), 'conflict', 'An upload with an open choice must stay held.');
  assert.equal(by('held'), 'conflict', 'A held sale batch must stay held.');
  assert.match(source, /await rebaseLegacyProductConflicts\(a,c,q\);releaseOrphanConflictOps\(q\);/,
    'Each background run must release orphaned uploads.');
}

console.log('Atomic stock-rejection regression checks passed.');
