import fs from 'node:fs';
import assert from 'node:assert/strict';

const html=fs.readFileSync('www/BURHAN_Business_Store_V4_13_81_Confirmed_Order_Checkout_Fix.html','utf8');
const processor=fs.readFileSync('www/record-sync-processor.js','utf8');
const match=html.match(/function activePrice\(p\)\{[^}]+\}/);
assert.ok(match,'activePrice must exist in the app source');
const activePrice=new Function('return ('+match[0]+')')();
const future=new Date(Date.now()+86400000*7).toISOString().slice(0,10);
const past=new Date(Date.now()-86400000*7).toISOString().slice(0,10);

assert.equal(activePrice({price:6000,promo:'',promoExpiry:''}),6000,'blank legacy promo must use the regular selling price');
assert.equal(activePrice({price:5000,promo:null,promoExpiry:''}),5000,'null promo must use the regular selling price');
assert.equal(activePrice({price:4000,promo:0,promoExpiry:''}),4000,'zero promo must not replace the regular selling price');
assert.equal(activePrice({price:7000,promo:'3500',promoExpiry:''}),3500,'a positive promo without expiry must be applied');
assert.equal(activePrice({price:8000,promo:3000,promoExpiry:future}),3000,'a valid future-dated promo must be applied');
assert.equal(activePrice({price:9000,promo:2500,promoExpiry:past}),9000,'an expired promo must fall back to regular price');

assert.ok(processor.includes("const rawPromo=row.promo??base.promo;"),'cloud product mapping must normalize the promo value');
assert.ok(processor.includes("promo:Number.isFinite(promoNumber)&&promoNumber>0?promoNumber:null"),'empty and zero legacy promo values must become null');
console.log('Sale-price regression checks passed: blank/zero promo cannot hide the regular selling price; valid and expired promotions behave correctly.');
