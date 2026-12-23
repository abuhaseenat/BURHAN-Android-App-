// Bell with nothing left to do must not freeze the app (APK 416 froze after Close the day). Usage: node bellzero-test.js <index.html>
const {chromium}=require('playwright');
const e=(id,amt,name,t)=>({id,date:'2026-12-20',name,amount:amt,source:'POS',category:'Other',createdAt:t,updatedAt:t,description:''});
const db={products:[],categories:['Uncategorised'],history:[],sales:[],debts:[],suppliers:[],chargingRecords:[],
 expenses:[e('x1',7000,'Data','2026-12-20T21:04:27.537Z'),e('x2',500,'Kati','2026-12-20T21:11:16.543Z'),e('x3',1200,'Contribution','2026-12-20T21:11:44.824Z')],
 posRecords:[{id:'p1',date:'2026-12-20',added:0,notes:'',closing:131948,opening:139305,savedAt:'2026-12-20T19:39:13.270Z',closedAt:'2026-12-20T21:21:00.800Z',updatedAt:'2026-12-20T22:06:21.766Z',withdrawn:0,missingAmount:0,missingReason:'',missingStatus:''}]};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(([d])=>{if(!localStorage.getItem('burhan_business_build1'))localStorage.setItem('burhan_business_build1',d);window.BURHAN_ACCESS={userId:'u1',businessId:'11111111-1111-4111-8111-111111111111',role:'owner',permissions:{}};},[JSON.stringify(db)]);
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,300)));
await p.goto('file://'+process.argv[2]);await p.waitForTimeout(5000);
const ev=(f,a)=>Promise.race([p.evaluate(f,a),new Promise(r=>setTimeout(()=>r('HUNG'),8000))]);
console.log('open',await ev(()=>{window.BURHAN_CLOSEDAY.open();return 'ok';}));
await p.waitForTimeout(800);
console.log('step',await ev(()=>window.BURHAN_CLOSEDAY._test.state().steps.join(',')+' @'+window.BURHAN_CLOSEDAY._test.state().i));
// go to ch step
for(let k=0;k<3;k++){const has=await p.locator('#bzcInc').count();if(has)break;await p.locator('[data-c="skip"]').last().click({timeout:4000}).catch(()=>{});await p.waitForTimeout(500);}
await p.fill('#bzcInc','800');
const t0=Date.now();await p.locator('[data-c="savech"]').click({timeout:4000,noWaitAfter:true}).catch(e=>console.log('click err',e.message.slice(0,80)));
const as=await ev(()=>'alive '+JSON.stringify(db.chargingRecords.map(r=>r.income)));console.log('after save',as);if(String(as).includes('HUNG'))errs.push('app froze after saving');
await p.reload({timeout:15000}).catch(e=>console.log('reload',e.message.slice(0,80)));await p.waitForTimeout(5000);
const ar=await ev(()=>'alive '+document.readyState+' badge '+(document.getElementById('burhanNotificationBadge')?.hidden));console.log('after reload',ar);if(String(ar).includes('HUNG'))errs.push('app froze after reload');
console.log('errors',JSON.stringify(errs.slice(0,8)));await b.close();})();
