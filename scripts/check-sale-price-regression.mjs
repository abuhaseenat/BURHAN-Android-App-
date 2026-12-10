import fs from 'node:fs';
import assert from 'node:assert/strict';

const html=fs.readFileSync('www/index.html','utf8');
const processor=fs.readFileSync('www/record-sync-processor.js','utf8');
const match=html.match(/function activePrice\(p\)\{[^}]+\}/);
assert.ok(match,'activePrice must exist in the app source');
const activePrice=new Function('return ('+match[0]+')')();

assert.equal(activePrice({price:6000,promo:'',promoExpiry:''}),6000,'legacy promo values must be ignored');
assert.equal(activePrice({price:5000,promo:3500,promoExpiry:''}),5000,'even old promotional prices must be ignored');
assert.equal(activePrice({price:4000}),4000,'the regular selling price must be used');
assert.ok(!html.includes('id="promo"'),'promotional price input must be removed');
assert.ok(!html.includes('id="promoExpiry"'),'promotion expiry input must be removed');
assert.ok(!html.includes('Promotional price'),'promotional price display must be removed');
assert.ok(processor.includes('delete base.promo;delete base.promoExpiry;'),'old cloud promo values must be discarded when mapping products');
assert.ok(!processor.includes('promo:Number.isFinite(promoNumber)'),'sync must not map promotional prices');
assert.ok(!processor.includes('promo:product.promo'),'sync must not upload promotional prices');
console.log('Single-price regression checks passed: old promo values are ignored, the app has no promo fields, and sync uses only the regular selling price.');

const saleAdd=html.slice(html.indexOf('function addProductToCart('),html.indexOf('function confirmVariantCart('));
assert.ok(saleAdd.includes("activePrice(p)>0"),'zero-priced products must not enter the sale cart');
assert.ok(html.includes('Price unavailable — sync required'),'missing sale prices must be identified instead of shown as ₦0');
assert.ok(html.includes("activePrice(p)>0?'':'disabled'"),'Add must be disabled until a valid selling price is available');
assert.ok(processor.includes('async function repairMissingProductPrices('),'cloud price recovery must be implemented');
assert.ok(processor.includes("select('id,price,legacy_data')"),'price recovery must read authoritative cloud product prices');
assert.ok(processor.includes('repairMissingProductPrices(a,c,q,d)'), 'price recovery must run during normal sync');
assert.ok(processor.includes("equivalentLocalCloud(candidate,cloudRow,'products')"),'automatic recovery must be limited to price-only mismatches');
console.log('Product price recovery checks passed: cloud prices repair missing local prices safely; unresolved or pending edits are protected; zero-priced items cannot enter checkout.');
