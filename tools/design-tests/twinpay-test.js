// A credit payment synced back from the cloud must be counted once; phones that already doubled it are repaired.
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const [,,HTML,OUT,THEME]=process.argv;fs.mkdirSync(OUT,{recursive:true});
const errs=[];const check=(name,ok,got)=>{if(!ok)errs.push(name+' '+JSON.stringify(got));};
const when='2026-12-23T14:16:46.492Z',UU='ef124d1d-8c59-1467-b8b5-50ce7c3b5c34';
const pay={id:'my07uuwgnilr6',date:when,amount:5000,method:'Cash'};
(async()=>{
// 1. the real sync functions, with a fake cloud
const src=fs.readFileSync(path.join(path.dirname(HTML),'record-sync-processor.js'),'utf8');
const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b));
const make=new Function('cloudLocalRecord','uuidFrom','norm','idText',cut('async function completeCloudAggregate','const deleteLocalRow')+cut('const mergeDebtPayment','// Phones that already counted')+'return {completeCloudAggregate,mergeDebtPayment};');
const f=make(row=>({...row.legacy_data}),x=>x,JSON.stringify,x=>String(x??''));
const cloudRow={id:UU,debt_id:'d1',amount:5000,method:'Cash',legacy_data:{...pay}};
const fake={from:()=>({select:()=>({eq:()=>({eq:async()=>({data:[cloudRow]})})})})};
const got=await f.completeCloudAggregate(fake,{businessId:'b'},'debts',{id:'d1',legacy_data:{id:'d1',total:7000,paid:5000,balance:2000,payments:[{...pay}]}});
check('pull snapshot',got.paid===5000&&got.balance===2000&&got.legacy_data.payments.length===1&&got.legacy_data.payments[0].id===pay.id,got);
const d={debts:[{id:'d1',saleId:'s1',total:7000,paid:5000,balance:2000,payments:[{...pay}]}],sales:[{id:'s1',total:7000,paid:5000,balance:2000}]};
f.mergeDebtPayment(d,cloudRow);
check('pull change',d.debts[0].paid===5000&&d.debts[0].payments.length===1&&d.sales[0].balance===2000,d.debts[0]);
f.mergeDebtPayment(d,cloudRow,'DELETE');check('pull delete',d.debts[0].payments.length===0,d.debts[0]);
// 2. a phone that already doubled it, and the cleaned credit receipt
const db=JSON.parse(JSON.stringify(require('./seed.js').db));
db.sales=[{id:'s1',date:when,items:[{name:'',variantLabel:'Black / 27',qty:1,unitPrice:7000,discount:0,productId:'none'}],subtotal:7000,discount:0,total:7000,paid:10000,balance:0,method:'Credit (deposit: Cash)',customer:'Customer A',phone:'08000000000',performedBy:'Owner',cancelled:false}];
db.debts=[{id:'d1',saleId:'s1',customer:'Customer A',total:7000,paid:10000,balance:0,date:when,payments:[{...pay},{...pay,id:UU}]}];
const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(d=>{if(!localStorage.getItem('burhan_business_build1'))localStorage.setItem('burhan_business_build1',d);window.BURHAN_ACCESS={userId:'u1',displayName:'Owner',businessId:'11111111-1111-4111-8111-111111111111',businessName:'BURHAN Business Store',role:'owner',permissions:{}};},JSON.stringify(db));
const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message.slice(0,200)));
await p.goto('file://'+HTML);await p.waitForTimeout(5500);
const r=await p.evaluate(()=>{const s=window.db?.sales||db.sales,x=s.find(z=>z.id==='s1'),dt=(window.db||db).debts.find(z=>z.id==='d1');return {paid:x.paid,balance:x.balance,n:dt.payments.length,id:dt.payments[0].id};});
check('phone repaired',r.paid===5000&&r.balance===2000&&r.n===1&&r.id===pay.id,r);
await p.evaluate(()=>window.showReceiptModal('s1'));await p.waitForTimeout(900);
await p.locator('.bzrc-paper').screenshot({path:OUT+'/receipt-app.png'});
const url=await p.evaluate(async()=>{const s=(window.db||db).sales.find(z=>z.id==='s1');const blob=await window.makeReceiptImage(s);return await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(blob);});});
fs.writeFileSync(OUT+'/receipt-share.png',Buffer.from(url.split(',')[1],'base64'));
// 3. "Fix this sale" done while the payment was doubled (a real case)
const t1='2026-12-23T05:14:26.629Z',t2='2026-12-23T12:45:09.918Z';
for(const already of [false,true]){
 const m=JSON.parse(JSON.stringify(require('./seed.js').db));
 const a={id:'oldpay',date:t1,amount:3500,method:'Cash'},nw={id:'newpay',date:t2,amount:3500,method:'Cash'};
 m.sales=[{id:'S1',date:t1,items:[],total:7500,paid:already?3500:0,balance:already?3500:0,cancelled:true,customer:'Customer B',returns:[{id:'r1',value:7500,refund:7000,debtCut:500,refundFrom:'products',reason:'Fixing the sale'}]},{id:'S2',date:t2,items:[],total:7500,paid:3500,balance:4000,customer:'Customer B'}];
 m.debts=[{id:'D1',saleId:'S1',customer:'Customer B',date:t1,total:7000,paid:already?3500:7000,balance:already?3500:0,payments:already?[a]:[a,{...a,id:UU}]},{id:'D2',saleId:'S2',customer:'Customer B',date:t2,total:7500,paid:3500,balance:4000,payments:[nw]}];
 m.productFinance={openingBalance:119323,movements:[{id:'m1',type:'sale_receipt',refId:'S1',amount:3500,date:t1},{id:'m2',type:'sale_refund',refId:'r1',amount:-7000,date:t2},{id:'m3',type:'sale_receipt',refId:'S2',amount:3500,date:t2}]};
 const c2=await b.newContext({viewport:{width:390,height:844}});
 await c2.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
 await c2.route(/supabase\.co/,r=>r.abort());
 await c2.addInitScript(d=>{if(!localStorage.getItem('burhan_business_build1'))localStorage.setItem('burhan_business_build1',d);window.BURHAN_ACCESS={userId:'u1',displayName:'Owner',businessId:'11111111-1111-4111-8111-111111111111',role:'owner',permissions:{}};},JSON.stringify(m));
 const q=await c2.newPage();q.on('pageerror',e=>errs.push(e.message.slice(0,200)));
 await q.goto('file://'+HTML);await q.waitForTimeout(5500);
 await q.evaluate(()=>window.BURHAN_PAYMENT_REPAIR());
 const g=await q.evaluate(()=>{const D=window.db||db;return {owe:D.debts.map(x=>x.balance),money:D.productFinance.openingBalance+D.productFinance.movements.reduce((s,x)=>s+x.amount,0),lines:D.productFinance.movements.map(x=>x.id)};});
 check('settled '+already,String(g.owe)==='0,4000'&&g.money===122823&&String(g.lines)==='m3',g);
 await q.evaluate(()=>window.BURHAN_HOME.go('creditOverview'));await q.waitForTimeout(1500);
 const txt=await q.evaluate(()=>document.querySelector('#creditOverview').innerText);
 check('no deposits in recent payments '+already,/No payments yet/.test(txt)&&!/3,500/.test(txt.split('Recent payments')[1]||''),txt.slice(0,600));
 await c2.close();
}
console.log('errors',JSON.stringify(errs.slice(0,8)));await b.close();})();
