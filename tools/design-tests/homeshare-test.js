// Home gain card: a day below zero only because of the partner share is not shown as a loss.
// Usage: node homeshare-test.js <index.html>
const {chromium}=require('playwright');
const HTML=process.argv[2];const {db:db0}=require('./seed.js');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(d=>{localStorage.setItem('burhan_business_build1',d);window.BURHAN_ACCESS={userId:'u1',email:'owner@example.com',displayName:'Owner',businessId:'11111111-1111-4111-8111-111111111111',role:'owner'};},JSON.stringify(db0));
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)));
await p.goto('file://'+HTML);await p.waitForTimeout(4500);
const run=list=>p.evaluate(async list=>{const t=new Date(),k=`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;
 db.sales=[];db.posRecords=[];db.chargingRecords=[];db.expenses=list.map((x,i)=>({id:'h'+i,date:k,category:x[0],amount:x[1],source:'Charging',name:x[0]}));
 window.BURHAN_HOME.render();await new Promise(r=>setTimeout(r,1500));const h=document.querySelector('#bzHome .bzh-hero-left');
 return {big:h.querySelector('.bzh-big').className,text:h.innerText.replace(/\s+/g,' '),redToday:!!document.querySelector('#bzHome .bzh-bars2 span.cur.neg')};},list);
const a=await run([['Partner share',3500]]),c=await run([['Partner share',3500],['Food',500]]);
if(/loss/.test(a.big)||a.redToday||!a.text.startsWith('₦0')||!a.text.includes('share sent'))errs.push('share only FAIL');
if(!/loss/.test(c.big)||!c.redToday)errs.push('real loss FAIL');
console.log('errors',JSON.stringify(errs));await b.close();})();
