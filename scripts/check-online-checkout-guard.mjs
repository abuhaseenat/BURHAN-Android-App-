import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html=fs.readFileSync('www/index.html','utf8');
const start=html.indexOf('async function burhanVerifyOnlineCheckoutStock(){');
const endMarker='window.BURHAN_VERIFY_ONLINE_CHECKOUT_STOCK=burhanVerifyOnlineCheckoutStock;';
const end=html.indexOf(endMarker,start);
assert.notEqual(start,-1,'The online checkout stock guard must exist.');
assert.notEqual(end,-1,'The online checkout stock guard must be exported for checkout use.');
const guard=html.slice(start,end+endMarker.length);
new vm.Script(guard,{filename:'BURHAN online checkout stock guard'});

async function runCase({online=true,items=[],rows=[],queryError=null}={}){
 const messages=[];
 let queried=false;
 const cloud={
  auth:{getSession:async()=>({data:{session:{user:{id:'test-user'}}},error:null})},
  from:()=>({
   select:()=>({
    eq:()=>({
     in:async()=>{queried=true;return {data:rows,error:queryError};},
     limit:async()=>{queried=true;return {data:[],error:queryError};}
    })
   })
  })
 };
 const context={
  cart:items,
  navigator:{onLine:online},
  window:{BURHAN_ACCESS:{businessId:'test-business'},BURHAN_SUPABASE:cloud},
  toast:message=>messages.push(message),
  console:{warn(){}}
 };
 vm.createContext(context);
 await vm.runInContext(guard+'; burhanVerifyOnlineCheckoutStock()',context);
 return {messages,queried};
}

const offline=await runCase({online:false,items:[{productId:'p1',qty:1,name:'Shoe'}]});
assert.equal(offline.queried,false,'Offline checkout must stop before contacting the database.');
assert.match(offline.messages[0]||'',/Internet connection is required/i);

const finished=await runCase({items:[{productId:'p1',qty:1,name:'Shoe'}],rows:[{id:'p1',qty:0,variants:[]}]});
assert.match(finished.messages[0]||'',/only 0 available/i,'A finished product must be blocked.');

const variantFinished=await runCase({items:[{productId:'p1',variantId:'v1',variantLabel:'Black / 42',qty:1,name:'Shoe'}],rows:[{id:'p1',qty:5,variants:[{id:'v1',qty:0}]}]});
assert.match(variantFinished.messages[0]||'',/Black \/ 42 has only 0 available/i,'A finished variant must be blocked.');

const available=await runCase({items:[{productId:'p1',qty:2,name:'Shoe'}],rows:[{id:'p1',qty:3,variants:[]}]});
assert.equal(available.messages.length,0,'Checkout should pass when cloud stock is sufficient.');

const unavailableCloud=await runCase({items:[{productId:'p1',qty:1,name:'Shoe'}],queryError:{message:'network unavailable'}});
assert.match(unavailableCloud.messages[0]||'',/Could not verify live cloud stock/i,'Cloud verification errors must fail closed.');

assert.match(html,/async function completeSale\(confirmed=false\)/,'The normal checkout must await the online guard.');
assert.match(html,/const stockVerified=await burhanVerifyOnlineCheckoutStock\(\)/,'The normal checkout must call the live stock guard.');
console.log('Online checkout guard regression checks passed.');
