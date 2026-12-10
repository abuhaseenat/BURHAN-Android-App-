import fs from 'node:fs';
import assert from 'node:assert/strict';

const html=fs.readFileSync('www/index.html','utf8');
const processor=fs.readFileSync('www/record-sync-processor.js','utf8');
const match=html.match(/function activePrice\\(p\\)\\{[^}]+\\}/);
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
