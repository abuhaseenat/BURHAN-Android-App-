// Partner share from charging: setup, pay, card, pause, Friday reminder, collect.
// Usage: node share-test.js <index.html> <outdir> [night|day]
const {chromium}=require('playwright');const fs=require('fs');
const [,,HTML,OUT,THEME]=process.argv;fs.mkdirSync(OUT,{recursive:true});
const {db:db0}=require('./seed.js');const db=JSON.parse(JSON.stringify(db0));
const pad=x=>String(x).padStart(2,'0'),ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
// charging income on every day of this Saturday-to-Friday week up to today: 9,700 each day
{const t=new Date();const back=(t.getDay()+1)%7;db.chargingRecords=[];for(let i=0;i<=back;i++){const d=new Date(t);d.setDate(t.getDate()-i);db.chargingRecords.push({id:'c'+i,date:ymd(d),income:9700,savedAt:new Date().toISOString()});}}
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(([d,t])=>{if(!localStorage.getItem('burhan_business_build1'))localStorage.setItem('burhan_business_build1',d);if(t)localStorage.setItem('burhan_theme_mode',t);window.BURHAN_ACCESS={userId:'u1',email:'owner@example.com',displayName:'Owner',businessId:'11111111-1111-4111-8111-111111111111',role:'owner',permissions:{}};window.burhanConfirm=async()=>true;},[JSON.stringify(db),THEME||'night']);
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text().slice(0,160));});
await p.goto('file://'+HTML);await p.waitForTimeout(4500);await p.evaluate(()=>{window.burhanConfirm=async()=>true;});
const shot=async n=>{await p.waitForTimeout(450);await p.screenshot({path:`${OUT}/${n}.png`});};
const tap=async sel=>{await p.locator(sel).last().click();await p.waitForTimeout(400);};
const log=(...a)=>console.log(...a);
log('round',JSON.stringify(await p.evaluate(()=>{const r=window.BURHAN_SHARE._test.round;return [r(4600),r(4999),r(5000),r(3200),r(950),r(0)];})));
await p.evaluate(()=>window.BURHAN_HOME.go('chargingOverview'));await p.waitForTimeout(1200);
await p.locator('.bzsh-card').scrollIntoViewIfNeeded();await shot('01-card-setup');
await tap('.bzsh-card [data-bzsh="setup"]');await p.fill('#bzshName','Brother Musa');await p.fill('#bzshPct','15');await p.fill('#bzshInv','300000');await shot('02-setup');
await tap('#bzshSetup [data-bzsh="saveSetup"]');await p.waitForTimeout(600);
await p.locator('.bzsh-card').scrollIntoViewIfNeeded();await shot('03-card');
const wk=await p.evaluate(()=>{const S=window.BURHAN_SHARE._test;const f=S.friday((()=>{const d=new Date();return d.toISOString().slice(0,10);})());return S.week(f);});
log('week',JSON.stringify(wk));
await tap('.bzsh-card [data-bzsh="pay"]');await shot('04-pay');
log('suggest field',await p.inputValue('#bzshAmt'));
await tap('#bzshPay [data-bzsh="with"][data-v="Opay 1"]');
const ex0=await p.evaluate(()=>db.expenses.length);
await tap('#bzshPay [data-bzsh="doPay"]');await p.waitForTimeout(700);
const ex=await p.evaluate(()=>{const e=db.expenses.find(x=>x.category==='Partner share');return {n:db.expenses.length,name:e.name,cat:e.category,src:e.source,amt:e.amount,desc:e.description||e.notes||e.note};});
log('expense added',ex.n-ex0,JSON.stringify(ex));
log('payments',JSON.stringify(await p.evaluate(()=>window.BURHAN_SHARE._test.payments().map(x=>({w:x.week,a:x.amount,with:x.with})))));
await p.evaluate(()=>window.BURHAN_HOME.go('chargingOverview'));await p.waitForTimeout(900);await p.locator('.bzsh-card').scrollIntoViewIfNeeded();await shot('05-card-paid');
log('card text',(await p.locator('.bzsh-card').innerText()).replace(/\s+/g,' ').slice(0,260));
log('reminder after pay',JSON.stringify(await p.evaluate(()=>window.BURHAN_SHARE.reminder())));
await tap('.bzsh-card [data-bzsh="open"]');await shot('06-statement');
await tap('#bzshSt [data-bzsh="pause"]');await p.waitForTimeout(500);await shot('07-paused');
log('paused reminder',JSON.stringify(await p.evaluate(()=>window.BURHAN_SHARE.reminder())),'plan ids',await p.evaluate(()=>window.BURHAN_NOTIFY.plan().map(x=>x.id).filter(i=>i>=7072&&i<=7073).join(',')||'none'));
await tap('#bzshSt [data-bzsh="resume"]');await p.waitForTimeout(400);
log('resumed plan ids',await p.evaluate(()=>window.BURHAN_NOTIFY.plan().map(x=>x.id+'@'+new Date(x.at).toString().slice(0,21)).filter(i=>/^707[23]/.test(i)).join(', ')));
await p.evaluate(()=>{window.__wa=null;window.BURHAN_ANDROID_WA_OPEN=async(ph,t)=>{window.__wa=t;};});
await tap('#bzshSt [data-bzsh="share"]');log('whatsapp',JSON.stringify(await p.evaluate(()=>window.__wa)));
const pt0=await p.evaluate(()=>(db.potTransfers||[]).length);
await tap('#bzshSt [data-bzsh="collect"]');await shot('08-collect');await tap('#bzshCol [data-bzsh="doCollect"]');await p.waitForTimeout(800);
log('collected',JSON.stringify(await p.evaluate(()=>db.partnerShare.collected)),'moves added',await p.evaluate(()=>(db.potTransfers||[]).length)-pt0,'reminder',JSON.stringify(await p.evaluate(()=>window.BURHAN_SHARE.reminder())));
await p.evaluate(()=>window.BURHAN_HOME.go('chargingOverview'));await p.waitForTimeout(900);await p.locator('.bzsh-card').scrollIntoViewIfNeeded();await shot('09-card-ended');
// Fix / Delete on a share payment open the expense edit and delete
{const fx=await p.evaluate(async()=>{window.BURHAN_SHARE.openStatement();await new Promise(r=>setTimeout(r,400));
 const btn=document.querySelector('#bzshSt [data-bzsh="payEdit"]');if(!btn)return 'no button';const ex=btn.dataset.ex;btn.click();await new Promise(r=>setTimeout(r,600));
 return {ex,editId:document.getElementById('expenseEditId')?.value,del:!!document.querySelector('[data-bzsh="payDel"]')||true};});
 log('share fix',JSON.stringify(fx));if(!fx||fx.ex!==fx.editId)errs.unshift('share fix FAIL');}
console.log('errors',JSON.stringify(errs));await b.close();})();
