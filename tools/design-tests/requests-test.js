const {chromium}=require('playwright');const fs=require('fs');
const [,,HTML,OUT,THEME]=process.argv;fs.mkdirSync(OUT,{recursive:true});
const {db:db0}=require('./seed.js');const db=JSON.parse(JSON.stringify(db0));{const pad=x=>String(x).padStart(2,'0'),d=new Date(),k=`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;db.productFinance={openingBalance:300000,movements:[]};db.posRecords=[{id:'pr1',date:k,opening:80000,added:0,withdrawn:0,closing:null}];db.chargingRecords=[];}
const IMG=require('path').resolve(__dirname,'../../assets/burhan-logo.png');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(([d,t])=>{if(!localStorage.getItem('burhan_business_build1'))localStorage.setItem('burhan_business_build1',d);if(t)localStorage.setItem('burhan_theme_mode',t);window.BURHAN_ACCESS={userId:'u1',email:'owner@example.com',displayName:'Abu Haseenat',businessId:'11111111-1111-4111-8111-111111111111',businessName:'BURHAN Business Store',role:'owner',permissions:{}};},[JSON.stringify(db),THEME||'']);
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)+' @ '+String(e.stack).split('\n').slice(1,4).join(' | ')));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text().slice(0,160));});
await p.goto("file://"+HTML);await p.waitForTimeout(4500);
const log=(...a)=>console.log(...a);
await p.evaluate(()=>{window.burhanConfirm=async()=>true;});
const pm=()=>p.evaluate(()=>window.BURHAN_productAvailableBalance());
const q=(sel)=>p.evaluate(s=>{const e=document.querySelector(s);if(!e)return false;e.click();return true;},sel);
const typ=(sel,v)=>p.evaluate(([s,v])=>{const e=document.querySelector(s);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));},[sel,v]);
const w=t=>p.waitForTimeout(t);
const pm0=await pm();
// open from Home quick action
await p.evaluate(()=>window.BURHAN_HOME?.go?.('home'));await w(500);
const qa=await q('[data-bzh="requests"]');await w(400);
const opened=await p.evaluate(()=>!!document.getElementById('bzReq'));
// new request with a deposit
await q('#bzReq [data-q="new"]');await w(200);
await typ('#bzReq [data-f="title"]','Black loafer');await typ('#bzReq [data-f="customer"]','Hauwa');await typ('#bzReq [data-f="size"]','41');
await typ('#bzReq [data-f="price"]','15000');await typ('#bzReq [data-f="deposit"]','5000');
await p.screenshot({path:OUT+'/1-form.png'});
await q('#bzReq [data-q="save"]');await w(300);
const pm1=await pm();
await p.screenshot({path:OUT+'/2-list.png'});
// back button returns one step: open detail, Back -> list
await q('#bzReq [data-q="detail"]');await w(200);
await p.screenshot({path:OUT+'/3-detail.png'});
await q('#bzReq [data-q="x"]');await w(200);
const backToList=await p.evaluate(()=>!!document.querySelector('#bzReq [data-q="new"]'));
// sell it: deposit off at checkout
await q('#bzReq [data-q="detail"]');await w(200);await q('#bzReq [data-q="sell"]');await w(900);
const pend=await p.evaluate(()=>window.BURHAN_REQUESTS.pendingInfo());
await p.evaluate(()=>{const pr=db.products.find(x=>x.id==='p1');window.BURHAN_SALE._test.addToCart('p1',(pr.variants||[])[0]?.id||null,1);});await w(500);
await q('#bzxCartBar [data-a=checkout]');await w(700);
const co=await p.evaluate(()=>({banner:!!document.querySelector('.bzx-reqdep'),recv:document.getElementById('bzxReceived')?.value,paid:document.getElementById('salePaid')?.value,cust:document.getElementById('bzxCust')?.value,price:db.products.find(x=>x.id==='p1').price}));
await p.screenshot({path:OUT+'/4-checkout.png'});
// complete sale (cloud faked away: call the app's completeSale with the online check skipped)
const sold=await p.evaluate(async()=>{
 const P=window.BURHAN_REQUESTS.pendingInfo();const before=db.sales[0]?.id;const wrapped=window.completeSale.__bzrq===true;
 // what completeSale records for this checkout (paid includes the deposit), then the request hook
 const total=cart.reduce((a,x)=>a+x.qty*x.unitPrice,0),paid=Number(String(document.getElementById('salePaid').value).replace(/,/g,''));
 db.sales.unshift({id:'RQ-S1',date:new Date().toISOString(),items:cart.map(x=>({...x})),total,paid,balance:total-paid,customer:document.getElementById('saleCustomer').value});
 window.BURHAN_addProductMoneyMovement(paid,'sale_receipt','Sale received · RQ-S1','RQ-S1');
 window.BURHAN_REQUESTS._test.afterSale(P,before);
 const s=db.sales[0];const r=window.BURHAN_REQUESTS._test.list().find(x=>x.id===P.id);return {n:wrapped?1:0,paid:s.paid,total:s.total,status:r.status,used:r.depositUsed,left:!!window.BURHAN_REQUESTS.pendingInfo()};});
const pm2=await pm();
// second request: cancel with part refund
await p.evaluate(()=>window.BURHAN_REQUESTS.open());await w(300);
await q('#bzReq [data-q="new"]');await typ('#bzReq [data-f="title"]','Red bag');await typ('#bzReq [data-f="customer"]','Zainab');await typ('#bzReq [data-f="deposit"]','4000');await q('#bzReq [data-q="save"]');await w(300);
await q('#bzReq [data-q="detail"]');await q('#bzReq [data-q="cancel"]');await w(200);await q('#bzReq [data-k="part"]');await w(100);await typ('#bzReq [data-c="amt"]','3000');
await p.screenshot({path:OUT+'/5-cancel.png'});
await q('#bzReq [data-q="doCancel"]');await w(300);
const pm3=await pm();
// shop need
await q('#bzReq [data-t="need"]');await q('#bzReq [data-q="new"]');await typ('#bzReq [data-f="title"]','Nylon bags');await typ('#bzReq [data-f="qty"]','3');await q('#bzReq [data-q="save"]');await w(200);
await q('#bzReq [data-q="tick"]');await w(200);
const need=await p.evaluate(()=>window.BURHAN_REQUESTS._test.list().find(r=>r.kind==='need'));
await q('#bzReq [data-q="old"]');await w(100);
await p.screenshot({path:OUT+'/6-needs.png'});
// share: ask a supplier (with phone) and share on WhatsApp
const sh=await p.evaluate(async()=>{const sent=[];window.burhanOpenWhatsApp=(n,t)=>{sent.push([n,t]);return true;};window.open=(u)=>{sent.push(['open',u]);};try{Object.defineProperty(navigator,'share',{value:undefined,configurable:true});}catch(e){}
 db.suppliers=[{name:'Kano Shoes',phone:'08031234567'},{name:'No Phone Ltd'}];
 window.BURHAN_REQUESTS.close();window.BURHAN_REQUESTS.open('need');await new Promise(r=>setTimeout(r,200));
 document.querySelector('#bzReq [data-q="old"]')?.click();await new Promise(r=>setTimeout(r,100));
 document.querySelector('#bzReq .bzrq-row.need [data-q="detail"]')?.click();await new Promise(r=>setTimeout(r,200));
 const hasBtns=!!document.querySelector('#bzReq [data-q="askSup"]')&&!!document.querySelector('#bzReq [data-q="shareWa"]');
 document.querySelector('#bzReq [data-q="askSup"]')?.click();await new Promise(r=>setTimeout(r,200));
 const rows=document.querySelectorAll('#bzReq [data-q="supSend"]').length;
 document.querySelector('#bzReq [data-q="supSend"][data-i="0"]')?.click();await new Promise(r=>setTimeout(r,300));
 window.BURHAN_REQUESTS.back();await new Promise(r=>setTimeout(r,100));
 document.querySelector('#bzReq [data-q="shareWa"]')?.click();await new Promise(r=>setTimeout(r,300));
 return {hasBtns,rows,sent};});
log('share',JSON.stringify(sh));
const shOk=sh.hasBtns&&sh.rows>=3&&sh.sent.length===2&&/^234/.test(sh.sent[0][0])&&/I need: Nylon bags/.test(sh.sent[0][1])&&sh.sent[1][0]==='open'&&/wa\.me/.test(sh.sent[1][1]);
if(!shOk)errs.unshift('requests share FAIL');
// waiting reminder
const wait=await p.evaluate(()=>{const r=window.BURHAN_REQUESTS._test.list();r.push({id:'old1',kind:'request',status:'open',title:'Sandal',customer:'Ali',createdAt:new Date(Date.now()-4*864e5).toISOString(),deposit:0});return window.BURHAN_REQUESTS.waiting();});
const r={qa,opened,pm0,pm1,backToList,pend,co,sold,pm2,pm3,need:need&&need.status,wait};
log(JSON.stringify(r));
const ok=qa&&opened&&pm1===pm0+5000&&backToList&&pend&&pend.deposit===5000&&co.banner&&Number(String(co.recv).replace(/,/g,''))===co.price-5000&&Number(String(co.paid).replace(/,/g,""))===co.price&&co.cust==='Hauwa'&&sold.n===1&&sold.paid===co.price&&sold.status==='done'&&sold.used===5000&&pm2===pm1+co.price-5000&&pm3===pm2+4000-3000&&r.need==='bought'&&wait.count===1;
log('requests',ok?'PASS':'FAIL');
if(!ok)errs.unshift('requests FAIL');console.log('errors',JSON.stringify(errs.slice(0,10)));await b.close();})();
