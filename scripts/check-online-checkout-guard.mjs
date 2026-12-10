import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html=fs.readFileSync('www/index.html','utf8');
const start=html.indexOf('async function completeSale(confirmed=false){');
const end=html.indexOf('function resetCheckoutForm()',start);
assert.notEqual(start,-1,'The normal checkout function must exist.');
assert.notEqual(end,-1,'The normal checkout function must end before resetCheckoutForm.');
const checkout=html.slice(start,end);
new vm.Script(checkout,{filename:'BURHAN online-first checkout'});

assert.match(checkout,/Internet connection is required\. No offline sales are allowed\./,
  'Checkout must fail closed when the device is offline.');
assert.match(checkout,/if\(needsPreparation\)await syncApi\.run\(\{allowUpload:true\}\)/,
  'Checkout should sync first only when initial setup or relevant pending stock changes require it.');
assert.match(checkout,/initialQueue\.permissionFingerprint!==expectedPermissionFingerprint/,
  'Checkout preparation must refresh the permission snapshot when owner/staff access changes.');
assert.match(checkout,/cloud\.auth\.getSession\(\)/,
  'A ready device must confirm its online authenticated session without a separate stock-read request.');
assert.match(checkout,/queueState\.bootstrappedBusinessId!==access\.businessId/,
  'Checkout must require a completed initial business sync.');
assert.match(checkout,/variant\?variant\.qty:product\.qty/,
  'The latest local product or selected-variant quantity must be checked after sync.');
assert.doesNotMatch(checkout,/burhanVerifyOnlineCheckoutStock\(\)/,
  'Checkout must not add a separate non-atomic stock-read round trip.');
assert.match(checkout,/await window\.BURHAN_RECORD_SYNC\.run\(\{allowUpload:true,checkoutSaleId:sale\.id\}\)/,
  'Checkout must await the atomic sale-plus-stock sync batch before success.');
assert.match(checkout,/Confirming online sale…/,
  'The checkout button must show a small processing state while the server commits the sale.');
assert.match(checkout,/checkoutSyncResult\?\.checkoutRejected/,
  'A server stock rejection must be treated as a failed checkout, not a completed sale.');
assert.match(checkout,/discardOperations\?\.\(checkoutOperationIds\)/,
  'A rejected checkout must remove only its own queued operations after local rollback.');
assert.doesNotMatch(checkout,/acknowledge\?\.\(checkoutOperationIds\)/,
  'An uncertain commit must not discard unacknowledged debt, expense or history operations.');
assert.match(checkout,/window\.BURHAN_CHECKOUT_UNCERTAIN_SALE_ID=sale\.id/,
  'An unconfirmed network result must prevent duplicate checkout attempts.');
assert.match(checkout,/saleCommitInProgress=false;releaseCheckoutButton\(\);saleDraftId='';cart=\[\];resetCheckoutForm\(\)/,
  'The cart must only clear after the cloud commit is confirmed.');
assert.match(html,/discardOperations: operationIds =>/,
  'The durable queue must expose targeted rollback for rejected checkout operations.');

const processor=fs.readFileSync('www/record-sync-processor.js','utf8');
new vm.Script(processor,{filename:'www/record-sync-processor.js'});
assert.match(processor,/const checkoutSaleId=idText\(options\.checkoutSaleId\|\|''\)/,
  'The sync processor must recognise checkout-only commits.');
assert.match(processor,/checkoutVersion=Number\(saleOperation\.local_version\)\|\|0/,
  'Checkout must isolate the local save version containing its sale and stock effects.');
assert.match(processor,/const expectedProductIds=new Set/,
  'Every tracked product in a checkout sale must have a matching stock command.');
assert.match(processor,/missingProductIds\.length/,
  'The processor must refuse to commit a sale if any tracked stock command is missing.');
assert.match(processor,/const unresolved=checkoutOperations\.filter/,
  'Every queued side effect from the checkout save must be included or the sale must be aborted.');
assert.match(processor,/linked sale, stock, payment and history change could not be prepared/,
  'A sale must not commit while its linked payment/debt/history writes are blocked.');
assert.match(processor,/Number\(op\.local_version\|\|0\)===checkoutVersion/,
  'Checkout must commit only its own local-save batch, not unrelated queued work.');
assert.match(processor,/checkoutRejected\?'checkout_rejected':'failed'/,
  'Stock rejection during checkout must not create a persistent manual conflict.');
assert.match(processor,/checkoutRejected,checkoutFailed/,
  'The checkout caller must receive an explicit commit result.');

console.log('Online-first atomic checkout regression checks passed.');
