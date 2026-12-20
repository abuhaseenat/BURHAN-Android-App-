// Checks the phone reminder plan: times, unique ids, routes. Usage: node notify-test.js <index.html>
const {chromium}=require('playwright');const {db}=require('./seed.js');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(([d])=>{localStorage.setItem('burhan_business_build1',d);window.BURHAN_ACCESS={userId:'u1',businessId:'11111111-1111-4111-8111-111111111111',role:'owner',permissions:{}};},[JSON.stringify(db)]);
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)));
await p.goto('file://'+process.argv[2]);await p.waitForTimeout(3500);
const r=await p.evaluate(()=>{window.BURHAN_PENDING_ORDERS=[{id:1}];localStorage.setItem('burhan_storage_level',JSON.stringify({at:Date.now(),pct:75}));
 const now=new Date();now.setHours(6,0,0,0);const list=window.BURHAN_NOTIFY.plan(now);
 const ids=list.map(x=>x.id),dup=ids.filter((x,i)=>ids.indexOf(x)!==i);
 const bad=list.filter(x=>!(x.id>=7000&&x.id<7099));
 return {count:list.length,dup,bad:bad.length,rows:list.map(x=>{const d=new Date(x.at);return `${x.id} +${Math.round((x.at-now)/864e5-0.25)}d ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')} ${x.route} | ${x.title} | ${x.body.slice(0,70)}`;})};});
console.log(r.rows.join('\n'));console.log('count',r.count,'dup',r.dup,'bad',r.bad);
const staff=await p.evaluate(()=>{window.BURHAN_ACCESS={userId:'u2',businessId:'x',role:'staff',permissions:{'pos.write':true}};return window.BURHAN_NOTIFY.plan(new Date()).map(x=>x.id);});
console.log('staff ids',staff.join(','));
console.log('errors',JSON.stringify(errs));await b.close();})();
