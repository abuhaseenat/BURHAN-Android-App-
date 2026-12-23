// POS day: expected closing (opening − POS expenses), gain, money short → loss / missing / found, bell, reports.
// Usage: node posday-test.js <index.html> <outdir> [night|day]
const {chromium}=require('playwright');const fs=require('fs');
const [,,HTML,OUT,THEME]=process.argv;fs.mkdirSync(OUT,{recursive:true});
const {db:db0}=require('./seed.js');const db=JSON.parse(JSON.stringify(db0));
const pad=x=>String(x).padStart(2,'0'),ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const T=ymd(new Date()),Y=ymd(new Date(Date.now()-864e5)),old=new Date(Date.now()-3*3600e3).toISOString();
db.posRecords=[{id:'py',date:Y,opening:50000,closing:47000,added:0,withdrawn:0,savedAt:old,updatedAt:old,closedAt:old},{id:'pt',date:T,opening:100000,closing:null,added:0,withdrawn:0,savedAt:old,updatedAt:old}];
db.expenses=(db.expenses||[]).filter(e=>!/pos/i.test(e.source||'')||(e.date!==T&&e.date!==Y));
db.expenses.push({id:'ex1',date:T,name:'Lunch',category:'Food',source:'POS',amount:5000,createdAt:new Date(Date.now()-3600e3).toISOString(),updatedAt:new Date(Date.now()-3600e3).toISOString()});
db.expenses.push({id:'ex2',date:Y,name:'Transport',category:'Transport',source:'POS',amount:3000,createdAt:new Date(Date.now()-30*3600e3).toISOString()});
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(([d,t])=>{if(!localStorage.getItem('burhan_business_build1'))localStorage.setItem('burhan_business_build1',d);if(t)localStorage.setItem('burhan_theme_mode',t);window.BURHAN_ACCESS={userId:'u1',email:'owner@example.com',displayName:'Owner',businessId:'11111111-1111-4111-8111-111111111111',role:'owner',permissions:{}};},[JSON.stringify(db),THEME||'night']);
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text().slice(0,160));});
await p.goto('file://'+HTML);await p.waitForTimeout(4500);
const shot=async n=>{await p.waitForTimeout(450);await p.screenshot({path:`${OUT}/${n}.png`});};
const log=(...a)=>console.log(...a);const bad=[];const eq=(k,a,e)=>{if(JSON.stringify(a)!==JSON.stringify(e))bad.push(`${k}: got ${JSON.stringify(a)} want ${JSON.stringify(e)}`);};
// yesterday: 50,000 − 3,000 expense = 47,000 expected, closed at 47,000 → no loss (was −3,000 before)
eq('yesterday result',await p.evaluate(()=>posResult(db.posRecords.find(r=>r.id==='py'))),0);
eq('open day balance = expected',await p.evaluate(()=>Math.round(window.BURHAN_financeBalance('pos'))),95000);
eq('today expected',await p.evaluate(()=>posExpected(db.posRecords.find(r=>r.id==='pt'))),95000);
await p.evaluate(()=>window.BURHAN_HOME.go('posOverview'));await p.waitForTimeout(1200);await shot('01-pos-page');
// close the day with 93,000: 2,000 short
await p.evaluate(()=>window.BURHAN_CLOSEDAY.open());await p.waitForTimeout(700);
await p.fill('#bzcClose','93000');await p.waitForTimeout(300);await shot('02-close-short');
await p.locator('#bzClose [data-c="savepos"]').click();await p.waitForTimeout(800);
eq('short sheet open',await p.locator('#bzPosShort').count(),1);await shot('03-short-sheet');
eq('status after save',await p.evaluate(()=>{const r=db.posRecords.find(r=>r.id==='pt');return [r.missingStatus,r.missingAmount,posResult(r)];}),['check',2000,-2000]);
// bell + morning reminder while to check
eq('bell todo',await p.evaluate(()=>window.BURHAN_POSDAY.toCheck().length),1);
eq('morning reminder',await p.evaluate(()=>window.BURHAN_NOTIFY.plan(new Date(new Date().setHours(6,0,0,0))).filter(x=>x.id>=7024&&x.id<=7026).length),3);
// I found 500 → still 1,500 short
await p.locator('#bzPosShort [data-p="found"]').click();await p.waitForTimeout(300);await p.fill('#bzpdFound','500');await p.locator('#bzPosShort [data-p="foundSave"]').click();await p.waitForTimeout(500);
eq('after found',await p.evaluate(()=>{const r=db.posRecords.find(r=>r.id==='pt');return [r.closing,r.missingStatus,r.missingAmount];}),[93500,'check',1500]);
// loss with reason
await p.locator('#bzPosShort [data-p="loss"]').click();await p.waitForTimeout(300);await p.fill('#bzpdWhy','Bank charges');await shot('04-loss-reason');
await p.locator('#bzPosShort [data-p="lossSave"]').click();await p.waitForTimeout(700);
eq('after loss',await p.evaluate(()=>{const r=db.posRecords.find(r=>r.id==='pt');return [r.missingStatus,r.missingAmount,r.missingReason,!!r.closedAt];}),['loss',1500,'Bank charges',true]);
eq('close day moved on',await p.evaluate(()=>window.BURHAN_CLOSEDAY._test.state()?.steps?.[window.BURHAN_CLOSEDAY._test.state().step]),'ch');
await p.evaluate(()=>window.BURHAN_CLOSEDAY.close());await p.waitForTimeout(400);
eq('no more to check',await p.evaluate(()=>window.BURHAN_POSDAY.toCheck().length),0);
// an expense recorded after the closing does not change that day's gain; the balance goes down
eq('balance at closing',await p.evaluate(()=>Math.round(window.BURHAN_financeBalance('pos'))),93500);
const g0=await p.evaluate(()=>posResult(db.posRecords.find(r=>r.id==='pt'))),b0=await p.evaluate(()=>window.BURHAN_financeBalance('pos'));
await p.evaluate(()=>{const s=new Date(Date.now()+60000).toISOString();db.expenses.push({id:'ex3',date:db.posRecords.find(r=>r.id==='pt').date,name:'Late',category:'Food',source:'POS',amount:700,createdAt:s,updatedAt:s});save();});
eq('late expense keeps gain',await p.evaluate(()=>posResult(db.posRecords.find(r=>r.id==='pt'))),g0);
eq('balance after closing',await p.evaluate(()=>Math.round(window.BURHAN_financeBalance('pos'))),93500-700);
eq('late expense lowers balance',Math.round((await p.evaluate(()=>window.BURHAN_financeBalance('pos')))-b0),-700);
// missing on yesterday via settle()
await p.evaluate(()=>{const r=db.posRecords.find(r=>r.id==='py');r.closing=46000;r.missingStatus='check';r.missingAmount=1000;window.BURHAN_POSDAY.settle('py','missing');});
eq('totals',await p.evaluate(()=>window.BURHAN_POSDAY.totals(db.posRecords)),{loss:1500,missing:1000,check:0,miscalc:0});
await p.evaluate(()=>window.BURHAN_HOME.go('reports'));await p.waitForTimeout(1200);await p.evaluate(()=>window.BURHAN_REPORTS_V4.open('service'));await p.waitForTimeout(1500);
const rep=await p.evaluate(()=>[...document.querySelectorAll('.bzr-short .bzr-line span')].map(x=>x.textContent));eq('reports lines',rep,['POS losses (reason known)','Missing money']);
await p.locator('.bzr-short').first().scrollIntoViewIfNeeded().catch(()=>{});await shot('05-reports');
// record form path: save a short closing from the POS form opens the sheet
await p.evaluate(()=>{const r=db.posRecords.find(r=>r.id==='py');r.missingStatus='';});
await p.evaluate(()=>window.BURHAN_HOME.go('posOverview'));await p.waitForTimeout(1000);
await p.evaluate(()=>{window.editPOSRecord?.('pt');});await p.waitForTimeout(500);
await p.evaluate(()=>{document.getElementById('posClosing').value='90000';window.savePOSRecord({preventDefault(){}});});await p.waitForTimeout(1200);
eq('form path sheet',await p.locator('#bzPosShort').count(),1);
eq('form path status',await p.evaluate(()=>db.posRecords.find(r=>r.id==='pt').missingStatus),'check');
await shot('06-form-short');
// Miscalculated → take it off the gain
await p.locator('#bzPosShort [data-p="mis"]').click();await p.waitForTimeout(300);await shot('07-miscalc');
await p.locator('#bzPosShort [data-p="misGain"]').click();await p.waitForTimeout(500);
eq('miscalc gain',await p.evaluate(()=>{const r=db.posRecords.find(r=>r.id==='pt');return [r.missingStatus,r.missingAmount,posResult(r),window.BURHAN_POSDAY.toCheck().length];}),['miscalc',5000,-5000,0]);
// Miscalculated → clean the record: opening corrected down, day not short
await p.evaluate(()=>{const r=db.posRecords.find(r=>r.id==='pt');r.missingStatus='check';window.BURHAN_POSDAY.openShort('pt');});await p.waitForTimeout(400);
await p.locator('#bzPosShort [data-p="mis"]').click();await p.waitForTimeout(200);await p.locator('#bzPosShort [data-p="misClean"]').click();await p.waitForTimeout(500);
eq('miscalc clean',await p.evaluate(()=>{const r=db.posRecords.find(r=>r.id==='pt');return [r.missingStatus,r.missingAmount,posResult(r),r.openingWas-r.opening,r.closing];}),['',0,0,5000,90000]);
// owner's numbers: a short marked Miscalculated today leaves its own day and comes off today
const own=await p.evaluate(()=>{const pad=x=>String(x).padStart(2,'0'),f=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
 const T=f(new Date()),S=f(new Date(Date.now()-2*864e5)),Y=f(new Date(Date.now()-864e5));
 db.expenses=[];if(db.moneyLent)db.moneyLent.sourceMoves=[];
 db.posRecords=[{id:'s',date:S,opening:131948,closing:130102,added:0,withdrawn:0,missingStatus:'check',missingAmount:1846},{id:'y',date:Y,opening:130102,closing:130905,added:0,withdrawn:0},{id:'t',date:T,opening:100000,closing:null,added:0,withdrawn:0}];
 const g=()=>db.posRecords.map(posResult),sum=()=>g().reduce((a,x)=>a+(x||0),0);
 window.BURHAN_POSDAY.settle('s','miscalc');const open=g(),openSum=sum();
 db.posRecords[2].closing=104201;const done=g(),doneSum=sum(),short=posShortResult(db.posRecords[0]);
 window.BURHAN_POSDAY.settle('s','loss','bank');const back=g();
 return {open,openSum,done,doneSum,short,back};});
eq('miscalc waits for today to close (yesterday closed before it was settled)',own.open,[-1846,803,null]);
eq('miscalc comes off today',own.done,[0,803,2355]);
eq('month total unchanged',[own.openSum,own.doneSum],[-1043,3158]);
eq('still knows it was short',own.short,-1846);
eq('changed to loss goes back',own.back,[-1846,803,4201]);
log('errors',JSON.stringify(errs.concat(bad)));
await b.close();})();
