// node shot.js <html> <out.png> <theme> <role> "<js>" [fullpage]
const {chromium}=require('playwright');
const {db}=require('/home/user/BURHAN-Android-App-/tools/design-tests/seed.js');
const [,,HTML,OUT,THEME,ROLE,JS,FULL]=process.argv;
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:+(process.env.DSF||1),userAgent:process.env.UA||undefined});
await ctx.route(/cdn\.jsdelivr\.net|vendor\/supabase/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.supabase=undefined;'}));
await ctx.route(/supabase\.co/,r=>r.abort());
await ctx.addInitScript(([d,t,role])=>{if(!localStorage.getItem('burhan_business_build1'))localStorage.setItem('burhan_business_build1',d);if(t)localStorage.setItem('burhan_theme_mode',t);window.BURHAN_ACCESS={userId:'u1',email:'owner@example.com',displayName:'Abdulsalim',businessId:'11111111-1111-4111-8111-111111111111',businessName:'BURHAN Business Store',role:role||'owner',permissions:role==='staff'?{'sales.create':true,'products.read':true,'pos.write':true,'charging.write':true}:{}};},[JSON.stringify(db),THEME||'',ROLE]);
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)));p.on('console',m=>{if(m.type()==='error')errs.push('console:'+m.text().slice(0,200))});
await p.goto('file://'+HTML);await p.waitForTimeout(4000);
if(JS){const steps=JS.split('||WAIT||');for(const s of steps){const r=await p.evaluate(s);if(r!==undefined)console.log('eval:',typeof r==='string'?r:JSON.stringify(r));await p.waitForTimeout(900);}}
await p.screenshot({path:OUT,fullPage:FULL==='full'});
console.log('errors',errs.slice(0,8));await b.close();})();
